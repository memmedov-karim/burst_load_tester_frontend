export type KeyValue = { key: string; value: string };

export type RequestBody = {
  type: "none" | "raw" | "json";
  raw?: string;
  json?: unknown;
};

export type SSESettings = {
  maxDurationSec?: number;
  autoReconnect?: boolean;
};

export type WebSocketSettings = {
  subprotocols?: string[];
  initialMessage?: string;
};

export type LoadProfile = {
  type: "fixed" | "ramp" | "spike";
  rampStartUsers?: number;
  rampEndUsers?: number;
  rampDurationMs?: number;
  spikeBaseUsers?: number;
  spikeUsers?: number;
  spikeDelayMs?: number;
};

export type TestRequest = {
  url: string;
  method: string;
  headers: KeyValue[];
  queryParams: KeyValue[];
  body: RequestBody;
  dataset?: Array<Record<string, any>>;
  virtualUsers: number;
  loadProfile?: LoadProfile;
  protocol?: "http" | "sse" | "websocket";
  sseSettings?: SSESettings;
  websocketSettings?: WebSocketSettings;
  timeouts: { requestTimeoutMs: number; connectTimeoutMs: number };
  responseCapture: { maxBodyBytes: number; storeHeaders: boolean };
};

export type ExecuteRequest = {
  url: string;
  method: string;
  headers: KeyValue[];
  queryParams: KeyValue[];
  body: RequestBody;
  dataset?: Array<Record<string, any>>;
  protocol?: "http" | "sse" | "websocket";
  sseSettings?: SSESettings;
  websocketSettings?: WebSocketSettings;
  timeouts: { requestTimeoutMs: number; connectTimeoutMs: number };
  responseCapture: { maxBodyBytes: number; storeHeaders: boolean };
};

export type ExecuteResponse = {
  status: number;
  durationMs: number;
  headers?: Record<string, string>;
  body?: string;
  size: number;
  error?: string;
};

export type TestStatus = "running" | "completed" | "failed";

export type StatusEvent = {
  jobId: string;
  state: TestStatus;
  startedAt?: string;
  completedAt?: string;
};

export type ProgressEvent = {
  done: number;
  total: number;
  success: number;
  fail: number;
};

export type ResultRow = {
  index: number;
  datasetIndex?: number;
  datasetRow?: Record<string, any>;
  startedAt: string;
  durationMs: number;
  statusCode: number;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
  error?: string;
  messagesReceived?: number;
  messagesSent?: number;
  latencyMs?: number;
  connectionDurationMs?: number;
};

export type Summary = {
  total: number;
  success: number;
  fail: number;
  fastestMs: number;
  slowestMs: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  statusCodes: Record<string, number>;
  connectionsOpened?: number;
  connectionsFailed?: number;
  messagesReceived?: number;
  messagesSent?: number;
  avgLatencyMs?: number;
  connectionDuration?: number;
};

export type JobResponse = {
  jobId: string;
  state: TestStatus;
  request: TestRequest;
  summary: Summary;
  results: ResultRow[];
};

export type RealtimeEvent = {
  timestamp: string;
  protocol: string;
  event?: string;
  direction?: "incoming" | "outgoing";
  data?: string;
  error?: string;
};

export type RealtimeStatus = {
  state: "connecting" | "open" | "closed" | "error";
  error?: string;
};

export type RealtimeSessionResponse = {
  sessionId: string;
  status: string;
};

export type CreateTestResponse = {
  jobId: string;
  status: string;
};
