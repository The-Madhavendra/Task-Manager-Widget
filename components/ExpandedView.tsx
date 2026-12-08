"use client";

import React, { useState } from "react";
import { Card, DeadlineHistoryEntry, Layer, MasterDimensionsConfig } from "@/types/priorityMap";
import { GoalCard } from "./GoalCard";
import { getThemeConfig } from "@/lib/theme";
import { parseTimeCommitment, getPeriodStorageKey } from "@/lib/timeCommitment";
import { DailyCardTimersData, getCardTimer } from "@/lib/cardTimers";
import { TimeCommitmentPill } from "./TimeCommitmentPill";

interface ExpandedViewProps {
  layers: Layer[];
  masterConfig: MasterDimensionsConfig;
  completedTodayCardIds?: string[];
  cardTimersData?: DailyCardTimersData;
  initialExpandedGroupId?: string | null;
  onToggleCardTimer?: (cardId: string, layerId?: string) => void;
  onToggleCompletedToday?: (cardId: string) => void;
  onToggleComplete: (layerId: string, cardId: string) => void;
  onToggleHideLayer?: (layerId: string) => void;
  onSetActive: (layerId: string, cardId: string) => void;
  onOpenEditModal: (layerId: string, card: Card) => void;
  onOpenExtendModal: (card: Card) => void;
  onDeleteCard: (layerId: string, cardId: string) => void;
  onMoveCardLayer: (sourceLayerId: string, targetLayerId: string, cardId: string) => void;
  onOpenAddCard: (targetLayerId?: string) => void;
  onOpenAddLayer: () => void;
  onOpenEditLayer: (layer: Layer) => void;
  onDeleteLayer: (layerId: string) => void;
  onReorderLayer: (layerId: string, direction: "up" | "down") => void;
  onReorderLayersByDrag: (sourceLayerId: string, targetLayerId: string) => void;
  onDragStartCard: (e: React.DragEvent, layerId: string, cardId: string) => void;
  onDragOverCard: (e: React.DragEvent, cardId: string) => void;
  onDropOnCard: (
    e: React.DragEvent | null,
    targetLayerId: string,
    targetCardId: string,
    position?: "before" | "after",
    sourceInfo?: { layerId: string; cardId: string }
  ) => void;
  onDropOnLayer: (
    e: React.DragEvent | null,
    targetLayerId: string,
    sourceInfo?: { layerId: string; cardId: string }
  ) => void;
  onDragEndCard?: () => void;
  onDeleteDeadlinePoint?: (cardId: string, entry: DeadlineHistoryEntry) => void;
  onOpenTimeLogsModal?: (card: Card, layer: Layer) => void;
}

