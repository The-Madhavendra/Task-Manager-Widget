"use client";

import React, { useState } from "react";
import { Card, Layer } from "@/types/priorityMap";
import { formatHoursMinutes } from "@/lib/timeCommitment";

interface CircularTimerProps {
  card: Card;
  layer: Layer;
  elapsedSeconds: number;
  targetSeconds: number;
  isRunning: boolean;
  onTogglePlayPause: () => void;
}

export const CircularTimer: React.FC<CircularTimerProps> = ({
  card,
  layer,
  elapsedSeconds,
  targetSeconds,
  isRunning,
  onTogglePlayPause
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // SVG Geometry constants: exactly 68x68 (enlarged for improved readability)
  const size = 68;
  const strokeWidth = 3.5;
  const radius = 29;
  const circumference = 2 * Math.PI * radius; // ~182.21
  const center = size / 2; // 34

  const safeTargetSeconds = Math.max(60, targetSeconds); // minimum 1 min to prevent division by zero
  const isQuotaReached = elapsedSeconds >= safeTargetSeconds;
  const isNotStarted = elapsedSeconds === 0 && !isRunning;
  const isPaused = !isRunning && elapsedSeconds > 0;

  // Base progress ratio (capped at 1.0)
  const baseProgressRatio = Math.min(1, elapsedSeconds / safeTargetSeconds);
  const baseDashoffset = circumference - baseProgressRatio * circumference;

  // Overtime progress ratio (for State 7)
  const overtimeSeconds = Math.max(0, elapsedSeconds - safeTargetSeconds);
  const overtimeRatio = safeTargetSeconds > 0 ? (overtimeSeconds % safeTargetSeconds) / safeTargetSeconds : 0;
  const overtimeDashoffset = circumference - overtimeRatio * circumference;

  // Colors
  const lightGreen = "#22c55e"; // Emerald-500
  const darkGreen = "#15803d"; // Emerald-700 for overtime arc
  const layerColor = layer.color || "#ef4444";

  // Formatted string values
  const elapsedFormatted = formatHoursMinutes(elapsedSeconds);
  const targetFormatted = formatHoursMinutes(safeTargetSeconds);

  // Determine what center content to render based on the 7 states
  const renderCenterContent = () => {
    // State 1: Initial state (Not started) -> Play icon
    if (isNotStarted) {
      return (
        <svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      );
    }

    // State 3: Running + Hovered -> Pause button
    if (isRunning && isHovered) {
      return (
        <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
        </svg>
      );
    }

    // State 5: Paused + Hovered -> Play button
    if (isPaused && isHovered) {
      return (
        <svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      );
    }

    // State 4: Paused (not hovered) -> Time display with fraction line and subtle play triangle
    if (isPaused && !isHovered) {
      return (
        <div className="flex flex-col items-center justify-center leading-none select-none py-0.5">
          <span className="text-[12px] font-mono font-bold tracking-tight text-zinc-100">
            {elapsedFormatted}
          </span>
          <span className="w-7 h-[1px] bg-zinc-600/90 my-0.5 rounded-full" />
          <span className="text-[10px] font-mono font-semibold tracking-tight text-zinc-400">
            {targetFormatted}
          </span>
          <svg className="w-2.5 h-2.5 text-zinc-400 mt-0.5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      );
    }

    // State 2, 6, 7: Running (not hovered) or Quota Reached / Overtime -> Fraction Line Layout
    const textGreenClass = isQuotaReached ? "text-emerald-400" : "text-zinc-100";
    const subtextGreenClass = isQuotaReached ? "text-emerald-400/80" : "text-zinc-400";
    const dividerClass = isQuotaReached ? "bg-emerald-500/60" : "bg-zinc-600/90";

    return (
      <div className="flex flex-col items-center justify-center leading-none select-none py-0.5">
        <span className={`text-[12px] font-mono font-bold tracking-tight ${textGreenClass}`}>
          {elapsedFormatted}
        </span>
        <span className={`w-7 h-[1px] my-0.5 rounded-full ${dividerClass}`} />
        <span className={`text-[10px] font-mono font-semibold tracking-tight ${subtextGreenClass}`}>
          {targetFormatted}
        </span>
      </div>
    );
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTogglePlayPause();
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative w-[68px] h-[68px] rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 select-none flex-shrink-0 group ${
        isRunning ? "animate-timer-pulse shadow-md shadow-emerald-500/20" : ""
      }`}
      style={{
        backgroundColor:
          isNotStarted || (isPaused && isHovered)
            ? `${layerColor}2a`
            : "rgba(18, 22, 31, 0.95)"
      }}
      title={
        isRunning
          ? "Click to pause timer"
          : isPaused
          ? "Click to resume timer"
          : "Click to start daily timer"
      }
    >
      {/* SVG Progress Rings */}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 pointer-events-none"
      >
        {/* Background Track Circle */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={
            isNotStarted || (isPaused && isHovered)
              ? layerColor
              : isPaused
              ? "rgba(255, 255, 255, 0.08)"
              : "rgba(255, 255, 255, 0.12)"
          }
          strokeWidth={strokeWidth}
          opacity={isNotStarted || (isPaused && isHovered) ? 0.9 : 0.6}
        />

        {/* Primary Progress Arc */}
        {!isNotStarted && !(isPaused && isHovered) && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={isPaused ? layerColor : lightGreen}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={baseDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${center} ${center})`}
            className="transition-all duration-300"
          />
        )}

        {/* State 7: Darker Green Overtime Arc (over 100% full ring) */}
        {overtimeSeconds > 0 && !(isPaused && isHovered) && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={darkGreen}
            strokeWidth={strokeWidth + 0.5}
            strokeDasharray={circumference}
            strokeDashoffset={overtimeDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${center} ${center})`}
            className="transition-all duration-300"
          />
        )}
      </svg>

      {/* Center Icon or Time Display */}
      <div className="relative z-10 flex items-center justify-center pointer-events-none">
        {renderCenterContent()}
      </div>
    </button>
  );
};
