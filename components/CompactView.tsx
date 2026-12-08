"use client";

import React, { useState, useMemo } from "react";
import { Card, CompletedStampConfig, DailySubtask, DeadlineHistoryEntry, Layer, MasterDimensionsConfig, WidgetThemePreset } from "@/types/priorityMap";
import { GoalCard } from "./GoalCard";
import { DailySubtasksCard } from "./DailySubtasksCard";
import { getThemeConfig } from "@/lib/theme";
import { DailyCardTimersData, getCardTimer } from "@/lib/cardTimers";
import { getPeriodStorageKey, parseTimeCommitment } from "@/lib/timeCommitment";
import { getTodayDateKey } from "@/lib/dailySubtasks";

import { TimeCommitmentPill } from "./TimeCommitmentPill";

interface CompactViewProps {
  layers: Layer[];
  stampConfig: CompletedStampConfig;
  masterConfig?: MasterDimensionsConfig;
  completedTodayCardIds: string[];
  themePreset?: WidgetThemePreset;
  cardTimersData?: DailyCardTimersData;
  onToggleCardTimer?: (cardId: string, layerId?: string) => void;
  onToggleCompletedToday: (cardId: string) => void;
  onToggleComplete: (layerId: string, cardId: string) => void;
  onSetActive: (layerId: string, cardId: string) => void;
  onOpenEditModal: (layerId: string, card: Card) => void;
  onOpenExtendModal: (card: Card) => void;
  onDeleteCard: (layerId: string, cardId: string) => void;
  onMoveCardLayer: (sourceLayerId: string, targetLayerId: string, cardId: string) => void;
  onOpenAddCard: (targetLayerId?: string) => void;
  onToggleViewMode: () => void;
  onExpandLayerGroup?: (groupId: string) => void;
  onDeleteDeadlinePoint?: (cardId: string, entry: DeadlineHistoryEntry) => void;
  onOpenTimeLogsModal?: (card: Card, layer: Layer) => void;
  onAddSubtask?: (cardId: string, textOrTexts: string | string[]) => void;
  onToggleSubtask?: (cardId: string, subtaskId: string) => void;
  onDeleteSubtask?: (cardId: string, subtaskId: string) => void;
  onReorderSubtasks?: (cardId: string, reorderedTasks: DailySubtask[]) => void;
}

