import type { KeyValue, RequestBody } from "@/api/types";

export type ParsedCurl = {
  method: string;
  url: string;
  headers: KeyValue[];
  queryParams: KeyValue[];
  body: RequestBody;
};

const dataFlags = new Set(["-d", "--data", "--data-raw", "--data-binary", "--data-ascii"]);

export function parseCurlCommand(input: string): ParsedCurl {
  const tokens = tokenize(input);
  let method = "";
  let url = "";
  const headers: KeyValue[] = [];
  const dataParts: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === "curl") continue;

    if (token === "-X" || token === "--request") {
      method = tokens[i + 1] || method;
      i += 1;
      continue;
    }

    if (token === "-H" || token === "--header") {
      const header = tokens[i + 1] || "";
      const [key, ...rest] = header.split(":");
      if (key.trim()) {
        headers.push({ key: key.trim(), value: rest.join(":").trim() });
      }
      i += 1;
      continue;
    }

    if (token === "--url") {
      url = tokens[i + 1] || url;
      i += 1;
      continue;
    }

    if (token === "--location" || token === "-L" || token === "--location-trusted") {
      const next = tokens[i + 1];
      if (next && next.startsWith("http")) {
        url = next;
        i += 1;
      }
      continue;
    }

    if (dataFlags.has(token)) {
      const data = tokens[i + 1] || "";
      dataParts.push(data);
      i += 1;
      continue;
    }

    if (token.startsWith("http")) {
      url = token;
      continue;
    }
  }

  if (!method) {
    method = dataParts.length > 0 ? "POST" : "GET";
  }

  const rawBody = dataParts.join("&");
  let body: RequestBody = { type: "none" };
  if (rawBody) {
    const normalized = rawBody.trim();
    if (isJson(normalized)) {
      body = { type: "json", raw: JSON.stringify(JSON.parse(normalized), null, 2) };
    } else {
      body = { type: "raw", raw: normalized };
    }
  }

  const queryParams = extractQueryParams(url);

  if (!url) {
    throw new Error("Could not find a URL in the cURL command.");
  }

  return {
    method: method.toUpperCase(),
    url,
    headers: headers.length ? headers : [{ key: "", value: "" }],
    queryParams,
    body,
  };
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];

    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (char === "\\" && quote === '"') {
        const next = input[i + 1];
        if (next) {
          current += next;
          i += 1;
        }
      } else {
        current += char;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (/\\s/.test(char)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
      continue;
    }

    if (char === "\\") {
      const next = input[i + 1];
      if (next) {
        current += next;
        i += 1;
      }
      continue;
    }

    current += char;
  }

  if (current) tokens.push(current);
  return tokens;
}

function isJson(value: string): boolean {
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null;
  } catch {
    return false;
  }
}

function extractQueryParams(url: string): KeyValue[] {
  try {
    const parsed = new URL(url);
    const params = Array.from(parsed.searchParams.entries()).map(([key, value]) => ({ key, value }));
    return params.length ? params : [{ key: "", value: "" }];
  } catch {
    return [{ key: "", value: "" }];
  }
}
