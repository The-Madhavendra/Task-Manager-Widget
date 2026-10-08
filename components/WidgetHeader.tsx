"use client";

import React from "react";
import { ViewMode } from "@/types/priorityMap";
import { closeWindow, minimizeWindow, setAlwaysOnTop } from "@/lib/tauriBridge";

interface WidgetHeaderProps {
  title?: string;
  viewMode: ViewMode;
  onToggleViewMode: () => void;
  onOpenAddCard: () => void;
  onOpenAddLayer: () => void;
  onOpenBackupModal: () => void;
  isAlwaysOnTop: boolean;
  onToggleAlwaysOnTop: () => void;
  totalCards?: number;
  completedCards?: number;
  onCloseTitleBar?: () => void;
  themePreset?: import("@/types/priorityMap").WidgetThemePreset;
}

export const WidgetHeader: React.FC<WidgetHeaderProps> = ({
  title = "Task Tracker",
  viewMode,
  onToggleViewMode,
  onOpenAddCard,
  onOpenAddLayer,
  onOpenBackupModal,
  isAlwaysOnTop,
  onToggleAlwaysOnTop,
  totalCards,
  completedCards,
  onCloseTitleBar,
  themePreset = "floating"
}) => {
  return (
    <header
      data-tauri-drag-region
      className={
        viewMode === "compact"
          ? "flex items-center justify-between px-3.5 py-2 bg-zinc-950/95 border border-zinc-800/80 rounded-2xl mx-3 mt-2 mb-1 shadow-2xl select-none z-30 flex-shrink-0 backdrop-blur-md"
          : "flex items-center justify-between px-3.5 py-2.5 bg-zinc-950/90 border-b border-zinc-800/80 select-none z-30 flex-shrink-0"
      }
    >
      {/* Left: Branding & Widget Title */}
      <div className="flex items-center gap-2" data-tauri-drag-region>
        <div className="w-5 h-5 rounded-md bg-gradient-to-tr from-rose-500 via-amber-500 to-indigo-500 p-[1px] shadow-sm flex items-center justify-center">
          <div className="w-full h-full bg-zinc-950 rounded-[5px] flex items-center justify-center">
            <span className="text-[10px] font-black text-white">▲</span>
          </div>
        </div>
        <div className="flex items-baseline gap-2" data-tauri-drag-region>
          <h1 className="text-xs font-bold tracking-wider uppercase text-zinc-100">
            {title || "Task Tracker"}
          </h1>
        </div>
      </div>

      {/* Right: Controls & Window Actions */}
      <div className="flex items-center gap-1.5" data-no-drag>
        {/* Quick Add Card */}
        <button
          type="button"
          onClick={onOpenAddCard}
          className="text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-700/80 px-2 py-1 rounded-md border border-zinc-700/60 transition-colors flex items-center gap-1 shadow-sm"
          title="Add new goal / card"
        >
          <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">Add</span>
        </button>

        {/* View Mode Toggle Button */}
        <button
          type="button"
          onClick={onToggleViewMode}
          className={`p-1.5 rounded-md text-xs font-medium transition-colors border ${
            viewMode === "expanded"
              ? "bg-indigo-600/30 border-indigo-500/50 text-indigo-200"
              : "bg-zinc-800/60 border-zinc-700/50 text-zinc-300 hover:text-white hover:bg-zinc-700"
          }`}
          title={viewMode === "compact" ? "Expand into Kanban view" : "Switch to Compact Widget view"}
        >
          {viewMode === "compact" ? (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {/* Expand icon */}
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {/* Compress icon */}
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9L4 4m0 0v4m0-4h4m11 5l-5-5m5 5v-4m0 4h-4M9 15l-5 5m0 0v-4m0 4h4m11-5l-5 5m5-5v4m0-4h-4" />
            </svg>
          )}
        </button>

        {/* Pin to Top (Always on Top) */}
        <button
          type="button"
          onClick={onToggleAlwaysOnTop}
          className={`p-1.5 rounded-md text-xs transition-colors border ${
            isAlwaysOnTop
              ? "bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm"
              : "bg-zinc-800/60 border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700"
          }`}
          title={isAlwaysOnTop ? "Always on top: Enabled" : "Pin window always on top"}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
        </button>

        {/* Data & Backup Settings */}
        <button
          id="header-settings-btn"
          type="button"
          onClick={onOpenBackupModal}
          className="p-1.5 rounded-md text-xs bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 transition-colors"
          title="Backup & Export/Import JSON Data"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        {/* Hide title bar button (for compact view) */}
        {viewMode === "compact" && onCloseTitleBar && (
          <button
            type="button"
            onClick={onCloseTitleBar}
            className="p-1.5 rounded-md text-xs bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 transition-colors"
            title="Hide title bar"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
          </button>
        )}

        {/* Window controls: Minimize & Close */}
        <div className="flex items-center ml-1 pl-1 border-l border-zinc-800">
          <button
            type="button"
            onClick={() => minimizeWindow()}
            className="w-6 h-6 rounded flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="Minimize"
          >
            <span className="text-sm font-bold leading-none">─</span>
          </button>
          <button
            type="button"
            onClick={() => closeWindow()}
            className="w-6 h-6 rounded flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
            title="Close"
          >
            <span className="text-base leading-none">×</span>
          </button>
        </div>
      </div>
    </header>
  );
};
