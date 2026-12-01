
import { getAccessToken } from "./auth";

const API_URL = import.meta.env.VITE_API_URL;

export interface TranscriptionResponse {
  message: string;
  transcription: string;
  language_code: string | null;
  language_probability: number | null;
}

export async function transcribeAudio(
  audioBlob: Blob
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
