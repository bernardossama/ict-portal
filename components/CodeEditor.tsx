"use client";
import Editor from "@monaco-editor/react";

export default function CodeEditor({
  language,
  value,
  onChange,
  height = 260,
}: {
  language: string;
  value: string;
  onChange: (v: string) => void;
  height?: number;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-slate-300">
      <Editor
        height={height}
        language={language}
        value={value}
        onChange={(v) => onChange(v ?? "")}
        theme="vs-dark"
        options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false, tabSize: 4, automaticLayout: true }}
      />
    </div>
  );
}
