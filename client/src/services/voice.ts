import { getAccessToken } from "./auth";

const API_URL = import.meta.env.VITE_API_URL;

export async function playSpeech(
  text: string,
  voice = "saanvi",
): Promise<void> {
  const token = await getAccessToken();

  if (!token) {
    throw new Error("Please log in again.");
  }

  const response = await fetch(`${API_URL}/voice/speak`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, voice }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || "Speech generation failed.");
  }

  if (!response.body) {
    throw new Error("Audio streaming is not supported by this response.");
  }

  const audioContext = new AudioContext();

  try {
    await audioContext.resume();

    const reader = response.body.getReader();

    let nextStartTime = audioContext.currentTime + 0.05;
    let leftoverByte: number | null = null;
    const scheduledSources: AudioBufferSourceNode[] = [];

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;
      if (!value || value.length === 0) continue;

      // Preserve an incomplete 16-bit sample between network chunks.
      let bytes: Uint8Array;

      if (leftoverByte !== null) {
        bytes = new Uint8Array(value.length + 1);
        bytes[0] = leftoverByte;
        bytes.set(value, 1);
        leftoverByte = null;
      } else {
        bytes = value;
      }

      if (bytes.length % 2 !== 0) {
        leftoverByte = bytes[bytes.length - 1];
        bytes = bytes.subarray(0, bytes.length - 1);
      }

      if (bytes.length === 0) continue;

      const sampleCount = bytes.length / 2;
      const audioBuffer = audioContext.createBuffer(1, sampleCount, 24000);

      const channel = audioBuffer.getChannelData(0);
      const view = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength,
      );

      for (let i = 0; i < sampleCount; i++) {
        channel[i] = view.getInt16(i * 2, true) / 32768;
      }

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);

      // Schedule chunks consecutively instead of playing them
      // independently, which would create gaps.
      const startAt = Math.max(nextStartTime, audioContext.currentTime + 0.01);

      source.start(startAt);
      nextStartTime = startAt + audioBuffer.duration;

      scheduledSources.push(source);
    }

    if (scheduledSources.length === 0) {
      throw new Error("The speech service returned no audio.");
    }

    // Wait until the last scheduled chunk has finished.
    const lastSource = scheduledSources[scheduledSources.length - 1];

    await new Promise<void>((resolve) => {
      lastSource.onended = () => resolve();
    });
  } finally {
    await audioContext.close();
  }
}

export async function playPublicSpeech(
  publicId: string,
  text: string,
): Promise<void> {
  const response = await fetch(
    `${API_URL}/public/voice/${encodeURIComponent(publicId)}/speak`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    },
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || "Speech generation failed.");
  }

  if (!response.body) {
    throw new Error("Audio streaming is not supported.");
  }

  const audioContext = new AudioContext();

  try {
    await audioContext.resume();

    const reader = response.body.getReader();

    let nextStartTime = audioContext.currentTime + 0.05;
    let leftoverByte: number | null = null;
    let lastSource: AudioBufferSourceNode | null = null;

    const scheduledSources: AudioBufferSourceNode[] = [];

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;
      if (!value || value.length === 0) continue;

      let bytes: Uint8Array;

      if (leftoverByte !== null) {
        bytes = new Uint8Array(value.length + 1);
        bytes[0] = leftoverByte;
        bytes.set(value, 1);
        leftoverByte = null;
      } else {
        bytes = value;
      }

      if (bytes.length % 2 !== 0) {
        leftoverByte = bytes[bytes.length - 1];
        bytes = bytes.subarray(0, bytes.length - 1);
      }

      if (bytes.length === 0) continue;

      const sampleCount = bytes.length / 2;

      const audioBuffer = audioContext.createBuffer(1, sampleCount, 24000);

      const channel = audioBuffer.getChannelData(0);

      const view = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength,
      );

      for (let i = 0; i < sampleCount; i++) {
        channel[i] = view.getInt16(i * 2, true) / 32768;
      }

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);

      const startAt = Math.max(nextStartTime, audioContext.currentTime + 0.01);

      source.start(startAt);

      nextStartTime = startAt + audioBuffer.duration;

      scheduledSources.push(source);
      lastSource = source;
    }

    if (!lastSource) {
      throw new Error("The speech service returned no audio.");
    }

    await new Promise<void>((resolve) => {
      lastSource!.onended = () => resolve();

      // Handle the case where the last chunk has already finished.
      if (audioContext.currentTime >= nextStartTime) {
        resolve();
      }
    });
  } finally {
    await audioContext.close();
  }
}

export interface TranscriptionResponse {
  message: string;
  transcription: string;
  language_code: string | null;
  language_probability: number | null;
}

export async function transcribeAudio(
  audioBlob: Blob,
): Promise<TranscriptionResponse> {
  const token = await getAccessToken();

  if (!token) {
    throw new Error("Please log in again.");
  }

  const extension = audioBlob.type.includes("mp4") ? "mp4" : "webm";

  const formData = new FormData();

  formData.append("file", audioBlob, `recording.${extension}`);

  const response = await fetch(`${API_URL}/voice/transcribe`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Transcription failed.");
  }

  return data;
}
