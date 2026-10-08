"use client";

import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Card } from "@/types/priorityMap";
import { getSortedDeadlineTrail } from "@/lib/storage";
import { fireConfetti } from "@/lib/confetti";

// ============================================================================
// DEADLINE TRAIL CUSTOMIZATION & SIZING VARIABLES
// You can manually adjust any of these values to tweak size, padding, and minimalism:
// ============================================================================
export const TRAIL_STYLE_CONFIG = {
  // --- Vertical Spacing & Container Padding ---
  // Top margin above the divider line (e.g. "mt-1", "mt-1.5")
  drawerMarginTop: "mt-2.5",
  // Top padding between divider line and the trail points (e.g. "pt-1", "pt-1.5")
  drawerPaddingTop: "pt-2.5",
  // Inner trail padding top and bottom
  trailPaddingTop: "pt-0",
  trailPaddingBottom: "pb-0",

  // --- Divider Line Styling ---
  // Divider thickness/width (e.g. "border-t" for 1px, "border-t-[1.5px]", "border-t-2")
  dividerWidth: "border-t-[1.5px]",
  // Divider color & opacity (e.g. "border-zinc-800/40", "border-zinc-700/60", "border-zinc-700", "border-white/10")
  dividerColor: "border-[#37373C]",

  // --- Connecting Line Dimensions ---
  // Line thickness between milestone dots (e.g. "h-[1px]", "h-[1.5px]", "h-0.5")
  lineThickness: "h-[1px]",
  // Opacity of historical/past line segments (0.0 to 1.0)
  lineInactiveOpacity: 0.6,
  // Opacity of active/latest line segment (0.0 to 1.0)
  lineActiveOpacity: 0.6,
  // Horizontal spacing between connecting line and node dots (e.g. "mx-1.5", "mx-2")
  lineMarginX: "mx-1.5",
  // Vertical alignment offset to center the connecting line with the dots (e.g. "mt-[3.5px]")
  lineVerticalOffset: "mt-[3.5px]",

  // --- Node / Point Dot Sizes ---
  // Size of past milestone dots (e.g. "w-2 h-2", "w-1.5 h-1.5", "w-2.5 h-2.5")
  pastNodeSize: "w-2 h-2",
  // Background & hover style for past milestone dots
  pastNodeBg: "bg-zinc-600/70 hover:bg-zinc-500 hover:scale-125",
  // Size of current/latest deadline dot (e.g. "w-2.5 h-2.5", "w-3 h-3")
  activeNodeSize: "w-2 h-2",
  // Inner white dot for current deadline
  activeInnerDotSize: "",

  // --- Date Label Typography ---
  // Font size of dates below dots (e.g. "text-[8px]", "text-[8.5px]", "text-[9px]")
  dateFontSize: "text-[8.5px]",
  // Distance between dot and date label (e.g. "mt-0.5", "mt-1")
  dateMarginTop: "mt-0.5",
  // Text color for past dates (subtle and low-contrast until focused)
  pastDateColor: "text-zinc-500",
  // Text color for latest target date
  activeDateColor: "text-zinc-300 font-medium",

  // --- Horizontal Scroll & Density Settings ---
  // Number of trail points before horizontal scrolling activates (default: 4)
  maxPointsBeforeScroll: 3,
  // Minimum width for each segment when scrollable (e.g. "w-14" = 56px, "w-16" = 64px, "w-20" = 80px)
  scrollSegmentWidth: "w-16",
};

export interface DeadlineTrailProps {
  card: Card;
  layerColor: string;
  onOpenExtendModal: (card: Card) => void;
  compact?: boolean;
  onToggleComplete?: () => void;
  showFullTrail?: boolean;
  onToggleFullTrail?: () => void;
  renderSummaryOnly?: boolean;
  renderTrailOnly?: boolean;
  onDeleteDeadlinePoint?: (entry: { deadline: string; reason?: string; created_on: string }) => void;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function formatFullDateTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  } catch {
    return dateStr;
  }
}

