import { useEffect, useMemo, useState } from "react";
import { getStreamUrl } from "@/api/tests";
import type { ProgressEvent, StatusEvent } from "@/api/types";

export function useTestStream(jobId: string) {
  const [status, setStatus] = useState<StatusEvent | null>(null);
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [connected, setConnected] = useState(false);

  const streamUrl = useMemo(() => getStreamUrl(jobId), [jobId]);

  useEffect(() => {
    if (!jobId) return;
    const source = new EventSource(streamUrl);

    const handleStatus = (event: MessageEvent) => {
      try {
        setStatus(JSON.parse(event.data));
      } catch {
        // ignore parsing errors
      }
    };

    const handleProgress = (event: MessageEvent) => {
      try {
        setProgress(JSON.parse(event.data));
      } catch {
        // ignore parsing errors
      }
    };

    source.addEventListener("status", handleStatus);
    source.addEventListener("progress", handleProgress);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    return () => {
      source.close();
    };
  }, [streamUrl, jobId]);

  return { status, progress, connected };
}
