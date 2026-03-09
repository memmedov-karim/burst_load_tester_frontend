export type EnvApi = {
  get: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  unset: (key: string) => void;
};

export type RequestApi = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

export type ResponseApi = {
  status: number;
  headers: Record<string, string>;
  json: () => unknown;
  text: () => string;
};

export type ScriptLogEntry = {
  type: "log" | "warn" | "error";
  timestamp: number;
  message: string;
  data: unknown[];
};

export type ScriptLogHandler = (entry: ScriptLogEntry) => void;

type ScriptContext = {
  env: EnvApi;
  request: RequestApi;
  response?: ResponseApi;
};

const buildSandboxSource = (code: string) =>
  [
    '"use strict";',
    "const window = undefined;",
    "const document = undefined;",
    "const globalThis = undefined;",
    "const process = undefined;",
    "const require = undefined;",
    "const fetch = undefined;",
    "const XMLHttpRequest = undefined;",
    code,
  ].join("\n");

const formatLogValue = (value: unknown): string => {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const makeConsole = (onLog?: ScriptLogHandler) => {
  const emit = (type: ScriptLogEntry["type"], args: unknown[]) => {
    if (!onLog) return;
    const message = args.length ? formatLogValue(args[0]) : "";
    const data = args.length > 1 ? args.slice(1) : [];
    onLog({ type, timestamp: Date.now(), message, data });
  };
  return {
    log: (...args: unknown[]) => emit("log", args),
    warn: (...args: unknown[]) => emit("warn", args),
    error: (...args: unknown[]) => emit("error", args),
  };
};

export function runUserScript(
  code: string,
  context: ScriptContext,
  options?: { onLog?: ScriptLogHandler }
): { error?: string } {
  if (!code || !code.trim()) return {};
  try {
    const response =
      context.response ??
      ({
        status: 0,
        headers: {},
        json: () => {
          throw new Error("response is not available in pre-request script");
        },
        text: () => {
          throw new Error("response is not available in pre-request script");
        },
      } as ResponseApi);
    const sandboxConsole = makeConsole(options?.onLog);
    const fn = new Function("env", "request", "response", "console", buildSandboxSource(code));
    fn(context.env, context.request, response, sandboxConsole);
    return {};
  } catch (err) {
    const message = err instanceof Error ? err.message : "Script error";
    if (options?.onLog) {
      options.onLog({ type: "error", timestamp: Date.now(), message, data: [] });
    }
    return { error: message };
  }
}