function getDaysRemainingText(deadlineStr: string): { text: string; isOverdue: boolean } {
  try {
    const target = new Date(deadlineStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { text: `${Math.abs(diffDays)}d overdue`, isOverdue: true };
    } else if (diffDays === 0) {
      return { text: "Due today", isOverdue: false };
    } else if (diffDays === 1) {
      return { text: "Due tomorrow", isOverdue: false };
    } else {
      return { text: `${diffDays}d left`, isOverdue: false };
    }
  } catch {
    return { text: "", isOverdue: false };
  }
}

export const DeadlineTrail: React.FC<DeadlineTrailProps> = ({
  card,
  layerColor,
  onOpenExtendModal,
  compact = false,
  onToggleComplete,
  showFullTrail: propShowFullTrail,
  onToggleFullTrail,
  renderSummaryOnly = false,
  renderTrailOnly = false,
  onDeleteDeadlinePoint
}) => {
  const trail = getSortedDeadlineTrail(card);
  const [internalShowTrail, setInternalShowTrail] = useState(false);
  const showFullTrail = propShowFullTrail !== undefined ? propShowFullTrail : internalShowTrail;
  const toggleFullTrail = onToggleFullTrail || (() => setInternalShowTrail((prev) => !prev));

  // Portaled tooltip tracking
  const [hoveredNode, setHoveredNode] = useState<{
    idx: number;
    entry: { deadline: string; reason?: string; created_on: string };
    rect: DOMRect;
  } | null>(null);

  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, []);

  const handleNodeMouseEnter = (
    idx: number,
    entry: { deadline: string; reason?: string; created_on: string },
    e: React.MouseEvent<HTMLElement>
  ) => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredNode({ idx, entry, rect });
  };

  const handleNodeMouseLeave = () => {
    hideTimeoutRef.current = setTimeout(() => {
      setHoveredNode(null);
    }, 250);
  };

  const handleTooltipMouseEnter = () => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  };

  const handleTooltipMouseLeave = () => {
    hideTimeoutRef.current = setTimeout(() => {
      setHoveredNode(null);
    }, 150);
  };

  // If more than maxPointsBeforeScroll points, trail becomes horizontally scrollable
  const isCluttered = trail.length > TRAIL_STYLE_CONFIG.maxPointsBeforeScroll;
  const trailScrollRef = useRef<HTMLDivElement>(null);

  // Automatically scroll to latest target deadline when expanded if cluttered (>4 points)
  useEffect(() => {
    if (showFullTrail && isCluttered && trailScrollRef.current) {
      const el = trailScrollRef.current;
      const timer = setTimeout(() => {
        el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showFullTrail, isCluttered]);

  // Render the visual node graph trail with connectors and rich portaled tooltips
  const renderVisualTrail = () => {
    return (
      <div className={`relative ${TRAIL_STYLE_CONFIG.trailPaddingTop} ${TRAIL_STYLE_CONFIG.trailPaddingBottom} w-full`}>
        {/* If > maxPointsBeforeScroll points, container is horizontally scrollable with min-w-max */}
        <div
          ref={trailScrollRef}
          onScroll={() => {
            if (hoveredNode) setHoveredNode(null);
          }}
          className={`w-full ${isCluttered
              ? "overflow-x-auto overflow-y-visible custom-scrollbar px-1 pb-1"
              : "overflow-visible px-1"
            }`}
        >
          <div
            className={`flex items-start ${isCluttered ? "min-w-max justify-start" : "w-full justify-between"
              }`}
          >
            {trail.map((entry, idx) => {
              const isLatest = idx === trail.length - 1;
              const isFirst = idx === 0;

              return (
                <React.Fragment key={`${entry.deadline}_${entry.created_on}_${idx}`}>
                  {/* Connecting line between points: vertically centered with the dots */}
                  {!isFirst && (
                    <div
                      className={`${TRAIL_STYLE_CONFIG.lineThickness} ${TRAIL_STYLE_CONFIG.lineMarginX} ${TRAIL_STYLE_CONFIG.lineVerticalOffset} relative overflow-hidden bg-zinc-800 rounded-full ${isCluttered
                          ? `${TRAIL_STYLE_CONFIG.scrollSegmentWidth} flex-shrink-0`
                          : "flex-1"
                        }`}
                    >
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundColor: layerColor,
                          opacity: isLatest
                            ? TRAIL_STYLE_CONFIG.lineActiveOpacity
                            : TRAIL_STYLE_CONFIG.lineInactiveOpacity
                        }}
                      />
                    </div>
                  )}

                  {/* Point Node with Hover State */}
                  <div
                    className="relative flex flex-col items-center flex-shrink-0"
                    onMouseEnter={(e) => handleNodeMouseEnter(idx, entry, e)}
                    onMouseLeave={handleNodeMouseLeave}
                  >
                    {/* Dot wrapper: fixed height ensures vertical centering with the line */}
                    <div className="h-2 flex items-center justify-center">
                      <div
                        className={`rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 z-10 ${isLatest
                            ? `${TRAIL_STYLE_CONFIG.activeNodeSize}   border-[#37373C] `
                            : `${TRAIL_STYLE_CONFIG.pastNodeSize} ${TRAIL_STYLE_CONFIG.pastNodeBg}`
                          }`}
                        style={{
                          backgroundColor: isLatest ? layerColor : undefined,
                          borderColor: isLatest ? "#ffffff" : undefined
                        }}
                      >
                        {isLatest && TRAIL_STYLE_CONFIG.activeInnerDotSize && (
                          <div
                            className={`${TRAIL_STYLE_CONFIG.activeInnerDotSize} rounded-full bg-white shadow-xs`}
                          />
                        )}
                      </div>
                    </div>

                    {/* Date label underneath point */}
                    <span
                      className={`${TRAIL_STYLE_CONFIG.dateFontSize} ${TRAIL_STYLE_CONFIG.dateMarginTop} tracking-tight select-none font-mono ${isLatest
                          ? TRAIL_STYLE_CONFIG.activeDateColor
                          : TRAIL_STYLE_CONFIG.pastDateColor
                        }`}
                    >
                      {formatDate(entry.deadline)}
                    </span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Portaled Tooltip on Hover: Fixed position directly below hovered node point, completely immune to clipping */}
        {hoveredNode && typeof document !== "undefined" && createPortal(
          (() => {
            const { idx, entry, rect } = hoveredNode;
            const isLatest = idx === trail.length - 1;
            const tooltipWidth = 196;
            const margin = 10;

            const nodeCenter = rect.left + rect.width / 2;
            let tooltipLeft = nodeCenter - tooltipWidth / 2;
            if (tooltipLeft + tooltipWidth > window.innerWidth - margin) {
              tooltipLeft = window.innerWidth - tooltipWidth - margin;
            }
            if (tooltipLeft < margin) {
              tooltipLeft = margin;
            }

            const tooltipTop = rect.bottom + 4;
            const arrowLeft = Math.max(12, Math.min(tooltipWidth - 16, nodeCenter - tooltipLeft - 4));

            return (
              <div
                onMouseEnter={handleTooltipMouseEnter}
                onMouseLeave={handleTooltipMouseLeave}
                className="fixed z-[99999] w-48 p-2.5 rounded-lg bg-zinc-900/98 backdrop-blur-md border border-zinc-700 shadow-2xl text-[11px] text-zinc-200 pointer-events-auto select-none animate-fade-in"
                style={{
                  top: `${tooltipTop}px`,
                  left: `${tooltipLeft}px`,
                  filter: "drop-shadow(0 10px 20px rgba(0, 0, 0, 0.6))"
                }}
              >
                {/* Tooltip upward arrow indicator pointing right at the trail node */}
                <div
                  className="absolute -top-1 w-2 h-2 rotate-45 bg-zinc-900 border-t border-l border-zinc-700"
                  style={{ left: `${arrowLeft}px` }}
                />

                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-zinc-800 relative z-10">
                  <span className="font-semibold text-zinc-100">
                    {isLatest ? "Current Target" : `Target #${idx + 1}`}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    {formatDate(entry.deadline)}
                  </span>
                </div>

                <div className="space-y-1 text-[10px] relative z-10">
                  <div>
                    <span className="text-zinc-400">Created:</span>{" "}
                    <span className="text-zinc-300">{formatFullDateTime(entry.created_on)}</span>
                  </div>

                  {entry.reason ? (
                    <div className="pt-0.5">
                      <span className="text-zinc-400">Reason:</span>{" "}
                      <span className="italic text-zinc-200 bg-zinc-800/80 px-1 py-0.5 rounded border border-zinc-700/40 inline-block break-words max-w-full">
                        &ldquo;{entry.reason}&rdquo;
                      </span>
                    </div>
                  ) : (
                    <div className="text-zinc-400 italic">No reason provided</div>
                  )}

                  {/* Option to delete this deadline milestone */}
                  {onDeleteDeadlinePoint && (
                    <div className="pt-2 mt-2 border-t border-zinc-800/80">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
                          setHoveredNode(null);
                          onDeleteDeadlinePoint(entry);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded bg-zinc-800/70 hover:bg-rose-950/50 border border-zinc-700/50 hover:border-rose-500/50 text-[10px] text-zinc-400 hover:text-rose-300 transition-all cursor-pointer group"
                        title="Delete this deadline milestone"
                      >
                        <svg className="w-3 h-3 text-zinc-400 group-hover:text-rose-400 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span>Delete Deadline</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })(),
          document.body
        )}
      </div>
    );
  };

  // If no deadline set at all
  if (trail.length === 0) {
    if (renderTrailOnly) return null;
    return (
      <div className="flex items-center justify-between gap-1.5 mt-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenExtendModal(card);
          }}
          className="text-[10px] text-zinc-400 hover:text-zinc-200 transition-colors flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800/60 hover:bg-zinc-700/60 border border-zinc-700/40 cursor-pointer"
          title="Set initial deadline"
        >
          <svg className="w-3 h-3 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Deadline</span>
        </button>

        {onToggleComplete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fireConfetti(e.clientX, e.clientY);
              onToggleComplete();
            }}
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer select-none ${card.completed
                ? "bg-zinc-800/80 text-emerald-400 border-zinc-700/50 hover:bg-zinc-700/70"
                : "bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 border-zinc-700/40"
              }`}
            title={card.completed ? "Mark card as incomplete" : "Mark card as completed"}
          >
            <span>{card.completed ? "Marked (✓)" : "Mark (✓)"}</span>
          </button>
        )}
      </div>
    );
  }

  const currentEntry = trail[trail.length - 1];
  const daysInfo = getDaysRemainingText(currentEntry.deadline);
  const hasExtensions = trail.length > 1;

  // Render ONLY the compact summary row
  const renderCompactSummaryRow = () => (
    <div className="flex items-center justify-between text-xs gap-2 w-full">
      <div className="flex items-center gap-1.5 text-zinc-300 flex-shrink-0">
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: daysInfo.isOverdue ? "#f43f5e" : layerColor }}
        />
        <span className="text-[11px] text-zinc-400 whitespace-nowrap">Deadline:</span>
        <span className="font-semibold text-[11px] text-zinc-200 whitespace-nowrap">
          {formatDate(currentEntry.deadline)}
        </span>
        <span
          className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap ${daysInfo.isOverdue
              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
              : "bg-zinc-800 text-zinc-400 border border-zinc-700/40"
            }`}
        >
          {daysInfo.text}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {/* Mark Complete button */}
        {onToggleComplete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fireConfetti(e.clientX, e.clientY);
              onToggleComplete();
            }}
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer select-none whitespace-nowrap ${card.completed
                ? "bg-zinc-800/80 text-emerald-400 border-zinc-700/50 hover:bg-zinc-700/70"
                : "bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 border-zinc-700/40"
              }`}
            title={card.completed ? "Mark card as incomplete" : "Mark card as completed"}
          >
            <span>{card.completed ? "Marked (✓)" : "Mark (✓)"}</span>
          </button>
        )}

        {/* Show Deadline / Trail Expander button */}
        {hasExtensions && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFullTrail();
            }}
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer select-none whitespace-nowrap ${showFullTrail
                ? "bg-zinc-800/90 text-zinc-200 border-zinc-600/70"
                : "bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 border-zinc-700/40"
              }`}
            title={
              showFullTrail
                ? "Collapse deadline trail"
                : `${trail.length - 1} extensions recorded. Click to view trail`
            }
          >
            <span>{trail.length - 1} ext</span>
            <span className="text-[8px] opacity-70">{showFullTrail ? "▲" : "▼"}</span>
          </button>
        )}
      </div>
    </div>
  );

  // Render ONLY the accordion drawer
  const renderAccordionDrawer = () => {
    if (!hasExtensions) return null;
    return (
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out w-full ${showFullTrail
            ? `grid-rows-[1fr] opacity-100 ${TRAIL_STYLE_CONFIG.drawerMarginTop} ${TRAIL_STYLE_CONFIG.drawerPaddingTop} ${TRAIL_STYLE_CONFIG.dividerWidth} ${TRAIL_STYLE_CONFIG.dividerColor} overflow-visible`
            : "grid-rows-[0fr] opacity-0 pointer-events-none overflow-hidden"
          }`}
      >
        <div className={showFullTrail ? "overflow-visible min-h-0" : "overflow-hidden min-h-0"}>
          {renderVisualTrail()}
        </div>
      </div>
    );
  };

  // Compact View rendering modes
  if (compact) {
    if (renderSummaryOnly) {
      return <div className="w-full">{renderCompactSummaryRow()}</div>;
    }

    if (renderTrailOnly) {
      return renderAccordionDrawer();
    }

    // Default compact view: renders both combined
    return (
      <div className="w-full">
        {renderCompactSummaryRow()}
        {renderAccordionDrawer()}
      </div>
    );
  }

  // Expanded View
  return (
    <div className="mt-3 pt-2 border-t border-zinc-800/60">
      {/* Primary Deadline Display: Deadline: 'date' <days left> + Actions */}
      <div className="flex items-center justify-between gap-1.5 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-zinc-400 font-medium">Deadline:</span>
          <span className="text-xs font-semibold text-zinc-200">
            {formatDate(currentEntry.deadline)}
          </span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-medium ${daysInfo.isOverdue
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                : "bg-zinc-800/90 text-zinc-300 border border-zinc-700/50"
              }`}
          >
            {daysInfo.text}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* Mark Complete button */}
          {onToggleComplete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fireConfetti(e.clientX, e.clientY);
                onToggleComplete();
              }}
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer select-none ${card.completed
                  ? "bg-zinc-800/80 text-emerald-400 border-zinc-700/50 hover:bg-zinc-700/70"
                  : "bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 border-zinc-700/40"
                }`}
              title={card.completed ? "Mark card as incomplete" : "Mark card as completed"}
            >
              <span>{card.completed ? "Marked (✓)" : "Mark (✓)"}</span>
            </button>
          )}

          {/* If deadline has been extended, show the Deadline Trail toggle button */}
          {hasExtensions && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFullTrail();
              }}
              className={`text-[10px] font-medium px-2 py-0.5 rounded border transition-colors flex items-center gap-1 ${showFullTrail
                  ? "bg-indigo-600/30 text-indigo-200 border-indigo-500/50"
                  : "bg-zinc-800/60 text-zinc-300 hover:text-white hover:bg-zinc-700/60 border-zinc-700/50"
                }`}
              title="Show entire extended deadline trail"
            >
              <span>Trail</span>
              <span className="text-[9px] px-1 rounded-full bg-zinc-700/80 text-zinc-200">
                {trail.length - 1}
              </span>
              <span className="text-[9px]">{showFullTrail ? "▲" : "▼"}</span>
            </button>
          )}

          {/* Extend button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenExtendModal(card);
            }}
            className="text-[10px] font-medium text-zinc-300 hover:text-white bg-zinc-800/60 hover:bg-zinc-700/60 px-2 py-0.5 rounded border border-zinc-700/50 transition-colors flex items-center gap-1"
            title="Extend or adjust deadline"
          >
            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Extend</span>
          </button>
        </div>
      </div>

      {/* Visual Trail of Points: CSS accordion drawer */}
      {renderAccordionDrawer()}
    </div>
  );
};
