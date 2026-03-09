import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { parseCurlCommand } from "@/lib/curl";
import type { BuilderRequestConfig } from "@/state/requestStore";

interface CurlImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (config: Partial<BuilderRequestConfig>) => void;
}

export function CurlImportModal({ open, onOpenChange, onImport }: CurlImportModalProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setValue("");
      setError("");
    }
  }, [open]);

  const handleParse = () => {
    try {
      const parsed = parseCurlCommand(value);
      onImport({
        method: parsed.method,
        url: parsed.url,
        headers: parsed.headers,
        queryParams: parsed.queryParams,
        body: parsed.body,
      });
      setValue("");
      setError("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to parse cURL command.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import cURL</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Textarea
            className="min-h-[200px] font-mono text-xs"
            placeholder="Paste a curl command here..."
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="gradient" onClick={handleParse}>
              Import
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
