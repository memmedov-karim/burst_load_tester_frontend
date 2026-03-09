import { Card, CardContent } from "@/components/ui/card";
import type { Summary } from "@/api/types";

interface SummaryCardsProps {
  summary: Summary;
}

const formatMs = (value: number) => `${value.toFixed(0)} ms`;

export function SummaryCards({ summary }: SummaryCardsProps) {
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
    </div>
  );
}
