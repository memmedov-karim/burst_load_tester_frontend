import { useCallback, useEffect, useMemo, useState } from "react";
import { getRealtimeStreamUrl } from "@/api/tests";
import type { ExecuteResponse, RealtimeEvent, RealtimeStatus } from "@/api/types";

const MAX_EVENTS = 300;

export function useRealtimeStream(sessionId: string | null) {
  const [events, setEvents] = useState<RealtimeEvent[]>([]);
  const [status, setStatus] = useState<RealtimeStatus | null>(null);
  const [response, setResponse] = useState<ExecuteResponse | null>(null);
  const [connected, setConnected] = useState(false);

  const streamUrl = useMemo(() => (sessionId ? getRealtimeStreamUrl(sessionId) : ""), [sessionId]);

  const clearEvents = useCallback(() => setEvents([]), []);

  useEffect(() => {
    if (!sessionId) return;
    setEvents([]);
    setStatus(null);
    setResponse(null);

    const source = new EventSource(streamUrl);

    const handleMessage = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data) as RealtimeEvent;
        setEvents((prev) => [...prev, parsed].slice(-MAX_EVENTS));
      } catch {
        // ignore
      }
    };

    const handleStatus = (event: MessageEvent) => {
      try {
        setStatus(JSON.parse(event.data) as RealtimeStatus);
      } catch {
        // ignore
      }
    };

    const handleResponse = (event: MessageEvent) => {
      try {
        setResponse(JSON.parse(event.data) as ExecuteResponse);
      } catch {
        // ignore
      }
    };

    source.addEventListener("message", handleMessage);
    source.addEventListener("status", handleStatus);
    source.addEventListener("response", handleResponse);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    return () => {
      source.close();
    };
  }, [sessionId, streamUrl]);

  return { events, status, response, connected, clearEvents };
}
