
import { getAccessToken } from "./auth";

const API_URL = import.meta.env.VITE_API_URL;

export interface AgentDocument {
  id: string;
  agent_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  processing_status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
}

async function documentRequest(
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
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Document request failed.");
  }

  return data;
}

export async function getAgentDocuments(
  agentId: string
): Promise<AgentDocument[]> {
  const data = await documentRequest(
    `/documents/agent/${agentId}`
  );

  return data.documents;
}

export async function uploadDocument(
  agentId: string,
  file: File
): Promise<AgentDocument> {
  const formData = new FormData();

  formData.append("agent_id", agentId);
  formData.append("file", file);

  const data = await documentRequest("/documents/upload", {
    method: "POST",
    body: formData,
  });

  return data.document;
}

export async function processDocument(
  documentId: string
) {
  return documentRequest(
    `/documents/${documentId}/process`,
    { method: "POST" }
  );
}
