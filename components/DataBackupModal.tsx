"use client";

import React, { useState } from "react";
import { PriorityMapData } from "@/types/priorityMap";
import { exportDataAsJson, validateAndParseImport } from "@/lib/storage";

interface DataBackupModalProps {
  data: PriorityMapData;
  isOpen: boolean;
  onClose: () => void;
  onImportData: (imported: PriorityMapData) => void;
  onResetToDefault: () => void;
}

export const DataBackupModal: React.FC<DataBackupModalProps> = ({
  data,
  isOpen,
  onClose,
  onImportData,
  onResetToDefault
}) => {
  const [jsonText, setJsonText] = useState(exportDataAsJson(data));
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setJsonText(exportDataAsJson(data));
      setImportError(null);
      setCopied(false);
    }
  }, [isOpen, data]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `priority-map-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800 flex-shrink-0">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Data & Persistence</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Inspect, export, or import the canonical JSON data model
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

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 mb-2 flex-shrink-0 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60"
            >
              {copied ? "✓ Copied" : "Copy JSON"}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-1 border border-zinc-700/60"
            >
              Download File
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (confirm("Reset priority map to default sample data? This replaces all current cards.")) {
                onResetToDefault();
                onClose();
              }
            }}
            className="text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2"
          >
            Reset to Default
          </button>
        </div>

        {/* JSON Editor/Viewer */}
        <div className="flex-1 min-h-[220px] mb-3 relative">
          <textarea
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setImportError(null);
            }}
            className="w-full h-full p-3 font-mono text-[11px] leading-relaxed rounded-xl bg-zinc-950 border border-zinc-700/80 text-zinc-200 focus:outline-none focus:border-indigo-500 resize-none"
            spellCheck={false}
          />
        </div>

        {importError && (
          <div className="p-2 mb-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
            {importError}
          </div>
        )}

        {/* Footer buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800 flex-shrink-0 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleApplyImport}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white shadow-md transition-colors"
          >
            Apply JSON Changes
          </button>
        </div>
      </div>
    </div>
  );
};
