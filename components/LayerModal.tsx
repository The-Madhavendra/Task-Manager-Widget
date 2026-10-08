import React, { useState, useEffect } from "react";
import { Layer, TimeCommitmentConfig } from "@/types/priorityMap";
import { TimeCommitmentInput } from "./TimeCommitmentInput";
import { parseTimeCommitment, formatTargetWithUnits } from "@/lib/timeCommitment";

interface LayerModalProps {
  layer: Layer | null; // null if creating, Layer if editing
  isOpen: boolean;
  onClose: () => void;
  onSaveLayer: (
    id: string | null,
    title: string,
    color: string,
    timeCommitment?: string,
    timeCommitmentConfig?: TimeCommitmentConfig
  ) => void;
}

const COLOR_PRESETS = [
  { name: "Crimson / Rose", hex: "#f43f5e" },
  { name: "Amber / Gold", hex: "#eab308" },
  { name: "Sky / Blue", hex: "#3b82f6" },
  { name: "Emerald / Green", hex: "#10b981" },
  { name: "Purple / Violet", hex: "#8b5cf6" },
  { name: "Cyan / Teal", hex: "#06b6d4" },
  { name: "Orange / Coral", hex: "#f97316" },
  { name: "Pink / Fuchsia", hex: "#ec4899" }
];

export const LayerModal: React.FC<LayerModalProps> = ({
  layer,
  isOpen,
  onClose,
  onSaveLayer
}) => {
  const [title, setTitle] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const [timeCommitment, setTimeCommitment] = useState("3 hr / day");
  const [timeCommitmentConfig, setTimeCommitmentConfig] = useState<TimeCommitmentConfig>({
    period: "daily",
    hours: 3,
    minutes: 0
  });

  useEffect(() => {
    if (layer) {
      setTitle(layer.title);
      setColor(layer.color);
      const parsed = parseTimeCommitment(layer.time_commitment_config, layer.time_commitment);
      const formattedPeriod = parsed.period === "daily" ? "day" : parsed.period === "weekly" ? "week" : "month";
      setTimeCommitment(layer.time_commitment || `${formatTargetWithUnits(parsed.hours, parsed.minutes)} / ${formattedPeriod}`);
      setTimeCommitmentConfig(
        layer.time_commitment_config || {
          period: parsed.period,
          hours: parsed.hours,
          minutes: parsed.minutes
        }
      );
    } else {
      setTitle("");
      setColor("#3b82f6");
      setTimeCommitment("3 hr / day");
      setTimeCommitmentConfig({
        period: "daily",
        hours: 3,
        minutes: 0
      });
    }
  }, [layer, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSaveLayer(
      layer ? layer.id : null,
      title.trim(),
      color,
      timeCommitment.trim() || undefined,
      timeCommitmentConfig
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto custom-scrollbar rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-100">
            {layer ? "Edit Priority Layer" : "Add New Priority Layer"}
          </h3>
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Title */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1.5">
              Layer Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Health & Vitality"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs"
              autoFocus
            />
          </div>

          {/* Color Presets */}
          <div>
            <label className="block text-zinc-300 font-medium mb-1.5">
              Identity Color
            </label>
            <div className="grid grid-cols-4 gap-2 mb-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setColor(preset.hex)}
                  className={`flex flex-col items-center p-1.5 rounded-lg border transition-all ${
                    color.toLowerCase() === preset.hex.toLowerCase()
                      ? "border-white bg-zinc-800 shadow-md ring-1 ring-white/50"
                      : "border-zinc-800 hover:border-zinc-700 bg-zinc-950"
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full mb-1"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span className="text-[9px] text-zinc-400 truncate max-w-full">
                    {preset.name.split("/")[0].trim()}
                  </span>
                </button>
              ))}
            </div>

            {/* Custom hex input */}
            <div className="flex items-center gap-2 mt-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
              />
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-700 font-mono text-zinc-200 text-xs"
                placeholder="#3b82f6"
              />
            </div>
          </div>

          {/* Time Commitment (Layer Level Variable) */}
          <div className="space-y-1">
            <label className="block text-zinc-300 font-medium mb-1">
              Layer Time Commitment & Quota
            </label>
            <TimeCommitmentInput
              initialString={timeCommitment}
              initialConfig={timeCommitmentConfig}
              onChange={(cfg, str) => {
                setTimeCommitmentConfig(cfg);
                setTimeCommitment(str);
              }}
            />
          </div>

          {/* Preview */}
          <div className="p-2.5 rounded-xl bg-zinc-950/60 border border-zinc-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: color }}
              />
              <span className="font-semibold text-xs text-zinc-200 truncate">
                {title || "Layer Title Preview"}
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400 flex-shrink-0">
              ⏱ {timeCommitment}
            </span>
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
              {layer ? "Save Layer" : "Create Layer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
