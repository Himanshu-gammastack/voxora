
const API_URL = import.meta.env.VITE_API_URL;

export interface PublicChatResponse {
  agent_name: string;
  answer: string;
  ticket_available: boolean;
  ticket_url: string | null;
}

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
