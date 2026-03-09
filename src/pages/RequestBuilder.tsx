import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createTest, sendRealtimeMessage, startRealtimeSession } from "@/api/tests";
import type { ExecuteRequest, TestRequest } from "@/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RequestTabs } from "@/components/RequestTabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CollectionSidebar } from "@/components/CollectionSidebar";
import { CurlImportModal } from "@/components/CurlImportModal";
import { ResponseViewer } from "@/components/ResponseViewer";
import { SendRequestButton } from "@/components/SendRequestButton";
import { RealtimeConsole } from "@/components/RealtimeConsole";
import { ScriptConsole, type ScriptConsoleEntry } from "@/components/ScriptConsole";
import { FolderRunnerPanel } from "@/components/FolderRunnerPanel";
import { VariableHoverEditor } from "@/components/VariableHoverEditor";
import { useRequestStore } from "@/state/requestStore";
import type { BuilderRequestConfig, BuilderSettings } from "@/state/requestStore";
import { DRAFT_RESPONSE_ID, findNodeWithPath, useCollectionsStore } from "@/state/collectionsStore";
import { useEnvironmentStore } from "@/state/environmentStore";
import { Badge } from "@/components/ui/badge";
import {
  Play,
  Loader2,
  ChevronDown,
  Terminal,
  X,
  Upload,
  Trash2,
  AlertTriangle,
  Copy,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { extractVariablesFromRequest, getSuggestionContextWithEnv, isBuiltInVariable } from "@/lib/variables";
import { isDesktop, openJsonFile } from "@/lib/desktop";
import { useRealtimeStream } from "@/hooks/useRealtimeStream";
import { runUserScript, type ScriptLogEntry } from "@/lib/scriptRunner";
import { buildExecutePayload, buildRequestContext } from "@/lib/requestExecution";
import { buildCurlCommand } from "@/lib/curl";

const methodOptions = ["GET", "POST", "PUT", "DELETE", "PATCH"] as const;
const loadProfileLabels = {
  fixed: "Fixed",
  ramp: "Ramp Up",
  spike: "Spike",
} as const;
const protocolLabels = {
  http: "HTTP",
  sse: "SSE",
  websocket: "WebSocket",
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
    preRequestScript: storedPreRequestScript,
    testScript: storedTestScript,
    sidebarOpen,
    performancePanelOpen,
    setMethod,
    setUrl,
    setHeaders,
    setQueryParams,
    setBody,
    setDataset,
    clearDataset,
    setSettings,
    setPreRequestScript,
    setTestScript,
    applyRequestConfig,
    saveHistory,
    resetRequest,
    setPerformancePanelOpen,
  } = useRequestStore();
  const {
    root: collectionsRoot,
    updateRequestConfig,
    activeRequestId,
    responses,
    responseErrors,
    setResponse,
    setActiveRequestId,
    expandPath,
  } = useCollectionsStore();
  const {
    environments,
    activeEnvironmentId,
    setActiveVariable,
    deleteActiveVariable,
  } = useEnvironmentStore();

  const [searchParams, setSearchParams] = useSearchParams();

  const [datasetError, setDatasetError] = useState("");
  const [scriptError, setScriptError] = useState("");
  const [preScriptDraft, setPreScriptDraft] = useState<string>(storedPreRequestScript ?? "");
  const [testScriptDraft, setTestScriptDraft] = useState<string>(storedTestScript ?? "");
  const [isDatasetLoading, setIsDatasetLoading] = useState(false);
  const [realtimeSessionId, setRealtimeSessionId] = useState<string | null>(null);
  const [realtimeMessage, setRealtimeMessage] = useState("");
  const [realtimeSendError, setRealtimeSendError] = useState("");
  const [realtimeSending, setRealtimeSending] = useState(false);
  const [scriptLogs, setScriptLogs] = useState<ScriptConsoleEntry[]>([]);
  const [curlCopied, setCurlCopied] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const isDesktopApp = isDesktop();
  const preScriptRef = useRef(storedPreRequestScript ?? "");
  const testScriptRef = useRef(storedTestScript ?? "");
  const preScriptSaveRef = useRef<number | null>(null);
  const testScriptSaveRef = useRef<number | null>(null);
  const preScriptLocalUpdateRef = useRef(false);
  const testScriptLocalUpdateRef = useRef(false);
  const prevActiveRequestIdPreRef = useRef<string | null>(activeRequestId);
  const prevActiveRequestIdTestRef = useRef<string | null>(activeRequestId);
  const curlCopiedTimeoutRef = useRef<number | null>(null);
  const currentConfigRef = useRef<BuilderRequestConfig | null>(null);
  const saveTimeoutRef = useRef<number | null>(null);
  const savedBadgeTimeoutRef = useRef<number | null>(null);
  const lastSavedRef = useRef<string>("");
  const logCounterRef = useRef(0);
  const activeEnvironment = useMemo(
    () => environments.find((env) => env.id === activeEnvironmentId) ?? null,
    [activeEnvironmentId, environments]
  );
  const envSuggestions = useMemo(
    () => Object.keys(activeEnvironment?.variables ?? {}),
    [activeEnvironment]
  );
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

  const requestName = useMemo(() => makeRequestName(method, url), [method, url]);

  const nextLogId = useCallback(() => {
    logCounterRef.current += 1;
    return `${Date.now()}-${logCounterRef.current}`;
  }, []);

  const appendScriptLog = useCallback(
    (scriptType: "pre" | "test") =>
      (entry: ScriptLogEntry) => {
        setScriptLogs((prev) => [
          ...prev,
          {
            id: nextLogId(),
            scriptType,
            requestId: activeRequestId ?? null,
            requestName,
            ...entry,
          },
        ]);
      },
    [activeRequestId, nextLogId, requestName]
  );

  const clearScriptLogs = useCallback(() => {
    setScriptLogs([]);
  }, []);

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

  const realtimeMutation = useMutation({
    mutationFn: (payload: ExecuteRequest) => startRealtimeSession(payload),
    onSuccess: (data) => {
      setRealtimeSessionId(data.sessionId);
    },
    onError: (err) => {
      const key = activeRequestId ?? DRAFT_RESPONSE_ID;
      setResponse(key, null, err instanceof Error ? err.message : "Request failed");
    },
  });

  const { events: realtimeEvents, status: realtimeStatus, response: realtimeResponse, clearEvents } =
    useRealtimeStream(realtimeSessionId);

  const currentConfig = useMemo(
    () => ({
      method,
      url,
      headers,
      queryParams,
      body,
      settings,
      dataset,
      preRequestScript: storedPreRequestScript,
      testScript: storedTestScript,
    }),
    [method, url, headers, queryParams, body, settings, dataset, storedPreRequestScript, storedTestScript]
  );

  const resolveEnvValue = useCallback((key: string) => {
    const state = useEnvironmentStore.getState();
    const active =
      state.environments.find((env) => env.id === state.activeEnvironmentId) ?? null;
    return active?.variables[key];
  }, []);

  useEffect(() => {
    const requestChanged = prevActiveRequestIdPreRef.current !== activeRequestId;
    if (requestChanged) {
      prevActiveRequestIdPreRef.current = activeRequestId;
      preScriptLocalUpdateRef.current = false;
    }
    if (!requestChanged && preScriptLocalUpdateRef.current) {
      preScriptLocalUpdateRef.current = false;
    } else {
      const nextScript = storedPreRequestScript ?? "";
      setPreScriptDraft(nextScript);
      preScriptRef.current = nextScript;
    }
  }, [activeRequestId, storedPreRequestScript]);

  useEffect(() => {
    const requestChanged = prevActiveRequestIdTestRef.current !== activeRequestId;
    if (requestChanged) {
      prevActiveRequestIdTestRef.current = activeRequestId;
      testScriptLocalUpdateRef.current = false;
    }
    if (!requestChanged && testScriptLocalUpdateRef.current) {
      testScriptLocalUpdateRef.current = false;
    } else {
      const nextScript = storedTestScript ?? "";
      setTestScriptDraft(nextScript);
      testScriptRef.current = nextScript;
    }
  }, [activeRequestId, storedTestScript]);

  useEffect(() => {
    return () => {
      if (preScriptSaveRef.current) window.clearTimeout(preScriptSaveRef.current);
      if (testScriptSaveRef.current) window.clearTimeout(testScriptSaveRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (curlCopiedTimeoutRef.current) window.clearTimeout(curlCopiedTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!realtimeResponse) return;
    const key = activeRequestId ?? DRAFT_RESPONSE_ID;
    const responseApi = {
      status: realtimeResponse.status ?? 0,
      headers: realtimeResponse.headers ?? {},
      json: () => {
        if (!realtimeResponse.body) return null;
        try {
          return JSON.parse(realtimeResponse.body);
        } catch {
          return null;
        }
      },
      text: () => realtimeResponse.body ?? "",
    };
    const testResult = runUserScript(
      testScriptRef.current ?? "",
      {
        env: envApi,
        request: buildRequestContext(currentConfig, resolveEnvValue),
        response: responseApi,
      },
      { onLog: appendScriptLog("test") }
    );
    const scriptErr = testResult.error ? `Test script error: ${testResult.error}` : "";
    if (scriptErr) setScriptError(scriptErr);
    const error = realtimeResponse.error ?? scriptErr;
    setResponse(key, realtimeResponse, error);
  }, [activeRequestId, appendScriptLog, currentConfig, envApi, realtimeResponse, resolveEnvValue, setResponse]);

  useEffect(() => {
    if (!realtimeStatus || realtimeStatus.state !== "error") return;
    const key = activeRequestId ?? DRAFT_RESPONSE_ID;
    setResponse(key, null, realtimeStatus.error ?? "Realtime connection error");
  }, [activeRequestId, realtimeStatus, setResponse]);

  useEffect(() => {
    currentConfigRef.current = currentConfig;
  }, [currentConfig]);

  useEffect(() => {
    if (!activeRequestId) {
      lastSavedRef.current = "";
      setSaveStatus("idle");
      return;
    }
    if (currentConfigRef.current) {
      lastSavedRef.current = JSON.stringify(currentConfigRef.current);
    } else {
      lastSavedRef.current = "";
    }
    setSaveStatus("idle");
  }, [activeRequestId]);

  useEffect(() => {
    if (!activeRequestId) return;
    const serialized = JSON.stringify(currentConfig);
    if (serialized === lastSavedRef.current) return;
    if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    if (savedBadgeTimeoutRef.current) window.clearTimeout(savedBadgeTimeoutRef.current);
    setSaveStatus("saving");
    saveTimeoutRef.current = window.setTimeout(() => {
      updateRequestConfig(activeRequestId, currentConfig);
      lastSavedRef.current = serialized;
      setSaveStatus("saved");
      savedBadgeTimeoutRef.current = window.setTimeout(() => {
        setSaveStatus("idle");
      }, 2000);
    }, 600);
    return () => {
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
    };
  }, [activeRequestId, currentConfig, updateRequestConfig]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
      if (savedBadgeTimeoutRef.current) window.clearTimeout(savedBadgeTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const requestId = searchParams.get("requestId");
    if (!requestId) return;
    if (requestId === "new") {
      resetRequest();
      setActiveRequestId(null);
      return;
    }
    if (requestId === activeRequestId) return;
    const { node, path } = findNodeWithPath(collectionsRoot, requestId);
    if (node?.type !== "request" || !node.requestConfig) return;
    applyRequestConfig(node.requestConfig);
    setActiveRequestId(node.id);
    const folderIds = path.map((item) => item.id);
    if (folderIds.length > 0) {
      expandPath(folderIds);
    }
  }, [
    activeRequestId,
    applyRequestConfig,
    collectionsRoot,
    expandPath,
    resetRequest,
    searchParams,
    setActiveRequestId,
  ]);

  useEffect(() => {
    if (!activeRequestId) return;
    const current = searchParams.get("requestId");
    if (current === activeRequestId) return;
    const next = new URLSearchParams(searchParams);
    next.set("requestId", activeRequestId);
    setSearchParams(next, { replace: true });
  }, [activeRequestId, searchParams, setSearchParams]);

  const variables = useMemo(() => {
    const bodyRaw = body.type === "none" ? "" : body.raw ?? "";
    return extractVariablesFromRequest(url, headers, queryParams, bodyRaw);
  }, [url, headers, queryParams, body]);

  const missingVariables = useMemo(() => {
    if (!dataset || dataset.length === 0) return [];
    const envSet = new Set(envSuggestions);
    return variables
      .filter((variable) => !isBuiltInVariable(variable))
      .filter((variable) => !envSet.has(variable))
      .filter((variable) => dataset.some((row) => row[variable] === undefined));
  }, [dataset, envSuggestions, variables]);

  const editableVariables = useMemo(
    () => variables.filter((variable) => !isBuiltInVariable(variable)),
    [variables]
  );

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

  const effectiveProtocol = useMemo(() => {
    const trimmed = url.trim().toLowerCase();
    if (trimmed.startsWith("ws://") || trimmed.startsWith("wss://")) {
      return "websocket" as const;
    }
    return settings.protocol;
  }, [settings.protocol, url]);

  const realtimeSettingsError = useMemo(() => {
    if (effectiveProtocol === "websocket") {
      const trimmed = url.trim().toLowerCase();
      if (!trimmed.startsWith("ws://") && !trimmed.startsWith("wss://")) {
        return "WebSocket protocol requires a ws:// or wss:// URL.";
      }
    }
    if (settings.sseMaxDurationSec <= 0) {
      return "Max duration must be greater than 0 seconds.";
    }
    return "";
  }, [effectiveProtocol, settings.sseMaxDurationSec, url]);

  const sseSettings = useMemo(
    () => ({
      maxDurationSec: settings.sseMaxDurationSec,
      autoReconnect: settings.sseAutoReconnect,
    }),
    [settings.sseAutoReconnect, settings.sseMaxDurationSec]
  );

  const websocketSettings = useMemo(
    () => ({
      subprotocols: parseSubprotocols(settings.wsSubprotocols),
      initialMessage: settings.wsInitialMessage.trim(),
    }),
    [settings.wsInitialMessage, settings.wsSubprotocols]
  );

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
    if (realtimeSettingsError) return false;
    return true;
  }, [url, body.type, jsonError, missingVariables.length, datasetError, profileError, realtimeSettingsError]);

  const buildPayload = useCallback((): TestRequest | null => {
    if (!url.trim()) return null;
    const resolved = buildExecutePayload(currentConfig, resolveEnvValue);
    return {
      ...resolved,
      virtualUsers: settings.virtualUsers,
      loadProfile,
    };
  }, [currentConfig, loadProfile, resolveEnvValue, settings.virtualUsers, url]);

  const buildSinglePayload = useCallback((): ExecuteRequest | null => {
    if (!url.trim()) return null;
    return buildExecutePayload(currentConfig, resolveEnvValue);
  }, [currentConfig, resolveEnvValue, url]);

  const handleRun = useCallback(() => {
    setScriptError("");
    clearScriptLogs();
    const preResult = runUserScript(
      preScriptRef.current ?? "",
      {
        env: envApi,
        request: buildRequestContext(currentConfig),
      },
      { onLog: appendScriptLog("pre") }
    );
    if (preResult.error) {
      setScriptError(`Pre-request script error: ${preResult.error}`);
    }
    const payload = buildPayload();
    if (!payload) return;
    saveHistory();
    mutation.mutate(payload);
  }, [appendScriptLog, buildPayload, clearScriptLogs, currentConfig, envApi, mutation, saveHistory]);

  const handleSend = useCallback(() => {
    setScriptError("");
    clearScriptLogs();
    const preResult = runUserScript(
      preScriptRef.current ?? "",
      {
        env: envApi,
        request: buildRequestContext(currentConfig),
      },
      { onLog: appendScriptLog("pre") }
    );
    if (preResult.error) {
      setScriptError(`Pre-request script error: ${preResult.error}`);
    }
    const payload = buildSinglePayload();
    if (!payload) return;
    const key = activeRequestId ?? DRAFT_RESPONSE_ID;
    setResponse(key, null, "");
    clearEvents();
    setRealtimeSendError("");
    realtimeMutation.mutate(payload);
  }, [
    activeRequestId,
    appendScriptLog,
    buildSinglePayload,
    clearEvents,
    clearScriptLogs,
    currentConfig,
    envApi,
    realtimeMutation,
    setResponse,
  ]);

  const handlePreScriptChange = useCallback(
    (value: string) => {
      preScriptLocalUpdateRef.current = true;
      preScriptRef.current = value;
      setPreScriptDraft(value);
      if (preScriptSaveRef.current) window.clearTimeout(preScriptSaveRef.current);
      preScriptSaveRef.current = window.setTimeout(() => {
        setPreRequestScript(value);
      }, 250);
    },
    [setPreRequestScript]
  );

  const handleTestScriptChange = useCallback(
    (value: string) => {
      testScriptLocalUpdateRef.current = true;
      testScriptRef.current = value;
      setTestScriptDraft(value);
      if (testScriptSaveRef.current) window.clearTimeout(testScriptSaveRef.current);
      testScriptSaveRef.current = window.setTimeout(() => {
        setTestScript(value);
      }, 250);
    },
    [setTestScript]
  );

  const handleSendRealtimeMessage = useCallback(async () => {
    if (!realtimeSessionId) {
      setRealtimeSendError("No active WebSocket connection.");
      return;
    }
    const trimmed = realtimeMessage.trim();
    if (!trimmed) {
      setRealtimeSendError("Message cannot be empty.");
      return;
    }
    setRealtimeSendError("");
    setRealtimeSending(true);
    try {
      await sendRealtimeMessage(realtimeSessionId, trimmed);
      setRealtimeMessage("");
    } catch (err) {
      setRealtimeSendError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setRealtimeSending(false);
    }
  }, [realtimeMessage, realtimeSessionId]);

  const handleCopyCurl = useCallback(async () => {
    const curl = buildCurlCommand(currentConfig, resolveEnvValue);
    if (!curl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(curl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = curl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCurlCopied(true);
      if (curlCopiedTimeoutRef.current) window.clearTimeout(curlCopiedTimeoutRef.current);
      curlCopiedTimeoutRef.current = window.setTimeout(() => {
        setCurlCopied(false);
      }, 2000);
    } catch {
      setCurlCopied(false);
    }
  }, [currentConfig, resolveEnvValue]);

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

  const realtimePanel = (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Protocol</Label>
        <Select
          value={settings.protocol}
          onValueChange={(value) => setSettings({ protocol: value as "http" | "sse" | "websocket" })}
        >
          <SelectTrigger className="h-10">
            <span className="text-sm">{protocolLabels[settings.protocol]}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="http">HTTP</SelectItem>
            <SelectItem value="sse">SSE</SelectItem>
            <SelectItem value="websocket">WebSocket</SelectItem>
          </SelectContent>
        </Select>
        {effectiveProtocol !== settings.protocol && (
          <p className="text-xs text-mutedForeground">
            Effective protocol: {protocolLabels[effectiveProtocol]} (derived from URL)
          </p>
        )}
      </div>

      {effectiveProtocol === "sse" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <InputBlock
            label="Max Duration (sec)"
            value={settings.sseMaxDurationSec}
            onChange={(value) => setSettings({ sseMaxDurationSec: value })}
          />
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
            <div>
              <Label>Auto Reconnect</Label>
              <p className="text-xs text-mutedForeground">Reconnect if the stream closes early.</p>
            </div>
            <Switch
              checked={settings.sseAutoReconnect}
              onCheckedChange={(value) => setSettings({ sseAutoReconnect: value })}
            />
          </div>
        </div>
      )}

      {effectiveProtocol === "websocket" && (
        <div className="space-y-3">
          <InputBlock
            label="Max Duration (sec)"
            value={settings.sseMaxDurationSec}
            onChange={(value) => setSettings({ sseMaxDurationSec: value })}
          />
          <div className="space-y-2">
            <Label>Subprotocols (comma separated)</Label>
            <Input
              value={settings.wsSubprotocols}
              placeholder="chat, json"
              onChange={(event) => setSettings({ wsSubprotocols: event.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Initial Message (optional)</Label>
            <Textarea
              className="min-h-[120px] font-mono text-xs"
              value={settings.wsInitialMessage}
              placeholder="Hello from Burst"
              onChange={(event) => setSettings({ wsInitialMessage: event.target.value })}
            />
          </div>
        </div>
      )}

      {(effectiveProtocol !== "http" || realtimeEvents.length > 0 || realtimeStatus) && (
        <RealtimeConsole
          events={realtimeEvents}
          protocol={effectiveProtocol}
          status={realtimeStatus}
          onClear={clearEvents}
        />
      )}

      {effectiveProtocol === "websocket" && (
        <div className="space-y-2">
          <Label>Send Message</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={realtimeMessage}
              placeholder="Type a message"
              onChange={(event) => setRealtimeMessage(event.target.value)}
            />
            <Button
              variant="secondary"
              onClick={handleSendRealtimeMessage}
              disabled={!realtimeSessionId || realtimeSending}
            >
              {realtimeSending ? "Sending..." : "Send Message"}
            </Button>
          </div>
          {realtimeSendError && <p className="text-xs text-danger">{realtimeSendError}</p>}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={cn(
        "grid w-full gap-6 grid-cols-1 overflow-x-hidden",
        sidebarOpen
          ? performancePanelOpen
            ? "lg:grid-cols-[280px_1fr] xl:grid-cols-[320px_1fr_340px]"
            : "lg:grid-cols-[280px_1fr] xl:grid-cols-[320px_1fr_56px]"
          : performancePanelOpen
            ? "lg:grid-cols-[70px_1fr] xl:grid-cols-[70px_1fr_340px]"
            : "lg:grid-cols-[70px_1fr] xl:grid-cols-[70px_1fr_56px]"
      )}
    >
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
            {activeRequestId && saveStatus !== "idle" && (
              <Badge
                variant="secondary"
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] uppercase tracking-wide",
                  saveStatus === "saving" ? "bg-amber-500/20 text-amber-200" : "bg-emerald-500/20 text-emerald-200"
                )}
              >
                {saveStatus === "saving" ? "Saving..." : "Saved"}
              </Badge>
            )}
            <Button variant="outline" size="sm" onClick={handleCopyCurl} disabled={!url.trim()}>
              <Copy className="h-4 w-4" />
              {curlCopied ? "Copied" : "Copy cURL"}
            </Button>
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
                  const context = getSuggestionContextWithEnv(
                    value,
                    event.target.selectionStart ?? value.length,
                    envSuggestions
                  );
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
            <SendRequestButton onClick={handleSend} loading={realtimeMutation.isPending} disabled={!canRun} />
          </div>

          <RequestTabs
            headers={headers}
            queryParams={queryParams}
            body={body}
            onHeadersChange={setHeaders}
            onQueryChange={setQueryParams}
            onBodyChange={(next) => setBody(next)}
            preRequestScript={preScriptDraft}
            testScript={testScriptDraft}
            onPreRequestChange={handlePreScriptChange}
            onTestScriptChange={handleTestScriptChange}
            envSuggestions={envSuggestions}
            realtimeContent={realtimePanel}
            scriptConsoleContent={<ScriptConsole logs={scriptLogs} onClear={clearScriptLogs} />}
          />

          {(jsonError ||
            datasetError ||
            profileError ||
            realtimeSettingsError ||
            scriptError ||
            missingVariables.length > 0) && (
            <div className="space-y-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
              {jsonError && <p>{jsonError}</p>}
              {datasetError && <p>{datasetError}</p>}
              {profileError && <p>{profileError}</p>}
              {realtimeSettingsError && <p>{realtimeSettingsError}</p>}
              {scriptError && <p>{scriptError}</p>}
              {missingVariables.length > 0 && (
                <p>Dataset is missing variables: {missingVariables.join(", ")}</p>
              )}
            </div>
          )}

          {editableVariables.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">Variables in Request</p>
                  <p className="text-xs text-mutedForeground">Hover a variable to edit its value.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {editableVariables.map((variable) => (
                  <VariableHoverEditor key={variable} name={variable} />
                ))}
              </div>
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

      {performancePanelOpen ? (
        <Card className="h-fit lg:order-last lg:col-span-2 xl:col-span-1 xl:order-none xl:sticky xl:top-24">
          <CardHeader className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Test Settings</CardTitle>
              <p className="text-sm text-mutedForeground">Tune concurrency and capture options.</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setPerformancePanelOpen(false)}
              title="Collapse Test Settings"
            >
              <PanelRightClose className="h-4 w-4" />
            </Button>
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
          <p className="text-xs text-mutedForeground">Tip: Press Cmd/Ctrl + Enter to run.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="h-fit lg:order-last lg:col-span-2 xl:col-span-1 xl:order-none xl:sticky xl:top-24">
          <CardHeader className="flex items-center justify-center p-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setPerformancePanelOpen(true)}
              title="Expand Test Settings"
            >
              <PanelRightOpen className="h-5 w-5" />
            </Button>
          </CardHeader>
        </Card>
      )}

      <CurlImportModal
        open={curlOpen}
        onOpenChange={setCurlOpen}
        onImport={(config) => {
          applyRequestConfig({ ...currentConfig, ...config });
        }}
      />

      <FolderRunnerPanel />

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

function parseSubprotocols(raw: string) {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function makeRequestName(method: string, rawUrl: string) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return `${method.toUpperCase()} Request`;
  const [path] = trimmed.split("?", 1);
  return `${method.toUpperCase()} ${path}`;
}
