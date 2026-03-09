import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KeyValueEditor } from "@/components/KeyValueEditor";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { KeyValue, RequestBody } from "@/api/types";
import { cn } from "@/lib/utils";
import {
  containsTemplateVariables,
  getSuggestionContextWithEnv,
  validateTemplateJson,
} from "@/lib/variables";
import { ScriptEditor } from "@/components/ScriptEditor";

interface RequestTabsProps {
  headers: KeyValue[];
  queryParams: KeyValue[];
  body: RequestBody;
  onHeadersChange: (rows: KeyValue[]) => void;
  onQueryChange: (rows: KeyValue[]) => void;
  onBodyChange: (body: RequestBody) => void;
  preRequestScript: string;
  testScript: string;
  onPreRequestChange: (script: string) => void;
  onTestScriptChange: (script: string) => void;
  envSuggestions?: string[];
  realtimeContent?: ReactNode;
  scriptConsoleContent?: ReactNode;
}

const bodyOptions: RequestBody["type"][] = ["none", "raw", "json"];

export function RequestTabs({
  headers,
  queryParams,
  body,
  onHeadersChange,
  onQueryChange,
  onBodyChange,
  preRequestScript,
  testScript,
  onPreRequestChange,
  onTestScriptChange,
  envSuggestions = [],
  realtimeContent,
  scriptConsoleContent,
}: RequestTabsProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [suggestionStart, setSuggestionStart] = useState<number | null>(null);

  const jsonStatus = useMemo(() => {
    if (body.type !== "json") return null;
    if (!body.raw) return null;
    return validateTemplateJson(body.raw) ? "valid" : "invalid";
  }, [body]);

  const hasTemplateVars = useMemo(() => {
    if (body.type !== "json") return false;
    return containsTemplateVariables(body.raw ?? "");
  }, [body]);

  const updateSuggestions = useCallback((value: string, cursor: number) => {
    const context = getSuggestionContextWithEnv(value, cursor, envSuggestions);
    if (!context) {
      setSuggestions([]);
      setSuggestionStart(null);
      return;
    }
    setSuggestions(context.suggestions);
    setActiveSuggestion(0);
    setSuggestionStart(context.start);
  }, [envSuggestions]);

  const insertSuggestion = useCallback(
    (value: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const cursor = textarea.selectionStart ?? value.length;
      if (suggestionStart === null) return;

      const selected = suggestions[activeSuggestion];
      if (!selected) return;

      const before = value.slice(0, suggestionStart);
      const after = value.slice(cursor);
      const nextValue = `${before}{{${selected}}}${after}`;
      onBodyChange({ type: body.type, raw: nextValue });
      setSuggestions([]);
      setSuggestionStart(null);

      requestAnimationFrame(() => {
        const nextCursor = before.length + selected.length + 4;
        textarea.setSelectionRange(nextCursor, nextCursor);
        textarea.focus();
      });
    },
    [activeSuggestion, body.type, onBodyChange, suggestionStart, suggestions]
  );

  return (
    <Tabs defaultValue="headers" className="w-full">
      <TabsList>
        <TabsTrigger value="headers">Headers</TabsTrigger>
        <TabsTrigger value="query">Query Params</TabsTrigger>
        <TabsTrigger value="body">Body</TabsTrigger>
        <TabsTrigger value="pre">Pre-request Script</TabsTrigger>
        <TabsTrigger value="test">Test Script</TabsTrigger>
        {realtimeContent ? <TabsTrigger value="realtime">Realtime</TabsTrigger> : null}
      </TabsList>

      <TabsContent value="headers">
        <KeyValueEditor
          rows={headers}
          onChange={onHeadersChange}
          placeholders={{ key: "Authorization", value: "Bearer ..." }}
          suggestions={envSuggestions}
        />
      </TabsContent>

      <TabsContent value="query">
        <KeyValueEditor
          rows={queryParams}
          onChange={onQueryChange}
          placeholders={{ key: "q", value: "search term" }}
          suggestions={envSuggestions}
        />
      </TabsContent>

      <TabsContent value="body">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {bodyOptions.map((option) => (
              <Button
                key={option}
                type="button"
                variant={body.type === option ? "secondary" : "outline"}
                size="sm"
                onClick={() => onBodyChange({ type: option, raw: "" })}
              >
                {option.toUpperCase()}
              </Button>
            ))}
            {jsonStatus && (
              <Badge variant={jsonStatus === "valid" ? "success" : "danger"}>
                {jsonStatus === "valid"
                  ? hasTemplateVars
                    ? "Template JSON valid"
                    : "JSON valid"
                  : "JSON invalid"}
              </Badge>
            )}
          </div>

          {body.type !== "none" && (
            <div className={cn("relative rounded-xl border border-border bg-muted/40 p-3")}> 
              <Textarea
                ref={textareaRef}
                className="min-h-[180px] bg-transparent font-mono text-xs"
                placeholder={body.type === "json" ? "{ \"key\": \"value\" }" : "Raw request body"}
                value={body.raw ?? ""}
                onChange={(event) => {
                  const raw = event.target.value;
                  if (body.type === "json") {
                    onBodyChange({ type: "json", raw });
                  } else {
                    onBodyChange({ type: "raw", raw });
                  }
                  updateSuggestions(raw, event.target.selectionStart ?? raw.length);
                }}
                onKeyDown={(event) => {
                  if (!suggestions.length) return;
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setActiveSuggestion((prev) => (prev + 1) % suggestions.length);
                    return;
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setActiveSuggestion((prev) => (prev - 1 + suggestions.length) % suggestions.length);
                    return;
                  }
                  if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    insertSuggestion(event.currentTarget.value);
                    return;
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setSuggestions([]);
                    setSuggestionStart(null);
                  }
                }}
              />
              {suggestions.length > 0 && (
                <div className="absolute left-4 top-full z-10 mt-2 w-64 rounded-xl border border-border bg-popover p-2 shadow-lg">
                  <p className="mb-2 text-[11px] uppercase tracking-wide text-mutedForeground">Suggestions</p>
                  <div className="space-y-1">
                    {suggestions.map((item, index) => (
                      <button
                        key={item}
                        type="button"
                        className={cn(
                          "flex w-full items-center rounded-md px-2 py-1 text-xs font-mono text-left transition",
                          index === activeSuggestion ? "bg-accent text-accent-foreground" : "text-foreground/80 hover:bg-muted"
                        )}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setActiveSuggestion(index);
                          insertSuggestion(body.raw ?? "");
                        }}
                      >
                        {`{{${item}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {body.type === "json" && hasTemplateVars && (
                <div className="mt-3 rounded-xl border border-border bg-muted/60 p-3 text-xs">
                  <p className="mb-2 text-mutedForeground">Template preview</p>
                  <div className="whitespace-pre-wrap font-mono text-xs leading-relaxed">
                    {renderHighlightedTemplate(body.raw ?? "")}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="pre">
        <div className="space-y-2">
          <p className="text-xs text-mutedForeground">
            Run before sending the request. Use env.get/set/unset.
          </p>
          <ScriptEditor
            value={preRequestScript}
            onChange={onPreRequestChange}
            envSuggestions={envSuggestions}
            placeholder={`// Example\n// env.set(\"timestamp\", Date.now())`}
          />
          {scriptConsoleContent}
        </div>
      </TabsContent>

      <TabsContent value="test">
        <div className="space-y-2">
          <p className="text-xs text-mutedForeground">
            Run after receiving the response. Use response.json(), response.text(), response.headers.
          </p>
          <ScriptEditor
            value={testScript}
            onChange={onTestScriptChange}
            envSuggestions={envSuggestions}
            placeholder={`// Example\n// const data = response.json()\n// env.set(\"userId\", data.user.id)`}
          />
          {scriptConsoleContent}
        </div>
      </TabsContent>

      {realtimeContent ? <TabsContent value="realtime">{realtimeContent}</TabsContent> : null}
    </Tabs>
  );
}

function renderHighlightedTemplate(raw: string) {
  const parts: Array<{ text: string; isVar: boolean }> = [];
  const regex = /{{\\s*([a-zA-Z0-9_.:+-]+)\\s*}}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: raw.slice(lastIndex, match.index), isVar: false });
    }
    parts.push({ text: match[0], isVar: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < raw.length) {
    parts.push({ text: raw.slice(lastIndex), isVar: false });
  }

  return parts.map((part, index) => (
    <span key={index} className={part.isVar ? "text-sky-300" : "text-foreground/80"}>
      {part.text}
    </span>
  ));
}
