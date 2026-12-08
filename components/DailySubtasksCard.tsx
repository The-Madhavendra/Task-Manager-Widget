"use client";

import React, { useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { DailySubtask, Layer, WidgetThemePreset } from "@/types/priorityMap";
import { formatTaskDate } from "@/lib/dailySubtasks";
import { fireConfetti } from "@/lib/confetti";

interface DailySubtasksCardProps {
  layer: Layer;
  date: string;
  subtasks: DailySubtask[];
  onAddSubtask: (text: string | string[]) => void;
  onReorderSubtasks?: (reorderedTasks: DailySubtask[]) => void;
  onToggleSubtask: (subtaskId: string, e: React.MouseEvent) => void;
  onGlideToBottom?: (subtaskId: string) => void;
  onDeleteSubtask: (subtaskId: string) => void;
  onRolloverYesterday?: () => void;
  hasYesterdayUnfinished?: boolean;
  themePreset?: WidgetThemePreset;
}

export const DailySubtasksCard: React.FC<DailySubtasksCardProps> = ({
  layer,
  date,
  subtasks,
  onAddSubtask,
  onReorderSubtasks,
  onToggleSubtask,
  onDeleteSubtask
}) => {
  const [newText, setNewText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Local task list for smooth reordering & animation
  const [localTasks, setLocalTasks] = useState<DailySubtask[]>(subtasks);
  const localTasksRef = useRef<DailySubtask[]>(subtasks);
  localTasksRef.current = localTasks;

  // DOM node refs & FLIP snapshot positions for smooth gliding
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevPositionsRef = useRef<Map<string, number>>(new Map());
  const glideTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

  useEffect(() => {
    return () => {
      Object.values(glideTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const snapshotPositions = useCallback(() => {
    const map = new Map<string, number>();
    itemRefs.current.forEach((el, id) => {
      if (el) {
        map.set(id, el.getBoundingClientRect().top);
      }
    });
    prevPositionsRef.current = map;
  }, []);

  // FLIP (First, Last, Invert, Play) smooth glide animation
  useLayoutEffect(() => {
    if (prevPositionsRef.current.size === 0) return;

    const prevMap = prevPositionsRef.current;
    prevPositionsRef.current = new Map();

    itemRefs.current.forEach((el, id) => {
      if (!el) return;
      const oldTop = prevMap.get(id);
      if (oldTop === undefined) return;

      const newTop = el.getBoundingClientRect().top;
      const deltaY = oldTop - newTop;

      if (Math.abs(deltaY) > 0.5) {
        // Invert: position element back at its previous visual location
        el.style.transform = `translateY(${deltaY}px)`;
        el.style.transition = "none";

        // Play: animate smoothly to its natural new location
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            el.style.transition =
              "transform 240ms cubic-bezier(0.16, 1, 0.3, 1), background-color 200ms ease";
            el.style.transform = "";
          });
        });
      }
    });
  }, [localTasks]);

  // Active drag state using transform-based sliding
  const [dragState, setDragState] = useState<{
    startIndex: number;
    targetIndex: number;
    deltaY: number;
    rowHeight: number;
  } | null>(null);

  // Sync local tasks whenever subtasks prop changes outside of dragging
  useEffect(() => {
    if (!dragState) {
      setLocalTasks(subtasks);
    }
  }, [subtasks, dragState]);

  const completedCount = localTasks.filter((s) => s.completed).length;
  const totalCount = localTasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Auto-expand textarea as more lines are occupied, starting at single-line textbox size (30px)
  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const minH = 30;
    const maxH = 120;
    const target = Math.min(Math.max(el.scrollHeight, minH), maxH);
    el.style.height = `${target}px`;
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [newText]);

  const pendingTaskCount = useMemo(() => {
    return newText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0).length;
  }, [newText]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newText.trim()) return;

    const lines = newText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) return;

    if (lines.length === 1) {
      onAddSubtask(lines[0]);
    } else {
      onAddSubtask(lines);
    }

    setNewText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "30px";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        // Shift + Enter: creates a new line (marks a new task)
        return;
      } else {
        // Enter: submit bulk tasks!
        e.preventDefault();
        handleSubmit();
      }
    }
  };

  const handleCheckboxClick = (task: DailySubtask, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!task.completed) {
      fireConfetti(e.clientX, e.clientY);

      // Check if this task is already the last uncompleted task in the list
      const currentIndex = localTasks.findIndex((t) => t.id === task.id);
      const remainingUncompletedAfter = localTasks
        .slice(currentIndex + 1)
        .filter((t) => !t.completed);

      if (remainingUncompletedAfter.length === 0) {
        // Already at boundary of completed tasks; complete directly in place
        onToggleSubtask(task.id, e);
        return;
      }

      // Mark locally as completed immediately so the green tick mark shows up with confetti
      setLocalTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, completed: true, completedAt: new Date().toISOString() }
            : t
        )
      );

      // Snappy 140ms celebration grace period, then smoothly glide down to completed section
      if (glideTimersRef.current[task.id]) clearTimeout(glideTimersRef.current[task.id]);
      glideTimersRef.current[task.id] = setTimeout(() => {
        snapshotPositions();
        onToggleSubtask(task.id, e);
      }, 140);
    } else {
      // Unchecking: snapshot immediately and glide smoothly back up
      if (glideTimersRef.current[task.id]) {
        clearTimeout(glideTimersRef.current[task.id]);
        delete glideTimersRef.current[task.id];
      }
      snapshotPositions();
      onToggleSubtask(task.id, e);
    }
  };

  // Pure Pointer-based Click-and-Hold Drag with CSS Transform Sliding
  // 100% immune to Chromium HTML5 drag cancellation / sink-back animations
  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    task: DailySubtask,
    index: number
  ) => {
    if (e.button !== 0) return; // Only primary left mouse click

    const target = e.target as HTMLElement;
    if (target.closest("button")) return;

    const startY = e.clientY;
    let hasMoved = false;
    const currentTarget = e.currentTarget;

    // Dynamically measure row height + gap
    const rowHeight = currentTarget ? currentTarget.offsetHeight + 4 : 38;

    let currentTargetIndex = index;

    try {
      currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;

      if (!hasMoved && Math.abs(deltaY) > 4) {
        hasMoved = true;
      }

      if (hasMoved) {
        const offsetSlots = Math.round(deltaY / rowHeight);
        const clampedTarget = Math.max(
          0,
          Math.min(localTasksRef.current.length - 1, index + offsetSlots)
        );
        currentTargetIndex = clampedTarget;

        setDragState({
          startIndex: index,
          targetIndex: clampedTarget,
          deltaY,
          rowHeight
        });
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      try {
        currentTarget.releasePointerCapture(upEvent.pointerId);
      } catch {}

      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);

      setDragState(null);

      if (hasMoved) {
        if (currentTargetIndex !== index) {
          const next = [...localTasksRef.current];
          const [moved] = next.splice(index, 1);
          next.splice(currentTargetIndex, 0, moved);
          setLocalTasks(next);
          if (onReorderSubtasks) {
            onReorderSubtasks(next);
          }
        }
      } else {
        // Plain click on card row
        handleCheckboxClick(task, e as any);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  return (
    <div className="w-full pt-2.5 mt-2 border-t border-zinc-800/70 flex flex-col gap-2">
      {/* Header bar within the layer box */}
      <div className="flex items-center justify-between px-1 text-[11px] text-zinc-400">
        <div className="flex items-center gap-1.5 font-medium text-zinc-300">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: layer.color }}
          />
          <span>Tasks</span>
        </div>

        {totalCount > 0 && (
          <span className="text-[10px] font-mono text-zinc-400">
            {completedCount}/{totalCount} done ({progressPercent}%)
          </span>
        )}
      </div>

      {/* Progress Bar */}
      {totalCount > 0 && (
        <div className="w-full h-1 bg-zinc-800/80 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-500 rounded-full"
            style={{
              width: `${progressPercent}%`,
              backgroundColor: progressPercent === 100 ? "#10b981" : layer.color
            }}
          />
        </div>
      )}

      {/* Checklist Items with Transform-Based Drag Reordering */}
      <div
        ref={containerRef}
        className="flex flex-col gap-1 max-h-48 overflow-y-auto custom-scrollbar pr-0.5 relative"
      >
        {localTasks.length === 0 ? (
          <div className="py-2 px-2 text-center text-zinc-400 text-xs flex flex-col items-center gap-1">
            <p className="text-[11px] leading-relaxed">No tasks yet for this layer.</p>
          </div>
        ) : (
          localTasks.map((task, index) => {
            const isBeingDragged = dragState !== null && dragState.startIndex === index;
            let transformY = 0;
            let isTransitioning = false;

            if (dragState) {
              if (isBeingDragged) {
                transformY = dragState.deltaY;
              } else {
                isTransitioning = true;
                const { startIndex, targetIndex, rowHeight } = dragState;
                if (startIndex < targetIndex) {
                  // Dragging downwards: items between startIndex and targetIndex shift UP
                  if (index > startIndex && index <= targetIndex) {
                    transformY = -rowHeight;
                  }
                } else if (startIndex > targetIndex) {
                  // Dragging upwards: items between targetIndex and startIndex shift DOWN
                  if (index >= targetIndex && index < startIndex) {
                    transformY = rowHeight;
                  }
                }
              }
            }

            return (
              <div
                key={task.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(task.id, el);
                  else itemRefs.current.delete(task.id);
                }}
                onPointerDown={(e) => handlePointerDown(e, task, index)}
                style={{
                  transform: transformY !== 0 ? `translateY(${transformY}px)` : undefined,
                  transition: isBeingDragged
                    ? "none"
                    : isTransitioning
                    ? "transform 180ms cubic-bezier(0.2, 0, 0, 1)"
                    : undefined,
                  zIndex: isBeingDragged ? 40 : 1,
                  touchAction: "none"
                }}
                className={`group flex items-center justify-between gap-1.5 py-1.5 px-2 rounded-lg cursor-grab active:cursor-grabbing border select-none relative ${
                  isBeingDragged
                    ? "bg-zinc-800 shadow-2xl ring-1 ring-emerald-500/70 border-emerald-500/40 opacity-95"
                    : "border-transparent hover:bg-zinc-900/70"
                } ${
                  task.completed ? "bg-zinc-900/40 hover:bg-zinc-900/60" : "bg-transparent"
                }`}
              >
                {/* Drag Grip Handle */}
                <div
                  className="text-zinc-600 group-hover:text-zinc-400 p-0.5 flex items-center justify-center flex-shrink-0 transition-colors select-none"
                  title="Click and hold to reorder"
                >
                  <svg className="w-2.5 h-3.5 fill-current" viewBox="0 0 10 16">
                    <circle cx="3" cy="3.5" r="1.3" />
                    <circle cx="7" cy="3.5" r="1.3" />
                    <circle cx="3" cy="8" r="1.3" />
                    <circle cx="7" cy="8" r="1.3" />
                    <circle cx="3" cy="12.5" r="1.3" />
                    <circle cx="7" cy="12.5" r="1.3" />
                  </svg>
                </div>

                {/* Checkbox button converting to Green Tick Mark on completion */}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => handleCheckboxClick(task, e)}
                  className={`w-5 h-5 rounded-md flex items-center justify-center transition-all duration-200 cursor-pointer flex-shrink-0 ${
                    task.completed
                      ? "bg-emerald-500 border border-emerald-400 text-white shadow-sm shadow-emerald-500/40 animate-spring-pop hover:scale-105"
                      : "border border-zinc-600 bg-zinc-900/80 hover:border-emerald-400 hover:bg-emerald-950/30 shadow-xs"
                  }`}
                  title={task.completed ? "Task done! (Click to mark incomplete)" : "Click to complete"}
                >
                  {task.completed ? (
                    // Green Tick Mark (Checkmark)
                    <svg
                      className="w-3.5 h-3.5 text-white stroke-current"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={3}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-xs bg-transparent group-hover:bg-emerald-400/40 transition-colors" />
                  )}
                </button>

                {/* Task Text & Date Metadata */}
                <div
                  onClick={(e) => handleCheckboxClick(task, e)}
                  className="flex-1 min-w-0 flex flex-col justify-center cursor-pointer select-none"
                >
                  <span
                    className={`text-xs transition-colors break-words leading-tight ${
                      task.completed
                        ? "text-zinc-400"
                        : "text-zinc-200 hover:text-white"
                    }`}
                  >
                    {task.text}
                  </span>
                  {task.completed ? (
                    <span className="text-[9px] text-zinc-400 font-mono mt-0.5">
                      completed on: {formatTaskDate(task.completedAt || task.createdAt)}
                    </span>
                  ) : (
                    <span className="text-[9px] text-zinc-400 font-mono mt-0.5">
                      created on: {formatTaskDate(task.createdAt)}
                    </span>
                  )}
                </div>

                {/* Delete Button (visible on hover) */}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSubtask(task.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-400 transition-all rounded hover:bg-zinc-800/80 flex-shrink-0 cursor-pointer"
                  title="Delete task"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Input row for adding subtasks: Expandable Textarea with Shift+Enter & Bulk Add */}
      <form onSubmit={handleSubmit} className="flex items-end gap-1.5 mt-1 pt-1.5 border-t border-zinc-800/60">
        <textarea
          ref={textareaRef}
          rows={1}
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add task(s)... (Shift+Enter for new line, Enter to add)"
          title="Shift+Enter = new line/task. Enter or + Add = bulk create tasks."
          className="resize-none min-h-[30px] max-h-[120px] overflow-y-auto custom-scrollbar flex-1 bg-zinc-900/90 border border-zinc-700/60 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 placeholder:text-[11px] focus:outline-none focus:border-emerald-500/80 transition-all leading-normal"
        />
        <button
          type="submit"
          disabled={pendingTaskCount === 0}
          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-600 text-zinc-300 hover:text-white text-xs font-semibold disabled:opacity-40 disabled:hover:bg-zinc-800 transition-colors cursor-pointer flex-shrink-0 self-end mb-0.5"
          title={pendingTaskCount > 1 ? `Create ${pendingTaskCount} tasks in bulk` : "Add task"}
        >
          {pendingTaskCount > 1 ? `+ Add (${pendingTaskCount})` : "+ Add"}
        </button>
      </form>
    </div>
  );
};
