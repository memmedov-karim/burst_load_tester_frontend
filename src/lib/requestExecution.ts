import type { ExecuteRequest, KeyValue } from "@/api/types";
import type { BuilderRequestConfig } from "@/state/requestStore";
import { resolveTemplateString } from "@/lib/variables";

export type ResolveFn = (key: string) => string | undefined;

export type RequestContext = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

export const parseSubprotocols = (raw: string) =>
  raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const stripQuery = (rawUrl: string) => {
  const [base] = rawUrl.split("?", 1);
  return base ?? rawUrl;
};

export const getEffectiveProtocol = (url: string, manual: "http" | "sse" | "websocket") => {
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("ws://") || trimmed.startsWith("wss://")) {
    return "websocket" as const;
  }
  return manual;
};

const resolveRows = (rows: KeyValue[], resolver: ResolveFn) =>
  rows.map((row) => ({
    key: resolveTemplateString(row.key ?? "", resolver),
    value: resolveTemplateString(row.value ?? "", resolver),
  }));

const variableRe = /{{\s*([a-zA-Z0-9_.:+-]+)\s*}}/g;
const tokenRe = /__VAR__([a-zA-Z0-9_.:+-]+)__/g;

const isInsideQuotes = (value: string, index: number) => {
  let count = 0;
  for (let i = 0; i < index; i += 1) {
    if (value[i] === "\\" && i + 1 < index) {
      i += 1;
      continue;
    }
    if (value[i] === "\"") count += 1;
  }
  return count % 2 === 1;
};

const parseEnvValue = (raw: string | undefined): unknown => {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return JSON.parse(trimmed);
  } catch {
    return raw;
  }
};

const resolveJsonTemplate = (raw: string, resolver: ResolveFn): string => {
  if (!raw) return raw;
  const withTokens = raw.replace(variableRe, (match, name, offset) => {
    if (isInsideQuotes(raw, Number(offset))) {
      return `__VAR__${name}__`;
    }
    return `"__VAR__${name}__"`;
  });

  try {
    const parsed = JSON.parse(withTokens);
    const replaceTokens = (value: unknown): unknown => {
      if (Array.isArray(value)) {
        return value.map(replaceTokens);
      }
      if (value && typeof value === "object") {
        const next: Record<string, unknown> = {};
        Object.entries(value).forEach(([key, val]) => {
          const nextKey =
            typeof key === "string"
              ? key.replace(tokenRe, (_match, name) => {
                  const resolved = resolver(name);
                  return resolved === undefined ? `{{${name}}}` : String(resolved);
                })
              : key;
          next[nextKey] = replaceTokens(val);
        });
        return next;
      }
      if (typeof value === "string") {
        const matches = value.match(tokenRe);
        if (matches && matches.length === 1 && value === matches[0]) {
          const name = matches[0].slice("__VAR__".length, -2);
          const resolved = resolver(name);
          if (resolved === undefined) return `{{${name}}}`;
          return parseEnvValue(resolved);
        }
        return value.replace(tokenRe, (_match, name) => {
          const resolved = resolver(name);
          return resolved === undefined ? `{{${name}}}` : String(resolved);
        });
      }
      return value;
    };
    const resolved = replaceTokens(parsed);
    return JSON.stringify(resolved);
  } catch {
    return resolveTemplateString(raw, resolver);
  }
};

export const resolveRequestConfig = (config: BuilderRequestConfig, resolver: ResolveFn): BuilderRequestConfig => {
  const resolvedUrl = resolveTemplateString(config.url ?? "", resolver);
  const resolvedHeaders = resolveRows(config.headers ?? [], resolver);
  const resolvedQuery = resolveRows(config.queryParams ?? [], resolver);
  const bodyRaw = config.body?.raw ?? "";
  const resolvedBodyRaw =
    config.body?.type === "json" ? resolveJsonTemplate(bodyRaw, resolver) : resolveTemplateString(bodyRaw, resolver);
  return {
    ...config,
    url: resolvedUrl,
    headers: resolvedHeaders,
    queryParams: resolvedQuery,
    body:
      config.body?.type === "json"
        ? { type: "json", raw: resolvedBodyRaw }
        : config.body?.type === "raw"
          ? { type: "raw", raw: resolvedBodyRaw }
          : { type: "none", raw: "" },
  };
};

export const buildExecutePayload = (config: BuilderRequestConfig, resolver: ResolveFn): ExecuteRequest => {
  const resolved = resolveRequestConfig(config, resolver);
  const url = resolved.url.trim();
  const payloadUrl = stripQuery(url);
  const effectiveProtocol = getEffectiveProtocol(url, resolved.settings.protocol);
  return {
    url: payloadUrl,
    method: resolved.method,
    headers: resolved.headers.filter((row) => row.key.trim()),
    queryParams: resolved.queryParams.filter((row) => row.key.trim()),
    body:
      resolved.body.type === "json"
        ? { type: "json", raw: resolved.body.raw ?? "" }
        : resolved.body,
    dataset: resolved.dataset?.length ? resolved.dataset : undefined,
    protocol: effectiveProtocol,
    sseSettings: {
      maxDurationSec: resolved.settings.sseMaxDurationSec,
      autoReconnect: resolved.settings.sseAutoReconnect,
    },
    websocketSettings: {
      subprotocols: parseSubprotocols(resolved.settings.wsSubprotocols),
      initialMessage: resolved.settings.wsInitialMessage.trim(),
    },
    timeouts: {
      requestTimeoutMs: resolved.settings.requestTimeoutMs,
      connectTimeoutMs: resolved.settings.connectTimeoutMs,
    },
    responseCapture: {
      maxBodyBytes: resolved.settings.maxBodyBytes,
      storeHeaders: resolved.settings.storeHeaders,
    },
  };
};

export const buildRequestContext = (config: BuilderRequestConfig, resolver?: ResolveFn): RequestContext => {
  const useResolver = resolver ?? (() => undefined);
  const headers = (config.headers ?? []).reduce<Record<string, string>>((acc, row) => {
    const key = resolveTemplateString(row.key ?? "", useResolver);
    if (!key) return acc;
    acc[key] = resolveTemplateString(row.value ?? "", useResolver);
    return acc;
  }, {});
  return {
    url: resolveTemplateString(config.url ?? "", useResolver),
    method: config.method,
    headers,
    body: config.body?.raw ?? "",
  };
};
