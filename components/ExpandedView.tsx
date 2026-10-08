"use client";

import React, { useState } from "react";
import { Card, DeadlineHistoryEntry, Layer, MasterDimensionsConfig } from "@/types/priorityMap";
import { GoalCard } from "./GoalCard";
import { getThemeConfig } from "@/lib/theme";
import { parseTimeCommitment } from "@/lib/timeCommitment";
import { TimeCommitmentPill } from "./TimeCommitmentPill";

interface ExpandedViewProps {
  layers: Layer[];
  masterConfig: MasterDimensionsConfig;
  completedTodayCardIds?: string[];
  onToggleCompletedToday?: (cardId: string) => void;
  onToggleComplete: (layerId: string, cardId: string) => void;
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
  onDropOnCard: (e: React.DragEvent, targetLayerId: string, targetCardId: string) => void;
  onDropOnLayer: (e: React.DragEvent, targetLayerId: string) => void;
  onDeleteDeadlinePoint?: (cardId: string, entry: DeadlineHistoryEntry) => void;
}

export const ExpandedView: React.FC<ExpandedViewProps> = ({
  layers,
  masterConfig,
  completedTodayCardIds = [],
  onToggleCompletedToday,
  onToggleComplete,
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
  onDeleteDeadlinePoint
}) => {
  const themeConfig = getThemeConfig(masterConfig.themePreset);
  const [activeLayerMenu, setActiveLayerMenu] = useState<string | null>(null);
  const [dragOverLayerId, setDragOverLayerId] = useState<string | null>(null);
  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);

  // Layer Drag handlers
  const handleLayerDragStart = (e: React.DragEvent, layerId: string) => {
    setDraggedLayerId(layerId);
    e.dataTransfer.setData("application/layer-id", layerId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleLayerDragOver = (e: React.DragEvent, layerId: string) => {
    e.preventDefault();
    if (draggedLayerId && draggedLayerId !== layerId) {
      setDragOverLayerId(layerId);
    }
  };

  const handleLayerDrop = (e: React.DragEvent, targetLayerId: string) => {
    e.preventDefault();
    setDragOverLayerId(null);
    const layerSrc = e.dataTransfer.getData("application/layer-id") || draggedLayerId;

    if (layerSrc && layerSrc !== targetLayerId) {
      onReorderLayersByDrag(layerSrc, targetLayerId);
      setDraggedLayerId(null);
      return;
    }

    // Otherwise standard card drop on layer
    onDropOnLayer(e, targetLayerId);
    setDraggedLayerId(null);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 p-3.5 gap-4 overflow-y-auto custom-scrollbar">
      {layers.map((layer, index) => {
        const isFirst = index === 0;
        const isLast = index === layers.length - 1;
        const isDragOverThisLayer = dragOverLayerId === layer.id;

        // Cards display order rule:
        // 1. Incomplete cards with active card strictly first
        // 2. Completed cards strictly last
        const incompleteCards = layer.cards.filter((c) => !c.completed);
        const completedCards = layer.cards.filter((c) => c.completed);

        let orderedIncomplete: Card[] = [];
        if (layer.active_id) {
          const activeCard = incompleteCards.find((c) => c.id === layer.active_id);
          const rest = incompleteCards.filter((c) => c.id !== layer.active_id);
          if (activeCard) {
            orderedIncomplete = [activeCard, ...rest];
          } else {
            orderedIncomplete = incompleteCards;
          }
        } else {
          orderedIncomplete = incompleteCards;
        }

        const displayCards = [...orderedIncomplete, ...completedCards];

        return (
          <section
            key={layer.id}
            onDragOver={(e) => handleLayerDragOver(e, layer.id)}
            onDragLeave={() => {
              if (dragOverLayerId === layer.id) {
                setDragOverLayerId(null);
              }
            }}
            onDrop={(e) => handleLayerDrop(e, layer.id)}
            className={`flex flex-col flex-shrink-0 min-h-[160px] transition-all duration-150 relative ${themeConfig.styles.expandedLayer} ${
              isDragOverThisLayer
                ? "border-indigo-400 bg-indigo-950/30 shadow-xl ring-2 ring-indigo-500/40"
                : ""
            }`}
          >
            {/* Layer Header Row - Draggable to reorder layers */}
            <div
              draggable
              onDragStart={(e) => handleLayerDragStart(e, layer.id)}
              onDragEnd={() => {
                setDraggedLayerId(null);
                setDragOverLayerId(null);
              }}
              className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/60 flex-shrink-0 cursor-grab active:cursor-grabbing select-none group"
              title="Drag layer to reorder"
            >
              <div className="flex items-center gap-2.5">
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
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-100">
                  {layer.title}
                </h3>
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
              </div>

              {/* Layer Actions */}
              <div className="flex items-center gap-1" data-no-drag>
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
                        isLast ? "bottom-7" : "top-6"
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

                        {!isFirst && (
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

                        {!isLast && (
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
            {/* Cards do NOT overflow beyond layer, but scroll smoothly horizontally */}
            <div
              className="flex flex-row flex-wrap md:flex-nowrap gap-3 overflow-x-auto overflow-y-auto max-h-[320px] custom-scrollbar pb-3 pt-1 items-stretch relative"
              style={{ minHeight: `${masterConfig.layerMinHeight}px` }}
            >
              {displayCards.length === 0 ? (
                <div
                  onClick={() => onOpenAddCard(layer.id)}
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

                  return (
                    <div
                      key={card.id}
                      className="flex-1 flex flex-col relative"
                      style={{
                        minWidth: `${masterConfig.cardMinWidth}px`,
                        maxWidth: `${masterConfig.cardMaxWidth}px`,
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
                        onToggleCompletedToday={onToggleCompletedToday}
                        onToggleComplete={onToggleComplete}
                        onSetActive={onSetActive}
                        onOpenEditModal={onOpenEditModal}
                        onOpenExtendModal={onOpenExtendModal}
                        onDeleteCard={onDeleteCard}
                        onMoveCardLayer={onMoveCardLayer}
                        onDragStartCard={onDragStartCard}
                        onDragOverCard={onDragOverCard}
                        onDropOnCard={onDropOnCard}
                        compact={false}
                        themePreset={masterConfig.themePreset}
                        onDeleteDeadlinePoint={onDeleteDeadlinePoint}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </section>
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
    </div>
  );
};