export const ExpandedView: React.FC<ExpandedViewProps> = ({
  layers,
  masterConfig,
  completedTodayCardIds = [],
  cardTimersData,
  initialExpandedGroupId,
  onToggleCardTimer,
  onToggleCompletedToday,
  onToggleComplete,
  onToggleHideLayer,
  onSetActive,
  onOpenEditModal,
  onOpenExtendModal,
  onDeleteCard,
  onMoveCardLayer,
  onOpenAddCard,
  onOpenAddLayer,
  onOpenEditLayer,
  onDeleteLayer,
  onReorderLayer,
  onReorderLayersByDrag,
  onDragStartCard,
  onDragOverCard,
  onDropOnCard,
  onDropOnLayer,
  onDragEndCard,
  onDeleteDeadlinePoint,
  onOpenTimeLogsModal
}) => {
  const themeConfig = getThemeConfig(masterConfig.themePreset);
  const [activeLayerMenu, setActiveLayerMenu] = useState<string | null>(null);
  const [dragOverLayerId, setDragOverLayerId] = useState<string | null>(null);
  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);

  // Pure Pointer Drag State (immune to Windows/WebView2 OLE drag cancellations)
  const [pointerDrag, setPointerDrag] = useState<{
    cardId: string;
    sourceLayerId: string;
    cardTitle: string;
    layerColor: string;
    currentX: number;
    currentY: number;
    hoveredCardId: string | null;
    hoveredLayerId: string | null;
    hoverSide: "before" | "after";
  } | null>(null);

  const handleStartPointerDrag = (
    e: React.PointerEvent,
    sourceLayerId: string,
    card: Card
  ) => {
    if (e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let hasMoved = false;

    const layerColor = layers.find((l) => l.id === sourceLayerId)?.color || "#6366f1";
    let latestHoveredCardId: string | null = null;
    let latestHoveredLayerId: string | null = null;
    let latestHoverSide: "before" | "after" = "before";

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dist = Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY);
      if (!hasMoved && dist > 4) {
        hasMoved = true;
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }

      if (hasMoved) {
        const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
        const cardEl = el?.closest("[data-card-id]") as HTMLElement | null;
        const layerEl = el?.closest("[data-layer-id]") as HTMLElement | null;

        latestHoveredCardId = null;
        latestHoveredLayerId = null;
        latestHoverSide = "before";

        if (cardEl) {
          const cId = cardEl.getAttribute("data-card-id");
          const lId = cardEl.getAttribute("data-layer-id");
          if (cId && lId) {
            latestHoveredCardId = cId;
            latestHoveredLayerId = lId;
            const rect = cardEl.getBoundingClientRect();
            latestHoverSide = moveEvent.clientX > rect.left + rect.width / 2 ? "after" : "before";
          }
        } else if (layerEl) {
          const lId = layerEl.getAttribute("data-layer-id");
          if (lId) {
            latestHoveredLayerId = lId;
          }
        }

        setPointerDrag({
          cardId: card.id,
          sourceLayerId,
          cardTitle: card.title,
          layerColor,
          currentX: moveEvent.clientX,
          currentY: moveEvent.clientY,
          hoveredCardId: latestHoveredCardId,
          hoveredLayerId: latestHoveredLayerId,
          hoverSide: latestHoverSide
        });
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);

      document.body.style.cursor = "";
      document.body.style.userSelect = "";

      if (hasMoved) {
        if (latestHoveredCardId && latestHoveredLayerId) {
          if (latestHoveredCardId !== card.id) {
            onDropOnCard(null, latestHoveredLayerId, latestHoveredCardId, latestHoverSide, {
              layerId: sourceLayerId,
              cardId: card.id
            });
          }
        } else if (latestHoveredLayerId) {
          onDropOnLayer(null, latestHoveredLayerId, {
            layerId: sourceLayerId,
            cardId: card.id
          });
        }
      }

      setPointerDrag(null);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  // Group expansion & active layer state within each connected group
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<Record<string, boolean>>({});
  const [activeGroupLayerIds, setActiveGroupLayerIds] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (initialExpandedGroupId) {
      setCollapsedGroupIds((prev) => ({
        ...prev,
        [initialExpandedGroupId]: false
      }));
    }
  }, [initialExpandedGroupId]);

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroupIds((prev) => ({
      ...prev,
      [groupId]: prev[groupId] === false ? true : false
    }));
  };

  const handleCycleGroupLayer = (groupId: string, delta: number, groupLayers: Layer[]) => {
    const currentActiveId = activeGroupLayerIds[groupId] || groupLayers[0]?.id;
    const currentIdx = Math.max(0, groupLayers.findIndex((l) => l.id === currentActiveId));
    const nextIdx = (currentIdx + delta + groupLayers.length) % groupLayers.length;
    setActiveGroupLayerIds((prev) => ({
      ...prev,
      [groupId]: groupLayers[nextIdx].id
    }));
  };

  // Layer Drag handlers
  const handleLayerDragStart = (e: React.DragEvent, layerId: string) => {
    setDraggedLayerId(layerId);
    e.dataTransfer.setData("application/layer-id", layerId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleLayerDragOver = (e: React.DragEvent, layerId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedLayerId && draggedLayerId !== layerId) {
      setDragOverLayerId(layerId);
    }
  };

  const handleLayerDrop = (e: React.DragEvent, targetLayerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverLayerId(null);
    const layerSrc = e.dataTransfer.getData("application/layer-id");
    const isCard = Boolean(
      e.dataTransfer.getData("application/card-id") ||
      e.dataTransfer.getData("text/plain")
    );

    if (layerSrc && layerSrc !== targetLayerId && !isCard) {
      onReorderLayersByDrag(layerSrc, targetLayerId);
      setDraggedLayerId(null);
      return;
    }

    setDraggedLayerId(null);
    onDropOnLayer(e, targetLayerId);
  };

  // Compute display items: standalone layers vs connected layer groups
  const displayItems = React.useMemo(() => {
    const items: Array<
      | { type: "single"; layer: Layer; isFirst: boolean; isLast: boolean }
      | {
          type: "group";
          groupId: string;
          layers: Layer[];
          isCollapsed: boolean;
          isFirst: boolean;
          isLast: boolean;
        }
    > = [];

    const processedGroupIds = new Set<string>();

    layers.forEach((layer, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === layers.length - 1;

      if (layer.groupId) {
        if (!processedGroupIds.has(layer.groupId)) {
          processedGroupIds.add(layer.groupId);
          const groupLayers = layers.filter((l) => l.groupId === layer.groupId);
          if (groupLayers.length > 1) {
            items.push({
              type: "group",
              groupId: layer.groupId,
              layers: groupLayers,
              isCollapsed: collapsedGroupIds[layer.groupId] !== false,
              isFirst,
              isLast
            });
          } else {
            items.push({ type: "single", layer, isFirst, isLast });
          }
        }
      } else {
        items.push({ type: "single", layer, isFirst, isLast });
      }
    });

    return items;
  }, [layers, collapsedGroupIds]);

  const renderLayerSection = (
    layer: Layer,
    options: {
      isFirst: boolean;
      isLast: boolean;
      isGroup?: boolean;
      groupId?: string;
      groupLayers?: Layer[];
      groupIndex?: number;
      groupTotal?: number;
      isCollapsed?: boolean;
    }
  ) => {
    const isDragOverThisLayer = dragOverLayerId === layer.id;

    // Cards display order rule:
    // 1. Incomplete cards in stored layer.cards order
    // 2. Completed cards strictly last
    const incompleteCards = layer.cards.filter((c) => !c.completed);
    const completedCards = layer.cards.filter((c) => c.completed);
    const displayCards = [...incompleteCards, ...completedCards];

    const isPointerOverThisLayer =
      pointerDrag?.hoveredLayerId === layer.id && !pointerDrag?.hoveredCardId;

    return (
      <section
        key={layer.id}
        data-layer-id={layer.id}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          handleLayerDragOver(e, layer.id);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        onDragLeave={() => {
          if (dragOverLayerId === layer.id) {
            setDragOverLayerId(null);
          }
        }}
        onDrop={(e) => handleLayerDrop(e, layer.id)}
        className={`flex flex-col flex-shrink-0 min-h-[160px] transition-all duration-200 relative ${themeConfig.styles.expandedLayer} ${
          isDragOverThisLayer || isPointerOverThisLayer
            ? "border-indigo-400 bg-indigo-950/30 shadow-xl ring-2 ring-indigo-500/40"
            : ""
        } ${layer.hidden ? "opacity-40 hover:opacity-85 border-dashed" : ""}`}
      >
        {/* Layer Header Row - Draggable to reorder layers */}
        <div
          draggable
          onDragStart={(e) => handleLayerDragStart(e, layer.id)}
          onDragEnd={() => {
            setDraggedLayerId(null);
            setDragOverLayerId(null);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            handleLayerDragOver(e, layer.id);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
          }}
          onDrop={(e) => handleLayerDrop(e, layer.id)}
          className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/60 flex-shrink-0 cursor-grab active:cursor-grabbing select-none group"
          title="Drag layer to reorder"
        >
          <div className="flex items-center gap-2">
            {/* Drag Handle Grip Icon */}
            <div className="flex items-center text-zinc-400 group-hover:text-zinc-300 transition-colors p-0.5">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="9" cy="6" r="1.5" />
                <circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" />
                <circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" />
                <circle cx="15" cy="18" r="1.5" />
              </svg>
            </div>

            <span
              className="w-3 h-3 rounded-full shadow-sm"
              style={{ backgroundColor: layer.color }}
            />

            {/* Title with Connected Layer Arrows if in group */}
            <div className="flex items-center gap-1.5" data-no-drag>
              {options.isGroup && options.groupLayers && (
                <button
                  type="button"
                  data-no-drag
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCycleGroupLayer(options.groupId!, -1, options.groupLayers!);
                  }}
                  className="w-4 h-4 flex items-center justify-center rounded text-[10px] text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer select-none"
                  title="Previous connected layer"
                >
                  ◀
                </button>
              )}

              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-100">
                {layer.title}
              </h3>

              {options.isGroup && options.groupLayers && (
                <button
                  type="button"
                  data-no-drag
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCycleGroupLayer(options.groupId!, 1, options.groupLayers!);
                  }}
                  className="w-4 h-4 flex items-center justify-center rounded text-[10px] text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer select-none"
                  title="Next connected layer"
                >
                  ▶
                </button>
              )}

              {options.isGroup && options.groupTotal && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-950/80 text-indigo-300 font-mono border border-indigo-700/50">
                  {(options.groupIndex ?? 0) + 1}/{options.groupTotal}
                </span>
              )}
            </div>

            {(() => {
              const layerCommitment = parseTimeCommitment(
                layer.time_commitment_config,
                layer.time_commitment
              );
              return (
                <TimeCommitmentPill
                  color={layer.color}
                  formattedTarget={layerCommitment.formattedPeriodTarget}
                />
              );
            })()}

            <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-300 font-mono border border-zinc-700/50">
              {layer.cards.length} {layer.cards.length === 1 ? "card" : "cards"}
            </span>

            {layer.hidden && (
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider font-semibold">
                Hidden from Compact
              </span>
            )}
          </div>

          {/* Layer Actions */}
          <div className="flex items-center gap-1.5" data-no-drag>
            {/* Expand / Collapse Layer Group Button if in group */}
            {options.isGroup && options.groupId && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleGroupCollapse(options.groupId!);
                }}
                className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center gap-1 transition-colors ${
                  options.isCollapsed
                    ? "bg-indigo-950/70 hover:bg-indigo-900 text-indigo-300 hover:text-white border-indigo-700/60"
                    : "bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white border-zinc-700/60"
                }`}
                title={
                  options.isCollapsed
                    ? "Expand group to see all connected layers in this group"
                    : "Collapse group to switch between layers using arrows"
                }
              >
                {options.isCollapsed ? (
                  <>
                    <svg className="w-3 h-3 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                    <span>Expand Group</span>
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                    <span>Collapse</span>
                  </>
                )}
              </button>
            )}

            {/* Hide / Unhide Layer Button */}
            {onToggleHideLayer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleHideLayer(layer.id);
                }}
                className={`px-2 py-1 rounded-md text-xs font-medium border transition-colors flex items-center gap-1 ${
                  layer.hidden
                    ? "bg-amber-950/40 text-amber-300 hover:text-amber-200 border-amber-700/60 hover:bg-amber-900/50"
                    : "bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 hover:text-white border-zinc-700/60"
                }`}
                title={
                  layer.hidden
                    ? "Unhide this layer (make visible in Compact View)"
                    : "Hide this layer (exclude completely from Compact View)"
                }
              >
                {layer.hidden ? (
                  <>
                    <svg className="w-3 h-3 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    <span>Unhide</span>
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                    <span>Hide</span>
                  </>
                )}
              </button>
            )}

            {/* Add Card to Layer */}
            <button
              type="button"
              onClick={() => onOpenAddCard(layer.id)}
              className="px-2 py-1 rounded-md text-xs font-medium bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-200 hover:text-white border border-zinc-700/60 transition-colors flex items-center gap-1"
              title="Add card to this layer"
            >
              <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              <span>Add Card</span>
            </button>

            {/* Layer Menu / Options */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveLayerMenu(activeLayerMenu === layer.id ? null : layer.id)}
                className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                title="Layer settings"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                </svg>
              </button>

              {activeLayerMenu === layer.id && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setActiveLayerMenu(null)}
                  />
                  <div className={`absolute right-0 z-50 w-44 rounded-lg bg-zinc-900 border border-zinc-700/80 shadow-2xl py-1 text-xs text-zinc-300 backdrop-blur-md ${
                    options.isLast ? "bottom-7" : "top-6"
                  }`}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveLayerMenu(null);
                        onOpenEditLayer(layer);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2"
                    >
                      <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      <span>Edit Layer</span>
                    </button>

                    {!options.isFirst && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLayerMenu(null);
                          onReorderLayer(layer.id, "up");
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2"
                      >
                        <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                        <span>Move Layer Up</span>
                      </button>
                    )}

                    {!options.isLast && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLayerMenu(null);
                          onReorderLayer(layer.id, "down");
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2"
                      >
                        <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                        <span>Move Layer Down</span>
                      </button>
                    )}

                    {layers.length > 1 && (
                      <div className="border-t border-zinc-800 my-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLayerMenu(null);
                            onDeleteLayer(layer.id);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-rose-950/40 text-rose-400 hover:text-rose-300 flex items-center gap-2"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          <span>Delete Layer</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Horizontal Kanban Card Row */}
        <div
          data-layer-id={layer.id}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
          }}
          onDrop={(e) => handleLayerDrop(e, layer.id)}
          className="flex flex-row flex-wrap md:flex-nowrap gap-3 overflow-x-auto overflow-y-auto max-h-[320px] custom-scrollbar pb-3 pt-1 items-stretch relative"
          style={{ minHeight: `${masterConfig.layerMinHeight}px` }}
        >
          {displayCards.length === 0 ? (
            <div
              data-layer-id={layer.id}
              onClick={() => onOpenAddCard(layer.id)}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDrop={(e) => handleLayerDrop(e, layer.id)}
              className="flex flex-1 items-center justify-center p-6 border border-dashed border-zinc-800/80 hover:border-zinc-700 rounded-xl bg-zinc-900/20 hover:bg-zinc-900/40 text-xs text-zinc-400 transition-colors cursor-pointer min-h-[120px]"
            >
              <div className="flex flex-col items-center gap-1.5">
                <svg className="w-5 h-5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                </svg>
                <span>No cards in this layer. Drop a card or click to add.</span>
              </div>
            </div>
          ) : (
            displayCards.map((card) => {
              const isActive = layer.active_id === card.id;

              const layerCommitment = parseTimeCommitment(
                layer.time_commitment_config,
                layer.time_commitment
              );
              const periodKey = getPeriodStorageKey(layerCommitment.period);
              const timerRecord = cardTimersData
                ? getCardTimer(cardTimersData, periodKey, card.id)
                : { elapsedSeconds: 0, isRunning: false };

              const isThisCardDragged = pointerDrag?.cardId === card.id;
              const isThisCardHovered = pointerDrag?.hoveredCardId === card.id && pointerDrag?.cardId !== card.id;

              return (
                <div
                  key={card.id}
                  data-card-id={card.id}
                  data-layer-id={layer.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const position = e.clientX > rect.left + rect.width / 2 ? "after" : "before";
                    onDropOnCard(e, layer.id, card.id, position);
                  }}
                  className="flex-1 flex flex-col relative"
                  style={{
                    minWidth: `${Math.max(340, masterConfig.cardMinWidth || 340)}px`,
                    maxWidth: `${Math.max(340, masterConfig.cardMaxWidth || 340)}px`,
                    minHeight: `${masterConfig.cardMinHeight}px`
                  }}
                >
                  <GoalCard
                    card={card}
                    layer={layer}
                    allLayers={layers}
                    isActive={isActive}
                    stampConfig={masterConfig.stamp}
                    isCompletedToday={completedTodayCardIds.includes(card.id)}
                    timerElapsedSeconds={timerRecord.elapsedSeconds}
                    timerTargetSeconds={layerCommitment.totalTargetSeconds}
                    timerIsRunning={timerRecord.isRunning}
                    onToggleTimer={() => onToggleCardTimer?.(card.id, layer.id)}
                    onToggleCompletedToday={onToggleCompletedToday}
                    onToggleComplete={onToggleComplete}
                    onSetActive={onSetActive}
                    onOpenEditModal={onOpenEditModal}
                    onOpenExtendModal={onOpenExtendModal}
                    onDeleteCard={onDeleteCard}
                    onMoveCardLayer={onMoveCardLayer}
                    onDragStartCard={onDragStartCard}
                    onDragOverCard={onDragOverCard}
                    onDropOnCard={(e, targetLayerId, targetCardId, position) => {
                      onDropOnCard(e, targetLayerId, targetCardId, position);
                    }}
                    onDragEndCard={onDragEndCard}
                    onStartPointerDrag={handleStartPointerDrag}
                    isPointerDraggingThisCard={isThisCardDragged}
                    isPointerHoverTarget={isThisCardHovered}
                    pointerHoverSide={isThisCardHovered ? pointerDrag?.hoverSide : null}
                    compact={false}
                    themePreset={masterConfig.themePreset}
                    onDeleteDeadlinePoint={onDeleteDeadlinePoint}
                    onOpenTimeLogsModal={onOpenTimeLogsModal}
                  />
                </div>
              );
            })
          )}
        </div>
      </section>
    );
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      className="flex flex-col flex-1 min-h-0 p-3.5 gap-4 overflow-y-auto custom-scrollbar"
    >
      {displayItems.map((item) => {
        if (item.type === "single") {
          return renderLayerSection(item.layer, {
            isFirst: item.isFirst,
            isLast: item.isLast,
            isGroup: false
          });
        }

        // item.type === "group"
        if (item.isCollapsed) {
          const activeLayerId = activeGroupLayerIds[item.groupId] || item.layers[0]?.id;
          const activeLayer = item.layers.find((l) => l.id === activeLayerId) || item.layers[0];
          const activeIdx = Math.max(0, item.layers.findIndex((l) => l.id === activeLayer.id));

          return renderLayerSection(activeLayer, {
            isFirst: item.isFirst,
            isLast: item.isLast,
            isGroup: true,
            groupId: item.groupId,
            groupLayers: item.layers,
            groupIndex: activeIdx,
            groupTotal: item.layers.length,
            isCollapsed: true
          });
        }

        // Expanded group: show all layers in group inside connected container
        return (
          <div
            key={item.groupId}
            className="flex flex-col gap-3 p-3 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 relative"
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Connected Layer Group ({item.layers.length} layers)
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleGroupCollapse(item.groupId)}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Collapse this connected group to switch between layers with arrows"
              >
                <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
                <span>Collapse Group</span>
              </button>
            </div>

            {item.layers.map((layer, lIdx) =>
              renderLayerSection(layer, {
                isFirst: item.isFirst && lIdx === 0,
                isLast: item.isLast && lIdx === item.layers.length - 1,
                isGroup: true,
                groupId: item.groupId,
                groupLayers: item.layers,
                groupIndex: lIdx,
                groupTotal: item.layers.length,
                isCollapsed: false
              })
            )}
          </div>
        );
      })}

      {/* Add New Layer Action */}
      <div className="pt-1 pb-3 flex justify-center">
        <button
          type="button"
          onClick={onOpenAddLayer}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/60 hover:border-zinc-500/80 transition-all flex items-center gap-2 shadow-sm"
        >
          <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add New Priority Layer</span>
        </button>
      </div>

      {/* Floating Pointer Drag Ghost Card (Pure Pointer Drag) */}
      {pointerDrag && (
        <div
          className="fixed pointer-events-none z-[99999] px-3.5 py-2.5 rounded-xl border border-indigo-500/80 bg-zinc-900/95 shadow-2xl backdrop-blur-md flex items-center gap-3 select-none"
          style={{
            left: `${pointerDrag.currentX + 16}px`,
            top: `${pointerDrag.currentY + 16}px`,
            minWidth: "220px",
            maxWidth: "320px",
            borderLeftWidth: "4px",
            borderLeftColor: pointerDrag.layerColor,
            transform: "rotate(2deg) scale(1.04)",
            boxShadow: `0 20px 30px -10px rgba(0,0,0,0.7), 0 0 20px -2px ${pointerDrag.layerColor}44`
          }}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm"
              style={{ backgroundColor: pointerDrag.layerColor }}
            />
            <span className="text-xs font-semibold text-zinc-100 truncate">
              {pointerDrag.cardTitle}
            </span>
          </div>
          <span className="text-[10px] text-indigo-300 font-mono font-medium px-2 py-0.5 rounded-full bg-indigo-950/80 border border-indigo-700/60 shadow-xs flex-shrink-0">
            Moving
          </span>
        </div>
      )}
    </div>
  );
};
