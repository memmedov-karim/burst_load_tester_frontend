import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RunProgressIndicatorProps {
  folderName: string;
  completed: number;
  total: number;
  currentRequest?: string | null;
  running: boolean;
}

export function RunProgressIndicator({
  folderName,
  completed,
  total,
  currentRequest,
  running,
}: RunProgressIndicatorProps) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Running Folder: {folderName}</p>
          <p className="text-xs text-mutedForeground">
            Progress: {completed} / {total} completed
          </p>
        </div>
        <Badge
          variant="secondary"
          className={cn(
            "rounded-full px-3 py-1 text-[11px] uppercase tracking-wide",
            running ? "bg-amber-500/20 text-amber-200" : "bg-emerald-500/20 text-emerald-200"
          )}
        >
          {running ? "Running" : "Idle"}
        </Badge>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary/70 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-mutedForeground">
        Current request: {currentRequest ?? (running ? "Starting..." : "—")}
      </p>
    </div>
  );
}

