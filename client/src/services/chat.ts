
const API_URL = import.meta.env.VITE_API_URL;

export interface PublicChatResponse {
  agent_name: string;
  answer: string;
  ticket_available: boolean;
  ticket_url: string | null;
}

export interface PublicAgentConfig {
  public_id: string;
  name: string;
  description: string;
  chat_enabled: boolean;
  voice_enabled: boolean;
}

// Fetch public agent configuration
export async function getPublicAgent(
  publicId: string,
): Promise<PublicAgentConfig> {
  const response = await fetch(
    `${API_URL}/public/agent/${encodeURIComponent(publicId)}`,
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Unable to load this agent.");
  }

  return data;
}

// Send a text message
export async function sendPublicMessage(
  publicId: string,
  question: string,
): Promise<PublicChatResponse> {
  const response = await fetch(
    `${API_URL}/public/chat/${encodeURIComponent(publicId)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || "Unable to get a response from this agent.",
    );
  }

  return data;
}

// Transcribe public visitor audio
export async function transcribePublicAudio(
  publicId: string,
  audioBlob: Blob,
): Promise<string> {
  const extension = audioBlob.type.includes("mp4") ? "mp4" : "webm";

  const formData = new FormData();
  formData.append("file", audioBlob, `recording.${extension}`);

  const response = await fetch(
    `${API_URL}/public/voice/${encodeURIComponent(publicId)}/transcribe`,
    {
      method: "POST",
      body: formData,
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Audio transcription failed.");
  }

  return data.transcription;
}

// Generate speech for a public agent response
export async function speakPublicText(
  publicId: string,
  text: string,
): Promise<Blob> {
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
    let message = "Unable to generate speech.";

    try {
      const data = await response.json();
      message = data.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  return response.blob();
}
