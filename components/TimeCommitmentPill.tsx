"use client";

import React, { useState, useRef, useEffect } from "react";

interface TimeCommitmentPillProps {
  color: string;
  formattedTarget: string;
  className?: string;
}

/**
 * Renders the time commitment pill for a layer.
 * Displays formatted quota per period (e.g., "3:00 / day", "7:00 / week", "10:00 / month").
 * On hovering for 2 seconds (2000ms), displays a tooltip label: "Can be edited in layer menu".
 */
export const TimeCommitmentPill: React.FC<TimeCommitmentPillProps> = ({
  color,
  formattedTarget,
  className = ""
}) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setShowTooltip(true);
    }, 2000);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setShowTooltip(false);
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <span
        className="text-[10px] font-mono px-2 py-0.5 rounded-full border flex items-center gap-1 flex-shrink-0 select-none shadow-xs cursor-default transition-all"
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

      {/* Floating tooltip displayed after 2 seconds of hover */}
      {showTooltip && (
        <div
          className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 px-2.5 py-1 rounded-md bg-zinc-900/95 backdrop-blur-md border border-zinc-700/80 shadow-2xl text-[10px] font-sans font-medium text-zinc-200 whitespace-nowrap z-50 pointer-events-none animate-fade-in flex items-center gap-1.5"
          style={{
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)"
          }}
        >
          <span className="text-[9px] text-indigo-400">ℹ</span>
          <span>Can be edited in layer menu</span>
        </div>
      )}
    </div>
  );
};
