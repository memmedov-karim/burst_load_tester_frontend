import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type FolderRunResult = {
  requestId: string;
  requestName: string;
  statusCode: number;
  durationMs: number;
  responseBody?: string;
  responseHeaders?: Record<string, string>;
  error?: string;
};

interface RunResultsTableProps {
  requests: Array<{ id: string; name: string }>;
  results: FolderRunResult[];
  selectedRequestId?: string | null;
  onSelect: (requestId: string) => void;
}

export function RunResultsTable({ requests, results, selectedRequestId, onSelect }: RunResultsTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <table className="min-w-full text-xs">
        <thead className="bg-muted/60 text-mutedForeground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Request</th>
            <th className="px-3 py-2 text-left font-medium">Status</th>
            <th className="px-3 py-2 text-left font-medium">Time</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request, index) => {
            const result = results[index];
            const status = result?.statusCode ?? 0;
            const isSelected = selectedRequestId === request.id;
            const hasResult = Boolean(result);
            return (
              <tr
                key={request.id}
                className={cn(
                  "border-t border-border/60 transition",
                  hasResult ? "cursor-pointer hover:bg-muted/30" : "text-mutedForeground",
                  isSelected && "bg-primary/10"
                )}
                onClick={() => {
                  if (hasResult) onSelect(request.id);
                }}
              >
                <td className="px-3 py-2 font-medium">{request.name}</td>
                <td className="px-3 py-2">
                  {hasResult ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[11px]",
                        status >= 200 && status < 300 && "border-emerald-500/40 text-emerald-200",
                        status >= 400 && "border-rose-500/40 text-rose-200",
                        status === 0 && "border-amber-500/40 text-amber-200"
                      )}
                    >
                      {status || "Error"}
                    </Badge>
                  ) : (
                    <span>Pending</span>
                  )}
                </td>
                <td className="px-3 py-2">{hasResult ? `${result.durationMs} ms` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

