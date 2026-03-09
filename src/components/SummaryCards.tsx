import { Card, CardContent } from "@/components/ui/card";
import type { Summary } from "@/api/types";

interface SummaryCardsProps {
  summary: Summary;
  protocol?: "http" | "sse" | "websocket";
}

const formatMs = (value: number) => `${value.toFixed(0)} ms`;

export function SummaryCards({ summary, protocol = "http" }: SummaryCardsProps) {
  const items = [
    { label: "Total Requests", value: summary.total },
    { label: "Successful", value: summary.success },
    { label: "Failed", value: summary.fail },
    { label: "Fastest", value: formatMs(summary.fastestMs) },
    { label: "Slowest", value: formatMs(summary.slowestMs) },
    { label: "Average", value: formatMs(summary.avgMs) },
    { label: "P50", value: formatMs(summary.p50Ms) },
    { label: "P95", value: formatMs(summary.p95Ms) },
    { label: "P99", value: formatMs(summary.p99Ms) },
  ];

  const realtimeItems =
    protocol !== "http"
      ? [
          { label: "Connections Opened", value: summary.connectionsOpened ?? 0 },
          { label: "Connections Failed", value: summary.connectionsFailed ?? 0 },
          { label: "Messages Received", value: summary.messagesReceived ?? 0 },
          { label: "Messages Sent", value: summary.messagesSent ?? 0 },
          {
            label: "Avg Latency",
            value: summary.avgLatencyMs ? formatMs(summary.avgLatencyMs) : "0 ms",
          },
          {
            label: "Avg Connection Duration",
            value: summary.connectionDuration ? formatMs(summary.connectionDuration) : "0 ms",
          },
        ]
      : [];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Card key={item.label} className="animate-fade-in">
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <p className="text-xs uppercase tracking-wide text-mutedForeground">{item.label}</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
      {realtimeItems.map((item) => (
        <Card key={item.label} className="animate-fade-in">
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <p className="text-xs uppercase tracking-wide text-mutedForeground">{item.label}</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
