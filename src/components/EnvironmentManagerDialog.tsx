import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { KeyValueEditor } from "@/components/KeyValueEditor";
import { useEnvironmentStore } from "@/state/environmentStore";
import {
  buildEnvironmentExportPayload,
  type EnvironmentExportPayload,
  parseEnvInput,
  validateEnvironmentExport,
} from "@/lib/environment";
import { isDesktop, openJsonFile, saveJsonFile } from "@/lib/desktop";
import { cn } from "@/lib/utils";

interface EnvironmentManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EnvironmentManagerDialog({ open, onOpenChange }: EnvironmentManagerDialogProps) {
  const {
    environments,
    activeEnvironmentId,
    setActiveEnvironment,
    createEnvironment,
    renameEnvironment,
    deleteEnvironment,
    duplicateEnvironment,
    setVariables,
    importEnvironments,
  } = useEnvironmentStore();
  const [selectedId, setSelectedId] = useState<string | null>(activeEnvironmentId);
  const [nameDraft, setNameDraft] = useState("");
  const [newEnvName, setNewEnvName] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [variableRows, setVariableRows] = useState<Array<{ key: string; value: string }>>([{ key: "", value: "" }]);
  const [envImportPayload, setEnvImportPayload] = useState<EnvironmentExportPayload | null>(null);
  const [envImportError, setEnvImportError] = useState("");
  const [envImportFileName, setEnvImportFileName] = useState("");
  const [envImportLoading, setEnvImportLoading] = useState(false);

  const selectedEnv = useMemo(
    () => environments.find((env) => env.id === (selectedId ?? activeEnvironmentId)) ?? environments[0],
    [activeEnvironmentId, environments, selectedId]
  );

  useEffect(() => {
    if (!open) return;
    setSelectedId(activeEnvironmentId);
    setNewEnvName("");
    setImportText("");
    setImportError("");
    setEnvImportPayload(null);
    setEnvImportError("");
    setEnvImportFileName("");
    setEnvImportLoading(false);
  }, [activeEnvironmentId, open]);

  useEffect(() => {
    setNameDraft(selectedEnv?.name ?? "");
  }, [selectedEnv?.id, selectedEnv?.name]);

  useEffect(() => {
    const entries = Object.entries(selectedEnv?.variables ?? {});
    const nextRows = entries.length ? entries.map(([key, value]) => ({ key, value })) : [{ key: "", value: "" }];
    setVariableRows(nextRows);
  }, [open, selectedEnv?.id]);

  const handleVariablesChange = (rows: Array<{ key: string; value: string }>) => {
    if (!selectedEnv) return;
    setVariableRows(rows.length ? rows : [{ key: "", value: "" }]);
    const next: Record<string, string> = {};
    rows.forEach((row) => {
      const key = row.key.trim();
      if (!key) return;
      next[key] = row.value ?? "";
    });
    setVariables(selectedEnv.id, next);
  };

  const handleImport = () => {
    if (!selectedEnv) return;
    const result = parseEnvInput(importText);
    if (result.error) {
      setImportError(result.error);
      return;
    }
    const merged = { ...selectedEnv.variables, ...(result.variables ?? {}) };
    setVariables(selectedEnv.id, merged);
    setImportError("");
    setImportText("");
  };

