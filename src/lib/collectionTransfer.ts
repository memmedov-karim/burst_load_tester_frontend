import { isDesktop, saveJsonFile } from "@/lib/desktop";
import type { CollectionNode } from "@/state/collectionsStore";
import type { BuilderRequestConfig, BuilderSettings } from "@/state/requestStore";
import type { KeyValue, RequestBody } from "@/api/types";

export const EXPORT_VERSION = "1.0";

export type ExportKind = "collection" | "folder" | "request";

export type CollectionExportPayload = {
  type: "collection";
  version: string;
  exportedAt: string;
  collection: CollectionNode;
};

export type FolderExportPayload = {
  type: "folder";
  version: string;
  exportedAt: string;
  folder: CollectionNode;
};

export type RequestExportPayload = {
  type: "request";
  version: string;
  exportedAt: string;
  request: CollectionNode;
};

export type ExportPayload = CollectionExportPayload | FolderExportPayload | RequestExportPayload;

export type ExportSummary = {
  type: ExportKind;
  name: string;
  folders: number;
  requests: number;
};

const cloneNode = (node: CollectionNode): CollectionNode => JSON.parse(JSON.stringify(node)) as CollectionNode;
const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());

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

const slugify = (value: string) => {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return "untitled";
  return trimmed.replace(/[^a-z0-9]+/gi, "-").replace(/(^-|-$)+/g, "");
};

