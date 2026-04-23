"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Settings2 } from "lucide-react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type {
  Board,
  Column,
  ColumnPlaybook,
  FieldDefinition,
  Playbook,
  PlaybookRun,
  Task,
} from "@prisma/client";
import { useRouter } from "next/navigation";
import { ColumnView } from "./column-view";
import { TaskCard } from "./task-card";
import { TaskDrawer } from "./task-drawer";
import { NewTaskDialog } from "./new-task-dialog";
import { TERMINAL_STATUSES, type RunStatus } from "@/lib/types";

type TaskWithLatestRun = Task & { runs?: PlaybookRun[] };

export type BoardWithRelations = Board & {
  columns: (Column & {
    columnPlaybook: (ColumnPlaybook & { playbook: Playbook }) | null;
  })[];
  fields: FieldDefinition[];
  tasks: TaskWithLatestRun[];
};

function stripRuns(task: TaskWithLatestRun): Task {
  const { runs: _runs, ...rest } = task;
  return rest;
}

export function BoardView({ board }: { board: BoardWithRelations }) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(() => board.tasks.map(stripRuns));
  const [latestRunByTaskId, setLatestRunByTaskId] = useState<
    Record<string, PlaybookRun>
  >(() => {
    const map: Record<string, PlaybookRun> = {};
    for (const t of board.tasks) {
      if (t.runs && t.runs[0]) map[t.id] = t.runs[0];
    }
    return map;
  });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [newTaskDefaultColumn, setNewTaskDefaultColumn] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const tasksByColumn = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const col of board.columns) map.set(col.id, []);
    for (const t of tasks) {
      const arr = map.get(t.columnId);
      if (arr) arr.push(t);
    }
    for (const arr of map.values()) arr.sort((a, b) => a.order - b.order);
    return map;
  }, [tasks, board.columns]);

  const boardWithLiveTasks = useMemo<BoardWithRelations>(
    () => ({ ...board, tasks }),
    [board, tasks],
  );

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) ?? null : null;

  const fetchRuns = useCallback(async () => {
    try {
      const res = await fetch(`/api/boards/${board.id}/runs`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as Record<string, PlaybookRun>;
      setLatestRunByTaskId(data);
    } catch {
      // ignore transient fetch errors
    }
  }, [board.id]);

  const hasActiveRun = useMemo(() => {
    for (const run of Object.values(latestRunByTaskId)) {
      if (!TERMINAL_STATUSES.has(run.status as RunStatus)) return true;
    }
    return false;
  }, [latestRunByTaskId]);

  useEffect(() => {
    if (!hasActiveRun) return;
    const id = setInterval(fetchRuns, 4000);
    return () => clearInterval(id);
  }, [hasActiveRun, fetchRuns]);

  const postDragTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    return () => {
      for (const t of postDragTimersRef.current) clearTimeout(t);
      postDragTimersRef.current = [];
    };
  }, []);

  function queuePostDragRunFetches() {
    for (const t of postDragTimersRef.current) clearTimeout(t);
    postDragTimersRef.current = [
      setTimeout(fetchRuns, 500),
      setTimeout(fetchRuns, 2000),
      setTimeout(fetchRuns, 5000),
    ];
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (newTaskOpen || openTaskId) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "c" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setNewTaskDefaultColumn(null);
        setNewTaskOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newTaskOpen, openTaskId]);

  function findContainer(id: string): string | null {
    if (board.columns.some((c) => c.id === id)) return id;
    const t = tasks.find((task) => task.id === id);
    return t ? t.columnId : null;
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  async function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const activeIdStr = String(active.id);
    const overIdStr = String(over.id);
    const fromCol = findContainer(activeIdStr);
    const toCol = findContainer(overIdStr);
    if (!fromCol || !toCol) return;

    const draggedTask = tasks.find((t) => t.id === activeIdStr);
    if (!draggedTask) return;

    const destinationTasks = (tasksByColumn.get(toCol) ?? []).filter(
      (t) => t.id !== activeIdStr,
    );
    const overIsColumn = board.columns.some((c) => c.id === overIdStr);
    const destinationIndex = overIsColumn
      ? destinationTasks.length
      : destinationTasks.findIndex((t) => t.id === overIdStr) === -1
        ? destinationTasks.length
        : destinationTasks.findIndex((t) => t.id === overIdStr);

    setTasks((prev) => {
      const withoutDragged = prev.filter((t) => t.id !== activeIdStr);
      const newTask = { ...draggedTask, columnId: toCol, order: destinationIndex };
      const grouped = new Map<string, Task[]>();
      for (const c of board.columns) grouped.set(c.id, []);
      for (const t of withoutDragged) grouped.get(t.columnId)?.push(t);
      const target = grouped.get(toCol) ?? [];
      target.sort((a, b) => a.order - b.order);
      target.splice(destinationIndex, 0, newTask);
      grouped.set(toCol, target);
      const reordered: Task[] = [];
      for (const [cid, group] of grouped.entries()) {
        group.forEach((t, i) => reordered.push({ ...t, columnId: cid, order: i }));
      }
      return reordered;
    });

    try {
      await fetch(`/api/tasks/${activeIdStr}/move`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnId: toCol, order: destinationIndex }),
      });
      if (fromCol !== toCol) {
        router.refresh();
        const destColumn = board.columns.find((c) => c.id === toCol);
        if (destColumn?.columnPlaybook?.autoTrigger) {
          queuePostDragRunFetches();
        }
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function onCreateTaskInline(columnId: string, title: string) {
    const res = await fetch(`/api/boards/${board.id}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ columnId, title }),
    });
    if (res.ok) {
      const task = (await res.json()) as Task;
      setTasks((prev) => [...prev, task]);
    }
  }

  function handleRichCreate(
    task: Task,
    { openAfterCreate }: { openAfterCreate: boolean },
  ) {
    setTasks((prev) => [...prev, task]);
    if (openAfterCreate) setOpenTaskId(task.id);
  }

  return (
    <div className="h-full flex flex-col">
      <header className="h-14 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-[15px] font-semibold truncate">{board.name}</h1>
          <span className="chip font-mono">{board.codePrefix}</span>
          {board.description && (
            <span className="text-[13px] text-[var(--color-fg-muted)] truncate">
              {board.description}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNewTaskDefaultColumn(null);
              setNewTaskOpen(true);
            }}
            className="btn btn-primary btn-sm"
            title="New task (C)"
          >
            <Plus size={13} /> New task
          </button>
          <Link
            href={`/boards/${board.id}/settings`}
            className="btn btn-secondary btn-sm"
          >
            <Settings2 size={13} /> Settings
          </Link>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-auto">
        <DndContext
          id={`board-dnd-${board.id}`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        >
          <div className="h-full flex gap-3 px-6 py-5 overflow-x-auto">
            {board.columns.map((column) => {
              const colTasks = tasksByColumn.get(column.id) ?? [];
              return (
                <ColumnView
                  key={column.id}
                  column={column}
                  tasks={colTasks}
                  onCreateTask={(title) => onCreateTaskInline(column.id, title)}
                >
                  <SortableContext
                    items={colTasks.map((t) => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        column={column}
                        fields={board.fields}
                        latestRun={latestRunByTaskId[task.id] ?? null}
                        onOpen={() => setOpenTaskId(task.id)}
                      />
                    ))}
                  </SortableContext>
                </ColumnView>
              );
            })}
          </div>
          <DragOverlay>
            {activeTask ? (
              <TaskCard
                task={activeTask}
                column={board.columns.find((c) => c.id === activeTask.columnId)!}
                fields={board.fields}
                latestRun={latestRunByTaskId[activeTask.id] ?? null}
                onOpen={() => undefined}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {openTaskId && (
        <TaskDrawer
          taskId={openTaskId}
          board={boardWithLiveTasks}
          onClose={() => {
            setOpenTaskId(null);
            router.refresh();
            fetchRuns();
          }}
          onTaskUpdate={(t) => {
            setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...t } : x)));
          }}
        />
      )}

      <NewTaskDialog
        open={newTaskOpen}
        onOpenChange={setNewTaskOpen}
        board={boardWithLiveTasks}
        defaultColumnId={newTaskDefaultColumn}
        onCreated={handleRichCreate}
      />
    </div>
  );
}
