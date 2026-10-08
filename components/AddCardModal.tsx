"use client";

import React, { useState } from "react";
import { Layer } from "@/types/priorityMap";

interface AddCardModalProps {
  layers: Layer[];
  initialLayerId?: string;
  isOpen: boolean;
  onClose: () => void;
  onAddCard: (
    layerId: string,
    title: string,
    description: string,
    initialDeadline?: string,
    initialReason?: string,
    setAsActive?: boolean
  ) => void;
}

export const AddCardModal: React.FC<AddCardModalProps> = ({
  layers,
  initialLayerId,
  isOpen,
  onClose,
  onAddCard
}) => {
  const [layerId, setLayerId] = useState<string>(
    initialLayerId || (layers[0]?.id ?? "")
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [deadlineReason, setDeadlineReason] = useState("");
  const [setAsActive, setSetAsActive] = useState(false);

  // Sync initial layer when opening
  React.useEffect(() => {
    if (initialLayerId) {
      setLayerId(initialLayerId);
    } else if (layers.length > 0 && !layerId) {
      setLayerId(layers[0].id);
    }
  }, [initialLayerId, layers]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !layerId) return;

    onAddCard(
      layerId,
      title.trim(),
      description.trim(),
      deadline.trim() || undefined,
      deadlineReason.trim() || undefined,
      setAsActive
    );

    // Reset and close
    setTitle("");
    setDescription("");
    setDeadline("");
    setDeadlineReason("");
    setSetAsActive(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <h3 className="text-sm font-bold text-zinc-100">Add New Goal Card</h3>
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

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Target Layer Selector */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Priority Layer <span className="text-rose-400">*</span>
            </label>
            <select
              value={layerId}
              onChange={(e) => setLayerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
            >
              {layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>

          {/* Goal Title */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Goal / Card Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Research AI Safety Benchmarks"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Description / Intention
            </label>
            <textarea
              rows={2}
              placeholder="What makes this goal important right now?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs resize-none"
            />
          </div>

          {/* Initial Deadline (Optional) */}
          <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300 font-medium text-xs">Initial Deadline</span>
              <span className="text-[10px] text-zinc-400">Optional</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                style={{ colorScheme: "dark" }}
                className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-mono cursor-pointer"
              />
              <input
                type="text"
                placeholder="Reason (e.g. Initial target)"
                value={deadlineReason}
                onChange={(e) => setDeadlineReason(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs"
              />
            </div>
          </div>

          {/* Set as Active Toggle */}
          <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={setAsActive}
              onChange={(e) => setSetAsActive(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 bg-zinc-950 border-zinc-700 focus:ring-0 cursor-pointer"
            />
            <span className="text-xs text-zinc-200">
              Set as the active focus for this layer
            </span>
          </label>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white shadow-md transition-colors"
            >
              Create Goal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
