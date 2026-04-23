"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Props {
  src: string;
}

export function MarkdownView({ src }: Props) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setText(null);
    setError(null);
    (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) {
          throw new Error(`Failed to load (${res.status})`);
        }
        const body = await res.text();
        if (!cancelled) setText(body);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (error) {
    return (
      <div className="h-full flex items-center justify-center px-6">
        <span className="text-[12.5px] text-[var(--color-danger)] font-mono">
          {error}
        </span>
      </div>
    );
  }

  if (text === null) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="text-[12.5px] text-[var(--color-fg-muted)]">
          Loading preview…
        </span>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-[var(--color-surface)]">
      <article className="markdown-view mx-auto max-w-[780px] px-8 py-8 text-[14px] leading-[1.65] text-[var(--color-fg)]">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
      </article>
    </div>
  );
}
