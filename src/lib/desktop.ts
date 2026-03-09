export type DesktopOpenJsonResult = {
  name: string;
  path: string;
  content: string;
};

export type DesktopSaveJsonPayload = {
  defaultPath: string;
  content: string;
};

export type DesktopSaveJsonResult = {
  canceled: boolean;
  filePath?: string;
};

export function isDesktop() {
  return typeof window !== "undefined" && Boolean(window.burstDesktop);
}

export function getDesktopEnv() {
  if (typeof window === "undefined") return undefined;
  return window.burstDesktop?.env;
}

export function getApiBaseUrl() {
  return getDesktopEnv()?.apiBaseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "";
}

export async function openJsonFile(): Promise<DesktopOpenJsonResult | null> {
  if (typeof window === "undefined") return null;
  return (await window.burstDesktop?.openJsonFile?.()) ?? null;
}

export async function saveJsonFile(payload: DesktopSaveJsonPayload): Promise<DesktopSaveJsonResult | null> {
  if (typeof window === "undefined") return null;
  return (await window.burstDesktop?.saveJsonFile?.(payload)) ?? null;
}
