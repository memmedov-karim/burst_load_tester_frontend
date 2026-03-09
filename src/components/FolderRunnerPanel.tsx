import { useCallback, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { executeRequest } from "@/api/tests";
import type { ExecuteResponse } from "@/api/types";
import type { BuilderRequestConfig } from "@/state/requestStore";
import type { CollectionNode } from "@/state/collectionsStore";
import { useFolderRunnerStore } from "@/state/folderRunnerStore";
import { useEnvironmentStore } from "@/state/environmentStore";
import { RunProgressIndicator } from "@/components/RunProgressIndicator";
import { RunResultsTable, type FolderRunResult } from "@/components/RunResultsTable";
import { ResponseViewer } from "@/components/ResponseViewer";
import { runUserScript } from "@/lib/scriptRunner";
import { buildExecutePayload, buildRequestContext } from "@/lib/requestExecution";

type FolderRunData = {
  runId: string;
  folderId: string;
  startedAt: string;
  completedAt?: string;
  results: FolderRunResult[];
};

export function FolderRunnerPanel() {
  const { open, folder, closeRunner } = useFolderRunnerStore();
  const { setActiveVariable, deleteActiveVariable } = useEnvironmentStore();
  const [stopOnError, setStopOnError] = useState(false);
  const [running, setRunning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [runData, setRunData] = useState<FolderRunData | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const resolveEnvValue = useCallback((key: string) => {
    const state = useEnvironmentStore.getState();
    const active =
      state.environments.find((env) => env.id === state.activeEnvironmentId) ?? null;
    return active?.variables[key];
  }, []);
  const envApi = useMemo(
    () => ({
      get: (key: string) => {
        const state = useEnvironmentStore.getState();
        const active =
          state.environments.find((env) => env.id === state.activeEnvironmentId) ?? null;
        return active?.variables[key];
      },
      set: (key: string, value: string) => setActiveVariable(key, String(value)),
      unset: (key: string) => deleteActiveVariable(key),
    }),
    [deleteActiveVariable, setActiveVariable]
  );

  const requests = useMemo(() => {
    if (!folder) return [];
    return flattenRequests(folder);
  }, [folder]);

  const handleClose = (next: boolean) => {
    if (next) return;
    closeRunner();
  };

  const handleRun = useCallback(async () => {
    if (!folder || running || requests.length === 0) return;
    const runId =
      typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
    const startedAt = new Date().toISOString();
    setRunning(true);
    setCurrentIndex(-1);
    setSelectedRequestId(null);
    setRunData({ runId, folderId: folder.id, startedAt, results: [] });

    for (let index = 0; index < requests.length; index += 1) {
      const request = requests[index];
      setCurrentIndex(index);
      const preResult = runUserScript(request.requestConfig.preRequestScript ?? "", {
        env: envApi,
        request: buildRequestContext(request.requestConfig),
      });
      if (preResult.error) {
        const result: FolderRunResult = {
          requestId: request.id,
          requestName: request.name,
          statusCode: 0,
          durationMs: 0,
          error: `Pre-request script error: ${preResult.error}`,
        };
        setRunData((prev) =>
          prev
            ? {
                ...prev,
                results: [...prev.results, result],
              }
            : prev
        );
        if (stopOnError) break;
        continue;
      }

      const payload = buildExecutePayload(request.requestConfig, resolveEnvValue);
      try {
        const response = await executeRequest(payload);
        const testResult = runUserScript(request.requestConfig.testScript ?? "", {
          env: envApi,
          request: buildRequestContext(request.requestConfig, resolveEnvValue),
          response: toResponseApi(response),
        });
        const result: FolderRunResult = {
          requestId: request.id,
          requestName: request.name,
          statusCode: response.status ?? 0,
          durationMs: response.durationMs ?? 0,
          responseBody: response.body,
          responseHeaders: response.headers,
          error: response.error ?? (testResult.error ? `Test script error: ${testResult.error}` : undefined),
        };
        setRunData((prev) =>
          prev
            ? {
                ...prev,
                results: [...prev.results, result],
              }
            : prev
        );
        if (stopOnError && (response.error || response.status >= 400 || testResult.error)) {
          break;
        }
      } catch (err) {
        const result: FolderRunResult = {
          requestId: request.id,
          requestName: request.name,
          statusCode: 0,
          durationMs: 0,
          error: err instanceof Error ? err.message : "Request failed",
        };
        setRunData((prev) =>
          prev
            ? {
                ...prev,
                results: [...prev.results, result],
              }
            : prev
        );
        if (stopOnError) {
          break;
        }
      }
    }

    setRunData((prev) =>
      prev
        ? {
            ...prev,
            completedAt: new Date().toISOString(),
          }
        : prev
    );
    setRunning(false);
    setCurrentIndex(-1);
  }, [envApi, folder, requests, resolveEnvValue, running, stopOnError]);

  const selectedResult = useMemo(() => {
    if (!runData || !selectedRequestId) return null;
    return runData.results.find((result) => result.requestId === selectedRequestId) ?? null;
  }, [runData, selectedRequestId]);

  if (!folder) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Folder Runner</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <RunProgressIndicator
            folderName={folder.name}
            completed={runData?.results.length ?? 0}
            total={requests.length}
            currentRequest={currentIndex >= 0 ? requests[currentIndex]?.name : null}
            running={running}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
                <Label className="text-xs">Stop on error</Label>
                <Switch checked={stopOnError} onCheckedChange={setStopOnError} disabled={running} />
              </div>
            </div>
            <Button onClick={handleRun} disabled={running || requests.length === 0}>
              {running ? "Running..." : "Run Folder"}
            </Button>
          </div>

          {requests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-4 text-sm text-mutedForeground">
              This folder has no requests to run.
            </div>
          ) : (
            <RunResultsTable
              requests={requests.map((request) => ({ id: request.id, name: request.name }))}
              results={runData?.results ?? []}
              selectedRequestId={selectedRequestId}
              onSelect={setSelectedRequestId}
            />
          )}

          {selectedResult && (
            <ResponseViewer
              response={{
                status: selectedResult.statusCode,
                durationMs: selectedResult.durationMs,
                headers: selectedResult.responseHeaders,
                body: selectedResult.responseBody,
                size: selectedResult.responseBody?.length ?? 0,
                error: selectedResult.error,
              }}
              error={selectedResult.error}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type RequestNode = CollectionNode & { requestConfig: BuilderRequestConfig };

function flattenRequests(node: CollectionNode): RequestNode[] {
  const rows: RequestNode[] = [];
  (node.children ?? []).forEach((child) => {
    if (child.type === "request" && child.requestConfig) {
      rows.push(child as RequestNode);
      return;
    }
    if (child.type === "folder") {
      rows.push(...flattenRequests(child));
    }
  });
  return rows;
}

function toResponseApi(response: ExecuteResponse) {
  return {
    status: response.status ?? 0,
    headers: response.headers ?? {},
    json: () => {
      if (!response.body) return null;
      try {
        return JSON.parse(response.body);
      } catch {
        return null;
      }
    },
    text: () => response.body ?? "",
  };
}
