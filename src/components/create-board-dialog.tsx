"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "./dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBoardDialog({ open, onOpenChange }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [codePrefix, setCodePrefix] = useState("TASK");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setName("");
    setDescription("");
    setCodePrefix("TASK");
    setError(null);
    setSubmitting(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description, codePrefix }),
      });
      if (!res.ok) throw new Error(await res.text());
      const board = await res.json();
      onOpenChange(false);
      reset();
      router.push(`/boards/${board.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="New board"
      description="Boards come pre-seeded with Backlog, In progress, Review, and Done columns."
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-board-form"
            className="btn btn-primary"
            disabled={submitting || !name.trim()}
          >
            {submitting ? "Creating…" : "Create board"}
          </button>
        </>
      }
    >
      <form id="create-board-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="board-name">
            Name
          </label>
          <input
            id="board-name"
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
            placeholder="Q2 launch"
          />
        </div>
        <div>
          <label className="label" htmlFor="board-prefix">
            Task code prefix
          </label>
          <input
            id="board-prefix"
            value={codePrefix}
            onChange={(e) =>
              setCodePrefix(
                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6),
              )
            }
            className="input font-mono tracking-widest"
          />
          <p className="hint">Tasks are coded e.g. {codePrefix || "TASK"}-001.</p>
        </div>
        <div>
          <label className="label" htmlFor="board-desc">
            Description <span className="text-[var(--color-fg-subtle)]">(optional)</span>
          </label>
          <textarea
            id="board-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="textarea"
            placeholder="What is this board tracking?"
          />
        </div>
        {error && (
          <div className="text-[12px] text-[var(--color-danger)]">{error}</div>
        )}
      </form>
    </Dialog>
  );
}
