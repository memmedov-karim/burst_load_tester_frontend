import { apiFetch, getBaseUrl } from "./client";
import type {
  CreateTestResponse,
  ExecuteRequest,
  ExecuteResponse,
  JobResponse,
  RealtimeSessionResponse,
  TestRequest,
} from "./types";

export function createTest(payload: TestRequest) {
  return apiFetch<CreateTestResponse>("/api/tests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getTest(jobId: string) {
  return apiFetch<JobResponse>(`/api/tests/${jobId}`);
}

export function deleteTest(jobId: string) {
  return apiFetch<void>(`/api/tests/${jobId}`, { method: "DELETE" });
}

export function getStreamUrl(jobId: string) {
  const base = getBaseUrl();
  return `${base}/api/tests/${jobId}/stream`;
}

export function executeRequest(payload: ExecuteRequest) {
  return apiFetch<ExecuteResponse>("/api/request/execute", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function startRealtimeSession(payload: ExecuteRequest) {
  return apiFetch<RealtimeSessionResponse>("/api/realtime", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getRealtimeStreamUrl(sessionId: string) {
  const base = getBaseUrl();
  return `${base}/api/realtime/${sessionId}/stream`;
}

export function sendRealtimeMessage(sessionId: string, message: string) {
  return apiFetch<{ status: string }>(`/api/realtime/${sessionId}/send`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}
