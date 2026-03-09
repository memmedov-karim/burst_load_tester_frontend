import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { RealtimeEvent, RealtimeStatus } from "@/api/types";
import { cn } from "@/lib/utils";

interface RealtimeConsoleProps {
  events: RealtimeEvent[];
  protocol: "http" | "sse" | "websocket";
  status: RealtimeStatus | null;
  onClear?: () => void;
}

const formatTime = (value?: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString();
};

export function RealtimeConsole({ events, protocol, status, onClear }: RealtimeConsoleProps) {
  const statusLabel = status?.state ? status.state : "idle";
  const statusClass =
    statusLabel === "open"
      ? "text-emerald-400"
      : statusLabel === "error"
      ? "text-danger"
      : "text-mutedForeground";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle>Live Console</CardTitle>
          <p className={cn("text-xs", statusClass)}>
            {status?.state ? `Status: ${status.state}` : "Status: idle"}
            {status?.error ? ` — ${status.error}` : ""}
          </p>
        </div>
        {onClear && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/70 text-[11px] uppercase tracking-wide text-mutedForeground">
              <tr>
                <th className="px-3 py-2 text-left">Time</th>
                {protocol === "websocket" ? (
                  <th className="px-3 py-2 text-left">Direction</th>
                ) : (
                  <th className="px-3 py-2 text-left">Event</th>
                )}
                <th className="px-3 py-2 text-left">Data</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 && (
                <tr>
                  <td className="px-3 py-4 text-mutedForeground" colSpan={3}>
                    No events yet.
                  </td>
                </tr>
              )}
              {events.map((item, index) => (
                <tr key={`${item.timestamp}-${index}`} className="border-t border-border/60">
                  <td className="px-3 py-2">{formatTime(item.timestamp)}</td>
                  {protocol === "websocket" ? (
                    <td className="px-3 py-2 capitalize">{item.direction ?? "-"}</td>
                  ) : (
                    <td className="px-3 py-2">{item.event || "message"}</td>
                  )}
                  <td className="px-3 py-2 font-mono text-[11px] text-foreground/80">
                    {item.data ?? item.error ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
