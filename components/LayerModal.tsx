import React, { useState, useEffect } from "react";
import { Layer, TimeCommitmentConfig } from "@/types/priorityMap";
import { TimeCommitmentInput } from "./TimeCommitmentInput";
import { parseTimeCommitment, formatTargetWithUnits } from "@/lib/timeCommitment";

interface LayerModalProps {
  layer: Layer | null; // null if creating, Layer if editing
  allLayers: Layer[];
  isOpen: boolean;
  onClose: () => void;
  onSaveLayer: (
    id: string | null,
    title: string,
    color: string,
    timeCommitment?: string,
    timeCommitmentConfig?: TimeCommitmentConfig,
    groupId?: string | null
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
  allLayers = [],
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
  const [selectedGroupOption, setSelectedGroupOption] = useState<string>("none");

  // Compute existing groups and standalone individual layers
  const existingGroups = React.useMemo(() => {
    const groupMap: Record<string, Layer[]> = {};
    (allLayers || []).forEach((l) => {
      if (l.groupId) {
        if (!groupMap[l.groupId]) groupMap[l.groupId] = [];
        groupMap[l.groupId].push(l);
      }
    });
    return Object.entries(groupMap).map(([gid, members]) => ({
      groupId: gid,
      name: members.map((m) => m.title).join(" + "),
      layers: members
    }));
  }, [allLayers]);

  const individualLayers = React.useMemo(() => {
    return (allLayers || []).filter((l) => !l.groupId && l.id !== layer?.id);
  }, [allLayers, layer]);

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
      setSelectedGroupOption(layer.groupId || "none");
    } else {
      setTitle("");
      setColor("#3b82f6");
      setTimeCommitment("3 hr / day");
      setTimeCommitmentConfig({
        period: "daily",
        hours: 3,
        minutes: 0
      });
      setSelectedGroupOption("none");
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
      timeCommitmentConfig,
      selectedGroupOption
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

          {/* Connected Layer Group Option */}
          <div className="space-y-1.5 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
            <div className="flex items-center justify-between">
              <label className="text-zinc-200 font-semibold text-xs flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <span>Connect Layer (Layer Group)</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-normal">Switchable group</span>
            </div>

            <select
              value={selectedGroupOption}
              onChange={(e) => setSelectedGroupOption(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-200 text-xs cursor-pointer"
            >
              <option value="none">None (Independent / Standalone)</option>

              {/* Existing Groups */}
              {existingGroups.length > 0 && (
                <optgroup label="Existing Connected Groups">
                  {existingGroups.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      Group: {g.name} ({g.layers.length} layers)
                    </option>
                  ))}
                </optgroup>
              )}

              {/* Connect with individual layer to create a new group */}
              {individualLayers.length > 0 && (
                <optgroup label="Connect With Individual Layer (Creates New Group)">
                  {individualLayers.map((l) => (
                    <option key={l.id} value={`new_with_${l.id}`}>
                      Connect with &quot;{l.title}&quot;
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <p className="text-[10px] text-zinc-400 leading-relaxed pt-0.5">
              Connected layers share a compact slot with switcher arrows (◀ Title ▶) and can be expanded together in Expanded View.
            </p>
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
