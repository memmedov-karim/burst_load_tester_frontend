import { apiFetch, getBaseUrl } from "./client";
import type { CreateTestResponse, ExecuteRequest, ExecuteResponse, JobResponse, TestRequest } from "./types";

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
