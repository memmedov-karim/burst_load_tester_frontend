export function parseEnvInput(content: string): { variables?: Record<string, string>; error?: string } {
  const trimmed = content.trim();
  if (!trimmed) return { variables: {} };
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (!parsed || typeof parsed !== "object") {
        return { error: "Invalid JSON environment file." };
      }
      const variables: Record<string, string> = {};
      Object.entries(parsed).forEach(([key, value]) => {
        variables[key] = value == null ? "" : String(value);
      });
      return { variables };
    } catch {
      return { error: "Invalid JSON environment file." };
    }
  }

  const variables: Record<string, string> = {};
  const lines = trimmed.split(/\r?\n/);
  for (const line of lines) {
    const cleaned = line.trim();
    if (!cleaned || cleaned.startsWith("#") || cleaned.startsWith("//")) continue;
    const idx = cleaned.indexOf("=");
    if (idx <= 0) continue;
    const key = cleaned.slice(0, idx).trim();
    const value = cleaned.slice(idx + 1).trim();
    if (!key) continue;
    variables[key] = value;
  }
  return { variables };
}

export type EnvironmentExportPayload = {
  type: "environments";
  version: "1.0";
  exportedAt: string;
  environments: Array<{
    id: string;
    name: string;
    variables: Record<string, string>;
  }>;
  activeEnvironmentId: string | null;
};

export const buildEnvironmentExportPayload = (
  environments: Array<{ id: string; name: string; variables: Record<string, string> }>,
  activeEnvironmentId: string | null
): EnvironmentExportPayload => ({
  type: "environments",
  version: "1.0",
  exportedAt: new Date().toISOString(),
  environments: environments.map((env) => ({
    id: env.id,
    name: env.name,
    variables: { ...env.variables },
  })),
  activeEnvironmentId,
});

export const validateEnvironmentExport = (
  raw: string
): { payload?: EnvironmentExportPayload; error?: string } => {
  try {
    const parsed = JSON.parse(raw) as EnvironmentExportPayload;
    if (!parsed || parsed.type !== "environments") return { error: "Invalid environments export file." };
    if (!Array.isArray(parsed.environments)) return { error: "Invalid environments export file." };
    return { payload: parsed };
  } catch {
    return { error: "Invalid JSON file." };
  }
};
