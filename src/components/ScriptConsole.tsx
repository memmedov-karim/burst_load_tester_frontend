import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ScriptLogEntry } from "@/lib/scriptRunner";

export type ScriptConsoleEntry = ScriptLogEntry & {
  id: string;
  scriptType: "pre" | "test";
  requestId: string | null;
  requestName: string;
};

interface ScriptConsoleProps {
  logs: ScriptConsoleEntry[];
  onClear: () => void;
}

const levelStyles: Record<ScriptLogEntry["type"], string> = {
  log: "text-foreground/80",
  warn: "text-amber-300",
  error: "text-rose-300",
};

export const ScriptConsole = memo(function ScriptConsole({ logs, onClear }: ScriptConsoleProps) {
  const [filter, setFilter] = useState<"all" | "log" | "warn" | "error">("all");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    if (filter === "all") return logs;
    return logs.filter((entry) => entry.type === filter);
  }, [filter, logs]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [filtered.length]);

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Script Console</p>
          <p className="text-xs text-mutedForeground">Logs from pre-request and test scripts.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-border bg-background/60 p-1">
            {(["all", "log", "warn", "error"] as const).map((level) => (
              <Button
                key={level}
                variant={filter === level ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-3 text-[11px]"
                onClick={() => setFilter(level)}
              >
                {level === "all"
                  ? "All"
                  : level === "log"
                    ? "Logs"
                    : level === "warn"
                      ? "Warnings"
                      : "Errors"}
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={onClear} disabled={!logs.length}>
            Clear Console
          </Button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-64 overflow-y-auto rounded-xl border border-border bg-background/40 p-3 font-mono text-xs"
      >
        {filtered.length === 0 ? (
          <p className="text-xs text-mutedForeground">No script logs yet.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-start gap-2 text-xs">
                <span className="text-[10px] text-mutedForeground">{formatTime(entry.timestamp)}</span>
                <span
                  className={cn(
                    "text-[10px] uppercase tracking-wide",
                    entry.type === "log" ? "text-slate-300" : entry.type === "warn" ? "text-amber-300" : "text-rose-300"
                  )}
                >
                  {entry.type}
                </span>
                <span className="text-[10px] text-mutedForeground">
                  [{entry.scriptType === "pre" ? "Pre-request Script" : "Test Script"}]
                </span>
                <span className="text-[10px] text-mutedForeground">Request: {entry.requestName}</span>
                <span className={cn("text-xs", levelStyles[entry.type])}>{entry.message}</span>
                {entry.data.length > 0 && (
                  <span className="text-xs text-mutedForeground">{entry.data.map(formatData).join(" ")}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

function formatTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatData(value: unknown) {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
