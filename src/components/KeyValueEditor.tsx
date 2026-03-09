import { useCallback, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import type { KeyValue } from "@/api/types";
import { cn } from "@/lib/utils";
import { getSuggestionContextWithEnv } from "@/lib/variables";

interface KeyValueEditorProps {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  placeholders?: { key?: string; value?: string };
  className?: string;
  suggestions?: string[];
}

export function KeyValueEditor({ rows, onChange, placeholders, className, suggestions: envSuggestions = [] }: KeyValueEditorProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [suggestionStart, setSuggestionStart] = useState<number | null>(null);
  const [activeField, setActiveField] = useState<{ index: number; field: "key" | "value" } | null>(null);
  const activeInputRef = useRef<HTMLInputElement | null>(null);

  const updateRow = useCallback(
    (index: number, patch: Partial<KeyValue>) => {
      const next = rows.map((row, i) => (i === index ? { ...row, ...patch } : row));
      onChange(next);
    },
    [rows, onChange]
  );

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
    (value: string, index: number, field: "key" | "value") => {
      const input = activeInputRef.current;
      if (!input) return;
      const cursor = input.selectionStart ?? value.length;
      if (suggestionStart === null) return;

      const selected = suggestions[activeSuggestion];
      if (!selected) return;

      const before = value.slice(0, suggestionStart);
      const after = value.slice(cursor);
      const nextValue = `${before}{{${selected}}}${after}`;
      updateRow(index, { [field]: nextValue });
      setSuggestions([]);
      setSuggestionStart(null);

      requestAnimationFrame(() => {
        const nextCursor = before.length + selected.length + 4;
        input.setSelectionRange(nextCursor, nextCursor);
        input.focus();
      });
    },
    [activeSuggestion, suggestionStart, suggestions, updateRow]
  );

  const removeRow = useCallback(
    (index: number) => {
      const next = rows.filter((_, i) => i !== index);
      onChange(next.length === 0 ? [{ key: "", value: "" }] : next);
    },
    [rows, onChange]
  );

  const addRow = useCallback(() => {
    onChange([...rows, { key: "", value: "" }]);
  }, [rows, onChange]);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="grid grid-cols-[1fr_1.2fr_auto] gap-2 text-xs uppercase tracking-wide text-mutedForeground">
        <span>Key</span>
        <span>Value</span>
        <span />
      </div>
      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={index} className="grid grid-cols-[1fr_1.2fr_auto] items-center gap-2">
            <div className="relative">
              <Input
                placeholder={placeholders?.key ?? "Header"}
                value={row.key}
                onChange={(event) => {
                  updateRow(index, { key: event.target.value });
                  updateSuggestions(event.target.value, event.target.selectionStart ?? event.target.value.length);
                }}
                onFocus={(event) => {
                  activeInputRef.current = event.currentTarget;
                  setActiveField({ index, field: "key" });
                  updateSuggestions(event.currentTarget.value, event.currentTarget.selectionStart ?? event.currentTarget.value.length);
                }}
                onKeyDown={(event) => {
                  if (!suggestions.length || activeField?.index !== index || activeField?.field !== "key") return;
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
                    insertSuggestion(event.currentTarget.value, index, "key");
                    return;
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setSuggestions([]);
                    setSuggestionStart(null);
                  }
                }}
              />
              {suggestions.length > 0 && activeField?.index === index && activeField?.field === "key" && (
                <div className="absolute left-0 top-full z-10 mt-2 w-56 rounded-xl border border-border bg-popover p-2 shadow-lg">
                  <p className="mb-2 text-[11px] uppercase tracking-wide text-mutedForeground">Suggestions</p>
                  <div className="space-y-1">
                    {suggestions.map((item, suggestionIndex) => (
                      <button
                        key={item}
                        type="button"
                        className={cn(
                          "flex w-full items-center rounded-md px-2 py-1 text-xs font-mono text-left transition",
                          suggestionIndex === activeSuggestion
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/80 hover:bg-muted"
                        )}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setActiveSuggestion(suggestionIndex);
                          insertSuggestion(row.key, index, "key");
                        }}
                      >
                        {`{{${item}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <Input
                placeholder={placeholders?.value ?? "Value"}
                value={row.value}
                onChange={(event) => {
                  updateRow(index, { value: event.target.value });
                  updateSuggestions(event.target.value, event.target.selectionStart ?? event.target.value.length);
                }}
                onFocus={(event) => {
                  activeInputRef.current = event.currentTarget;
                  setActiveField({ index, field: "value" });
                  updateSuggestions(event.currentTarget.value, event.currentTarget.selectionStart ?? event.currentTarget.value.length);
                }}
                onKeyDown={(event) => {
                  if (!suggestions.length || activeField?.index !== index || activeField?.field !== "value") return;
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
                    insertSuggestion(event.currentTarget.value, index, "value");
                    return;
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setSuggestions([]);
                    setSuggestionStart(null);
                  }
                }}
              />
              {suggestions.length > 0 && activeField?.index === index && activeField?.field === "value" && (
                <div className="absolute left-0 top-full z-10 mt-2 w-56 rounded-xl border border-border bg-popover p-2 shadow-lg">
                  <p className="mb-2 text-[11px] uppercase tracking-wide text-mutedForeground">Suggestions</p>
                  <div className="space-y-1">
                    {suggestions.map((item, suggestionIndex) => (
                      <button
                        key={item}
                        type="button"
                        className={cn(
                          "flex w-full items-center rounded-md px-2 py-1 text-xs font-mono text-left transition",
                          suggestionIndex === activeSuggestion
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/80 hover:bg-muted"
                        )}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setActiveSuggestion(suggestionIndex);
                          insertSuggestion(row.value, index, "value");
                        }}
                      >
                        {`{{${item}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => removeRow(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={addRow}>
        <Plus className="h-4 w-4" />
        Add row
      </Button>
    </div>
  );
}
