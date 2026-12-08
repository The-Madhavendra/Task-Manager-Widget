"use client";

import React, { useState, useEffect } from "react";
import { MasterDimensionsConfig, PriorityMapData, WidgetThemePreset, WindowCustomStyle } from "@/types/priorityMap";
import { DEFAULT_MASTER_CONFIG, exportDataAsJson, validateAndParseImport } from "@/lib/storage";
import { loadDailyLogCsv, saveDailyLogCsv } from "@/lib/dailyLog";
import { THEME_CONFIGS, DEFAULT_WINDOW_STYLES_BY_PRESET, resolveWindowShellStyle, hexToRgba } from "@/lib/theme";
import { enableAutostart, disableAutostart, isAutostartActive, setSkipTaskbar } from "@/lib/tauriBridge";

interface MasterSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: MasterDimensionsConfig;
  onSaveConfig: (newConfig: MasterDimensionsConfig) => void;
  priorityData: PriorityMapData;
  onImportData: (imported: PriorityMapData) => void;
  onResetData: () => void;
}

const STAMP_PRESETS = [
  {
    id: "none",
    name: "None (No Stamp)",
    url: "",
    desc: "Remove completed stamp"
  },
  {
    id: "classic",
    name: "Classic Green Stamp",
    url: "/completed.png",
    desc: "Authentic green rubber stamp"
  },
  {
    id: "gold",
    name: "Gold Verified Seal",
    url: "/completed_gold.svg",
    desc: "Metallic golden award seal"
  },
  {
    id: "crimson",
    name: "Crimson Red Stamp",
    url: "/completed_red.svg",
    desc: "Bold red ink stamp"
  }
];

