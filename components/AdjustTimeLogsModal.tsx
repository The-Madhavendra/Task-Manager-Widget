"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Card, Layer } from "@/types/priorityMap";
import {
  DailyCardTimersData,
  TimeLogEntry,
  getCardTimeLogs
} from "@/lib/cardTimers";

interface AdjustTimeLogsModalProps {
  card: Card | null;
  layer: Layer | null;
  periodKey: string;
  isOpen: boolean;
  cardTimersData: DailyCardTimersData;
  onClose: () => void;
  onSaveLogs: (cardId: string, periodKey: string, logs: TimeLogEntry[]) => void;
}

interface EditableLogItem {
  id: string;
  dateStr: string; // YYYY-MM-DD
  startH: string;  // "00" - "23"
  startM: string;  // "00" - "59"
  endH: string;    // "00" - "23"
  endM: string;    // "00" - "59"
  isActive: boolean; // true for the live session
}

function pad2(val: number | string): string {
  const num = typeof val === "string" ? parseInt(val, 10) : val;
  if (isNaN(num)) return "00";
  return String(Math.max(0, num)).padStart(2, "0");
}

function getLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDurationSeconds(seconds: number): string {
  if (seconds <= 0) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  if (m > 0) {
    return `${m}m ${s > 0 ? `${s}s` : ""}`.trim();
  }
  return `${s}s`;
}

