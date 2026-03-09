import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ProgressEvent, StatusEvent } from "@/api/types";
import { cn } from "@/lib/utils";

interface ProgressCardProps {
  progress: ProgressEvent | null;
  status: StatusEvent | null;
  connected: boolean;
}

export function ProgressCard({ progress, status, connected }: ProgressCardProps) {
  const total = progress?.total ?? 0;
  const done = progress?.done ?? 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const state = status?.state ?? "running";

  return (
    <Card className="animate-fade-in">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Progress</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant={connected ? "success" : "warning"}>
            {connected ? "Live" : "Reconnecting"}
          </Badge>
          <Badge
            variant={state === "completed" ? "success" : state === "failed" ? "danger" : "default"}
          >
            {state}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Metric label="Total" value={total} />
          <Metric label="Completed" value={done} />
          <Metric label="Success" value={progress?.success ?? 0} />
          <Metric label="Failed" value={progress?.fail ?? 0} />
        </div>
        <div className="h-2 w-full rounded-full bg-muted">
          <div
            className={cn("h-2 rounded-full bg-primary transition-all", percent === 0 && "opacity-30")}
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-xs text-mutedForeground">{percent}% complete</p>
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-mutedForeground">{label}</p>
      <p className="mt-1 text-lg font-semibold text-foreground">{value}</p>
    </div>
  );
}
