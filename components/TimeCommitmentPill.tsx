"use client";

import React from "react";

interface TimeCommitmentPillProps {
  color: string;
  formattedTarget: string;
  className?: string;
}

/**
 * Renders the time commitment pill for a layer.
 * Displays formatted quota per period (e.g., "2 hr / day", "7 hr / week", "10 hr / month").
 * Uses native tooltip (`title="Can be edited in layer menu"`).
 */
export const TimeCommitmentPill: React.FC<TimeCommitmentPillProps> = ({
  color,
  formattedTarget,
  className = ""
}) => {
  return (
    <span
      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border flex items-center gap-1 flex-shrink-0 select-none shadow-xs cursor-default transition-all ${className}`}
      style={{
        backgroundColor: `${color}1c`,
        borderColor: `${color}40`,
        color: "#f1f5f9"
      }}
      title="Can be edited in layer menu"
    >
      <span className="text-[9px] opacity-75">⏱</span>
      <span className="font-semibold">{formattedTarget}</span>
    </span>
  );
};
