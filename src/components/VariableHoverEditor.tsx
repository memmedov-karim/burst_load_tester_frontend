import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useEnvironmentStore } from "@/state/environmentStore";

interface VariableHoverEditorProps {
  name: string;
}

export function VariableHoverEditor({ name }: VariableHoverEditorProps) {
  const { environments, activeEnvironmentId, setVariable } = useEnvironmentStore();
  const [envId, setEnvId] = useState<string>("");
  const selectedEnv = useMemo(
    () => environments.find((env) => env.id === envId) ?? environments[0],
    [envId, environments]
  );
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (activeEnvironmentId) {
      setEnvId(activeEnvironmentId);
    } else if (environments[0]) {
      setEnvId(environments[0].id);
    }
  }, [activeEnvironmentId, environments]);

  useEffect(() => {
    const value = selectedEnv?.variables?.[name] ?? "";
    setDraft(String(value));
  }, [name, selectedEnv?.id, selectedEnv?.variables]);

  if (!selectedEnv) {
    return (
      <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs">
        {`{{${name}}}`}
      </Badge>
    );
  }

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => {
        if (closeTimer.current) window.clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (closeTimer.current) window.clearTimeout(closeTimer.current);
        closeTimer.current = window.setTimeout(() => setOpen(false), 150);
      }}
    >
      <Badge
        variant="secondary"
        className="cursor-pointer rounded-full px-3 py-1 text-xs"
        onClick={() => setOpen((prev) => !prev)}
      >
        {`{{${name}}}`}
      </Badge>
      {open && (
        <div
          className="absolute left-0 top-full z-40 mt-2 w-64 rounded-xl border border-border bg-popover/95 p-3 shadow-xl backdrop-blur"
          onMouseEnter={() => {
            if (closeTimer.current) window.clearTimeout(closeTimer.current);
            setOpen(true);
          }}
          onMouseLeave={() => {
            if (closeTimer.current) window.clearTimeout(closeTimer.current);
            closeTimer.current = window.setTimeout(() => setOpen(false), 150);
          }}
        >
        <div className="space-y-2">
          <Label className="text-xs">Environment</Label>
          <Select value={selectedEnv.id} onValueChange={setEnvId}>
            <SelectTrigger className="h-9">
              <span className="text-xs">{selectedEnv.name}</span>
            </SelectTrigger>
            <SelectContent>
              {environments.map((env) => (
                <SelectItem key={env.id} value={env.id}>
                  {env.name}
                  {env.id === activeEnvironmentId ? " (Active)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 space-y-2">
          <Label className="text-xs">Value</Label>
          <Input
            value={draft}
            placeholder="Enter value"
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[10px] text-mutedForeground">Variable: {name}</span>
          <div className="flex items-center gap-2">
            {saved && (
              <span className="text-[10px] uppercase tracking-wide text-emerald-300">Saved</span>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setVariable(selectedEnv.id, name, draft);
                setSaved(true);
                window.setTimeout(() => setSaved(false), 1200);
                window.setTimeout(() => setOpen(false), 200);
              }}
            >
              Save
            </Button>
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
