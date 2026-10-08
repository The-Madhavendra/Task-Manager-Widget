"use client";

import React, { useState } from "react";
import { Card } from "@/types/priorityMap";
import { getSortedDeadlineTrail } from "@/lib/storage";

interface DeadlineTrailProps {
  card: Card;
  layerColor: string;
  onOpenExtendModal: (card: Card) => void;
  compact?: boolean;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function formatFullDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  } catch {
    return dateStr;
  }
}

function getDaysRemainingText(deadlineStr: string): { text: string; isOverdue: boolean } {
  try {
    const target = new Date(deadlineStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { text: `${Math.abs(diffDays)}d overdue`, isOverdue: true };
    } else if (diffDays === 0) {
      return { text: "Due today", isOverdue: false };
    } else if (diffDays === 1) {
      return { text: "Due tomorrow", isOverdue: false };
    } else {
      return { text: `${diffDays}d left`, isOverdue: false };
    }
  } catch {
    return { text: "", isOverdue: false };
  }
}

export const DeadlineTrail: React.FC<DeadlineTrailProps> = ({
  card,
  layerColor,
  onOpenExtendModal,
  compact = false
}) => {
  const trail = getSortedDeadlineTrail(card);
  const [showFullTrail, setShowFullTrail] = useState(false);

  // If no deadline set at all
  if (trail.length === 0) {
    return (
      <div className="flex items-center gap-1.5 mt-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenExtendModal(card);
          }}
          className="text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800/40 hover:bg-zinc-800 border border-zinc-700/50"
          title="Set initial deadline"
        >
          <svg className="w-3 h-3 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Deadline</span>
        </button>
      </div>
    );
  }

  const currentEntry = trail[trail.length - 1];
  const daysInfo = getDaysRemainingText(currentEntry.deadline);
  const hasExtensions = trail.length > 1;

  // In compact view
  if (compact) {
    return (
      <div className="flex items-center justify-between text-xs gap-2 mt-1.5">
        <div className="flex items-center gap-1.5 text-zinc-300">
          <span
            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: daysInfo.isOverdue ? "#f43f5e" : layerColor }}
          />
          <span className="text-[11px] text-zinc-400">Deadline:</span>
          <span className="font-semibold text-[11px] text-zinc-200">
            {formatDate(currentEntry.deadline)}
          </span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-medium ${
              daysInfo.isOverdue
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                : "bg-zinc-800 text-zinc-400 border border-zinc-700/40"
            }`}
          >
            {daysInfo.text}
          </span>
        </div>

        {hasExtensions && (
          <span
            className="text-[10px] text-zinc-400 bg-zinc-800/60 px-1.5 py-0.5 rounded border border-zinc-700/40"
            title={`${trail.length - 1} extensions recorded`}
          >
            {trail.length - 1} ext
          </span>
        )}
      </div>
    );
  }

  // Expanded View
  return (
    <div className="mt-3 pt-2 border-t border-zinc-800/60">
      {/* Primary Deadline Display: Deadline: 'date' <days left> + Extend button */}
      <div className="flex items-center justify-between gap-1.5 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-zinc-400 font-medium">Deadline:</span>
          <span className="text-xs font-semibold text-zinc-200">
            {formatDate(currentEntry.deadline)}
          </span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-medium ${
              daysInfo.isOverdue
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                : "bg-zinc-800/90 text-zinc-300 border border-zinc-700/50"
            }`}
          >
            {daysInfo.text}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* If deadline has been extended, show the Deadline Trail toggle button */}
          {hasExtensions && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowFullTrail(!showFullTrail);
              }}
              className={`text-[10px] font-medium px-2 py-0.5 rounded border transition-colors flex items-center gap-1 ${
                showFullTrail
                  ? "bg-indigo-600/30 text-indigo-200 border-indigo-500/50"
                  : "bg-zinc-800/60 text-zinc-300 hover:text-white hover:bg-zinc-700/60 border-zinc-700/50"
              }`}
              title="Show entire extended deadline trail"
            >
              <span>Trail</span>
              <span className="text-[9px] px-1 rounded-full bg-zinc-700/80 text-zinc-200">
                {trail.length - 1}
              </span>
              <span className="text-[9px]">{showFullTrail ? "▲" : "▼"}</span>
            </button>
          )}

          {/* Extend button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenExtendModal(card);
            }}
            className="text-[10px] font-medium text-zinc-300 hover:text-white bg-zinc-800/60 hover:bg-zinc-700/60 px-2 py-0.5 rounded border border-zinc-700/50 transition-colors flex items-center gap-1"
            title="Extend or adjust deadline"
          >
            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Extend</span>
          </button>
        </div>
      </div>

      {/* Visual Trail of Points: only appears if extended AND toggled */}
      {hasExtensions && showFullTrail && (
        <div className="relative pt-3 pb-1 px-1 mt-2 border-t border-zinc-800/40 animate-fade-in">
          <div className="flex items-center w-full">
            {trail.map((entry, idx) => {
              const isLatest = idx === trail.length - 1;
              const isFirst = idx === 0;

              return (
                <React.Fragment key={`${entry.deadline}_${entry.created_on}_${idx}`}>
                  {/* Connecting line between points */}
                  {!isFirst && (
                    <div className="flex-1 h-0.5 mx-1 relative overflow-hidden bg-zinc-700/60 rounded">
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundColor: layerColor,
                          opacity: isLatest ? 0.9 : 0.4
                        }}
                      />
                    </div>
                  )}

                  {/* Point Node with Tooltip */}
                  <div className="relative group flex flex-col items-center">
                    <div
                      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 z-10 ${
                        isLatest
                          ? "ring-2 ring-offset-2 ring-offset-zinc-900 current-deadline-node"
                          : "bg-zinc-700 hover:bg-zinc-600 hover:scale-125"
                      }`}
                      style={{
                        backgroundColor: isLatest ? layerColor : undefined,
                        borderColor: isLatest ? "#ffffff" : undefined
                      }}
                    >
                      {isLatest && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                      )}
                    </div>

                    {/* Date label underneath point */}
                    <span
                      className={`text-[10px] mt-1 tracking-tight select-none ${
                        isLatest
                          ? "font-semibold text-zinc-100"
                          : "text-zinc-400 group-hover:text-zinc-300"
                      }`}
                    >
                      {formatDate(entry.deadline)}
                    </span>

                    {/* Rich Tooltip on Hover */}
                    <div
                      className={`tooltip-bubble absolute bottom-7 z-50 w-52 p-2.5 rounded-lg bg-zinc-900/98 backdrop-blur-md border border-zinc-700 shadow-2xl text-[11px] text-zinc-200 pointer-events-none ${
                        idx === 0 ? "left-0" : isLatest ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                    >
                      <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-zinc-800">
                        <span className="font-semibold text-zinc-100">
                          {isLatest ? "Current Target" : `Target #${idx + 1}`}
                        </span>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          {formatDate(entry.deadline)}
                        </span>
                      </div>

                      <div className="space-y-1 text-[10px]">
                        <div>
                          <span className="text-zinc-400">Created:</span>{" "}
                          <span className="text-zinc-300">{formatFullDateTime(entry.created_on)}</span>
                        </div>

                        {entry.reason ? (
                          <div className="pt-0.5">
                            <span className="text-zinc-400">Reason:</span>{" "}
                            <span className="italic text-zinc-200 bg-zinc-800/80 px-1 py-0.2 rounded border border-zinc-700/40 inline-block">
                              &ldquo;{entry.reason}&rdquo;
                            </span>
                          </div>
                        ) : (
                          <div className="text-zinc-400 italic">No reason provided</div>
                        )}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
