const variableRe = /{{\s*([a-zA-Z0-9_.:+-]+)\s*}}/g;

export const RANDOM_SUGGESTIONS = [
	"random.uuid",
	"random.email",
	"random.int",
	"random.string",
	"random.name",
];
export const COUNTER_SUGGESTIONS = ["counter", "counter+1", "counter+10", "counter:100"];

export type SuggestionContext = { start: number; suggestions: string[] };

export function extractVariables(value: string): string[] {
  if (!value) return [];
  const vars = new Set<string>();
  let match: RegExpExecArray | null = null;
  variableRe.lastIndex = 0;
  while ((match = variableRe.exec(value)) !== null) {
    if (match[1]) {
      vars.add(match[1]);
    }
  }
  return Array.from(vars);
}

export function extractVariablesFromRequest(
  url: string,
  headers: { key: string; value: string }[],
  queryParams: { key: string; value: string }[],
  bodyRaw: string
): string[] {
  const vars = new Set<string>();
  extractVariables(url).forEach((v) => vars.add(v));
  headers.forEach((h) => {
    extractVariables(h.key).forEach((v) => vars.add(v));
    extractVariables(h.value).forEach((v) => vars.add(v));
  });
  queryParams.forEach((p) => {
    extractVariables(p.key).forEach((v) => vars.add(v));
    extractVariables(p.value).forEach((v) => vars.add(v));
  });
  extractVariables(bodyRaw).forEach((v) => vars.add(v));
  return Array.from(vars);
}

export function validateTemplateJson(raw: string): boolean {
  if (!raw.trim()) return true;
  variableRe.lastIndex = 0;
  const sanitized = raw.replace(variableRe, "0");
  try {
    JSON.parse(sanitized);
    return true;
  } catch {
    return false;
  }
}

export function containsTemplateVariables(raw: string): boolean {
	variableRe.lastIndex = 0;
	return variableRe.test(raw);
}

export function isBuiltInVariable(name: string): boolean {
	if (name.startsWith("random.")) return true;
	if (name === "counter") return true;
	if (name.startsWith("counter+")) return true;
	if (name.startsWith("counter:")) return true;
	return false;
}

export function getSuggestionContext(value: string, cursor: number): SuggestionContext | null {
	if (cursor < 0) return null;
	const start = value.lastIndexOf("{{", cursor - 1);
	if (start < 0) return null;

	const fragment = value.slice(start + 2, cursor);
	if (fragment.includes("}}")) return null;

	if (fragment.startsWith("random")) {
		const query = fragment.startsWith("random.") ? fragment.slice("random.".length) : "";
		const next = RANDOM_SUGGESTIONS.filter((item) => item.startsWith(`random.${query}`));
		return { start, suggestions: next.length ? next : RANDOM_SUGGESTIONS };
	}

	if (fragment.startsWith("counter")) {
		const next = COUNTER_SUGGESTIONS.filter((item) => item.startsWith(fragment));
		return { start, suggestions: next.length ? next : COUNTER_SUGGESTIONS };
	}

	return null;
}

export function getSuggestionContextWithEnv(
  value: string,
  cursor: number,
  envSuggestions: string[] = []
): SuggestionContext | null {
  if (cursor < 0) return null;
  const start = value.lastIndexOf("{{", cursor - 1);
  if (start < 0) return null;

  const fragment = value.slice(start + 2, cursor);
  if (fragment.includes("}}")) return null;

  if (fragment.startsWith("random")) {
    const query = fragment.startsWith("random.") ? fragment.slice("random.".length) : "";
    const next = RANDOM_SUGGESTIONS.filter((item) => item.startsWith(`random.${query}`));
    return { start, suggestions: next.length ? next : RANDOM_SUGGESTIONS };
  }

  if (fragment.startsWith("counter")) {
    const next = COUNTER_SUGGESTIONS.filter((item) => item.startsWith(fragment));
    return { start, suggestions: next.length ? next : COUNTER_SUGGESTIONS };
  }

  const pool = [...envSuggestions, ...RANDOM_SUGGESTIONS, ...COUNTER_SUGGESTIONS];
  const normalized = fragment.trim();
  const filtered = normalized
    ? pool.filter((item) => item.toLowerCase().startsWith(normalized.toLowerCase()))
    : pool;
  if (!filtered.length) return null;
  return { start, suggestions: Array.from(new Set(filtered)) };
}

export function resolveTemplateString(
  raw: string,
  resolver: (key: string) => string | undefined
): string {
  if (!raw) return raw;
  variableRe.lastIndex = 0;
  return raw.replace(variableRe, (match, name) => {
    const value = resolver(name);
    if (value === undefined) return match;
    return String(value);
  });
}