export const CompactView: React.FC<CompactViewProps> = ({
  layers,
  stampConfig,
  masterConfig,
  completedTodayCardIds = [],
  themePreset = "floating",
  cardTimersData = {},
  onToggleCardTimer,
  onToggleCompletedToday,
  onToggleComplete,
  onSetActive,
  onOpenEditModal,
  onOpenExtendModal,
  onDeleteCard,
  onMoveCardLayer,
  onOpenAddCard,
  onToggleViewMode,
  onExpandLayerGroup,
  onDeleteDeadlinePoint,
  onOpenTimeLogsModal,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onReorderSubtasks
}) => {
  const themeConfig = getThemeConfig(themePreset);

  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [activeGroupLayerIds, setActiveGroupLayerIds] = useState<Record<string, string>>({});
  const todayDate = useMemo(() => getTodayDateKey(), []);

  const toggleCardTasksExpand = (cardId: string) => {
    setExpandedCardIds((prev) => ({
      ...prev,
      [cardId]: !prev[cardId]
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

  // Compact View Slots:
  // 1. Exclude hidden layers completely
  // 2. Group connected layers (same groupId) into single switchable slot
  // 3. Completed cards/layers (or met quota) move below uncompleted tasks
  const displaySlots = useMemo(() => {
    const visibleLayers = layers.filter((l) => !l.hidden);
    const addedGroupIds = new Set<string>();
    const rawSlots: { isGroup: boolean; groupId?: string; layers: Layer[] }[] = [];

    for (const layer of visibleLayers) {
      if (layer.groupId) {
        if (!addedGroupIds.has(layer.groupId)) {
          addedGroupIds.add(layer.groupId);
          const groupLayers = visibleLayers.filter((l) => l.groupId === layer.groupId);
          rawSlots.push({
            isGroup: groupLayers.length > 1,
            groupId: layer.groupId,
            layers: groupLayers
          });
        }
      } else {
        rawSlots.push({
          isGroup: false,
          layers: [layer]
        });
      }
    }

    const uncompletedSlots: typeof rawSlots[0][] = [];
    const completedSlots: typeof rawSlots[0][] = [];

    for (const slot of rawSlots) {
      const activeLayer =
        slot.isGroup && slot.groupId
          ? slot.layers.find((l) => l.id === activeGroupLayerIds[slot.groupId!]) || slot.layers[0]
          : slot.layers[0];

      if (!activeLayer) continue;

      const activeCard = activeLayer.cards.find((c) => c.id === activeLayer.active_id) || null;
      if (!activeCard) {
        uncompletedSlots.push(slot);
        continue;
      }

      const isCompletedToday = completedTodayCardIds.includes(activeCard.id);
      const layerCommitment = parseTimeCommitment(
        activeLayer.time_commitment_config,
        activeLayer.time_commitment
      );
      const periodKey = getPeriodStorageKey(layerCommitment.period);
      const timerRecord = getCardTimer(cardTimersData, periodKey, activeCard.id);
      const isQuotaMet =
        layerCommitment.totalTargetSeconds > 0 &&
        timerRecord.elapsedSeconds >= layerCommitment.totalTargetSeconds;

      if (isCompletedToday || isQuotaMet) {
        completedSlots.push(slot);
      } else {
        uncompletedSlots.push(slot);
      }
    }

    return [...uncompletedSlots, ...completedSlots];
  }, [layers, completedTodayCardIds, cardTimersData, activeGroupLayerIds]);

  return (
    <div className={`flex flex-col flex-1 min-h-0 overflow-y-auto relative z-10 custom-scrollbar ${themeConfig.styles.compactPadding}`}>
      {displaySlots.map((slot) => {
        const currentLayer =
          slot.isGroup && slot.groupId
            ? slot.layers.find((l) => l.id === activeGroupLayerIds[slot.groupId!]) || slot.layers[0]
            : slot.layers[0];

        if (!currentLayer) return null;

        const groupIndex = slot.isGroup
          ? Math.max(0, slot.layers.findIndex((l) => l.id === currentLayer.id))
          : 0;

        // Resolve active card according to plan.md Section 6
        const activeCard = currentLayer.cards.find((c) => c.id === currentLayer.active_id) || null;

        const isCardTasksExpanded = activeCard ? !!expandedCardIds[activeCard.id] : false;
        const cardSubtasks = activeCard ? (activeCard.subtasks || []) : [];
        const completedSubtasksCount = cardSubtasks.filter((s) => s.completed).length;

        const layerCommitment = parseTimeCommitment(
          currentLayer.time_commitment_config,
          currentLayer.time_commitment
        );

        return (
          <section
            key={slot.isGroup ? `group_${slot.groupId}` : currentLayer.id}
            className={`flex flex-col flex-shrink-0 min-h-[142px] transition-all duration-200 relative ${themeConfig.styles.compactLayer}`}
          >
            {/* Layer Header - natural flow (non-sticky) */}
            <div className="flex items-center justify-between pb-1 mb-1.5 flex-shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {/* Arrow Before Layer Title (for connected groups) */}
                {slot.isGroup && (
                  <button
                    type="button"
                    onClick={() => handleCycleGroupLayer(slot.groupId!, -1, slot.layers)}
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex-shrink-0 cursor-pointer"
                    title="Switch to previous layer in connected group"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}

                <span
                  className="w-2.5 h-2.5 rounded-full shadow-sm flex-shrink-0 transition-colors"
                  style={{ backgroundColor: currentLayer.color }}
                />

                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200 truncate">
                  {currentLayer.title}
                </h3>

                {/* Arrow After Layer Title (for connected groups) */}
                {slot.isGroup && (
                  <button
                    type="button"
                    onClick={() => handleCycleGroupLayer(slot.groupId!, 1, slot.layers)}
                    className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors flex-shrink-0 cursor-pointer"
                    title="Switch to next layer in connected group"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}

                {/* Connected indicator badge */}
                {slot.isGroup && (
                  <span
                    className="text-[9px] px-1.5 py-0.2 rounded-full font-mono font-semibold flex-shrink-0"
                    style={{
                      backgroundColor: `${currentLayer.color}22`,
                      color: currentLayer.color,
                      border: `1px solid ${currentLayer.color}44`
                    }}
                    title={`Layer ${groupIndex + 1} of ${slot.layers.length} in this group`}
                  >
                    {groupIndex + 1}/{slot.layers.length}
                  </span>
                )}

                {/* Time commitment per time period toward right of heading */}
                {layerCommitment && (
                  <TimeCommitmentPill
                    color={currentLayer.color}
                    formattedTarget={layerCommitment.formattedPeriodTarget}
                  />
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                {/* Expand Layer Group Button */}
                {slot.isGroup && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onExpandLayerGroup) {
                        onExpandLayerGroup(slot.groupId!);
                      } else {
                        onToggleViewMode();
                      }
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 hover:text-white border border-zinc-700/50 flex items-center gap-1 transition-colors cursor-pointer"
                    title="View all layers in this connected group in Expanded View"
                  >
                    <svg className="w-3 h-3 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                    <span className="hidden sm:inline">Expand Group</span>
                  </button>
                )}

                <span className="text-[10px] text-zinc-400 font-mono">
                  {currentLayer.cards.length} {currentLayer.cards.length === 1 ? "goal" : "goals"}
                </span>

                <button
                  type="button"
                  onClick={() => onOpenAddCard(currentLayer.id)}
                  className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                  title={`Add card to ${currentLayer.title}`}
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Active Card Body or Empty Placeholder */}
            {activeCard ? (() => {
              const periodKey = getPeriodStorageKey(layerCommitment.period);
              const timerRecord = getCardTimer(cardTimersData, periodKey, activeCard.id);

              return (
                <div
                  className="w-full flex-shrink-0"
                  style={{
                    minWidth: `${Math.max(340, masterConfig?.cardMinWidth || 340)}px`
                  }}
                >
                  <GoalCard
                    card={activeCard}
                    layer={currentLayer}
                    allLayers={layers}
                    isActive={true}
                    stampConfig={stampConfig}
                    cardMinWidth={masterConfig?.cardMinWidth || 340}
                    isCompletedToday={completedTodayCardIds.includes(activeCard.id)}
                    timerElapsedSeconds={timerRecord.elapsedSeconds}
                    timerTargetSeconds={layerCommitment.totalTargetSeconds}
                    timerIsRunning={timerRecord.isRunning}
                    onToggleTimer={() => onToggleCardTimer?.(activeCard.id, currentLayer.id)}
                    onToggleCompletedToday={onToggleCompletedToday}
                    onToggleComplete={onToggleComplete}
                    onSetActive={onSetActive}
                    onOpenEditModal={onOpenEditModal}
                    onOpenExtendModal={onOpenExtendModal}
                    onDeleteCard={onDeleteCard}
                    onMoveCardLayer={onMoveCardLayer}
                    onDragStartCard={() => {}}
                    onDragOverCard={() => {}}
                    onDropOnCard={() => {}}
                    compact={true}
                    themePreset={themePreset}
                    onDeleteDeadlinePoint={onDeleteDeadlinePoint}
                    onOpenTimeLogsModal={onOpenTimeLogsModal}
                  />
                </div>
              );
            })() : (
              <div
                className="flex items-center justify-between p-3 rounded-lg border border-dashed border-zinc-800 bg-zinc-900/30 text-xs text-zinc-400 flex-shrink-0 w-full min-h-[64px]"
                style={{
                  minWidth: `${Math.max(340, masterConfig?.cardMinWidth || 340)}px`
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">No active focus set</span>
                </div>
                {currentLayer.cards.length > 0 ? (
                  <button
                    type="button"
                    onClick={onToggleViewMode}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium underline-offset-2 hover:underline"
                  >
                    Pick from {currentLayer.cards.length} cards →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAddCard(currentLayer.id)}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    + Add first goal
                  </button>
                )}
              </div>
            )}

            {/* Tasks checklist button tied to the active project card */}
            {activeCard && (
              <div className="flex items-center justify-center pt-2.5 pb-0.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => toggleCardTasksExpand(activeCard.id)}
                  className="group flex items-center justify-center gap-1.5 py-1 px-3.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-700/60 hover:border-zinc-500 text-zinc-300 hover:text-white transition-all duration-200 cursor-pointer shadow-xs hover:scale-[1.02]"
                  title={isCardTasksExpanded ? "Hide card checklist" : "Show card checklist"}
                >
                  <span className="text-[10px] font-semibold tracking-wider text-zinc-300 group-hover:text-white uppercase">
                    Tasks
                  </span>
                  {cardSubtasks.length > 0 && (
                    <span
                      className="text-[9px] font-mono px-1.5 py-0.2 rounded-full font-bold"
                      style={{
                        backgroundColor: `${currentLayer.color}25`,
                        color: currentLayer.color,
                        border: `1px solid ${currentLayer.color}55`
                      }}
                    >
                      {completedSubtasksCount}/{cardSubtasks.length}
                    </span>
                  )}
                  <svg
                    className={`w-3.5 h-3.5 text-zinc-300 group-hover:text-white transition-transform duration-300 ease-out ${
                      isCardTasksExpanded ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            )}

            {/* Smooth Accordion Drawer: expands smoothly to reveal active project card's checklist */}
            {activeCard && (
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out w-full flex-shrink-0 ${
                  isCardTasksExpanded
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0 pointer-events-none"
                }`}
              >
                <div className="overflow-hidden min-h-0">
                  <DailySubtasksCard
                    layer={currentLayer}
                    date={todayDate}
                    subtasks={cardSubtasks}
                    onAddSubtask={(text) => onAddSubtask?.(activeCard.id, text)}
                    onReorderSubtasks={(reordered) => onReorderSubtasks?.(activeCard.id, reordered)}
                    onToggleSubtask={(subtaskId) => onToggleSubtask?.(activeCard.id, subtaskId)}
                    onDeleteSubtask={(subtaskId) => onDeleteSubtask?.(activeCard.id, subtaskId)}
                    themePreset={themePreset}
                  />
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};
