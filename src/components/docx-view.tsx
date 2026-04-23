"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  src: string;
}

export function DocxView({ src }: Props) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const stylesRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError(null);

    (async () => {
      try {
        const [{ renderAsync }, res] = await Promise.all([
          import("docx-preview"),
          fetch(src),
        ]);
        if (!res.ok) throw new Error(`Failed to load (${res.status})`);
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const body = bodyRef.current;
        const styles = stylesRef.current;
        if (!body || !styles) return;

        body.innerHTML = "";
        styles.innerHTML = "";

        await renderAsync(buffer, body, styles, {
          className: "docx",
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          ignoreFonts: false,
          breakPages: true,
          experimental: true,
          useBase64URL: true,
        });

        if (!cancelled) setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to render");
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <div className="h-full relative overflow-auto bg-[var(--color-surface-sunk)]">
      <div ref={stylesRef} aria-hidden className="docx-styles" />
      <div
        className="docx-host mx-auto py-6"
        style={{ width: "fit-content", minWidth: "100%" }}
      >
        <div ref={bodyRef} />
      </div>
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-[12.5px] text-[var(--color-fg-muted)]">
            Rendering document…
          </span>
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center px-6">
          <span className="text-[12.5px] text-[var(--color-danger)] font-mono">
            {error ?? "Failed to render"}
          </span>
        </div>
      )}
    </div>
  );
}
