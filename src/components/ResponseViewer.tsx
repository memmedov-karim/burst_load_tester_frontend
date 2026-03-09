import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";
import type { ExecuteResponse } from "@/api/types";
import { ResponseTabs } from "@/components/ResponseTabs";

interface ResponseViewerProps {
  response: ExecuteResponse | null;
  error?: string;
  loading?: boolean;
}

export function ResponseViewer({ response, error }: ResponseViewerProps) {
  if (!response && !error) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Response</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        ) : null}
        {response && <ResponseTabs response={response} />}
      </CardContent>
    </Card>
  );
}
