/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface DesktopEnv {
  apiBaseUrl?: string;
}

interface DesktopOpenJsonResult {
  name: string;
  path: string;
  content: string;
}

interface DesktopSaveJsonPayload {
  defaultPath: string;
  content: string;
}

interface DesktopSaveJsonResult {
  canceled: boolean;
  filePath?: string;
}

interface Window {
  burstDesktop?: {
    env?: DesktopEnv;
    openJsonFile?: () => Promise<DesktopOpenJsonResult | null>;
    saveJsonFile?: (payload: DesktopSaveJsonPayload) => Promise<DesktopSaveJsonResult | null>;
  };
}