export const MasterSettingsModal: React.FC<MasterSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  priorityData,
  onImportData,
  onResetData
}) => {
  const [activeTab, setActiveTab] = useState<"theme" | "stamp" | "dimensions" | "data">("theme");

  // Local draft of configuration
  const [draftConfig, setDraftConfig] = useState<MasterDimensionsConfig>(config);

  const currentWindowStyle: WindowCustomStyle =
    draftConfig.windowCustomStyle ||
    DEFAULT_WINDOW_STYLES_BY_PRESET[draftConfig.themePreset || "floating"] ||
    DEFAULT_WINDOW_STYLES_BY_PRESET.floating;

  const updateWindowStyle = (patch: Partial<WindowCustomStyle>) => {
    setDraftConfig((prev) => {
      const base =
        prev.windowCustomStyle ||
        DEFAULT_WINDOW_STYLES_BY_PRESET[prev.themePreset || "floating"] ||
        DEFAULT_WINDOW_STYLES_BY_PRESET.floating;
      return {
        ...prev,
        windowCustomStyle: {
          ...base,
          ...patch
        }
      };
    });
  };

  // Data tab states
  const [jsonText, setJsonText] = useState(exportDataAsJson(priorityData));
  const [copied, setCopied] = useState(false);
  const [csvLogText, setCsvLogText] = useState("");
  const [csvCopied, setCsvCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Desktop Widget & Autostart state
  const [autostartActive, setAutostartActive] = useState(true);
  const [skipTaskbarActive, setSkipTaskbarActive] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setDraftConfig(config);
      setJsonText(exportDataAsJson(priorityData));
      setCsvLogText(loadDailyLogCsv());
      setImportError(null);
      setCopied(false);
      setCsvCopied(false);
      isAutostartActive().then((active) => setAutostartActive(active));
    }
  }, [isOpen, config, priorityData]);

  const handleToggleAutostart = async () => {
    if (autostartActive) {
      await disableAutostart();
      setAutostartActive(false);
    } else {
      await enableAutostart();
      setAutostartActive(true);
    }
  };

  const handleToggleSkipTaskbar = async () => {
    const nextVal = !skipTaskbarActive;
    await setSkipTaskbar(nextVal);
    setSkipTaskbarActive(nextVal);
  };

  if (!isOpen) return null;

  const handleSave = () => {
    onSaveConfig(draftConfig);
    onClose();
  };

  const handleResetDefaults = () => {
    if (confirm("Reset all master dimensions and stamp settings to factory defaults?")) {
      setDraftConfig(DEFAULT_MASTER_CONFIG);
      onSaveConfig(DEFAULT_MASTER_CONFIG);
    }
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `priority-map-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCsv = () => {
    navigator.clipboard.writeText(csvLogText);
    setCsvCopied(true);
    setTimeout(() => setCsvCopied(false), 2000);
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([csvLogText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-tasks-log-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyJsonImport = () => {
    setImportError(null);
    const parsed = validateAndParseImport(jsonText);
    if (!parsed) {
      setImportError("Invalid JSON structure. Ensure it contains a valid 'layers' array.");
      return;
    }
    onImportData(parsed);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in select-none">
      <div
        className="w-full max-w-xl rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800 flex-shrink-0">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Widget Master Settings</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Customize dimensions, completed stamp graphics, and data persistence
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

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 my-3 p-1 rounded-xl bg-zinc-950/70 border border-zinc-800 flex-shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("theme")}
            className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-all ${
              activeTab === "theme"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Themes & Style
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("stamp")}
            className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-all ${
              activeTab === "stamp"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Completed Stamp
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dimensions")}
            className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-all ${
              activeTab === "dimensions"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Master Dimensions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("data")}
            className={`flex-1 py-1.5 px-3 rounded-lg font-medium transition-all ${
              activeTab === "data"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            JSON Data & Backup
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto pr-1 text-xs space-y-4">
          {/* TAB 0: THEMES & WINDOW AESTHETICS */}
          {activeTab === "theme" && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wider mb-1">
                  Choose Window & Card Theme Preset
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Select a base style. All glass, border, blur, and opacity settings below can be customized in real time.
                </p>
              </div>

              {/* 3 Presets Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {Object.values(THEME_CONFIGS).map((t) => {
                  const isSelected = (draftConfig.themePreset || "floating") === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setDraftConfig({
                          ...draftConfig,
                          themePreset: t.id,
                          windowCustomStyle: { ...DEFAULT_WINDOW_STYLES_BY_PRESET[t.id] }
                        })
                      }
                      className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 relative cursor-pointer ${
                        isSelected
                          ? "border-indigo-400 bg-indigo-950/20 shadow-xl ring-2 ring-indigo-500/50"
                          : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700 hover:bg-zinc-900/40"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                            {t.badge}
                          </span>
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                          )}
                        </div>
                        <h5 className="text-xs font-bold text-zinc-100 mb-1">
                          {t.name}
                        </h5>
                        <p className="text-[10px] text-zinc-400 leading-relaxed">
                          {t.description}
                        </p>
                      </div>

                      {/* Visual Preview pill */}
                      <div className={`w-full h-12 rounded-xl p-2 flex items-center justify-center bg-gradient-to-br ${t.previewBg}`}>
                        <div className="px-3 py-1 rounded-lg bg-zinc-950/90 border border-zinc-800 text-[9px] text-zinc-300 font-mono shadow-md flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                          <span>Layer Box</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* REAL-TIME LIVE CHANGE BOX */}
              <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/90 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-xs font-bold text-zinc-100 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                      Real-Time Live Change Box
                    </h5>
                    <p className="text-[10px] text-zinc-400">
                      Simulated desktop wallpaper showing glass pane, bezel highlight rim, and blur in real time.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateWindowStyle(
                        DEFAULT_WINDOW_STYLES_BY_PRESET[draftConfig.themePreset || "glass"]
                      )
                    }
                    className="px-2.5 py-1 rounded-lg text-[10px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
                  >
                    Reset Style to Preset
                  </button>
                </div>

                {/* Simulated Desktop Preview Arena */}
                <div className="relative rounded-2xl overflow-hidden p-4 min-h-[220px] flex items-center justify-center bg-gradient-to-b from-[#8eb897] via-[#597e74] to-[#1c2e2c] border border-zinc-800 shadow-inner">
                  {/* Decorative Desktop Mountain Silhouettes (matching screenshot wallpaper) */}
                  <div className="absolute inset-0 pointer-events-none opacity-40 overflow-hidden">
                    <svg className="w-full h-full object-cover" viewBox="0 0 400 200" preserveAspectRatio="none">
                      <polygon points="0,200 40,110 90,160 160,80 230,170 310,100 400,200" fill="#142b26" />
                      <polygon points="0,200 70,140 140,180 210,130 280,190 350,140 400,200" fill="#0d1f1b" />
                    </svg>
                  </div>

                  {/* The Live Frosted Glass Window Preview Frame */}
                  <div
                    style={resolveWindowShellStyle(draftConfig.themePreset, currentWindowStyle)}
                    className="w-full max-w-sm p-3.5 relative transition-all duration-150 select-none z-10"
                  >
                    {/* Mini Window Header */}
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span className="text-[11px] font-bold text-zinc-100 tracking-wide">
                          {draftConfig.widgetTitle || "Task Tracker"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-zinc-400 font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-black/40 text-zinc-300">Live</span>
                      </div>
                    </div>

                    {/* Mini Layer 1 (matching user screenshot) */}
                    <div className="bg-zinc-950/85 border border-zinc-800/80 rounded-xl p-2.5 shadow-lg mb-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shadow-sm" />
                          <span className="text-[10px] font-bold text-zinc-200 uppercase tracking-wider">
                            HIGH PRIORITY
                          </span>
                        </div>
                        <span className="text-[9px] text-zinc-400">2 goals +</span>
                      </div>

                      {/* Mini Goal Card */}
                      <div className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-2 relative shadow-md">
                        <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-rose-500" />
                        <div className="flex items-center justify-between gap-1 pl-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-zinc-100">Research</span>
                            <span className="text-[8px] font-bold uppercase tracking-wider px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              ACTIVE
                            </span>
                          </div>
                          <span className="text-[9px] text-zinc-400 bg-zinc-800/80 px-1.5 py-0.5 rounded">
                            ⏱ 3-4 hrs
                          </span>
                        </div>
                        <p className="text-[9px] text-zinc-400 pl-1 mt-0.5 line-clamp-1">
                          AI safety evaluation project
                        </p>
                        <div className="flex items-center gap-1 pl-1 mt-1 text-[9px] text-zinc-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          <span>Deadline: <strong>Oct 18</strong></span>
                          <span className="text-zinc-500 text-[8px] px-1 rounded bg-zinc-800">15d left</span>
                        </div>
                      </div>
                    </div>

                    {/* Mini Layer 2 */}
                    <div className="bg-zinc-950/85 border border-zinc-800/80 rounded-xl p-2 shadow-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-400 shadow-sm" />
                          <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">
                            DREAM / GROWTH
                          </span>
                        </div>
                        <span className="text-[9px] text-zinc-400">2 goals +</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] text-zinc-400 font-mono">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                    Blur: <strong className="text-zinc-200">{currentWindowStyle.blur}px</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                    Bg Opacity: <strong className="text-zinc-200">{currentWindowStyle.bgOpacity}%</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                    Border: <strong className="text-zinc-200">{currentWindowStyle.borderWidth}px ({currentWindowStyle.borderOpacity}%)</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                    Bezel Rim: <strong className={currentWindowStyle.hasBezel ? "text-emerald-400" : "text-zinc-500"}>
                      {currentWindowStyle.hasBezel ? "Active" : "Off"}
                    </strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                    Corner: <strong className="text-zinc-200">{currentWindowStyle.borderRadius}px</strong>
                  </span>
                </div>
              </div>

              {/* REAL-TIME MASTER CONTROLS */}
              <div className="p-3.5 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-4">
                <h5 className="text-xs font-bold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                  </svg>
                  Custom Glass & Window Controls
                </h5>

                {/* 1. Window Background Color & Opacity */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-300 font-semibold text-[11px]">Window Background Color</span>
                    <span className="text-[10px] text-zinc-500 font-mono">{currentWindowStyle.bgColor}</span>
                  </div>

                  {/* Swatches */}
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { name: "Glass Navy", hex: "#0e1526" },
                      { name: "Obsidian", hex: "#090c14" },
                      { name: "Slate", hex: "#0f172a" },
                      { name: "Charcoal", hex: "#18181b" },
                      { name: "Violet", hex: "#1a0f2e" },
                      { name: "Deep Pine", hex: "#06231c" }
                    ].map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => updateWindowStyle({ bgColor: swatch.hex })}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] border transition-all cursor-pointer ${
                          currentWindowStyle.bgColor.toLowerCase() === swatch.hex.toLowerCase()
                            ? "border-indigo-400 bg-indigo-950/40 text-white font-bold"
                            : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: swatch.hex }} />
                        <span>{swatch.name}</span>
                      </button>
                    ))}
                    <div className="flex items-center gap-1.5 ml-auto">
                      <input
                        type="color"
                        value={currentWindowStyle.bgColor}
                        onChange={(e) => updateWindowStyle({ bgColor: e.target.value })}
                        className="w-7 h-7 rounded border border-zinc-700 bg-transparent cursor-pointer"
                        title="Custom Color Picker"
                      />
                      <input
                        type="text"
                        value={currentWindowStyle.bgColor}
                        onChange={(e) => updateWindowStyle({ bgColor: e.target.value })}
                        className="w-20 px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-[11px] font-mono text-zinc-200"
                        placeholder="#0e1526"
                      />
                    </div>
                  </div>

                  {/* Background Opacity Slider */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                      <span>Background Opacity (Transparency)</span>
                      <span className="font-mono text-indigo-400 font-bold">{currentWindowStyle.bgOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={currentWindowStyle.bgOpacity}
                      onChange={(e) => updateWindowStyle({ bgOpacity: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[9px] text-zinc-500 font-mono">
                      <span>0% (Fully Transparent)</span>
                      <span>50%</span>
                      <span>65% (Screenshot)</span>
                      <span>100% (Solid)</span>
                    </div>
                  </div>
                </div>

                {/* 2. Frosted Blur Slider */}
                <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span className="font-semibold">Magnifying Frosted Blur</span>
                    <span className="font-mono text-indigo-400 font-bold">{currentWindowStyle.blur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={currentWindowStyle.blur}
                    onChange={(e) => updateWindowStyle({ blur: Number(e.target.value) })}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    {[
                      { label: "0px (None)", val: 0 },
                      { label: "14px (Subtle)", val: 14 },
                      { label: "28px (Screenshot Glass)", val: 28 },
                      { label: "40px (Max Frost)", val: 40 }
                    ].map((chip) => (
                      <button
                        key={chip.val}
                        type="button"
                        onClick={() => updateWindowStyle({ blur: chip.val })}
                        className={`px-2 py-0.5 rounded text-[9px] border transition-colors cursor-pointer ${
                          currentWindowStyle.blur === chip.val
                            ? "border-indigo-400 bg-indigo-950/40 text-white font-bold"
                            : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Border Color & Opacity */}
                <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span className="font-semibold">Border Color & Thickness</span>
                    <span className="font-mono text-indigo-400 font-bold">
                      {currentWindowStyle.borderWidth}px • {currentWindowStyle.borderOpacity}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={currentWindowStyle.borderColor}
                      onChange={(e) => updateWindowStyle({ borderColor: e.target.value })}
                      className="w-6 h-6 rounded border border-zinc-700 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={currentWindowStyle.borderColor}
                      onChange={(e) => updateWindowStyle({ borderColor: e.target.value })}
                      className="w-20 px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-[11px] font-mono text-zinc-200"
                    />
                    <div className="flex items-center gap-1 ml-auto">
                      {[
                        { label: "0px", val: 0 },
                        { label: "1px", val: 1 },
                        { label: "2px", val: 2 },
                        { label: "3px", val: 3 }
                      ].map((bw) => (
                        <button
                          key={bw.val}
                          type="button"
                          onClick={() => updateWindowStyle({ borderWidth: bw.val })}
                          className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                            currentWindowStyle.borderWidth === bw.val
                              ? "border-indigo-400 bg-indigo-950/40 text-white font-bold"
                              : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {bw.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                      <span>Border Opacity</span>
                      <span className="font-mono text-zinc-300">{currentWindowStyle.borderOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={currentWindowStyle.borderOpacity}
                      onChange={(e) => updateWindowStyle({ borderOpacity: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* 4. Corner Radius (Border Radius) */}
                <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span className="font-semibold">Corner Curvature (Border Radius)</span>
                    <span className="font-mono text-indigo-400 font-bold">{currentWindowStyle.borderRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    value={currentWindowStyle.borderRadius}
                    onChange={(e) => updateWindowStyle({ borderRadius: Number(e.target.value) })}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    {[12, 18, 26, 32].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateWindowStyle({ borderRadius: r })}
                        className={`px-2.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                          currentWindowStyle.borderRadius === r
                            ? "border-indigo-400 bg-indigo-950/40 text-white font-bold"
                            : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {r}px {r === 26 ? "(Screenshot)" : ""}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Glass Bezel & Depth Shadows (Screenshot Style) */}
                <div className="pt-2 border-t border-zinc-800/80">
                  <label className="flex items-start gap-3 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentWindowStyle.hasBezel}
                      onChange={(e) => updateWindowStyle({ hasBezel: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-zinc-800 border-zinc-700 mt-0.5 cursor-pointer"
                    />
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-zinc-100 flex items-center gap-1.5">
                        <span>Beveled Specular Rim & Depth Shadows (Screenshot Aesthetic)</span>
                        {currentWindowStyle.hasBezel && (
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">
                        Renders the distinct top specular glass refraction highlight (
                        <code className="text-[9px] text-zinc-300 bg-zinc-800 px-1 py-0.5 rounded">inset 0 1px 1.5px white/45</code>
                        ) and deep ambient shadows that give the frosted glasspane its beveled acrylic edge.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Title quick edit in Theme tab */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">Widget Title</span>
                  <span className="text-[10px] text-zinc-500">Header Branding</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftConfig.widgetTitle ?? "Task Tracker"}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        widgetTitle: e.target.value
                      })
                    }
                    placeholder="Task Tracker"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig({
                        ...draftConfig,
                        widgetTitle: "Task Tracker"
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* SYSTEM & DESKTOP WIDGET BEHAVIOR */}
              <div className="p-3.5 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-zinc-100 uppercase tracking-wider flex items-center gap-2">
                    <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    Desktop Widget & Startup Integration
                  </h5>
                  <span className="text-[10px] text-zinc-500 font-mono">Tauri Engine</span>
                </div>

                <div className="space-y-2.5">
                  {/* Startup on Login Toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
                        <span>Launch on Windows Startup</span>
                        {autostartActive && (
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400">
                        Automatically boots the widget on PC startup so your task priorities are always ready on your desktop.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAutostart}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        autostartActive
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-900/40"
                          : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                      }`}
                    >
                      {autostartActive ? "Enabled" : "Disabled"}
                    </button>
                  </div>

                  {/* Hide from Taskbar Toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
                        <span>Hide from Taskbar (True Desktop Widget Mode)</span>
                        {skipTaskbarActive && (
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-bold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400">
                        Suppresses the taskbar app tab so the widget stays discreetly on your desktop background without cluttering your taskbar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSkipTaskbar}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        skipTaskbarActive
                          ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-900/40"
                          : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                      }`}
                    >
                      {skipTaskbarActive ? "Hidden" : "Visible"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: COMPLETED STAMP */}
          {activeTab === "stamp" && (
            <div className="space-y-4">
              {/* Master Stamp Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-200">
                      Show Completed Stamp on Cards
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                        draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl)
                          ? "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-950/40 text-rose-400 border border-rose-500/30"
                      }`}
                    >
                      {draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl) ? "ENABLED" : "REMOVED"}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Display a rubber stamp or seal overlay on project cards when marked complete
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const isCurrentlyActive = draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl);
                    if (isCurrentlyActive) {
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, enabled: false }
                      });
                    } else {
                      setDraftConfig({
                        ...draftConfig,
                        stamp: {
                          ...draftConfig.stamp,
                          enabled: true,
                          imageUrl: draftConfig.stamp.imageUrl || "/completed.png"
                        }
                      });
                    }
                  }}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl)
                      ? "bg-emerald-500"
                      : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                      draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl)
                        ? "translate-x-5"
                        : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Image Selector */}
              <div>
                <label className="block text-zinc-300 font-medium mb-1.5">
                  Select Completed Stamp Image
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STAMP_PRESETS.map((p) => {
                    const isNone = p.id === "none";
                    const isSelected = isNone
                      ? draftConfig.stamp.enabled === false || !draftConfig.stamp.imageUrl
                      : draftConfig.stamp.enabled !== false && draftConfig.stamp.imageUrl === p.url;

                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          if (isNone) {
                            setDraftConfig({
                              ...draftConfig,
                              stamp: { ...draftConfig.stamp, enabled: false, imageUrl: "" }
                            });
                          } else {
                            setDraftConfig({
                              ...draftConfig,
                              stamp: { ...draftConfig.stamp, enabled: true, imageUrl: p.url }
                            });
                          }
                        }}
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-center transition-all group ${
                          isSelected
                            ? isNone
                              ? "border-rose-400 bg-rose-950/20 shadow-md ring-1 ring-rose-500/50"
                              : "border-emerald-400 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/50"
                            : "border-zinc-800 bg-zinc-950/50 hover:border-zinc-700"
                        }`}
                      >
                        <div className="w-12 h-12 flex items-center justify-center p-1 bg-zinc-900 rounded-lg">
                          {isNone ? (
                            <svg className={`w-6 h-6 transition-colors ${isSelected ? "text-rose-400" : "text-zinc-500 group-hover:text-zinc-300"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                          ) : (
                            <img
                              src={p.url}
                              alt={p.name}
                              className="max-w-full max-h-full object-contain"
                            />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-zinc-200">
                          {p.name}
                        </span>
                        <span className="text-[9px] text-zinc-400 line-clamp-1">
                          {p.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom URL Input & Quick Remove */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-zinc-400 text-[11px]">Or custom image URL / file path:</span>
                    {(draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl)) ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftConfig({
                            ...draftConfig,
                            stamp: { ...draftConfig.stamp, enabled: false, imageUrl: "" }
                          })
                        }
                        className="text-[11px] text-rose-400 hover:text-rose-300 font-medium flex items-center gap-1 transition-colors hover:underline"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Remove Stamp
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-500 italic">No stamp active</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={draftConfig.stamp.imageUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftConfig({
                        ...draftConfig,
                        stamp: {
                          ...draftConfig.stamp,
                          imageUrl: val,
                          enabled: Boolean(val.trim())
                        }
                      });
                    }}
                    placeholder="/completed.png or https://example.com/stamp.png"
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-zinc-200 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Stamp Adjustment Sliders */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-zinc-800">
                  <span className="font-semibold text-zinc-200 text-xs">
                    Stamp Position & Dimensions
                  </span>
                  {(draftConfig.stamp.enabled === false || !draftConfig.stamp.imageUrl) && (
                    <span className="text-[10px] text-zinc-500 font-mono">
                      (Stamp is currently hidden)
                    </span>
                  )}
                </div>

                {/* Size */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-28">Size (width/height):</span>
                  <input
                    type="range"
                    min="32"
                    max="130"
                    value={draftConfig.stamp.width}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, width: val, height: val }
                      })
                    }}
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.stamp.width}px
                  </span>
                </div>

                {/* Top Offset */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-28">Top Offset:</span>
                  <input
                    type="range"
                    min="-20"
                    max="60"
                    value={draftConfig.stamp.topOffset}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, topOffset: Number(e.target.value) }
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.stamp.topOffset}px
                  </span>
                </div>

                {/* Right Offset */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-28">Right Offset:</span>
                  <input
                    type="range"
                    min="-20"
                    max="80"
                    value={draftConfig.stamp.rightOffset}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, rightOffset: Number(e.target.value) }
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.stamp.rightOffset}px
                  </span>
                </div>

                {/* Rotation */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-28">Rotation Angle:</span>
                  <input
                    type="range"
                    min="-45"
                    max="45"
                    value={draftConfig.stamp.rotation}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, rotation: Number(e.target.value) }
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.stamp.rotation}°
                  </span>
                </div>

                {/* Opacity */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-28">Opacity:</span>
                  <input
                    type="range"
                    min="0.2"
                    max="1.0"
                    step="0.05"
                    value={draftConfig.stamp.opacity}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        stamp: { ...draftConfig.stamp, opacity: Number(e.target.value) }
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {Math.round(draftConfig.stamp.opacity * 100)}%
                  </span>
                </div>
              </div>

              {/* Live Card Preview with Stamp */}
              <div>
                <span className="block text-zinc-400 font-medium mb-1.5">
                  Live Stamp Preview:
                </span>
                <div className="relative p-3.5 rounded-xl border border-zinc-700 bg-zinc-900/90 overflow-hidden max-w-sm mx-auto">
                  {draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl) ? (
                    <img
                      src={draftConfig.stamp.imageUrl}
                      alt="Stamp Preview"
                      style={{
                        position: "absolute",
                        top: `${draftConfig.stamp.topOffset}px`,
                        right: `${draftConfig.stamp.rightOffset}px`,
                        width: `${draftConfig.stamp.width}px`,
                        height: `${draftConfig.stamp.height}px`,
                        transform: `rotate(${draftConfig.stamp.rotation}deg)`,
                        opacity: draftConfig.stamp.opacity,
                        objectFit: "contain",
                        pointerEvents: "none",
                        zIndex: 20
                      }}
                    />
                  ) : (
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800/90 text-zinc-400 border border-zinc-700/80 flex items-center gap-1 z-20">
                      <svg className="w-3 h-3 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                      No Stamp (Removed)
                    </div>
                  )}
                  <div className="relative z-10">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-500/30">
                      ★ Active Focus
                    </span>
                    <h4 className="text-sm font-semibold text-zinc-100 mt-1.5">
                      Sample Goal Card
                    </h4>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {draftConfig.stamp.enabled !== false && Boolean(draftConfig.stamp.imageUrl)
                        ? "This preview reflects live stamp size, position, and rotation."
                        : "Stamp graphic is removed. Cards will render cleanly without any stamp."}
                    </p>
                    <div className="mt-2 text-[10px] text-zinc-400 font-mono">
                      ⏱ 3-4 hrs • Completed on Oct 18 in 7 days
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MASTER DIMENSIONS */}
          {activeTab === "dimensions" && (
            <div className="space-y-4">
              {/* Widget Title & Branding */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between pb-1 border-b border-zinc-800">
                  <span className="font-semibold text-zinc-200 text-xs">Widget Title & Branding</span>
                  <span className="text-[10px] text-zinc-500 font-mono">Custom Header Title</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftConfig.widgetTitle ?? "Task Tracker"}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        widgetTitle: e.target.value
                      })
                    }
                    placeholder="Task Tracker"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig({
                        ...draftConfig,
                        widgetTitle: "Task Tracker"
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                  >
                    Reset
                  </button>
                </div>
                <p className="text-[10px] text-zinc-400">
                  Customize the title displayed in the widget header and desktop bar.
                </p>
              </div>

              {/* Card Dimensions */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
                <div className="font-semibold text-zinc-200 text-xs pb-1 border-b border-zinc-800">
                  Card Sizing (Expanded Kanban)
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-32">Card Min Width:</span>
                  <input
                    type="range"
                    min="200"
                    max="400"
                    value={draftConfig.cardMinWidth}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        cardMinWidth: Number(e.target.value)
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.cardMinWidth}px
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-32">Card Max Width:</span>
                  <input
                    type="range"
                    min="260"
                    max="550"
                    value={draftConfig.cardMaxWidth}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        cardMaxWidth: Number(e.target.value)
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.cardMaxWidth}px
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-32">Card Min Height:</span>
                  <input
                    type="range"
                    min="100"
                    max="220"
                    value={draftConfig.cardMinHeight}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        cardMinHeight: Number(e.target.value)
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.cardMinHeight}px
                  </span>
                </div>
              </div>

              {/* Layer Dimensions */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
                <div className="font-semibold text-zinc-200 text-xs pb-1 border-b border-zinc-800">
                  Layer Row Sizing
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400 w-32">Layer Min Height:</span>
                  <input
                    type="range"
                    min="100"
                    max="260"
                    value={draftConfig.layerMinHeight}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        layerMinHeight: Number(e.target.value)
                      })
                    }
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="text-zinc-200 font-mono w-14 text-right">
                    {draftConfig.layerMinHeight}px
                  </span>
                </div>
              </div>

              {/* Initial Window Dimensions */}
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
                <div className="font-semibold text-zinc-200 text-xs pb-1 border-b border-zinc-800">
                  Initial Window Dimensions (Tauri Desktop & View Transitions)
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 text-[11px] block mb-1">
                      Compact Width (px)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.compactWidth}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          compactWidth: Number(e.target.value)
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-zinc-400 text-[11px] block mb-1">
                      Compact Height (px)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.compactHeight}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          compactHeight: Number(e.target.value)
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-zinc-400 text-[11px] block mb-1">
                      Expanded Width (px)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.expandedWidth}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          expandedWidth: Number(e.target.value)
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-zinc-400 text-[11px] block mb-1">
                      Expanded Height (px)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.expandedHeight}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          expandedHeight: Number(e.target.value)
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: JSON DATA & BACKUP */}
          {activeTab === "data" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60"
                  >
                    {copied ? "✓ Copied" : "Copy JSON"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60"
                  >
                    Download File
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Reset priorities to default sample data?")) {
                      onResetData();
                      onClose();
                    }
                  }}
                  className="text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2"
                >
                  Reset Priority Data
                </button>
              </div>

              <textarea
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setImportError(null);
                }}
                className="w-full h-56 p-3 font-mono text-[11px] leading-relaxed rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-200 focus:outline-none focus:border-indigo-500 resize-none"
                spellCheck={false}
              />

              {importError && (
                <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                  {importError}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleApplyJsonImport}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white shadow-md transition-colors"
                >
                  Apply JSON Changes
                </button>
              </div>

              {/* Daily Activity CSV Log Section */}
              <div className="pt-4 border-t border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-zinc-200 text-xs">
                      Daily Task Completion CSV Log
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Persistent CSV history with date, card, layer, and completion timestamps
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCsv}
                      className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60 text-xs"
                    >
                      {csvCopied ? "✓ Copied" : "Copy CSV"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60 text-xs"
                    >
                      Download CSV
                    </button>
                  </div>
                </div>

                <textarea
                  value={csvLogText}
                  readOnly
                  className="w-full h-32 p-2.5 font-mono text-[10px] leading-relaxed rounded-xl bg-zinc-950 border border-zinc-700/80 text-zinc-300 focus:outline-none resize-none"
                  spellCheck={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 mt-3 border-t border-zinc-800 flex-shrink-0 text-xs">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="text-zinc-400 hover:text-zinc-200 underline underline-offset-2"
          >
            Reset Master Defaults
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
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white shadow-md transition-colors"
            >
              Save & Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
