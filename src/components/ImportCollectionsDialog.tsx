import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { isDesktop, openJsonFile } from "@/lib/desktop";
import {
  type ExportPayload,
  parseExportPayload,
  summarizeExportPayload,
  type ExportSummary,
} from "@/lib/collectionTransfer";
import { flattenFolders, type CollectionNode } from "@/state/collectionsStore";

interface ImportCollectionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  root: CollectionNode;
  onImport: (targetFolderId: string, node: CollectionNode) => void;
}

export function ImportCollectionsDialog({ open, onOpenChange, root, onImport }: ImportCollectionsDialogProps) {
  const [payload, setPayload] = useState<ExportPayload | null>(null);
  const [preview, setPreview] = useState<ExportSummary | null>(null);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [targetFolderId, setTargetFolderId] = useState(root.id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const folderOptions = useMemo(() => flattenFolders(root), [root]);

  useEffect(() => {
    if (!open) return;
    setPayload(null);
    setPreview(null);
    setError("");
    setFileName("");
    setTargetFolderId(root.id);
  }, [open, root.id]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleFileContent = (content: string, name?: string) => {
    const result = parseExportPayload(content);
    if (result.error) {
      setError(result.error);
      setPayload(null);
      setPreview(null);
      return;
    }
    if (!result.payload) return;
    setError("");
    setPayload(result.payload);
    setPreview(summarizeExportPayload(result.payload));
    if (name) setFileName(name);
  };

  const handleOpenFile = async () => {
    if (!isDesktop()) return;
    const result = await openJsonFile();
    if (!result) return;
    handleFileContent(result.content, result.name);
  };

  const handleImport = () => {
    if (!payload) return;
    if (payload.type === "collection") {
      const children = payload.collection.children ?? [];
      children.forEach((child) => {
        onImport(targetFolderId, child);
      });
    } else {
      const node = payload.type === "folder" ? payload.folder : payload.request;
      onImport(targetFolderId, node);
    }
    onOpenChange(false);
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000]">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="fixed left-1/2 top-1/2 z-[1001] w-[min(600px,90vw)] max-h-[80vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">Import JSON</h2>
            <p className="text-sm text-mutedForeground">
              Upload a Burst export or Postman collection JSON file to import folders and requests.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Select JSON file</p>
              <p className="text-xs text-mutedForeground">Choose a Postman or Burst export JSON file.</p>
            </div>
            <Input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="file:mr-3 file:rounded-lg file:border file:border-border file:bg-muted/40 file:px-3 file:py-1.5 file:text-xs file:text-foreground hover:file:bg-muted"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  handleFileContent(String(reader.result ?? ""), file.name);
                };
                reader.onerror = () => {
                  setError("Failed to read file.");
                };
                reader.readAsText(file);
              }}
            />
            {isDesktop() && (
              <Button variant="ghost" size="sm" onClick={handleOpenFile}>
                Use system file picker
              </Button>
            )}
          </div>

          {fileName && <p className="text-xs text-mutedForeground">File: {fileName}</p>}

          {preview && (
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm">
              <p className="font-semibold text-foreground">Preview</p>
              <div className="mt-2 space-y-1 text-xs text-mutedForeground">
                <p>
                  Type:{" "}
                  {preview.type === "collection" ? "All folders" : preview.type === "folder" ? "Folder" : "Request"}
                </p>
                <p>Name: {preview.name}</p>
                {preview.type !== "request" && <p>Folders: {preview.folders}</p>}
                <p>Requests: {preview.requests}</p>
              </div>
            </div>
          )}

          {payload && (
            <div className="space-y-2">
              <Label>Import Into Folder</Label>
              <Select value={targetFolderId} onValueChange={(value) => setTargetFolderId(value)}>
                <SelectTrigger className="h-10">
                  <span className="text-sm">
                    {folderOptions.find((folder) => folder.id === targetFolderId)?.name ?? "Select folder"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {folderOptions.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      <span style={{ marginLeft: folder.depth * 10 }}>{folder.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={!payload}>
            Import
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
