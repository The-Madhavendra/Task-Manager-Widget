"use client";

import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Card, CompletedStampConfig, DeadlineHistoryEntry, Layer } from "@/types/priorityMap";
import { DeadlineTrail } from "./DeadlineTrail";
import { CircularTimer } from "./CircularTimer";

interface GoalCardProps {
  card: Card;
  layer: Layer;
  allLayers: Layer[];
  isActive: boolean;
  stampConfig: CompletedStampConfig;
  isCompletedToday?: boolean;
  onToggleCompletedToday?: (cardId: string) => void;
  timerElapsedSeconds?: number;
  timerTargetSeconds?: number;
  timerIsRunning?: boolean;
  onToggleTimer?: (cardId: string) => void;
  onToggleComplete: (layerId: string, cardId: string) => void;
  onSetActive: (layerId: string, cardId: string) => void;
  onOpenEditModal: (layerId: string, card: Card) => void;
  onOpenExtendModal: (card: Card) => void;
  onDeleteCard: (layerId: string, cardId: string) => void;
  onMoveCardLayer: (sourceLayerId: string, targetLayerId: string, cardId: string) => void;
  onDragStartCard: (e: React.DragEvent, layerId: string, cardId: string) => void;
  onDragOverCard: (e: React.DragEvent, cardId: string) => void;
  onDropOnCard: (
    e: React.DragEvent | null,
    targetLayerId: string,
    targetCardId: string,
    position?: "before" | "after",
    sourceInfo?: { layerId: string; cardId: string }
  ) => void;
  onDragEndCard?: () => void;
  onStartPointerDrag?: (e: React.PointerEvent, layerId: string, card: Card) => void;
  isPointerDraggingThisCard?: boolean;
  pointerHoverSide?: "before" | "after" | null;
  isPointerHoverTarget?: boolean;
  compact?: boolean;
  themePreset?: import("@/types/priorityMap").WidgetThemePreset;
  cardMinWidth?: number;
  onDeleteDeadlinePoint?: (cardId: string, entry: DeadlineHistoryEntry) => void;
  onOpenTimeLogsModal?: (card: Card, layer: Layer) => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({
  card,
  layer,
  allLayers,
  isActive,
  stampConfig,
  isCompletedToday = false,
  onToggleCompletedToday,
  timerElapsedSeconds = 0,
  timerTargetSeconds = 10800,
  timerIsRunning = false,
  onToggleTimer,
  onToggleComplete,
  onSetActive,
  onOpenEditModal,
  onOpenExtendModal,
  onDeleteCard,
  onMoveCardLayer,
  onDragStartCard,
  onDragOverCard,
  onDropOnCard,
  onDragEndCard,
  onStartPointerDrag,
  isPointerDraggingThisCard,
  pointerHoverSide,
  isPointerHoverTarget,
  compact = false,
  themePreset = "floating",
  cardMinWidth,
  onDeleteDeadlinePoint,
  onOpenTimeLogsModal
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [isDragTarget, setIsDragTarget] = useState(false);
  const [dragSide, setDragSide] = useState<'left' | 'right' | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const isOverCardRef = useRef(false);
  const isOverMenuRef = useRef(false);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const isPointInside = (el: HTMLElement | null, x: number, y: number, buffer = 12): boolean => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return (
      x >= r.left - buffer &&
      x <= r.right + buffer &&
      y >= r.top - buffer &&
      y <= r.bottom + buffer
    );
  };

  // Calculate menu coordinates guaranteeing it never overflows past any window edges
  const calculatePosition = useCallback((targetBtn: HTMLElement | null, menuEl?: HTMLElement | null) => {
    const btn = targetBtn || menuButtonRef.current;
    if (!btn || typeof window === "undefined") return { top: 8, left: 8 };

    const rect = btn.getBoundingClientRect();
    const menuWidth = menuEl?.offsetWidth || 192;
    const menuHeight = menuEl?.offsetHeight || 280;
    const padding = 8;

    // Horizontal positioning: align right edge of menu to right edge of button, clamped strictly to window
    let left = rect.right - menuWidth;
    if (left + menuWidth > window.innerWidth - padding) {
      left = window.innerWidth - menuWidth - padding;
    }
    if (left < padding) {
      left = padding;
    }

    // Vertical positioning: check available space above and below
    const spaceBelow = window.innerHeight - rect.bottom - padding;
    const spaceAbove = rect.top - padding;

    let top: number;
    // If not enough room below and more room above, flip upwards!
    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
      top = rect.top - menuHeight - 4;
    } else {
      top = rect.bottom + 4;
    }

    // Strict boundary clamping so the menu never overflows past top or bottom of window
    if (top + menuHeight > window.innerHeight - padding) {
      top = window.innerHeight - menuHeight - padding;
    }
    if (top < padding) {
      top = padding;
    }

    return { top, left };
  }, []);