  const handleExportEnvironments = async () => {
    const payload = buildEnvironmentExportPayload(environments, activeEnvironmentId ?? null);
    const content = JSON.stringify(payload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `environments-${dateStamp}.json`;
    if (isDesktop()) {
      const result = await saveJsonFile({ defaultPath: fileName, content });
      if (result?.canceled) return;
      return;
    }
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleEnvironmentFileContent = (content: string, name?: string) => {
    const result = validateEnvironmentExport(content);
    if (result.error) {
      setEnvImportError(result.error);
      setEnvImportPayload(null);
      return;
    }
    if (!result.payload) return;
    setEnvImportError("");
    setEnvImportPayload(result.payload);
    if (name) setEnvImportFileName(name);
  };

  const handleOpenEnvironmentFile = async () => {
    if (!isDesktop()) return;
    setEnvImportLoading(true);
    try {
      const result = await openJsonFile();
      if (!result) return;
      handleEnvironmentFileContent(result.content, result.name);
    } finally {
      setEnvImportLoading(false);
    }
  };

  const handleEnvironmentImport = () => {
    if (!envImportPayload) return;
    importEnvironments({
      environments: envImportPayload.environments,
      activeEnvironmentId: envImportPayload.activeEnvironmentId ?? null,
    });
    setEnvImportPayload(null);
    setEnvImportError("");
    setEnvImportFileName("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Environment Manager</DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-wide text-mutedForeground">Environments</p>
            <div className="space-y-2">
              {environments.map((env) => (
                <button
                  key={env.id}
                  type="button"
                  onClick={() => setSelectedId(env.id)}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-left text-sm transition",
                    env.id === selectedEnv?.id
                      ? "border-primary/40 bg-primary/10 text-foreground"
                      : "border-transparent bg-muted/40 text-mutedForeground hover:border-border"
                  )}
                >
                  <span className="font-medium">{env.name}</span>
                  {env.id === activeEnvironmentId && (
                    <span className="ml-2 text-[10px] uppercase tracking-wide text-emerald-300">Active</span>
                  )}
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              <Input
                placeholder="New environment name"
                value={newEnvName}
                onChange={(event) => setNewEnvName(event.target.value)}
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (!newEnvName.trim()) return;
                  createEnvironment(newEnvName);
                  setNewEnvName("");
                }}
              >
                Create Environment
              </Button>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-semibold text-foreground">Export / Import</p>
              <p className="text-xs text-mutedForeground">
                Export all environments as JSON or import a shared environments file.
              </p>
              <div className="flex flex-col gap-2">
                <Button variant="outline" onClick={handleExportEnvironments}>
                  Export Environments
                </Button>
                {isDesktop() ? (
                  <Button variant="secondary" onClick={handleOpenEnvironmentFile} disabled={envImportLoading}>
                    {envImportLoading ? "Loading..." : "Choose JSON File"}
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
                        handleEnvironmentFileContent(String(reader.result ?? ""), file.name);
                      };
                      reader.readAsText(file);
                    }}
                  />
                )}
                <Button variant="default" onClick={handleEnvironmentImport} disabled={!envImportPayload}>
                  Import Environments
                </Button>
              </div>
              {envImportFileName && <p className="text-xs text-mutedForeground">File: {envImportFileName}</p>}
              {envImportPayload && (
                <div className="rounded-lg border border-border bg-background/60 p-3 text-xs text-mutedForeground">
                  <p>
                    Environments: <span className="text-foreground">{envImportPayload.environments.length}</span>
                  </p>
                  <p>
                    Active environment in file:{" "}
                    <span className="text-foreground">
                      {envImportPayload.activeEnvironmentId ?? "None"}
                    </span>
                  </p>
                </div>
              )}
              {envImportError && <p className="text-xs text-danger">{envImportError}</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <Label>Environment Name</Label>
                <Input
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  onBlur={() => {
                    if (!selectedEnv) return;
                    if (nameDraft.trim() && nameDraft.trim() !== selectedEnv.name) {
                      renameEnvironment(selectedEnv.id, nameDraft.trim());
                    }
                  }}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => selectedEnv && setActiveEnvironment(selectedEnv.id)}>
                  Set Active
                </Button>
                <Button variant="outline" onClick={() => selectedEnv && duplicateEnvironment(selectedEnv.id)}>
                  Duplicate
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!selectedEnv) return;
                    deleteEnvironment(selectedEnv.id);
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Variables</Label>
              <div className="max-h-[320px] overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
                <KeyValueEditor
                  rows={variableRows}
                  onChange={handleVariablesChange}
                  placeholders={{ key: "key", value: "value" }}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
              <p className="text-sm font-semibold text-foreground">Import Variables</p>
              <p className="text-xs text-mutedForeground">Paste .env or JSON and import into this environment.</p>
              <Textarea
                className="min-h-[120px] font-mono text-xs"
                placeholder={"baseUrl=https://dev-api.company.com\ntoken=abc123"}
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  type="file"
                  accept=".env,application/json,text/plain"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setImportText(String(reader.result ?? ""));
                    };
                    reader.readAsText(file);
                  }}
                />
                <Button variant="secondary" onClick={handleImport} disabled={!importText.trim()}>
                  Import
                </Button>
              </div>
              {importError && <p className="text-xs text-danger">{importError}</p>}
            </div>

          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
