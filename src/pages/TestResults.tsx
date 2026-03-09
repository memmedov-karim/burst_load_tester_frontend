import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createTest, getTest } from "@/api/tests";
import type { TestRequest } from "@/api/types";
import { useTestStream } from "@/hooks/useTestStream";
import { ProgressCard } from "@/components/ProgressCard";
import { SummaryCards } from "@/components/SummaryCards";
import { Charts } from "@/components/Charts";
import { ResultsTable } from "@/components/ResultsTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, Loader2, Play } from "lucide-react";
import { isDesktop, saveJsonFile } from "@/lib/desktop";

export default function TestResults() {
  const { jobId } = useParams();
  const safeJobId = jobId ?? "";
  const navigate = useNavigate();
  const { status, progress, connected } = useTestStream(safeJobId);

  const query = useQuery({
    queryKey: ["test", safeJobId],
    queryFn: () => getTest(safeJobId),
    enabled: Boolean(safeJobId),
    refetchInterval: (data) => {
      if (!data?.state) return 2000;
      if (status?.state === "completed" || status?.state === "failed") return 1000;
      return 2000;
    },
  });

  const summary = query.data?.summary;
  const results = query.data?.results ?? [];
  const protocol = query.data?.request.protocol ?? "http";
  const requestConfig = query.data?.request;

  const exportPayload = useMemo(() => JSON.stringify(query.data ?? {}, null, 2), [query.data]);

  const runAgainMutation = useMutation({
    mutationFn: (payload: TestRequest) => createTest(payload),
    onSuccess: (data) => {
      navigate(`/tests/${data.jobId}`);
    },
  });

  const handleExport = async () => {
    if (isDesktop()) {
      const result = await saveJsonFile({
        defaultPath: `burst-result-${safeJobId}.json`,
        content: exportPayload,
      });
      if (result?.canceled) return;
      return;
    }

    const blob = new Blob([exportPayload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `burst-result-${safeJobId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunAgain = () => {
    if (!requestConfig || runAgainMutation.isPending) return;
    runAgainMutation.mutate(requestConfig);
  };

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-danger">Unable to load test results.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <ProgressCard progress={progress} status={status} connected={connected} />

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-mutedForeground">Job ID</p>
          <p className="font-mono text-xs text-foreground">{safeJobId}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRunAgain}
            disabled={!requestConfig || runAgainMutation.isPending}
          >
            {runAgainMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run Again
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            Export Results JSON
          </Button>
        </div>
      </div>

      {summary && <SummaryCards summary={summary} protocol={protocol} />}

      {summary && results.length > 0 && protocol === "http" && <Charts summary={summary} results={results} />}

      <ResultsTable results={results} />
    </div>
  );
}
