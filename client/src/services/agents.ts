
import { getAccessToken } from "./auth";

const API_URL = import.meta.env.VITE_API_URL;

export interface Agent {
  id: string;
  public_id: string;
  name: string;
  description: string;
  system_prompt: string;
  chat_enabled: boolean;
  voice_enabled: boolean;
  status: "draft" | "published";
  created_at: string;
}

async function authorizedFetch(
  endpoint: string,
  options: RequestInit = {}
) {
  const token = await getAccessToken();

  if (!token) {
    throw new Error("Please log in again.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "API request failed");
  }

  return data;
}

export async function getAgents(): Promise<Agent[]> {
  const data = await authorizedFetch("/agents/");
  return data.agents;
}

export async function createAgent(agent: {
  name: string;
  description: string;
  system_prompt: string;
  chat_enabled: boolean;
  voice_enabled: boolean;
}): Promise<Agent> {
  const data = await authorizedFetch("/agents/", {
    method: "POST",
    body: JSON.stringify(agent),
  });

  return data.agent;
}

export async function publishAgent(agentId: string): Promise<Agent> {
  const data = await authorizedFetch(
    `/agents/${agentId}/publish`,
    { method: "PATCH" }
  );

  return data.agent;
}

export async function unpublishAgent(agentId: string): Promise<Agent> {
  const data = await authorizedFetch(
    `/agents/${agentId}/unpublish`,
    { method: "PATCH" }
  );

  return data.agent;
}