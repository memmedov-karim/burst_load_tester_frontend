import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createTest, executeRequest } from "@/api/tests";
import type { ExecuteRequest, TestRequest } from "@/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RequestTabs } from "@/components/RequestTabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CollectionSidebar } from "@/components/CollectionSidebar";
import { CurlImportModal } from "@/components/CurlImportModal";
import { SaveRequestDialog } from "@/components/SaveRequestDialog";
import { ResponseViewer } from "@/components/ResponseViewer";
import { SendRequestButton } from "@/components/SendRequestButton";
import { useRequestStore } from "@/state/requestStore";
import type { BuilderSettings } from "@/state/requestStore";
import { DRAFT_RESPONSE_ID, useCollectionsStore } from "@/state/collectionsStore";
import { Badge } from "@/components/ui/badge";
import { Play, Loader2, ChevronDown, Terminal, X, Upload, Trash2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { extractVariablesFromRequest, getSuggestionContext, isBuiltInVariable } from "@/lib/variables";
import { isDesktop, openJsonFile } from "@/lib/desktop";

const methodOptions = ["GET", "POST", "PUT", "DELETE", "PATCH"] as const;
const loadProfileLabels = {
  fixed: "Fixed",
  ramp: "Ramp Up",
  spike: "Spike",
} as const;

type LoadProfilePreview = {
  profileType: "fixed" | "ramp" | "spike";
  data: Array<{ t: number; users: number }>;
  lineType: "linear" | "stepAfter";
  peakUsers: number;
  totalRequests: number;
  durationLabel: string;
};

const presets = [
  {
    label: "HTTPBin GET",
    request: {
      url: "https://httpbin.org/get",
      method: "GET",
      headers: [{ key: "", value: "" }],
      queryParams: [{ key: "q", value: "burst" }],
      body: { type: "none" as const, raw: "" },
    },
  },
  {
    label: "JSON Placeholder",
    request: {
      url: "https://jsonplaceholder.typicode.com/posts/1",
      method: "GET",
      headers: [{ key: "", value: "" }],
      queryParams: [{ key: "", value: "" }],
      body: { type: "none" as const, raw: "" },
    },
  },
  {
    label: "POST Example",
    request: {
      url: "https://jsonplaceholder.typicode.com/posts",
      method: "POST",
      headers: [{ key: "Content-Type", value: "application/json" }],
      queryParams: [{ key: "", value: "" }],
      body: { type: "json" as const, raw: "{\n  \"title\": \"Hello\",\n  \"body\": \"World\"\n}" },
    },
  },
];

const methodColors: Record<string, string> = {
  GET: "bg-emerald-500/20 text-emerald-300",
  POST: "bg-blue-500/20 text-blue-300",
  PUT: "bg-amber-500/20 text-amber-300",
  DELETE: "bg-rose-500/20 text-rose-300",
  PATCH: "bg-violet-500/20 text-violet-300",
};

export default function RequestBuilder() {
  const navigate = useNavigate();
  const [curlOpen, setCurlOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [urlSuggestions, setUrlSuggestions] = useState<string[]>([]);
  const [urlSuggestionStart, setUrlSuggestionStart] = useState<number | null>(null);
  const [urlActiveSuggestion, setUrlActiveSuggestion] = useState(0);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const {
    method,
    url,
    headers,
    queryParams,
    body,
    dataset,
    datasetName,
    settings,
    jsonError,
    setMethod,
    setUrl,
    setHeaders,
    setQueryParams,
    setBody,
    setDataset,
    clearDataset,
    setSettings,
    applyRequestConfig,
    saveHistory,
  } = useRequestStore();
  const {
    root: collectionsRoot,
    createRequest,
    updateRequestConfig,
    activeRequestId,
    responses,
    responseErrors,
    setResponse,
  } = useCollectionsStore();

  const [datasetError, setDatasetError] = useState("");
  const [isDatasetLoading, setIsDatasetLoading] = useState(false);
  const isDesktopApp = isDesktop();

  const handleDatasetContent = useCallback(
    (content: string, filename: string) => {
      try {
        const parsed = JSON.parse(content || "[]");
        if (!Array.isArray(parsed)) {
          setDatasetError("Dataset must be a JSON array of objects.");
          return;
        }
        const normalized = parsed.filter((row) => row && typeof row === "object");
        setDataset(normalized as Array<Record<string, any>>, filename);
        setDatasetError("");
      } catch {
        setDatasetError("Invalid JSON dataset file.");
      }
    },
    [setDataset]
  );

  const handleOpenDataset = useCallback(async () => {
    if (!isDesktopApp) return;
    setIsDatasetLoading(true);
    try {
      const result = await openJsonFile();
      if (!result) return;
      handleDatasetContent(result.content, result.name);
    } finally {
      setIsDatasetLoading(false);
    }
  }, [handleDatasetContent, isDesktopApp]);

  const mutation = useMutation({
    mutationFn: (payload: TestRequest) => createTest(payload),
    onSuccess: (data) => {
      navigate(`/tests/${data.jobId}`);
    },
  });

  const sendMutation = useMutation({
    mutationFn: (payload: ExecuteRequest) => executeRequest(payload),
    onSuccess: (data) => {
      const key = activeRequestId ?? DRAFT_RESPONSE_ID;
      setResponse(key, data, data.error ?? "");
    },
    onError: (err) => {
      const key = activeRequestId ?? DRAFT_RESPONSE_ID;
      setResponse(key, null, err instanceof Error ? err.message : "Request failed");
    },
  });

  const currentConfig = useMemo(
    () => ({
      method,
      url,
      headers,
      queryParams,
      body,
      settings,
      dataset,
    }),
    [method, url, headers, queryParams, body, settings, dataset]
  );

  const variables = useMemo(() => {
    const bodyRaw = body.type === "none" ? "" : body.raw ?? "";
    return extractVariablesFromRequest(url, headers, queryParams, bodyRaw);
  }, [url, headers, queryParams, body]);

  const missingVariables = useMemo(() => {
    if (!dataset || dataset.length === 0) return [];
    return variables
      .filter((variable) => !isBuiltInVariable(variable))
      .filter((variable) => dataset.some((row) => row[variable] === undefined));
  }, [dataset, variables]);

  const profileError = useMemo(() => {
    switch (settings.loadProfileType) {
      case "fixed": {
        if (settings.virtualUsers <= 0) return "Virtual users must be greater than 0.";
        return "";
      }
      case "ramp": {
        if (settings.rampStartUsers < 0) return "Ramp start users must be 0 or greater.";
        if (settings.rampEndUsers <= 0) return "Ramp end users must be greater than 0.";
        if (settings.rampEndUsers < settings.rampStartUsers) {
          return "Ramp end users must be greater than or equal to start users.";
        }
        if (settings.rampDurationMs <= 0) return "Ramp duration must be greater than 0 ms.";
        return "";
      }
      case "spike": {
        if (settings.spikeBaseUsers < 0) return "Spike base users must be 0 or greater.";
        if (settings.spikeUsers <= 0) return "Spike users must be greater than 0.";
        if (settings.spikeDelayMs < 0) return "Spike delay must be 0 or greater.";
        return "";
      }
      default:
        return "Unsupported load profile.";
    }
  }, [
    settings.loadProfileType,
    settings.virtualUsers,
    settings.rampStartUsers,
    settings.rampEndUsers,
    settings.rampDurationMs,
    settings.spikeBaseUsers,
    settings.spikeUsers,
    settings.spikeDelayMs,
  ]);

  const loadProfile = useMemo(() => {
    switch (settings.loadProfileType) {
      case "ramp":
        return {
          type: "ramp" as const,
          rampStartUsers: settings.rampStartUsers,
          rampEndUsers: settings.rampEndUsers,
          rampDurationMs: settings.rampDurationMs,
        };
      case "spike":
        return {
          type: "spike" as const,
          spikeBaseUsers: settings.spikeBaseUsers,
          spikeUsers: settings.spikeUsers,
          spikeDelayMs: settings.spikeDelayMs,
        };
      default:
        return { type: "fixed" as const };
    }
  }, [
    settings.loadProfileType,
    settings.rampStartUsers,
    settings.rampEndUsers,
    settings.rampDurationMs,
    settings.spikeBaseUsers,
    settings.spikeUsers,
    settings.spikeDelayMs,
  ]);

  const loadProfilePreview = useMemo(
    () => buildLoadProfilePreview(settings, dataset?.length ?? 0),
    [
      settings,
      dataset?.length,
    ]
  );

  const canRun = useMemo(() => {
    if (!url.trim()) return false;
    if (body.type === "json" && jsonError) return false;
    if (missingVariables.length > 0) return false;
    if (datasetError) return false;
    if (profileError) return false;
    return true;
  }, [url, body.type, jsonError, missingVariables.length, datasetError, profileError]);

  const buildPayload = useCallback((): TestRequest | null => {
    if (!url.trim()) return null;
    const payloadUrl = stripQuery(url.trim());
    if (body.type === "json") {
      if (jsonError) return null;
      return {
        url: payloadUrl,
        method,
        headers: headers.filter((row) => row.key.trim()),
        queryParams: queryParams.filter((row) => row.key.trim()),
        body: { type: "json", raw: body.raw ?? "" },
        dataset: dataset?.length ? dataset : undefined,
        virtualUsers: settings.virtualUsers,
        loadProfile,
        timeouts: {
          requestTimeoutMs: settings.requestTimeoutMs,
          connectTimeoutMs: settings.connectTimeoutMs,
        },
        responseCapture: {
          maxBodyBytes: settings.maxBodyBytes,
          storeHeaders: settings.storeHeaders,
        },
      };
    }

    return {
      url: payloadUrl,
      method,
      headers: headers.filter((row) => row.key.trim()),
      queryParams: queryParams.filter((row) => row.key.trim()),
      body,
      dataset: dataset?.length ? dataset : undefined,
      virtualUsers: settings.virtualUsers,
      loadProfile,
      timeouts: {
        requestTimeoutMs: settings.requestTimeoutMs,
        connectTimeoutMs: settings.connectTimeoutMs,
      },
      responseCapture: {
        maxBodyBytes: settings.maxBodyBytes,
        storeHeaders: settings.storeHeaders,
      },
    };
  }, [url, body, jsonError, method, headers, queryParams, settings, dataset, loadProfile]);

  const buildSinglePayload = useCallback((): ExecuteRequest | null => {
    if (!url.trim()) return null;
    const payloadUrl = stripQuery(url.trim());
    if (body.type === "json") {
      if (jsonError) return null;
      return {
        url: payloadUrl,
        method,
        headers: headers.filter((row) => row.key.trim()),
        queryParams: queryParams.filter((row) => row.key.trim()),
        body: { type: "json", raw: body.raw ?? "" },
        dataset: dataset?.length ? dataset : undefined,
        timeouts: {
          requestTimeoutMs: settings.requestTimeoutMs,
          connectTimeoutMs: settings.connectTimeoutMs,
        },
        responseCapture: {
          maxBodyBytes: settings.maxBodyBytes,
          storeHeaders: settings.storeHeaders,
        },
      };
    }

    return {
      url: payloadUrl,
      method,
      headers: headers.filter((row) => row.key.trim()),
      queryParams: queryParams.filter((row) => row.key.trim()),
      body,
      dataset: dataset?.length ? dataset : undefined,
      timeouts: {
        requestTimeoutMs: settings.requestTimeoutMs,
        connectTimeoutMs: settings.connectTimeoutMs,
      },
      responseCapture: {
        maxBodyBytes: settings.maxBodyBytes,
        storeHeaders: settings.storeHeaders,
      },
    };
  }, [url, body, jsonError, method, headers, queryParams, settings, dataset]);

  const handleRun = useCallback(() => {
    const payload = buildPayload();
    if (!payload) return;
    saveHistory();
    mutation.mutate(payload);
  }, [buildPayload, mutation, saveHistory]);

  const handleSend = useCallback(() => {
    const payload = buildSinglePayload();
    if (!payload) return;
    const key = activeRequestId ?? DRAFT_RESPONSE_ID;
    setResponse(key, null, "");
    sendMutation.mutate(payload);
  }, [activeRequestId, buildSinglePayload, sendMutation, setResponse]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        if (canRun && !mutation.isPending) {
          handleRun();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canRun, handleRun, mutation.isPending]);

  return (
    <div className="grid w-full gap-6 grid-cols-1 lg:grid-cols-[280px_1fr] xl:grid-cols-[320px_1fr_340px]">
      <div className="order-3 lg:order-none">
        <CollectionSidebar />
      </div>

      <Card className="flex h-full min-h-[640px] flex-col">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Request Configuration</CardTitle>
            <p className="text-sm text-mutedForeground">Craft the request your virtual users will execute.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurlOpen(true)}>
              <Terminal className="h-4 w-4" />
              Import cURL
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  Examples <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {presets.map((preset) => (
                  <DropdownMenuItem
                    key={preset.label}
                    onClick={() =>
                      applyRequestConfig({
                        ...currentConfig,
                        ...preset.request,
                      })
                    }
                  >
                    {preset.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent className="flex-1 space-y-6">
          <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center">
            <Select value={method} onValueChange={(value) => setMethod(value)}>
              <SelectTrigger className="h-12 w-full justify-center rounded-full px-2 lg:w-[90px]">
                <Badge className={cn("rounded-full px-3 py-1 text-xs", methodColors[method] ?? "bg-muted text-foreground")}>
                  {method}
                </Badge>
              </SelectTrigger>
              <SelectContent>
                {methodOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    <span className={cn("rounded-md px-2 py-0.5 text-xs", methodColors[option])}>{option}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative flex-1 min-w-0">
              <Input
                ref={urlInputRef}
                className="h-12 w-full min-w-0 overflow-x-auto whitespace-nowrap pr-10 font-mono text-sm"
                placeholder="https://api.example.com/v1"
                value={url}
                onChange={(event) => {
                  const value = event.target.value;
                  setUrl(value);
                  const context = getSuggestionContext(value, event.target.selectionStart ?? value.length);
                  if (!context) {
                    setUrlSuggestions([]);
                    setUrlSuggestionStart(null);
                    return;
                  }
                  setUrlSuggestions(context.suggestions);
                  setUrlSuggestionStart(context.start);
                  setUrlActiveSuggestion(0);
                }}
                onKeyDown={(event) => {
                  if (!urlSuggestions.length) return;
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setUrlActiveSuggestion((prev) => (prev + 1) % urlSuggestions.length);
                    return;
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setUrlActiveSuggestion((prev) => (prev - 1 + urlSuggestions.length) % urlSuggestions.length);
                    return;
                  }
                  if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    if (urlSuggestionStart === null) return;
                    const cursor = event.currentTarget.selectionStart ?? url.length;
                    const selected = urlSuggestions[urlActiveSuggestion];
                    if (!selected) return;
                    const before = url.slice(0, urlSuggestionStart);
                    const after = url.slice(cursor);
                    const nextValue = `${before}{{${selected}}}${after}`;
                    setUrl(nextValue);
                    setUrlSuggestions([]);
                    setUrlSuggestionStart(null);
                    requestAnimationFrame(() => {
                      const nextCursor = before.length + selected.length + 4;
                      event.currentTarget.setSelectionRange(nextCursor, nextCursor);
                      event.currentTarget.focus();
                    });
                    return;
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setUrlSuggestions([]);
                    setUrlSuggestionStart(null);
                  }
                }}
              />
              {urlSuggestions.length > 0 && (
                <div className="absolute left-0 top-full z-10 mt-2 w-64 rounded-xl border border-border bg-popover p-2 shadow-lg">
                  <p className="mb-2 text-[11px] uppercase tracking-wide text-mutedForeground">Suggestions</p>
                  <div className="space-y-1">
                    {urlSuggestions.map((item, index) => (
                      <button
                        key={item}
                        type="button"
                        className={cn(
                          "flex w-full items-center rounded-md px-2 py-1 text-xs font-mono text-left transition",
                          index === urlActiveSuggestion
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/80 hover:bg-muted"
                        )}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          if (urlSuggestionStart === null) return;
                          const selected = item;
                          const cursor = urlInputRef.current?.selectionStart ?? url.length;
                          const before = url.slice(0, urlSuggestionStart);
                          const after = url.slice(cursor);
                          const nextValue = `${before}{{${selected}}}${after}`;
                          setUrl(nextValue);
                          setUrlSuggestions([]);
                          setUrlSuggestionStart(null);
                          requestAnimationFrame(() => {
                            const input = urlInputRef.current;
                            if (!input) return;
                            const nextCursor = before.length + selected.length + 4;
                            input.setSelectionRange(nextCursor, nextCursor);
                            input.focus();
                          });
                        }}
                      >
                        {`{{${item}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2"
                  onClick={() => setUrl("")}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            <SendRequestButton onClick={handleSend} loading={sendMutation.isPending} disabled={!canRun} />
          </div>

          <RequestTabs
            headers={headers}
            queryParams={queryParams}
            body={body}
            onHeadersChange={setHeaders}
            onQueryChange={setQueryParams}
            onBodyChange={(next) => setBody(next)}
          />

          {(jsonError || datasetError || profileError || missingVariables.length > 0) && (
            <div className="space-y-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
              {jsonError && <p>{jsonError}</p>}
              {datasetError && <p>{datasetError}</p>}
              {profileError && <p>{profileError}</p>}
              {missingVariables.length > 0 && (
                <p>Dataset is missing variables: {missingVariables.join(", ")}</p>
              )}
            </div>
          )}

          <div className="space-y-4 rounded-2xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">Dynamic Data</p>
                <p className="text-xs text-mutedForeground">Upload a JSON dataset to drive variables.</p>
              </div>
              {(dataset as any).length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearDataset();
                    setDatasetError("");
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Clear Dataset
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {isDesktopApp ? (
                <Button variant="outline" size="sm" onClick={handleOpenDataset} disabled={isDatasetLoading}>
                  <Upload className="h-4 w-4" />
                  {isDatasetLoading ? "Loading..." : "Choose JSON file"}
                </Button>
              ) : (
                <Input
                  type="file"
                  accept="application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      handleDatasetContent(String(reader.result ?? "[]"), file.name);
                    };
                    reader.readAsText(file);
                  }}
                />
              )}
              <div className="flex items-center gap-2 text-xs text-mutedForeground">
                <Upload className="h-3.5 w-3.5" />
                {datasetName ? datasetName : "Upload JSON file"}
              </div>
            </div>

            {variables.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-mutedForeground">Variables found:</span>
                {variables.map((variable) => (
                  <Badge key={variable} className="bg-muted text-foreground">
                    {variable}
                  </Badge>
                ))}
              </div>
            )}

            {missingVariables.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-warning">
                <AlertTriangle className="h-4 w-4" />
                Dataset missing required variables.
              </div>
            )}

            {(dataset as any).length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-mutedForeground">
                  <span>Preview (first 10 rows)</span>
                  <span>{dataset?.length} rows loaded</span>
                </div>
                <div className="overflow-auto rounded-xl border border-border">
                  <table className="min-w-full text-xs">
                    <thead className="bg-muted/60 text-mutedForeground">
                      <tr>
                        {Object.keys(dataset?.[0] ?? {}).slice(0, 6).map((key) => (
                          <th key={key} className="px-2 py-2 text-left font-medium">
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dataset?.slice(0, 10).map((row, index) => (
                        <tr key={index} className="border-t border-border/60">
                          {Object.keys(dataset[0] ?? {}).slice(0, 6).map((key) => (
                            <td key={key} className="px-2 py-2 text-foreground/80">
                              {String(row[key] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <ResponseViewer
            response={responses[activeRequestId ?? DRAFT_RESPONSE_ID] ?? null}
            error={responseErrors[activeRequestId ?? DRAFT_RESPONSE_ID] ?? ""}
          />
        </CardContent>
      </Card>

      <Card className="h-fit lg:order-last lg:col-span-2 xl:col-span-1 xl:order-none xl:sticky xl:top-24">
        <CardHeader>
          <CardTitle>Test Settings</CardTitle>
          <p className="text-sm text-mutedForeground">Tune concurrency and capture options.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Load Profile</Label>
            <Select
              value={settings.loadProfileType}
              onValueChange={(value) => setSettings({ loadProfileType: value as "fixed" | "ramp" | "spike" })}
            >
              <SelectTrigger className="h-10">
                <span className="text-sm">{loadProfileLabels[settings.loadProfileType]}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fixed">Fixed</SelectItem>
                <SelectItem value="ramp">Ramp Up</SelectItem>
                <SelectItem value="spike">Spike</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-mutedForeground">
              Choose how virtual users are released during the test.
            </p>
          </div>
          {settings.loadProfileType === "fixed" && (
            <InputBlock
              label="Virtual Users"
              value={settings.virtualUsers}
              onChange={(value) => setSettings({ virtualUsers: value })}
            />
          )}
          {settings.loadProfileType === "ramp" && (
            <>
              <InputBlock
                label="Ramp Start Users"
                value={settings.rampStartUsers}
                onChange={(value) => setSettings({ rampStartUsers: value })}
              />
              <InputBlock
                label="Ramp End Users"
                value={settings.rampEndUsers}
                onChange={(value) => setSettings({ rampEndUsers: value })}
              />
              <InputBlock
                label="Ramp Duration (ms)"
                value={settings.rampDurationMs}
                onChange={(value) => setSettings({ rampDurationMs: value })}
              />
            </>
          )}
          {settings.loadProfileType === "spike" && (
            <>
              <InputBlock
                label="Spike Base Users"
                value={settings.spikeBaseUsers}
                onChange={(value) => setSettings({ spikeBaseUsers: value })}
              />
              <InputBlock
                label="Spike Users"
                value={settings.spikeUsers}
                onChange={(value) => setSettings({ spikeUsers: value })}
              />
              <InputBlock
                label="Spike Delay (ms)"
                value={settings.spikeDelayMs}
                onChange={(value) => setSettings({ spikeDelayMs: value })}
              />
            </>
          )}
          <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-4">
            <div className="flex items-center justify-between text-sm">
              <p className="font-semibold text-foreground">Load Shape Preview</p>
              <span className="text-xs text-mutedForeground">
                {loadProfileLabels[loadProfilePreview.profileType]}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-border/60 bg-background/40 p-2 text-xs text-mutedForeground">
                <p>Peak Users</p>
                <p className="text-sm font-semibold text-foreground">
                  {loadProfilePreview.peakUsers.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-2 text-xs text-mutedForeground">
                <p>Total Requests</p>
                <p className="text-sm font-semibold text-foreground">
                  {loadProfilePreview.totalRequests.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-2 text-xs text-mutedForeground">
                <p>
                  {loadProfilePreview.profileType === "ramp"
                    ? "Ramp Duration"
                    : loadProfilePreview.profileType === "spike"
                    ? "Spike Delay"
                    : "Duration"}
                </p>
                <p className="text-sm font-semibold text-foreground">{loadProfilePreview.durationLabel}</p>
              </div>
            </div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={loadProfilePreview.data} margin={{ left: 4, right: 10, top: 10, bottom: 0 }}>
                  <XAxis
                    dataKey="t"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={formatSeconds}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickFormatter={(value) => formatUsers(Number(value))}
                  />
                  <Tooltip
                    formatter={(value) => [formatUsers(Number(value)), "Users"]}
                    labelFormatter={(value) => `t=${formatSeconds(Number(value))}`}
                    contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }}
                  />
                  <Line
                    type={loadProfilePreview.lineType}
                    dataKey="users"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <InputBlock
            label="Request Timeout (ms)"
            value={settings.requestTimeoutMs}
            onChange={(value) => setSettings({ requestTimeoutMs: value })}
          />
          <InputBlock
            label="Connection Timeout (ms)"
            value={settings.connectTimeoutMs}
            onChange={(value) => setSettings({ connectTimeoutMs: value })}
          />
          <InputBlock
            label="Max Response Body Size"
            value={settings.maxBodyBytes}
            onChange={(value) => setSettings({ maxBodyBytes: value })}
          />
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
            <div>
              <Label>Store Response Headers</Label>
              <p className="text-xs text-mutedForeground">Captures header metadata per request.</p>
            </div>
            <Switch checked={settings.storeHeaders} onCheckedChange={(value) => setSettings({ storeHeaders: value })} />
          </div>
          <Button
            variant="gradient"
            size="lg"
            className="w-full"
            onClick={handleRun}
            disabled={!canRun || mutation.isPending}
          >
            {mutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
            Start Performance Test
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setSaveOpen(true)}>
              Save to Collection
            </Button>
            {activeRequestId && (
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  updateRequestConfig(activeRequestId, currentConfig);
                }}
              >
                Update Collection
              </Button>
            )}
          </div>
          <p className="text-xs text-mutedForeground">Tip: Press Cmd/Ctrl + Enter to run.</p>
        </CardContent>
      </Card>

      <CurlImportModal
        open={curlOpen}
        onOpenChange={setCurlOpen}
        onImport={(config) => {
          applyRequestConfig({ ...currentConfig, ...config });
        }}
      />

      <SaveRequestDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        root={collectionsRoot}
        defaultName={makeRequestName(method, url)}
        onSave={(parentId, name) => {
          createRequest(parentId, name, currentConfig);
        }}
      />
    </div>
  );
}

function InputBlock({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function buildLoadProfilePreview(settings: BuilderSettings, datasetLength: number): LoadProfilePreview {
  const safeDatasetLength = Math.max(0, datasetLength || 0);

  if (settings.loadProfileType === "ramp") {
    const startUsers = Math.max(0, settings.rampStartUsers);
    const endUsers = Math.max(startUsers, settings.rampEndUsers);
    const durationMs = Math.max(0, settings.rampDurationMs);
    const durationSec = Math.max(1, durationMs / 1000);
    return {
      profileType: "ramp",
      data: [
        { t: 0, users: startUsers },
        { t: roundTo(durationSec, 2), users: endUsers },
      ],
      lineType: "linear",
      peakUsers: endUsers,
      totalRequests: endUsers,
      durationLabel: formatDuration(durationMs),
    };
  }

  if (settings.loadProfileType === "spike") {
    const baseUsers = Math.max(0, settings.spikeBaseUsers);
    const spikeUsers = Math.max(0, settings.spikeUsers);
    const delayMs = Math.max(0, settings.spikeDelayMs);
    const delaySec = delayMs / 1000;
    const spikeWidth = Math.max(1, delaySec * 0.2);
    return {
      profileType: "spike",
      data: [
        { t: 0, users: baseUsers },
        { t: roundTo(delaySec, 2), users: baseUsers },
        { t: roundTo(delaySec + spikeWidth, 2), users: baseUsers + spikeUsers },
      ],
      lineType: "stepAfter",
      peakUsers: baseUsers + spikeUsers,
      totalRequests: baseUsers + spikeUsers,
      durationLabel: `${formatDuration(delayMs)}`,
    };
  }

  const fixedUsers = Math.max(0, settings.virtualUsers);
  const totalRequests = safeDatasetLength > 0 ? safeDatasetLength : fixedUsers;
  return {
    profileType: "fixed",
    data: [
      { t: 0, users: fixedUsers },
      { t: 10, users: fixedUsers },
    ],
    lineType: "stepAfter",
    peakUsers: fixedUsers,
    totalRequests,
    durationLabel: "Instant",
  };
}

function roundTo(value: number, digits: number) {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function formatSeconds(value: number) {
  if (!Number.isFinite(value)) return "0s";
  const abs = Math.abs(value);
  if (abs < 1) return `${value.toFixed(2)}s`;
  if (abs < 10) return `${value.toFixed(1)}s`;
  return `${Math.round(value)}s`;
}

function formatUsers(value: number) {
  if (!Number.isFinite(value)) return "0";
  return Math.round(value).toLocaleString();
}

function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${roundTo(seconds, seconds < 10 ? 1 : 0)} s`;
  }
  const minutes = seconds / 60;
  return `${roundTo(minutes, minutes < 10 ? 1 : 0)} min`;
}

function stripQuery(rawUrl: string) {
	const [base] = rawUrl.split("?", 1);
	return base ?? rawUrl;
}

function makeRequestName(method: string, rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return `${method.toUpperCase()} Request`;
  const [path] = trimmed.split("?", 1);
  return `${method.toUpperCase()} ${path}`;
}
