import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { autocompletion, completionKeymap, type CompletionContext } from "@codemirror/autocomplete";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { oneDark } from "@codemirror/theme-one-dark";

interface ScriptEditorProps {
  value: string;
  onChange: (value: string) => void;
  envSuggestions?: string[];
  placeholder?: string;
}

const baseCompletions = [
  { label: "env", type: "variable", detail: "Environment API" },
  { label: "env.get", type: "function", detail: "env.get(key)" },
  { label: "env.set", type: "function", detail: "env.set(key, value)" },
  { label: "env.unset", type: "function", detail: "env.unset(key)" },
  { label: "request", type: "variable", detail: "Request context" },
  { label: "request.url", type: "property", detail: "Request URL" },
  { label: "request.method", type: "property", detail: "HTTP method" },
  { label: "request.headers", type: "property", detail: "Request headers" },
  { label: "request.body", type: "property", detail: "Request body" },
  { label: "response", type: "variable", detail: "Response context" },
  { label: "response.status", type: "property", detail: "Status code" },
  { label: "response.headers", type: "property", detail: "Response headers" },
  { label: "response.json", type: "function", detail: "response.json()" },
  { label: "response.text", type: "function", detail: "response.text()" },
  { label: "console.log", type: "function", detail: "Log output" },
  { label: "console.warn", type: "function", detail: "Warning output" },
  { label: "console.error", type: "function", detail: "Error output" },
];

export function ScriptEditor({ value, onChange, envSuggestions = [], placeholder }: ScriptEditorProps) {
  const extensions = useMemo(() => {
    const completions = [
      ...baseCompletions,
      ...envSuggestions.map((name) => ({ label: name, type: "variable", detail: "Environment variable" })),
    ];
    const completionSource = (context: CompletionContext) => {
      const word = context.matchBefore(/[\\w.$]+/);
      if (!word && !context.explicit) return null;
      const from = word ? word.from : context.pos;
      return {
        from,
        options: completions,
        validFor: /[\\w.$]+/,
      };
    };
    return [
      lineNumbers(),
      javascript({ typescript: false, jsx: false }),
      autocompletion({ override: [completionSource], activateOnTyping: true }),
      keymap.of(completionKeymap),
      oneDark,
      EditorView.lineWrapping,
      EditorView.theme({
        "&": {
          fontSize: "12px",
          backgroundColor: "transparent",
        },
        ".cm-editor": {
          backgroundColor: "transparent",
        },
        ".cm-scroller": {
          backgroundColor: "transparent",
        },
        ".cm-content": {
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, \"Liberation Mono\", \"Courier New\", monospace",
        },
        ".cm-gutters": {
          backgroundColor: "transparent",
          border: "none",
        },
      }),
    ];
  }, [envSuggestions]);

  return (
    <div className="rounded-xl border border-border bg-slate-950/70 text-slate-100">
      <CodeMirror
        value={value}
        height="220px"
        placeholder={placeholder}
        extensions={extensions}
        onChange={(val) => onChange(val)}
        theme={oneDark}
        basicSetup={{
          lineNumbers: false,
          foldGutter: false,
          highlightActiveLine: true,
          highlightActiveLineGutter: false,
        }}
      />
    </div>
  );
}
