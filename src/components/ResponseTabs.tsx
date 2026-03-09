import { useEffect, useMemo, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Check } from "lucide-react";
import type { ExecuteResponse } from "@/api/types";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface ResponseTabsProps {
  response: ExecuteResponse;
}

export function ResponseTabs({ response }: ResponseTabsProps) {
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("pretty");
  const [expanded, setExpanded] = useState(false);
  const [wrapLines, setWrapLines] = useState(true);

  const bodyText = response.body ?? "";
  const TRUNCATION_SUFFIX = "\n...[truncated]";
  const isTruncated = bodyText.endsWith(TRUNCATION_SUFFIX);
  const truncatedBody = isTruncated ? bodyText.slice(0, -TRUNCATION_SUFFIX.length) : bodyText;
  const bodySize = response.size || bodyText.length;
  const LARGE_RESPONSE_BYTES = 2 * 1024 * 1024;
  const PREVIEW_CHARS = 80 * 1024;
  const isLarge = bodySize > LARGE_RESPONSE_BYTES;

  const displayText = useMemo(() => {
    if (!truncatedBody) return "";
    if (!isLarge || expanded) return truncatedBody;
    return truncatedBody.slice(0, PREVIEW_CHARS);
  }, [expanded, isLarge, truncatedBody]);

  const contentType = useMemo(() => {
    if (!response.headers) return "";
    for (const [key, value] of Object.entries(response.headers)) {
      if (key.toLowerCase() === "content-type") {
        return value;
      }
    }
    return "";
  }, [response.headers]);

  const parsedJson = useMemo(() => {
    if (!truncatedBody) return null;
    if (isLarge && !expanded) return null;
    try {
      return JSON.parse(truncatedBody);
    } catch {
      return null;
    }
  }, [expanded, isLarge, truncatedBody]);

  const isJson = useMemo(() => {
    if (contentType.toLowerCase().includes("application/json")) return true;
    return parsedJson !== null;
  }, [contentType, parsedJson]);

  const prettyJson = useMemo(() => {
    if (parsedJson !== null) return JSON.stringify(parsedJson, null, 2);
    return displayText;
  }, [displayText, parsedJson]);

  useEffect(() => {
    if (!bodyText) {
      setTab("raw");
      return;
    }
    setTab(isJson ? "pretty" : "raw");
  }, [bodyText, isJson]);

  useEffect(() => {
    setExpanded(false);
  }, [response.body]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(response.body ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  const sizeWarning = bodySize > 10 * 1024 * 1024;

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="pretty" disabled={!response.body}>
            Pretty
          </TabsTrigger>
          <TabsTrigger value="raw">Raw</TabsTrigger>
          <TabsTrigger value="headers">Headers</TabsTrigger>
        </TabsList>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">Status: {formatStatus(response.status)}</Badge>
          <Badge variant="outline">Time: {response.durationMs} ms</Badge>
          <Badge variant="outline">Size: {formatBytes(bodySize)}</Badge>
        </div>
      </div>

        {sizeWarning && (
          <div className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Large response detected (over 10MB). Rendering may be slower.
          </div>
        )}
        {isTruncated && (
          <div className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Response was truncated. Increase “Max Response Body Size” in Test Settings to capture more.
          </div>
        )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          Copy Response
        </Button>
        {isLarge && (
          <Button size="sm" variant="outline" onClick={() => setExpanded((prev) => !prev)}>
            {expanded ? "Collapse Preview" : "Show Full Response"}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setWrapLines((prev) => !prev)}
          disabled={!bodyText}
        >
          {wrapLines ? "Disable Wrap" : "Wrap Lines"}
        </Button>
      </div>

      <TabsContent value="pretty" className="mt-4 overflow-x-hidden">
        <div className="rounded-xl border border-border bg-muted/30 p-3 max-w-full overflow-hidden">
          {isLarge && !expanded && (
            <div className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Showing preview only. Click &quot;Show Full Response&quot; to render the entire payload.
            </div>
          )}
          {isTruncated && parsedJson === null && (
            <div className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Pretty view is unavailable because the response was truncated.
            </div>
          )}
          <div className="h-[500px] w-full max-w-full overflow-auto overflow-x-auto">
            <SyntaxHighlighter
              language={parsedJson !== null || isJson ? "json" : "text"}
              style={oneDark}
              customStyle={{
                background: "transparent",
                margin: 0,
                maxWidth: "100%",
                width: "100%",
                whiteSpace: wrapLines ? "pre-wrap" : "pre",
                wordBreak: wrapLines ? "break-word" : "normal",
                overflowWrap: wrapLines ? "anywhere" : "normal",
                overflowX: wrapLines ? "hidden" : "auto",
              }}
              wrapLongLines={wrapLines}
            >
              {prettyJson}
            </SyntaxHighlighter>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="raw" className="mt-4">
        <div className="rounded-xl border border-border bg-muted/30 p-3 max-w-full overflow-hidden">
          {isLarge && !expanded && (
            <div className="mb-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Showing preview only. Click &quot;Show Full Response&quot; to render the entire payload.
            </div>
          )}
          <div className="h-[500px] w-full max-w-full overflow-auto overflow-x-auto">
            <pre
              className={
                wrapLines
                  ? "min-w-0 max-w-full whitespace-pre-wrap break-words font-mono text-xs [overflow-wrap:anywhere]"
                  : "min-w-0 max-w-full whitespace-pre font-mono text-xs"
              }
            >
              {displayText}
            </pre>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="headers" className="mt-4">
        <div className="rounded-xl border border-border bg-muted/30 p-3 max-w-full overflow-hidden">
          {response.headers && Object.keys(response.headers).length > 0 ? (
            <div className="w-full overflow-x-auto">
              <table className="w-full table-fixed text-xs">
              <thead className="text-mutedForeground">
                <tr>
                  <th className="px-2 py-2 text-left font-medium">Key</th>
                  <th className="px-2 py-2 text-left font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(response.headers).map(([key, value]) => (
                  <tr key={key} className="border-t border-border/60">
                    <td className="px-2 py-2 font-mono text-foreground/80 break-words">{key}</td>
                    <td className="px-2 py-2 text-foreground/80 break-words">{value}</td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-mutedForeground">No headers captured.</p>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}

function formatBytes(value: number) {
  if (!value) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatStatus(status: number) {
  if (!status) return "Error";
  const map: Record<number, string> = {
    200: "OK",
    201: "Created",
    202: "Accepted",
    204: "No Content",
    301: "Moved Permanently",
    302: "Found",
    304: "Not Modified",
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    409: "Conflict",
    422: "Unprocessable Entity",
    429: "Too Many Requests",
    500: "Internal Server Error",
    502: "Bad Gateway",
    503: "Service Unavailable",
  };
  return map[status] ? `${status} ${map[status]}` : String(status);
}
