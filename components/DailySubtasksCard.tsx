"use client";

import React, { useState, useMemo, useRef } from "react";
import { DailySubtask, Layer, WidgetThemePreset } from "@/types/priorityMap";
import { formatFriendlyDate, formatTaskDate } from "@/lib/dailySubtasks";
import { fireConfetti } from "@/lib/confetti";

interface DailySubtasksCardProps {
  layer: Layer;
  date: string;
  subtasks: DailySubtask[];
  onAddSubtask: (text: string) => void;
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
  onToggleSubtask,
  onGlideToBottom,
  onDeleteSubtask,
  onRolloverYesterday,
  hasYesterdayUnfinished = false
}) => {
  const [newText, setNewText] = useState("");
  // Track IDs that are currently in their 1-second confetti grace period before gliding down
  const [pendingGlideIds, setPendingGlideIds] = useState<Set<string>>(new Set());
  // Track IDs currently playing the glide-down animation
  const [glidedIds, setGlidedIds] = useState<Set<string>>(new Set());
  const timerRefs = useRef<Record<string, NodeJS.Timeout>>({});

  const completedCount = subtasks.filter((s) => s.completed).length;
  const totalCount = subtasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Dynamic Simple Logic:
  // 1. Uncompleted tasks remain at top
  // 2. Completed tasks sit below uncompleted tasks, with the most RECENTLY completed task on top of older completed tasks
  // 3. If a task was already the last uncompleted task, it stays right where it is
  const orderedSubtasks = useMemo(() => {
    const uncompleted: DailySubtask[] = [];
    const completed: DailySubtask[] = [];

    for (const task of subtasks) {
      if (!task.completed || pendingGlideIds.has(task.id)) {
        uncompleted.push(task);
      } else {
        completed.push(task);
      }
    }

    // Sort completed tasks by completedAt descending (most recently completed at top of completed list)
    completed.sort((a, b) => {
      const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
      const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
      return timeB - timeA;
    });

    return [...uncompleted, ...completed];
  }, [subtasks, pendingGlideIds]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    onAddSubtask(newText.trim());
    setNewText("");
  };

  const handleCheckboxClick = (task: DailySubtask, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!task.completed) {
      // 1. Launch confetti particles right from the click coordinates
      fireConfetti(e.clientX, e.clientY);

      // 2. Check if this task is already the last uncompleted task in the current list
      const currentTaskIndex = orderedSubtasks.findIndex((t) => t.id === task.id);
      const remainingUncompletedAfter = orderedSubtasks
        .slice(currentTaskIndex + 1)
        .filter((t) => !t.completed || pendingGlideIds.has(t.id));

      const isLastUncompleted = remainingUncompletedAfter.length === 0;

      // 3. Immediately mark task as completed (converts box to green tick mark)
      onToggleSubtask(task.id, e);

      // If it is ALREADY the last uncompleted task, it does NOT glide anywhere; stays right in place!
      if (isLastUncompleted) {
        return;
      }

      // 4. If there were uncompleted tasks below it, hold in place during confetti (1000ms),
      // then glide down smoothly right below the uncompleted tasks
      setPendingGlideIds((prev) => new Set(prev).add(task.id));

      if (timerRefs.current[task.id]) clearTimeout(timerRefs.current[task.id]);
      timerRefs.current[task.id] = setTimeout(() => {
        // Confetti finished: remove from pending glide so it drops to top of completed tasks
        setPendingGlideIds((prev) => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        });

        // Trigger glide-down animation
        setGlidedIds((prev) => new Set(prev).add(task.id));

        setTimeout(() => {
          setGlidedIds((prev) => {
            const next = new Set(prev);
            next.delete(task.id);
            return next;
          });
        }, 500);
      }, 1000);
    } else {
      // If unchecking: immediately cancel any glide timer & toggle back to incomplete
      if (timerRefs.current[task.id]) {
        clearTimeout(timerRefs.current[task.id]);
        delete timerRefs.current[task.id];
      }
      setPendingGlideIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
      onToggleSubtask(task.id, e);
    }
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

      {/* Checklist Items */}
      <div className="flex flex-col gap-1 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
        {orderedSubtasks.length === 0 ? (
          <div className="py-2 px-2 text-center text-zinc-400 text-xs flex flex-col items-center gap-1">
            <p className="text-[11px] leading-relaxed">No tasks yet for this layer.</p>
          </div>
        ) : (
          orderedSubtasks.map((task) => {
            const isGliding = glidedIds.has(task.id);

            return (
              <div
                key={task.id}
                className={`group flex items-center justify-between gap-2.5 py-1.5 px-2 rounded-lg transition-all duration-300 ${
                  isGliding ? "animate-glide-down bg-emerald-950/20" : ""
                } ${
                  task.completed ? "bg-zinc-900/40 hover:bg-zinc-900/60" : "hover:bg-zinc-900/70"
                }`}
              >
                {/* Checkbox button converting to Green Tick Mark on completion */}
                <button
                  type="button"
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
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <span
                    onClick={(e) => handleCheckboxClick(task, e)}
                    className={`text-xs select-none transition-colors break-words cursor-pointer leading-tight ${
                      task.completed
                        ? "text-zinc-400"
                        : "text-zinc-200 hover:text-white"
                    }`}
                  >
                    {task.text}
                  </span>
                  {task.completed ? (
                    <span className="text-[9px] text-zinc-400 font-mono select-none mt-0.5">
                      completed on: {formatTaskDate(task.completedAt || task.createdAt)}
                    </span>
                  ) : (
                    <span className="text-[9px] text-zinc-400 font-mono select-none mt-0.5">
                      created on: {formatTaskDate(task.createdAt)}
                    </span>
                  )}
                </div>

                {/* Delete Button (visible on hover) */}
                <button
                  type="button"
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

      {/* Input row for adding subtasks */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 mt-1 pt-1.5 border-t border-zinc-800/60">
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder="Add task... (Press Enter)"
          className="flex-1 bg-zinc-900/90 border border-zinc-700/60 rounded-lg px-2.5 py-1 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/80 transition-colors"
        />
        <button
          type="submit"
          disabled={!newText.trim()}
          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-600 text-zinc-300 hover:text-white text-xs font-semibold disabled:opacity-40 disabled:hover:bg-zinc-800 transition-colors cursor-pointer flex-shrink-0"
          title="Add task"
        >
          + Add
        </button>
      </form>
    </div>
  );
};
