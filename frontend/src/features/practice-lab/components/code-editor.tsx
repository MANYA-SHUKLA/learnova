'use client';

import dynamic from 'next/dynamic';
import type { OnMount } from '@monaco-editor/react';
import { PRACTICE_LANGUAGE_META } from '@learnova/constants';
import type { PracticeLanguage } from '@learnova/types';
import { usePracticeEditorStore } from '../store/editor-store';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center text-sm text-white/60">
      Loading editor…
    </div>
  ),
});

const MONACO_MAP: Record<PracticeLanguage, string> = {
  c: 'c',
  cpp: 'cpp',
  java: 'java',
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  go: 'go',
  rust: 'rust',
  csharp: 'csharp',
  kotlin: 'kotlin',
};

interface CodeEditorProps {
  language: PracticeLanguage;
  value: string;
  onChange: (value: string) => void;
  height?: string;
  readOnly?: boolean;
}

export function CodeEditor({
  language,
  value,
  onChange,
  height = '420px',
  readOnly = false,
}: CodeEditorProps) {
  const theme = usePracticeEditorStore((s) => s.theme);
  const fontSize = usePracticeEditorStore((s) => s.fontSize);
  const wordWrap = usePracticeEditorStore((s) => s.wordWrap);

  const onMount: OnMount = (editor) => {
    editor.focus();
  };

  return (
    <div className="border-border/60 overflow-hidden rounded-md border bg-[#1e1e1e]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-xs text-white/70">
        <span>{PRACTICE_LANGUAGE_META[language].name}</span>
        <span>{PRACTICE_LANGUAGE_META[language].version}</span>
      </div>
      <MonacoEditor
        height={height}
        language={MONACO_MAP[language]}
        theme={theme}
        value={value}
        onChange={(next) => {
          onChange(next ?? '');
        }}
        onMount={onMount}
        options={{
          fontSize,
          wordWrap: wordWrap ? 'on' : 'off',
          minimap: { enabled: false },
          lineNumbers: 'on',
          automaticLayout: true,
          readOnly,
          scrollBeyondLastLine: false,
          tabSize: 2,
          padding: { top: 12 },
        }}
      />
    </div>
  );
}
