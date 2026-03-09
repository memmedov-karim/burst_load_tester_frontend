import { create } from "zustand";
import type { KeyValue, RequestBody } from "@/api/types";
import { validateTemplateJson } from "@/lib/variables";

const HISTORY_KEY = "api-tester-history";

export type BuilderSettings = {
  virtualUsers: number;
  loadProfileType: "fixed" | "ramp" | "spike";
  rampStartUsers: number;
  rampEndUsers: number;
  rampDurationMs: number;
  spikeBaseUsers: number;
  spikeUsers: number;
  spikeDelayMs: number;
  protocol: "http" | "sse" | "websocket";
  sseMaxDurationSec: number;
  sseAutoReconnect: boolean;
  wsSubprotocols: string;
  wsInitialMessage: string;
  requestTimeoutMs: number;
  connectTimeoutMs: number;
  maxBodyBytes: number;
  storeHeaders: boolean;
};

export type BuilderRequestConfig = {
  method: string;
  url: string;
  headers: KeyValue[];
  queryParams: KeyValue[];
  body: RequestBody;
  settings: BuilderSettings;
  dataset?: Array<Record<string, any>>;
  preRequestScript?: string;
  testScript?: string;
};

export type RequestHistoryItem = {
  id: string;
  name: string;
  createdAt: string;
  requestConfig: BuilderRequestConfig;
};

type RequestStore = BuilderRequestConfig & {
  jsonError: string;
  history: RequestHistoryItem[];
  sidebarOpen: boolean;
  performancePanelOpen: boolean;
  datasetName: string;
  setMethod: (method: string) => void;
  setUrl: (url: string) => void;
  setHeaders: (rows: KeyValue[]) => void;
  setQueryParams: (rows: KeyValue[]) => void;
  setBody: (body: RequestBody) => void;
  setDataset: (dataset: Array<Record<string, any>>, name?: string) => void;
  clearDataset: () => void;
  setSettings: (settings: Partial<BuilderSettings>) => void;
  setSidebarOpen: (open: boolean) => void;
  setPerformancePanelOpen: (open: boolean) => void;
  setPreRequestScript: (script: string) => void;
  setTestScript: (script: string) => void;
  applyRequestConfig: (config: BuilderRequestConfig) => void;
  saveHistory: (name?: string) => RequestHistoryItem | null;
  renameHistory: (id: string, name: string) => void;
  loadHistory: (id: string) => void;
  duplicateHistory: (id: string) => void;
  deleteHistory: (id: string) => void;
  resetRequest: () => void;
};

const defaultSettings: BuilderSettings = {
  virtualUsers: 100,
  loadProfileType: "fixed",
  rampStartUsers: 10,
  rampEndUsers: 100,
  rampDurationMs: 30_000,
  spikeBaseUsers: 10,
  spikeUsers: 200,
  spikeDelayMs: 10_000,
  protocol: "http",
  sseMaxDurationSec: 30,
  sseAutoReconnect: false,
  wsSubprotocols: "",
  wsInitialMessage: "",
  requestTimeoutMs: 10_000,
  connectTimeoutMs: 3_000,
  maxBodyBytes: 65_536,
  storeHeaders: true,
};

const defaultState: BuilderRequestConfig = {
  method: "GET",
  url: "https://httpbin.org/get",
  headers: [{ key: "", value: "" }],
  queryParams: [{ key: "", value: "" }],
  body: { type: "none", raw: "" },
  settings: defaultSettings,
  dataset: [],
  preRequestScript: "",
  testScript: "",
};

const loadHistory = (): RequestHistoryItem[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RequestHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveHistory = (items: RequestHistoryItem[]) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
};

const ensureRows = (rows: KeyValue[]) => (rows.length === 0 ? [{ key: "", value: "" }] : rows);

const splitUrlAndParams = (rawUrl: string) => {
  const [base, queryString] = rawUrl.split("?", 2);
  if (!queryString) {
    return { baseUrl: base, queryParams: null as KeyValue[] | null };
  }
  const params = Array.from(new URLSearchParams(queryString).entries()).map(([key, value]) => ({
    key,
    value,
  }));
  return {
    baseUrl: base,
    queryParams: ensureRows(params.length ? params : [{ key: "", value: "" }]),
  };
};

const normalizeConfig = (config: BuilderRequestConfig) => {
  const split = splitUrlAndParams(config.url);
  const queryParams =
    config.queryParams && config.queryParams.some((row) => row.key.trim())
      ? config.queryParams
      : split.queryParams ?? config.queryParams;
  return {
    ...config,
    url: split.baseUrl,
    queryParams: ensureRows(queryParams),
    preRequestScript: config.preRequestScript ?? "",
    testScript: config.testScript ?? "",
  };
};

const normalizeSettings = (settings?: Partial<BuilderSettings>): BuilderSettings => ({
  ...defaultSettings,
  ...(settings ?? {}),
});