  // Clear timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Keep menu active while mouse is over card or menu; disappear only after leaving both boundaries
  useEffect(() => {
    if (!showMenu) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      const isOverCard = isPointInside(cardContainerRef.current, e.clientX, e.clientY, 12);
      const isOverMenu = isPointInside(menuRef.current, e.clientX, e.clientY, 12);

      if (isOverCard || isOverMenu) {
        cancelClose();
      } else {
        scheduleClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current && !menuRef.current.contains(target) &&
        cardContainerRef.current && !cardContainerRef.current.contains(target)
      ) {
        setShowMenu(false);
      }
    };

    window.addEventListener("mousemove", handleGlobalMouseMove);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showMenu]);

  // Readjust position immediately after mounting when exact DOM dimensions are known
  useLayoutEffect(() => {
    if (!showMenu || !menuButtonRef.current) return;
    const pos = calculatePosition(menuButtonRef.current, menuRef.current);
    setMenuPos((prev) => {
      if (Math.abs(prev.top - pos.top) > 1 || Math.abs(prev.left - pos.left) > 1) {
        return pos;
      }
      return prev;
    });
  }, [showMenu, calculatePosition]);

  // Readjust position dynamically if window is resized or scrolled
  useEffect(() => {
    if (!showMenu) return;

    const handleWindowChange = () => {
      if (menuButtonRef.current) {
        const pos = calculatePosition(menuButtonRef.current, menuRef.current);
        setMenuPos(pos);
      }
    };

    window.addEventListener("resize", handleWindowChange);
    window.addEventListener("scroll", handleWindowChange, true);

    return () => {
      window.removeEventListener("resize", handleWindowChange);
      window.removeEventListener("scroll", handleWindowChange, true);
    };
  }, [showMenu, calculatePosition]);

  const openMenu = (e?: React.MouseEvent<HTMLElement>) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    const target = (e?.currentTarget as HTMLElement) || menuButtonRef.current;
    if (target) {
      const pos = calculatePosition(target, menuRef.current);
      setMenuPos(pos);
    }
    setShowMenu(true);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setShowMenu(false);
    }, 350);
  };

  const handleCardMouseEnter = () => {
    cancelClose();
  };

  const handleCardMouseLeave = () => {
    scheduleClose();
  };

  const handleMenuMouseEnter = () => {
    cancelClose();
  };

  const handleMenuMouseLeave = () => {
    scheduleClose();
  };

  // Render Portaled Dropdown Menu to document.body so it NEVER clips and strictly stays within window
  const renderDropdownMenu = () => {
    if (!showMenu || typeof document === "undefined") return null;

    return createPortal(
      <div
        ref={menuRef}
        onMouseEnter={handleMenuMouseEnter}
        onMouseLeave={handleMenuMouseLeave}
        style={{
          position: "fixed",
          top: `${menuPos.top}px`,
          left: `${menuPos.left}px`,
          maxHeight: "calc(100vh - 16px)",
          zIndex: 9999
        }}
        className="w-48 max-h-[calc(100vh-16px)] overflow-y-auto custom-scrollbar rounded-xl bg-zinc-900 border border-zinc-700 shadow-2xl py-1 text-xs text-zinc-200 select-none animate-fade-in"
      >
        {/* Focus Timer Option */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(false);
            onToggleTimer?.(card.id);
          }}
          className={`w-full text-left px-3 py-2 flex items-center gap-2 font-medium transition-colors hover:bg-zinc-800 ${
            timerIsRunning ? "text-amber-400" : "text-emerald-400"
          }`}
          title={timerIsRunning ? "Pause daily focus timer" : "Start daily focus timer"}
        >
          <span className="font-bold text-sm">{timerIsRunning ? "⏸" : "▶"}</span>
          <span>{timerIsRunning ? "Pause Focus Timer" : "Start Focus Timer"}</span>
        </button>

        {/* Project Completed / Incomplete Option */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(false);
            onToggleComplete(layer.id, card.id);
          }}
          className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2 text-indigo-400 font-medium transition-colors"
        >
          <span className="font-bold text-xs">{card.completed ? "↺" : "★"}</span>
          <span>{card.completed ? "Project Incomplete" : "Project Completed"}</span>
        </button>

        {/* Adjust Time Logs Option */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(false);
            onOpenTimeLogsModal?.(card, layer);
          }}
          className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2 text-zinc-300 transition-colors"
        >
          <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Adjust time logs</span>
        </button>

        <div className="border-t border-zinc-800 my-1" />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(false);
            onOpenEditModal(layer.id, card);
          }}
          className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2 text-zinc-300"
        >
          <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          <span>Edit Card</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(false);
            onOpenExtendModal(card);
          }}
          className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2 text-zinc-300"
        >
          <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>{(card.deadline_history && card.deadline_history.length > 0) ? "Extend Deadline" : "Add Deadline"}</span>
        </button>

        {/* Transfer to another layer */}
        {allLayers.length > 1 && (
          <div className="border-t border-zinc-800 my-1 pt-1">
            <div className="px-3 py-1 text-[10px] uppercase font-bold text-zinc-400">
              Move to Layer
            </div>
            {allLayers
              .filter((l) => l.id !== layer.id)
              .map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onMoveCardLayer(layer.id, target.id, card.id);
                  }}
                  className="w-full text-left px-3 py-1 hover:bg-zinc-800 flex items-center gap-2 text-xs text-zinc-300"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: target.color }}
                  />
                  <span className="truncate">{target.title}</span>
                </button>
              ))}
          </div>
        )}

        <div className="border-t border-zinc-800 my-1 pt-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(false);
              onDeleteCard(layer.id, card.id);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-rose-950/40 text-rose-400 hover:text-rose-300 flex items-center gap-2"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <span>Delete Card</span>
          </button>
        </div>
      </div>,
      document.body
    );
  };

  // Compact View Card
  if (compact) {
    return (
      <div
        ref={cardContainerRef}
        onMouseEnter={handleCardMouseEnter}
        onMouseLeave={handleCardMouseLeave}
        className="w-full flex-shrink-0"
        style={{
          minWidth: `${Math.max(340, cardMinWidth || 340)}px`
        }}
      >
        <div
          className={`group relative p-3 rounded-xl transition-all duration-200 border ${
            isActive
              ? "bg-zinc-900/90 border-zinc-700/80 shadow-lg"
              : "bg-zinc-900/50 border-zinc-800/80 hover:bg-zinc-900/80"
          }`}
          style={{
            borderLeftWidth: "4px",
            borderLeftColor: layer.color
          }}
        >
          {/* Completed Project Stamp */}
          {card.completed && stampConfig.enabled !== false && Boolean(stampConfig.imageUrl) && (
            <img
              src={stampConfig.imageUrl}
              alt="Completed Stamp"
              style={{
                position: "absolute",
                top: `${Math.max(2, stampConfig.topOffset - 4)}px`,
                right: `${Math.max(2, stampConfig.rightOffset - 2)}px`,
                width: `${Math.min(52, stampConfig.width)}px`,
                height: `${Math.min(52, stampConfig.height)}px`,
                transform: `rotate(${stampConfig.rotation}deg)`,
                opacity: stampConfig.opacity,
                pointerEvents: "none",
                zIndex: 20,
                objectFit: "contain"
              }}
            />
          )}

          {/* Horizontal Flex Container: [ CircularTimer ] [ Card Content ] - items-start ensures timer is rock solid and never shifts */}
          <div className="flex items-start gap-3 relative z-10 w-full">
            {/* Circular Timer: Fixed 68x68 in all states */}
            <div className="flex items-center justify-center flex-shrink-0 self-start pt-0.5">
              <CircularTimer
                card={card}
                layer={layer}
                elapsedSeconds={timerElapsedSeconds}
                targetSeconds={timerTargetSeconds}
                isRunning={timerIsRunning}
                onTogglePlayPause={() => onToggleTimer?.(card.id)}
              />
            </div>

            {/* Goal Card Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-sm font-semibold truncate tracking-tight text-zinc-100">
                      {card.title}
                    </h4>

                    {isActive && (
                      <span
                        className="text-[9px] px-1.5 py-0.2 rounded-full font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${layer.color}22`,
                          color: layer.color,
                          border: `1px solid ${layer.color}44`
                        }}
                      >
                        Active
                      </span>
                    )}
                  </div>

                  {card.description && (
                    <p className="text-xs text-zinc-400 leading-relaxed mt-1 break-words">
                      {card.description}
                    </p>
                  )}
                </div>

                {/* Options button */}
                <button
                  ref={menuButtonRef}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (showMenu) setShowMenu(false);
                    else openMenu(e);
                  }}
                  className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors flex-shrink-0"
                  title="Options"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Compact Deadline & Trail: Positioned slightly below the play button & spans across the entire project card */}
          <div className="mt-2 w-full">
            <DeadlineTrail
              card={card}
              layerColor={layer.color}
              onOpenExtendModal={onOpenExtendModal}
              compact={true}
              isCompletedToday={isCompletedToday}
              onToggleCompletedToday={() => onToggleCompletedToday?.(card.id)}
              onToggleComplete={() => onToggleComplete(layer.id, card.id)}
              onDeleteDeadlinePoint={(entry) => onDeleteDeadlinePoint?.(card.id, entry)}
            />
          </div>
        </div>

        {/* Portaled Menu */}
        {renderDropdownMenu()}
      </div>
    );
  }

  // Expanded Kanban Card
  const isTarget = isDragTarget || Boolean(isPointerHoverTarget);
  const activeSide = dragSide || (pointerHoverSide === "before" ? "left" : pointerHoverSide === "after" ? "right" : null);

  return (
    <div
      ref={cardContainerRef}
      data-card-id={card.id}
      data-layer-id={layer.id}
      draggable
      onDragStart={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button, input, textarea, a, select, [data-no-drag="true"]')) {
          e.preventDefault();
          return;
        }
        onDragStartCard(e, layer.id, card.id);
      }}
      onDragEnd={() => {
        setIsDragTarget(false);
        setDragSide(null);
        onDragEndCard?.();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOverCard(e, card.id);
        setIsDragTarget(true);
        if (cardContainerRef.current) {
          const rect = cardContainerRef.current.getBoundingClientRect();
          const side = e.clientX > rect.left + rect.width / 2 ? "right" : "left";
          setDragSide(side);
        }
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDragLeave={() => {
        setIsDragTarget(false);
        setDragSide(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = cardContainerRef.current?.getBoundingClientRect();
        const side = dragSide || (rect && e.clientX > rect.left + rect.width / 2 ? "right" : "left");
        setIsDragTarget(false);
        setDragSide(null);
        onDropOnCard(e, layer.id, card.id, side === "right" ? "after" : "before");
      }}
      onMouseEnter={handleCardMouseEnter}
      onMouseLeave={handleCardMouseLeave}
      className={`glow-card relative flex flex-col justify-between p-3.5 rounded-xl border transition-all duration-150 select-none cursor-grab active:cursor-grabbing ${
        isPointerDraggingThisCard ? "opacity-35 scale-[0.98] border-dashed border-zinc-600" : ""
      } ${
        isTarget ? "drag-over-active" : ""
      } ${
        isTarget && activeSide === "left" ? "border-l-indigo-400 ring-2 ring-indigo-500/50" : ""
      } ${
        isTarget && activeSide === "right" ? "border-r-indigo-400 ring-2 ring-indigo-500/50" : ""
      } ${
        isActive
          ? "border-zinc-700 shadow-md ring-1 bg-zinc-900/90"
          : "border-zinc-800/80 bg-zinc-900/85 hover:border-zinc-700/80"
      }`}
      style={{
        borderLeftWidth: "4px",
        borderLeftColor: layer.color,
        boxShadow: isActive ? `0 0 0 1px ${layer.color}66` : undefined
      }}
    >
      {/* Completed Stamp using Master Variables */}
      {card.completed && stampConfig.enabled !== false && Boolean(stampConfig.imageUrl) && (
        <img
          src={stampConfig.imageUrl}
          alt="Completed Stamp"
          style={{
            position: "absolute",
            top: `${stampConfig.topOffset}px`,
            right: `${stampConfig.rightOffset}px`,
            width: `${stampConfig.width}px`,
            height: `${stampConfig.height}px`,
            transform: `rotate(${stampConfig.rotation}deg)`,
            opacity: stampConfig.opacity,
            pointerEvents: "none",
            zIndex: 20,
            objectFit: "contain"
          }}
        />
      )}

      <div className="relative z-10">
        {/* Top bar: Drag Grip, Active toggle, Options menu */}
        <div
          onPointerDown={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('button, input, textarea, a, select, [data-no-drag="true"]')) {
              return;
            }
            if (e.button === 0) {
              onStartPointerDrag?.(e, layer.id, card);
            }
          }}
          className="flex items-center justify-between gap-1.5 mb-2 touch-none"
        >
          <div className="flex items-center gap-1.5">
            {/* Visual Drag Handle with Pointer Drag & Touch-none */}
            <div
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                onStartPointerDrag?.(e, layer.id, card);
              }}
              className="p-1 rounded text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing hover:bg-zinc-800/80 transition-colors flex items-center justify-center flex-shrink-0 touch-none select-none"
              title="Drag to reorder card or move between layers"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="8" cy="6" r="1.5" />
                <circle cx="16" cy="6" r="1.5" />
                <circle cx="8" cy="12" r="1.5" />
                <circle cx="16" cy="12" r="1.5" />
                <circle cx="8" cy="18" r="1.5" />
                <circle cx="16" cy="18" r="1.5" />
              </svg>
            </div>

            {/* Set as Active Card Toggle */}
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                onSetActive(layer.id, card.id);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase transition-all flex items-center gap-1 ${
                isActive
                  ? "shadow-sm"
                  : "text-zinc-500 hover:text-zinc-300 bg-zinc-800/40 hover:bg-zinc-800"
              }`}
              style={{
                backgroundColor: isActive ? `${layer.color}25` : undefined,
                color: isActive ? layer.color : undefined,
                border: isActive ? `1px solid ${layer.color}55` : "1px solid transparent"
              }}
              title={isActive ? "Current Active Goal for this layer" : "Click to set as Active Goal"}
            >
              <span>{isActive ? "★ Active" : "☆ Focus"}</span>
            </button>
          </div>

          {/* Quick Menu Button (Three dots) */}
          <button
            ref={menuButtonRef}
            type="button"
            data-no-drag="true"
            onClick={(e) => {
              e.stopPropagation();
              if (showMenu) setShowMenu(false);
              else openMenu(e);
            }}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            title="Card options"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
            </svg>
          </button>
        </div>

        {/* Card Title */}
        <h4 className="font-semibold text-sm leading-snug tracking-tight mb-1 text-zinc-100">
          {card.title}
        </h4>

        {/* Card Description */}
        {card.description && (
          <p className="text-xs text-zinc-400 leading-relaxed mb-2 font-normal break-words max-h-24 overflow-y-auto custom-scrollbar">
            {card.description}
          </p>
        )}
      </div>

      {/* Deadline History Trail Section */}
      <DeadlineTrail
        card={card}
        layerColor={layer.color}
        onOpenExtendModal={onOpenExtendModal}
        compact={false}
        isCompletedToday={isCompletedToday}
        onToggleComplete={() => onToggleComplete(layer.id, card.id)}
        onDeleteDeadlinePoint={(entry) => onDeleteDeadlinePoint?.(card.id, entry)}
      />

      {/* Portaled Menu */}
      {renderDropdownMenu()}
    </div>
  );
};
