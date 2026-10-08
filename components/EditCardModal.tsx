"use client";

import React, { useState, useEffect } from "react";
import { Card, Layer } from "@/types/priorityMap";

interface EditCardModalProps {
  card: Card | null;
  currentLayerId: string;
  layers: Layer[];
  isOpen: boolean;
  onClose: () => void;
  onSaveCard: (
    cardId: string,
    targetLayerId: string,
    updatedData: {
      title: string;
      description: string;
      completed: boolean;
      isActive: boolean;
    }
  ) => void;
  onDeleteCard: (layerId: string, cardId: string) => void;
}

export const EditCardModal: React.FC<EditCardModalProps> = ({
  card,
  currentLayerId,
  layers,
  isOpen,
  onClose,
  onSaveCard,
  onDeleteCard
}) => {
  const currentLayer = layers.find((l) => l.id === currentLayerId);
  const isCurrentlyActive = currentLayer?.active_id === card?.id;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetLayerId, setTargetLayerId] = useState(currentLayerId);
  const [completed, setCompleted] = useState(false);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (card) {
      setTitle(card.title || "");
      setDescription(card.description || "");
      setTargetLayerId(currentLayerId);
      setCompleted(Boolean(card.completed));
      setIsActive(isCurrentlyActive);
    }
  }, [card, currentLayerId, isCurrentlyActive]);

  if (!isOpen || !card) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSaveCard(card.id, targetLayerId, {
      title: title.trim(),
      description: description.trim(),
      completed,
      isActive
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-100">Edit Goal Card</h3>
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
          {/* Layer Selector */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Priority Layer
            </label>
            <select
              value={targetLayerId}
              onChange={(e) => setTargetLayerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
            >
              {layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs resize-none"
            />
          </div>

          {/* Checkboxes: Active & Complete */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 bg-zinc-900 border-zinc-700"
              />
              <span className="text-zinc-200 font-medium text-xs">
                Active Focus
              </span>
            </label>

            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 bg-zinc-900 border-zinc-700"
              />
              <span className="text-zinc-200 font-medium text-xs">
                Completed
              </span>
            </label>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete "${card.title}"?`)) {
                  onDeleteCard(currentLayerId, card.id);
                  onClose();
                }
              }}
              className="px-3 py-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors"
            >
              Delete
            </button>

            <div className="flex items-center gap-2">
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
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