const generateName = (method: string, url: string) => {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname || "/";
    const suffix = parsed.search;
    return `${method.toUpperCase()} ${path}${suffix}`;
  } catch {
    return `${method.toUpperCase()} ${url}`;
  }
};

const buildHistoryItem = (config: BuilderRequestConfig, name?: string): RequestHistoryItem => {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
  return {
    id,
    name: name?.trim() || generateName(config.method, config.url),
    createdAt: new Date().toISOString(),
    requestConfig: config,
  };
};

const normalizeBody = (body: RequestBody): { body: RequestBody; jsonError: string } => {
  if (body.type === "json") {
    const raw = body.raw ?? "";
    if (!raw.trim()) {
      return { body: { type: "json", raw: "{}" }, jsonError: "" };
    }
    try {
      const parsed = JSON.parse(raw);
      const pretty = JSON.stringify(parsed, null, 2);
      return { body: { type: "json", raw: pretty }, jsonError: "" };
    } catch {
      if (validateTemplateJson(raw)) {
        return { body: { type: "json", raw }, jsonError: "" };
      }
      return { body: { type: "json", raw }, jsonError: "JSON body is invalid" };
    }
  }
  return { body: { type: body.type, raw: body.raw ?? "" }, jsonError: "" };
};

export const useRequestStore = create<RequestStore>((set, get) => ({
  ...defaultState,
  jsonError: "",
  history: loadHistory(),
  sidebarOpen: true,
  performancePanelOpen: true,
  datasetName: "",
  setMethod: (method) => set({ method }),
  setUrl: (url) => {
    const split = splitUrlAndParams(url);
    set({ url: split.baseUrl, queryParams: split.queryParams ?? get().queryParams });
  },
  setHeaders: (rows) => set({ headers: ensureRows(rows) }),
  setQueryParams: (rows) => {
    const nextRows = ensureRows(rows);
    set({ queryParams: nextRows });
  },
  setBody: (body) => {
    const normalized = normalizeBody(body);
    set({ body: normalized.body, jsonError: normalized.jsonError });
  },
  setDataset: (dataset, name) => set({ dataset, datasetName: name ?? "" }),
  clearDataset: () => set({ dataset: [], datasetName: "" }),
  setSettings: (settings) => set({ settings: { ...get().settings, ...settings } }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setPerformancePanelOpen: (open) => set({ performancePanelOpen: open }),
  setPreRequestScript: (script) => set({ preRequestScript: script }),
  setTestScript: (script) => set({ testScript: script }),
  applyRequestConfig: (config) => {
    const normalizedConfig = normalizeConfig(config);
    const normalized = normalizeBody(normalizedConfig.body);
    set({
      method: normalizedConfig.method,
      url: normalizedConfig.url,
      headers: ensureRows(normalizedConfig.headers),
      queryParams: ensureRows(normalizedConfig.queryParams),
      body: normalized.body,
      settings: normalizeSettings(normalizedConfig.settings),
      dataset: normalizedConfig.dataset ?? [],
      preRequestScript: normalizedConfig.preRequestScript ?? "",
      testScript: normalizedConfig.testScript ?? "",
      jsonError: normalized.jsonError,
    });
  },
  saveHistory: (name) => {
    const config: BuilderRequestConfig = {
      method: get().method,
      url: get().url,
      headers: get().headers,
      queryParams: get().queryParams,
      body: get().body,
      settings: get().settings,
      dataset: get().dataset,
      preRequestScript: get().preRequestScript ?? "",
      testScript: get().testScript ?? "",
    };
    const item = buildHistoryItem(config, name);
    const history = [item, ...get().history].slice(0, 30);
    set({ history });
    saveHistory(history);
    return item;
  },
  renameHistory: (id, name) => {
    const history = get().history.map((item) => (item.id === id ? { ...item, name } : item));
    set({ history });
    saveHistory(history);
  },
  loadHistory: (id) => {
    const item = get().history.find((entry) => entry.id === id);
    if (!item) return;
    set({
      method: item.requestConfig.method,
      url: item.requestConfig.url,
      headers: ensureRows(item.requestConfig.headers),
      queryParams: ensureRows(item.requestConfig.queryParams),
      body: item.requestConfig.body,
      settings: normalizeSettings(item.requestConfig.settings),
      preRequestScript: item.requestConfig.preRequestScript ?? "",
      testScript: item.requestConfig.testScript ?? "",
      jsonError: "",
    });
  },
  duplicateHistory: (id) => {
    const item = get().history.find((entry) => entry.id === id);
    if (!item) return;
    const duplicated = buildHistoryItem(item.requestConfig);
    const history = [duplicated, ...get().history].slice(0, 30);
    set({ history });
    saveHistory(history);
  },
  deleteHistory: (id) => {
    const history = get().history.filter((entry) => entry.id !== id);
    set({ history });
    saveHistory(history);
  },
  resetRequest: () =>
    set({
      ...defaultState,
      settings: defaultSettings,
      dataset: [],
      datasetName: "",
      jsonError: "",
    }),
}));
