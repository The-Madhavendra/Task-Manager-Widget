"use client";

import React, { useState, useEffect } from "react";
import { TimeCommitmentConfig, TimeCommitmentPeriod } from "@/types/priorityMap";
import { parseTimeCommitment, formatTargetWithUnits } from "@/lib/timeCommitment";

interface TimeCommitmentInputProps {
  initialConfig?: TimeCommitmentConfig;
  initialString?: string;
  onChange: (config: TimeCommitmentConfig, formattedString: string) => void;
}

const PRESETS = [
  { label: "30 min/day", period: "daily" as TimeCommitmentPeriod, hours: 0, minutes: 30 },
  { label: "1 hr/day", period: "daily" as TimeCommitmentPeriod, hours: 1, minutes: 0 },
  { label: "2 hrs/day", period: "daily" as TimeCommitmentPeriod, hours: 2, minutes: 0 },
  { label: "3 hrs/day", period: "daily" as TimeCommitmentPeriod, hours: 3, minutes: 0 },
  { label: "7 hrs/wk", period: "weekly" as TimeCommitmentPeriod, hours: 7, minutes: 0 },
  { label: "14 hrs/wk", period: "weekly" as TimeCommitmentPeriod, hours: 14, minutes: 0 },
  { label: "30 hrs/mo", period: "monthly" as TimeCommitmentPeriod, hours: 30, minutes: 0 },
];

export const TimeCommitmentInput: React.FC<TimeCommitmentInputProps> = ({
  initialConfig,
  initialString,
  onChange,
}) => {
  const parsed = parseTimeCommitment(initialConfig, initialString);

  const [period, setPeriod] = useState<TimeCommitmentPeriod>(parsed.period);
  const [hours, setHours] = useState<number>(parsed.hours);
  const [minutes, setMinutes] = useState<number>(parsed.minutes);

  // Sync if initial props change
  useEffect(() => {
    const updated = parseTimeCommitment(initialConfig, initialString);
    setPeriod(updated.period);
    setHours(updated.hours);
    setMinutes(updated.minutes);
  }, [initialConfig, initialString]);

  const notifyChange = (newPeriod: TimeCommitmentPeriod, newHours: number, newMinutes: number) => {
    const validHours = Math.max(0, Math.floor(newHours || 0));
    const validMinutes = Math.max(0, Math.min(59, Math.floor(newMinutes || 0)));

    const config: TimeCommitmentConfig = {
      period: newPeriod,
      hours: validHours,
      minutes: validMinutes,
    };

    const formattedPeriod = `${formatTargetWithUnits(validHours, validMinutes)} / ${
      newPeriod === "daily" ? "day" : newPeriod === "weekly" ? "week" : "month"
    }`;

    onChange(config, formattedPeriod);
  };

  const handlePeriodChange = (p: TimeCommitmentPeriod) => {
    setPeriod(p);
    notifyChange(p, hours, minutes);
  };

  const handleHoursChange = (val: number) => {
    const h = Math.max(0, Math.min(168, val));
    setHours(h);
    notifyChange(period, h, minutes);
  };

  const handleMinutesChange = (val: number) => {
    const m = Math.max(0, Math.min(59, val));
    setMinutes(m);
    notifyChange(period, hours, m);
  };

  const handleApplyPreset = (preset: (typeof PRESETS)[number]) => {
    setPeriod(preset.period);
    setHours(preset.hours);
    setMinutes(preset.minutes);
    notifyChange(preset.period, preset.hours, preset.minutes);
  };

  // Calculate live total
  const currentTotalSeconds = hours * 3600 + minutes * 60;

  return (
    <div className="space-y-2 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
      {/* Header and Period Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-zinc-300 font-medium text-xs">
          Time Period <span className="text-rose-400">*</span>
        </label>
        <select
          value={period}
          onChange={(e) => handlePeriodChange(e.target.value as TimeCommitmentPeriod)}
          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 focus:border-indigo-500 focus:outline-none text-zinc-100 text-xs font-medium cursor-pointer"
        >
          <option value="daily">Daily (Starts at 00:00)</option>
          <option value="weekly">Weekly (Starts on Monday)</option>
          <option value="monthly">Monthly (Starts on 1st)</option>
        </select>
      </div>

      {/* Helper text explaining period schedule */}
      <div className="text-[10px] text-zinc-400 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80 inline-block" />
        <span>
          {period === "daily"
            ? "Day cycle resets every night at 00:00."
            : period === "weekly"
            ? "Week cycle resets every Monday at 00:00."
            : "Month cycle resets on the 1st of each month."}
        </span>
      </div>

      {/* Partitioned Frequency Box (Hours | Minutes) */}
      <div className="mt-2">
        <label className="block text-[11px] text-zinc-300 font-medium mb-1.5">
          Frequency Target
        </label>
        <div className="flex items-center rounded-lg bg-zinc-900 border border-zinc-700 overflow-hidden divide-x divide-zinc-700/80 focus-within:border-indigo-500 shadow-inner">
          {/* Hours Partition */}
          <div className="flex-1 flex items-center px-2.5 py-1.5 gap-2">
            <input
              type="number"
              min={0}
              max={168}
              value={hours === 0 ? "0" : hours}
              onChange={(e) => handleHoursChange(parseInt(e.target.value, 10) || 0)}
              className="w-full bg-transparent text-zinc-100 font-mono text-xs focus:outline-none text-right font-semibold"
            />
            <span className="text-zinc-400 text-xs font-medium select-none">hrs</span>
          </div>

          {/* Minutes Partition */}
          <div className="flex-1 flex items-center px-2.5 py-1.5 gap-2">
            <input
              type="number"
              min={0}
              max={59}
              step={5}
              value={minutes === 0 ? "0" : minutes}
              onChange={(e) => handleMinutesChange(parseInt(e.target.value, 10) || 0)}
              className="w-full bg-transparent text-zinc-100 font-mono text-xs focus:outline-none text-right font-semibold"
            />
            <span className="text-zinc-400 text-xs font-medium select-none">min</span>
          </div>
        </div>
      </div>

      {/* Live Quota Feedback */}
      <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800 font-mono">
        <span className="text-zinc-400">
          Period:{" "}
          <strong className="text-zinc-200 uppercase text-[10px]">
            {period}
          </strong>
        </span>
        <span className="text-emerald-400 font-semibold flex items-center gap-1">
          <span>Target Quota:</span>
          <span>
            {formatTargetWithUnits(hours, minutes)} / {period === "daily" ? "day" : period === "weekly" ? "week" : "month"}
          </span>
        </span>
      </div>

      {/* Quick Preset Chips */}
      <div className="pt-1">
        <span className="text-[10px] text-zinc-400 block mb-1">Quick Presets:</span>
        <div className="flex flex-wrap gap-1">
          {PRESETS.map((p) => {
            const isSelected =
              p.period === period && p.hours === hours && p.minutes === minutes;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => handleApplyPreset(p)}
                className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                  isSelected
                    ? "bg-indigo-600 text-white font-semibold"
                    : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