const countNodes = (node: CollectionNode, includeSelf = true): { folders: number; requests: number } => {
  if (node.type === "request") {
    return { folders: 0, requests: 1 };
  }
  let folders = includeSelf ? 1 : 0;
  let requests = 0;
  (node.children ?? []).forEach((child) => {
    const counts = countNodes(child);
    folders += counts.folders;
    requests += counts.requests;
  });
  return { folders, requests };
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPostmanCollection = (value: unknown): value is PostmanCollection => {
  if (!isObject(value)) return false;
  const info = value.info;
  if (!isObject(info)) return false;
  const schema = typeof info.schema === "string" ? info.schema : "";
  if (!schema.includes("postman.com/json/collection")) return false;
  if ("item" in value && value.item !== undefined && !Array.isArray(value.item)) return false;
  return true;
};

const validateNode = (node: unknown, expectedType?: "folder" | "request"): string | null => {
  if (!isObject(node)) return "Invalid node format.";
  if (typeof node.name !== "string") return "Node name is required.";
  if (node.type !== "folder" && node.type !== "request") return "Node type must be folder or request.";
  if (expectedType && node.type !== expectedType) return `Expected ${expectedType} export.`;
  if (node.type === "request") {
    if (!isObject(node.requestConfig)) return "Request export missing requestConfig.";
  }
  if (node.type === "folder" && node.children && !Array.isArray(node.children)) {
    return "Folder children must be an array.";
  }
  if (node.type === "folder" && Array.isArray(node.children)) {
    for (const child of node.children) {
      const error = validateNode(child);
      if (error) return error;
    }
  }
  return null;
};

export const buildExportPayload = (kind: ExportKind, node: CollectionNode): ExportPayload => {
  const exportedAt = new Date().toISOString();
  const payloadNode = cloneNode(node);
  switch (kind) {
    case "collection":
      return { type: "collection", version: EXPORT_VERSION, exportedAt, collection: payloadNode };
    case "folder":
      return { type: "folder", version: EXPORT_VERSION, exportedAt, folder: payloadNode };
    case "request":
    default:
      return { type: "request", version: EXPORT_VERSION, exportedAt, request: payloadNode };
  }
};

export const getExportFileName = (kind: ExportKind, name: string) =>
  `${kind === "collection" ? "folders" : kind}-${slugify(name)}.json`;

export const downloadExport = async (payload: ExportPayload, fileName: string) => {
  const content = JSON.stringify(payload, null, 2);
  if (isDesktop()) {
    const result = await saveJsonFile({ defaultPath: fileName, content });
    if (result?.canceled) return;
    return;
  }
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

export const parseExportPayload = (content: string): { payload?: ExportPayload; error?: string } => {
  try {
    const parsed = JSON.parse(content);
    if (isPostmanCollection(parsed)) {
      const converted = convertPostmanCollection(parsed);
      if (converted.error) return { error: "Invalid Postman collection file." };
      return { payload: converted.payload };
    }
    return validateExportPayload(parsed);
  } catch {
    return { error: "Invalid JSON file." };
  }
};

export const validateExportPayload = (value: unknown): { payload?: ExportPayload; error?: string } => {
  if (isPostmanCollection(value)) {
    const converted = convertPostmanCollection(value);
    if (converted.error) return { error: "Invalid Postman collection file." };
    return { payload: converted.payload };
  }
  if (!isObject(value)) return { error: "Invalid export format." };
  if (typeof value.type !== "string") return { error: "Export type is missing." };
  if (typeof value.version !== "string") return { error: "Export version is missing." };
  if (typeof value.exportedAt !== "string") return { error: "Export timestamp is missing." };

  switch (value.type) {
    case "collection": {
      const error = validateNode(value.collection, "folder");
      if (error) return { error };
      return { payload: value as CollectionExportPayload };
    }
    case "folder": {
      const error = validateNode(value.folder, "folder");
      if (error) return { error };
      return { payload: value as FolderExportPayload };
    }
    case "request": {
      const error = validateNode(value.request, "request");
      if (error) return { error };
      return { payload: value as RequestExportPayload };
    }
    default:
      return { error: "Unsupported export type." };
  }
};

type PostmanKeyValue = { key?: string; value?: string; disabled?: boolean };

type PostmanItem = {
  name?: string;
  item?: PostmanItem[];
  request?: {
    method?: string;
    header?: PostmanKeyValue[];
    url?:
      | string
      | {
          raw?: string;
          protocol?: string;
          host?: string[] | string;
          port?: string | number;
          path?: string[] | string;
          query?: PostmanKeyValue[];
        };
    body?: {
      mode?: string;
      raw?: string;
      urlencoded?: PostmanKeyValue[];
      formdata?: PostmanKeyValue[];
    };
  };
};

type PostmanCollection = {
  info?: { name?: string; schema?: string };
  item?: PostmanItem[];
};

type PostmanRequest = NonNullable<PostmanItem["request"]>;
type PostmanUrl = PostmanRequest["url"];
type PostmanBody = PostmanRequest["body"];

const isJson = (value: string): boolean => {
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null;
  } catch {
    return false;
  }
};

const extractQueryParams = (url: string): KeyValue[] => {
  try {
    const parsed = new URL(url);
    const params = Array.from(parsed.searchParams.entries()).map(([key, value]) => ({ key, value }));
    return params.length ? params : [{ key: "", value: "" }];
  } catch {
    return [{ key: "", value: "" }];
  }
};

const convertPostmanCollection = (
  value: PostmanCollection
): { payload?: ExportPayload; error?: string } => {
  if (!value.info || !value.item || !Array.isArray(value.item)) {
    return { error: "Invalid Postman collection file." };
  }
  const name = typeof value.info.name === "string" && value.info.name.trim() ? value.info.name.trim() : "Postman Import";
  const children = value.item
    .map((item) => convertPostmanItem(item))
    .filter((node): node is CollectionNode => Boolean(node));
  const folderNode: CollectionNode = {
    id: createId(),
    name,
    type: "folder",
    children,
  };
  const payload: FolderExportPayload = {
    type: "folder",
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    folder: folderNode,
  };
  return { payload };
};

const convertPostmanItem = (item: PostmanItem): CollectionNode | null => {
  if (item.item && Array.isArray(item.item)) {
    const children = item.item
      .map((child) => convertPostmanItem(child))
      .filter((node): node is CollectionNode => Boolean(node));
    return {
      id: createId(),
      name: item.name?.trim() || "Folder",
      type: "folder",
      children,
    };
  }

  if (item.request) {
    const requestConfig = buildRequestConfigFromPostman(item.request);
    return {
      id: createId(),
      name: item.name?.trim() || requestConfig.method,
      type: "request",
      requestConfig,
    };
  }

  return null;
};

const buildRequestConfigFromPostman = (request: PostmanItem["request"]): BuilderRequestConfig => {
  const method = request?.method?.toUpperCase() || "GET";
  const headers = (request?.header ?? [])
    .filter((h) => !h.disabled && h.key)
    .map((h) => ({ key: h.key ?? "", value: h.value ?? "" }));

  const { url, queryParams } = parsePostmanUrl(request?.url);
  const body = parsePostmanBody(request?.body);

  return {
    method,
    url,
    headers,
    queryParams,
    body,
    settings: { ...defaultSettings },
    dataset: [],
    preRequestScript: "",
    testScript: "",
  };
};

const parsePostmanUrl = (url?: PostmanUrl): { url: string; queryParams: KeyValue[] } => {
  if (typeof url === "string") {
    return { url, queryParams: extractQueryParams(url) };
  }
  if (!url || typeof url !== "object") {
    return { url: "", queryParams: [] };
  }

  if (url.raw) {
    const queryParams = (url.query ?? [])
      .filter((q: PostmanKeyValue) => !q.disabled && q.key)
      .map((q: PostmanKeyValue) => ({ key: q.key ?? "", value: q.value ?? "" }));
    return { url: url.raw, queryParams: queryParams.length ? queryParams : extractQueryParams(url.raw) };
  }

  const protocol = url.protocol || "https";
  const host = Array.isArray(url.host) ? url.host.join(".") : url.host || "";
  const port = url.port ? `:${url.port}` : "";
  const path = Array.isArray(url.path) ? url.path.join("/") : url.path || "";
  const base = host ? `${protocol}://${host}${port}${path ? `/${path}` : ""}` : "";
  const queryParams = (url.query ?? [])
    .filter((q: PostmanKeyValue) => !q.disabled && q.key)
    .map((q: PostmanKeyValue) => ({ key: q.key ?? "", value: q.value ?? "" }));

  return { url: base, queryParams };
};

const parsePostmanBody = (body?: PostmanBody): RequestBody => {
  if (!body || !body.mode) return { type: "none" };
  if (body.mode === "raw") {
    const raw = body.raw ?? "";
    if (!raw.trim()) return { type: "raw", raw: "" };
    if (isJson(raw)) {
      try {
        return { type: "json", raw: JSON.stringify(JSON.parse(raw), null, 2) };
      } catch {
        return { type: "raw", raw };
      }
    }
    return { type: "raw", raw };
  }
  if (body.mode === "urlencoded") {
    const pairs = (body.urlencoded ?? [])
      .filter((row: PostmanKeyValue) => !row.disabled && row.key)
      .map((row: PostmanKeyValue) => `${row.key}=${row.value ?? ""}`)
      .join("&");
    return pairs ? { type: "raw", raw: pairs } : { type: "none" };
  }
  if (body.mode === "formdata") {
    const pairs = (body.formdata ?? [])
      .filter((row: PostmanKeyValue) => !row.disabled && row.key)
      .map((row: PostmanKeyValue) => `${row.key}=${row.value ?? ""}`)
      .join("&");
    return pairs ? { type: "raw", raw: pairs } : { type: "none" };
  }
  return { type: "none" };
};

export const summarizeExportPayload = (payload: ExportPayload): ExportSummary => {
  const node =
    payload.type === "collection"
      ? payload.collection
      : payload.type === "folder"
        ? payload.folder
        : payload.request;
  const counts = countNodes(node, payload.type !== "collection");
  return {
    type: payload.type,
    name: node.name,
    folders: counts.folders,
    requests: counts.requests,
  };
};