export const AdjustTimeLogsModal: React.FC<AdjustTimeLogsModalProps> = ({
  card,
  layer,
  periodKey,
  isOpen,
  cardTimersData,
  onClose,
  onSaveLogs
}) => {
  const [items, setItems] = useState<EditableLogItem[]>([]);
  const [liveNow, setLiveNow] = useState<number>(Date.now());

  // Real-time tick every second while modal is open so active session duration updates live
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setLiveNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  // Load existing logs when modal opens
  useEffect(() => {
    if (!isOpen || !card) {
      setItems([]);
      return;
    }

    const currentLogs = getCardTimeLogs(cardTimersData, periodKey, card.id);

    const editable: EditableLogItem[] = currentLogs.map((log) => {
      const startDate = new Date(log.startedAt);
      const isAct = !log.endedAt;
      const endDate = log.endedAt ? new Date(log.endedAt) : new Date();

      return {
        id: log.id,
        dateStr: getLocalDateString(startDate),
        startH: pad2(startDate.getHours()),
        startM: pad2(startDate.getMinutes()),
        endH: isAct ? "--" : pad2(endDate.getHours()),
        endM: isAct ? "--" : pad2(endDate.getMinutes()),
        isActive: isAct
      };
    });

    setItems(editable);
  }, [isOpen, card, periodKey, cardTimersData]);

  if (!isOpen || !card || !layer) return null;

  // Clamp hours strictly to 0-23
  const clampHour = (val: string): string => {
    const num = parseInt(val, 10);
    if (isNaN(num) || num < 0) return "00";
    if (num > 23) return "23";
    return String(num);
  };

  // Clamp minutes strictly to 0-59
  const clampMinute = (val: string): string => {
    const num = parseInt(val, 10);
    if (isNaN(num) || num < 0) return "00";
    if (num > 59) return "59";
    return String(num);
  };

  const handleUpdateItem = (
    index: number,
    field: "dateStr" | "startH" | "startM" | "endH" | "endM",
    rawVal: string
  ) => {
    setItems((prev) => {
      const copy = [...prev];
      const target = { ...copy[index] };

      if (field === "startH") {
        target.startH = clampHour(rawVal);
      } else if (field === "startM") {
        target.startM = clampMinute(rawVal);
      } else if (field === "endH") {
        if (!target.isActive) {
          target.endH = clampHour(rawVal);
        }
      } else if (field === "endM") {
        if (!target.isActive) {
          target.endM = clampMinute(rawVal);
        }
      } else if (field === "dateStr") {
        target.dateStr = rawVal;
      }

      copy[index] = target;
      return copy;
    });
  };

  const handleBlurField = (
    index: number,
    field: "startH" | "startM" | "endH" | "endM"
  ) => {
    setItems((prev) => {
      const copy = [...prev];
      const target = { ...copy[index] };

      if (field === "startH") {
        target.startH = pad2(target.startH);
      } else if (field === "startM") {
        target.startM = pad2(target.startM);
      } else if (field === "endH" && !target.isActive) {
        target.endH = pad2(target.endH);
      } else if (field === "endM" && !target.isActive) {
        target.endM = pad2(target.endM);
      }

      copy[index] = target;
      return copy;
    });
  };

  // Calculate duration in seconds for an item
  const getItemDuration = (item: EditableLogItem): number => {
    const [year, month, day] = item.dateStr.split("-").map(Number);
    const sh = parseInt(item.startH, 10) || 0;
    const sm = parseInt(item.startM, 10) || 0;
    const startDate = new Date(year, month - 1, day, sh, sm, 0, 0);

    if (item.isActive) {
      return Math.max(0, Math.floor((liveNow - startDate.getTime()) / 1000));
    }

    const eh = parseInt(item.endH, 10) || 0;
    const em = parseInt(item.endM, 10) || 0;
    let endDate = new Date(year, month - 1, day, eh, em, 0, 0);

    // If end is before start on same date, treat as next day
    if (endDate.getTime() < startDate.getTime()) {
      endDate = new Date(year, month - 1, day + 1, eh, em, 0, 0);
    }

    return Math.max(0, Math.floor((endDate.getTime() - startDate.getTime()) / 1000));
  };

  // Add a new completed time entry
  const handleAddEntry = () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600 * 1000);

    const newItem: EditableLogItem = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      dateStr: getLocalDateString(now),
      startH: pad2(oneHourAgo.getHours()),
      startM: pad2(oneHourAgo.getMinutes()),
      endH: pad2(now.getHours()),
      endM: pad2(now.getMinutes()),
      isActive: false
    };

    setItems((prev) => [...prev, newItem]);
  };

  // Delete an entry
  const handleDeleteEntry = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Total logged seconds across all entries
  const totalSeconds = items.reduce((acc, it) => acc + getItemDuration(it), 0);

  // Submit and save
  const handleSave = () => {
    const finalizedLogs: TimeLogEntry[] = items.map((item) => {
      const [year, month, day] = item.dateStr.split("-").map(Number);
      const sh = parseInt(item.startH, 10) || 0;
      const sm = parseInt(item.startM, 10) || 0;
      const startDate = new Date(year, month - 1, day, sh, sm, 0, 0);

      if (item.isActive) {
        const liveSec = Math.max(0, Math.floor((Date.now() - startDate.getTime()) / 1000));
        return {
          id: item.id,
          startedAt: startDate.toISOString(),
          endedAt: undefined,
          seconds: liveSec
        };
      }

      const eh = parseInt(item.endH, 10) || 0;
      const em = parseInt(item.endM, 10) || 0;
      let endDate = new Date(year, month - 1, day, eh, em, 0, 0);

      if (endDate.getTime() < startDate.getTime()) {
        endDate = new Date(year, month - 1, day + 1, eh, em, 0, 0);
      }

      const sec = Math.max(0, Math.floor((endDate.getTime() - startDate.getTime()) / 1000));
      return {
        id: item.id,
        startedAt: startDate.toISOString(),
        endedAt: endDate.toISOString(),
        seconds: sec
      };
    });

    onSaveLogs(card.id, periodKey, finalizedLogs);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-zinc-900 border border-zinc-700/80 shadow-2xl p-5 text-zinc-100 animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between pb-3.5 mb-3 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full ring-2 ring-zinc-800"
                style={{ backgroundColor: layer.color }}
              />
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                {layer.title}
              </span>
            </div>
            <h3 className="text-base font-bold text-zinc-100 mt-0.5">
              Adjust Time Logs
            </h3>
            <p className="text-xs text-zinc-400 truncate max-w-sm mt-0.5 font-medium">
              {card.title}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Stats Summary Bar */}
        <div className="flex items-center justify-between p-3 mb-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 text-xs">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-semibold">Total Logged</span>
              <span className="font-bold text-emerald-400 font-mono text-sm">
                {formatDurationSeconds(totalSeconds)}
              </span>
            </div>
            <div className="h-6 w-px bg-zinc-800" />
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-semibold">Sessions</span>
              <span className="font-semibold text-zinc-300">
                {items.length} {items.length === 1 ? "entry" : "entries"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddEntry}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-xs font-medium border border-zinc-700/60 transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
          >
            <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Add Entry</span>
          </button>
        </div>

        {/* Scrollable List of Time Log Entries */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-2.5 min-h-[160px] max-h-[460px]">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 border border-dashed border-zinc-800 rounded-xl bg-zinc-950/30 text-center">
              <svg className="w-8 h-8 text-zinc-600 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-xs text-zinc-400 font-medium">No time logs recorded yet for this task.</p>
              <button
                type="button"
                onClick={handleAddEntry}
                className="mt-3 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
              >
                + Add First Time Entry
              </button>
            </div>
          ) : (
            items.map((item, idx) => {
              const durSec = getItemDuration(item);
              const formattedDur = formatDurationSeconds(durSec);

              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition-all ${
                    item.isActive
                      ? "bg-zinc-950/90 border-emerald-500/40 ring-1 ring-emerald-500/30"
                      : "bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    {/* Date Picker & Active Status Tag */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-zinc-500 w-5">
                        #{idx + 1}
                      </span>
                      <input
                        type="date"
                        value={item.dateStr}
                        onChange={(e) => handleUpdateItem(idx, "dateStr", e.target.value)}
                        style={{ colorScheme: "dark" }}
                        className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 text-[11px] font-mono focus:border-indigo-500 focus:outline-none cursor-pointer"
                        title="Log date"
                      />

                      {item.isActive && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-600/40 text-[10px] font-semibold text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>Active Now</span>
                        </span>
                      )}
                    </div>

                    {/* Calculated Duration & Delete Button */}
                    <div className="flex items-center gap-2 ml-auto">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                          item.isActive
                            ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/40"
                            : "bg-zinc-900 text-zinc-300 border border-zinc-800"
                        }`}
                        title="Session Duration"
                      >
                        {formattedDur}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(idx)}
                        className="p-1 rounded text-zinc-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                        title="Delete log entry"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Adjustable Time Boxes Row: 00:00 to 00:00 */}
                  <div className="mt-2.5 pt-2.5 border-t border-zinc-900 flex flex-wrap items-center gap-3 text-xs">
                    {/* START TIME BOX (00:00) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-semibold text-zinc-400">
                        Start:
                      </span>
                      <div className="flex items-center gap-1 bg-zinc-900/90 border border-zinc-700/80 rounded-lg px-2 py-1">
                        {/* Start Hours */}
                        <input
                          type="number"
                          min={0}
                          max={23}
                          value={item.startH}
                          onChange={(e) => handleUpdateItem(idx, "startH", e.target.value)}
                          onBlur={() => handleBlurField(idx, "startH")}
                          className="w-8 text-center font-mono font-semibold text-xs bg-transparent text-zinc-100 focus:outline-none focus:text-indigo-400"
                          title="Start Hours (00 - 23)"
                        />
                        <span className="text-zinc-500 font-mono font-bold select-none">:</span>
                        {/* Start Minutes */}
                        <input
                          type="number"
                          min={0}
                          max={59}
                          value={item.startM}
                          onChange={(e) => handleUpdateItem(idx, "startM", e.target.value)}
                          onBlur={() => handleBlurField(idx, "startM")}
                          className="w-8 text-center font-mono font-semibold text-xs bg-transparent text-zinc-100 focus:outline-none focus:text-indigo-400"
                          title="Start Minutes (00 - 59)"
                        />
                      </div>
                    </div>

                    {/* Arrow / To Divider */}
                    <span className="text-zinc-500 text-xs font-semibold px-0.5 select-none">
                      to
                    </span>

                    {/* END TIME BOX (00:00) - Inactive specifically if active session */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-semibold text-zinc-400">
                        End:
                      </span>
                      <div
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 border transition-all ${
                          item.isActive
                            ? "bg-zinc-950/60 border-zinc-800 text-zinc-500 opacity-60 cursor-not-allowed select-none"
                            : "bg-zinc-900/90 border-zinc-700/80 text-zinc-100"
                        }`}
                        title={
                          item.isActive
                            ? "Current session is active (end time is running and locked until paused)"
                            : "End Time (00:00)"
                        }
                      >
                        {/* End Hours */}
                        <input
                          type="number"
                          min={0}
                          max={23}
                          disabled={item.isActive}
                          value={item.isActive ? "--" : item.endH}
                          onChange={(e) => handleUpdateItem(idx, "endH", e.target.value)}
                          onBlur={() => handleBlurField(idx, "endH")}
                          className={`w-8 text-center font-mono font-semibold text-xs bg-transparent ${
                            item.isActive
                              ? "text-zinc-500 cursor-not-allowed"
                              : "text-zinc-100 focus:outline-none focus:text-indigo-400"
                          }`}
                          title={item.isActive ? "Locked while running" : "End Hours (00 - 23)"}
                        />
                        <span className="text-zinc-500 font-mono font-bold select-none">:</span>
                        {/* End Minutes */}
                        <input
                          type="number"
                          min={0}
                          max={59}
                          disabled={item.isActive}
                          value={item.isActive ? "--" : item.endM}
                          onChange={(e) => handleUpdateItem(idx, "endM", e.target.value)}
                          onBlur={() => handleBlurField(idx, "endM")}
                          className={`w-8 text-center font-mono font-semibold text-xs bg-transparent ${
                            item.isActive
                              ? "text-zinc-500 cursor-not-allowed"
                              : "text-zinc-100 focus:outline-none focus:text-indigo-400"
                          }`}
                          title={item.isActive ? "Locked while running" : "End Minutes (00 - 59)"}
                        />
                      </div>

                      {item.isActive && (
                        <span className="text-[10px] text-zinc-500 italic select-none">
                          (Locked while running)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="pt-4 mt-3 border-t border-zinc-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 border border-zinc-700/60 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-900/30 transition-all hover:scale-[1.02] active:scale-95"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
