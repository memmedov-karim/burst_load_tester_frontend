import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useRequestStore } from "@/state/requestStore";
import { cn } from "@/lib/utils";
import { Clock, Copy, Edit3, PanelLeftClose, PanelLeftOpen, Trash2 } from "lucide-react";

const methodColors: Record<string, string> = {
  GET: "bg-emerald-500/20 text-emerald-300",
  POST: "bg-blue-500/20 text-blue-300",
  PUT: "bg-amber-500/20 text-amber-300",
  DELETE: "bg-rose-500/20 text-rose-300",
  PATCH: "bg-violet-500/20 text-violet-300",
};

export function RequestHistorySidebar() {
  const {
    history,
    sidebarOpen,
    setSidebarOpen,
    loadHistory,
    duplicateHistory,
    deleteHistory,
    renameHistory,
  } = useRequestStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");

  const sortedHistory = useMemo(() => history, [history]);

  return (
    <Card className={cn("h-fit", !sidebarOpen && "w-[70px]")}> 
      <CardHeader className="flex-row items-center justify-between">
        {sidebarOpen ? <CardTitle>Recent Tests</CardTitle> : <span />}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title={sidebarOpen ? "Collapse" : "Expand"}
        >
          {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
        </Button>
      </CardHeader>
      {sidebarOpen && (
        <CardContent className="space-y-4">
          {sortedHistory.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-4 text-sm text-mutedForeground">
              No history yet. Run a test to save it here.
            </div>
          )}
          {sortedHistory.map((item) => {
            const method = item.requestConfig.method.toUpperCase();
            const badgeClass = methodColors[method] ?? "bg-muted text-foreground";
            return (
              <div key={item.id} className="rounded-xl border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge className={badgeClass}>{method}</Badge>
                  <span className="flex items-center gap-1 text-xs text-mutedForeground">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTime(item.createdAt)}
                  </span>
                </div>
                <div className="mt-2">
                  {editingId === item.id ? (
                    <Input
                      autoFocus
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                      onBlur={() => {
                        if (nameDraft.trim()) {
                          renameHistory(item.id, nameDraft.trim());
                        }
                        setEditingId(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.currentTarget.blur();
                        }
                      }}
                    />
                  ) : (
                    <p className="text-sm font-medium text-foreground">{item.name}</p>
                  )}
                  <p className="text-xs text-mutedForeground">{shortUrl(item.requestConfig.url)}</p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => loadHistory(item.id)}>
                    Load
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => duplicateHistory(item.id)}>
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(item.id);
                      setNameDraft(item.name);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Rename
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteHistory(item.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      )}
      {!sidebarOpen && (
        <CardContent className="flex items-center justify-center py-4">
          <Clock className="h-4 w-4 text-mutedForeground" />
        </CardContent>
      )}
    </Card>
  );
}

function formatTime(value: string) {
  const date = new Date(value);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function shortUrl(url: string) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}
