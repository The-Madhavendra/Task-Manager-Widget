"use client";

import React, { useState } from "react";
import { Card } from "@/types/priorityMap";
import { getCurrentDeadline, getSortedDeadlineTrail } from "@/lib/storage";

interface ExtendDeadlineModalProps {
  card: Card | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveDeadline: (cardId: string, newDeadline: string, reason?: string) => void;
}

export const ExtendDeadlineModal: React.FC<ExtendDeadlineModalProps> = ({
  card,
  isOpen,
  onClose,
  onSaveDeadline
}) => {
  if (!isOpen || !card) return null;

  const currentDeadline = getCurrentDeadline(card);
  const trail = getSortedDeadlineTrail(card);

  // Default date to tomorrow or 7 days from now if none exists
  const defaultDate = () => {
    if (currentDeadline) return currentDeadline.deadline;
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  };

  const [date, setDate] = useState<string>(defaultDate());
  const [reason, setReason] = useState<string>("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    onSaveDeadline(card.id, date, reason.trim() ? reason.trim() : undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">
              {currentDeadline ? "Extend / Adjust Deadline" : "Set Initial Deadline"}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-[280px]">
              {card.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Current status display */}
        {currentDeadline && (
          <div className="p-3 mb-4 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between text-xs">
            <div>
              <span className="text-zinc-400">Current target:</span>{" "}
              <span className="font-semibold text-rose-400">{currentDeadline.deadline}</span>
            </div>
            <span className="text-[11px] text-zinc-400 font-mono">
              {trail.length} prior {trail.length === 1 ? "entry" : "entries"}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* New Date Picker */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1.5">
              New Target Date <span className="text-rose-400">*</span>
            </label>
            <div className="relative inline-flex items-center">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{ colorScheme: "dark" }}
                className="w-52 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs font-mono cursor-pointer"
              />
            </div>
          </div>

          {/* Reason Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-zinc-300 font-medium">
                Reason / Context <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
            </div>
            <input
              type="text"
              placeholder="e.g. Needed more testing, criteria changed, scope adjusted"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
            />
            <p className="text-[11px] text-zinc-400 mt-1 italic">
              All deadline changes append to the card&apos;s history trail so previous commitments remain visible on hover.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white shadow-md transition-colors"
            >
              Record to Trail
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
