"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Card, CompletedStampConfig, DailySubtasksData, Layer, WidgetThemePreset } from "@/types/priorityMap";
import { GoalCard } from "./GoalCard";
import { DailySubtasksCard } from "./DailySubtasksCard";
import { getThemeConfig } from "@/lib/theme";
import { DailyCardTimersData, getCardTimer } from "@/lib/cardTimers";
import { getPeriodStorageKey, parseTimeCommitment } from "@/lib/timeCommitment";
import {
  addDailySubtask,
  deleteDailySubtask,
  getDailySubtasks,
  getTodayDateKey,
  getYesterdayDateKey,
  loadAllDailySubtasks,
  rolloverYesterdaySubtasks,
  toggleDailySubtask
} from "@/lib/dailySubtasks";

import { TimeCommitmentPill } from "./TimeCommitmentPill";

interface CompactViewProps {
  layers: Layer[];
  stampConfig: CompletedStampConfig;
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
}

export const CompactView: React.FC<CompactViewProps> = ({
  layers,
  stampConfig,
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
  onToggleViewMode
}) => {
  const themeConfig = getThemeConfig(themePreset);

  const [dailySubtasksData, setDailySubtasksData] = useState<DailySubtasksData>({});
  const [expandedLayerIds, setExpandedLayerIds] = useState<Record<string, boolean>>({});
  const todayDate = useMemo(() => getTodayDateKey(), []);

  // Load daily subtasks from localStorage on mount
  useEffect(() => {
    setDailySubtasksData(loadAllDailySubtasks());
  }, []);

  const toggleDailyExpand = (layerId: string) => {
    setExpandedLayerIds((prev) => ({
      ...prev,
      [layerId]: !prev[layerId]
    }));
  };

  const handleAddSubtask = (layerId: string, text: string) => {
    setDailySubtasksData((prev) => {
      const { updatedData } = addDailySubtask(prev, todayDate, layerId, text);
      return updatedData;
    });
  };

  const handleToggleSubtask = (layerId: string, subtaskId: string) => {
    setDailySubtasksData((prev) => {
      const { updatedData } = toggleDailySubtask(prev, todayDate, layerId, subtaskId);
      return updatedData;
    });
  };

  const handleDeleteSubtask = (layerId: string, subtaskId: string) => {
    setDailySubtasksData((prev) => deleteDailySubtask(prev, todayDate, layerId, subtaskId));
  };

  const handleRolloverYesterday = (layerId: string) => {
    setDailySubtasksData((prev) => rolloverYesterdaySubtasks(prev, todayDate, layerId));
  };

  return (
    <div className={`flex flex-col flex-1 min-h-0 overflow-y-auto relative z-10 custom-scrollbar ${themeConfig.styles.compactPadding}`}>
      {layers.map((layer) => {
        // Resolve active card according to plan.md Section 6
        const activeCard = layer.cards.find((c) => c.id === layer.active_id) || null;

        const isDailyExpanded = !!expandedLayerIds[layer.id];
        const layerSubtasks = getDailySubtasks(dailySubtasksData, todayDate, layer.id);
        const completedSubtasksCount = layerSubtasks.filter((s) => s.completed).length;

        const yesterdayKey = getYesterdayDateKey(todayDate);
        const yesterdayTasks = getDailySubtasks(dailySubtasksData, yesterdayKey, layer.id);
        const hasYesterdayUnfinished = yesterdayTasks.some((s) => !s.completed);

        return (
          <section
            key={layer.id}
            className={`flex flex-col flex-shrink-0 min-h-[142px] max-h-[480px] overflow-y-auto custom-scrollbar ${themeConfig.styles.compactLayer}`}
          >
            {/* Layer Header - sticky at top of layer box */}
            {(() => {
              const layerCommitment = parseTimeCommitment(
                layer.time_commitment_config,
                layer.time_commitment
              );

              return (
                <div className="sticky top-0 z-20 bg-inherit flex items-center justify-between pb-1 mb-1.5 flex-shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shadow-sm flex-shrink-0"
                      style={{ backgroundColor: layer.color }}
                    />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200 truncate">
                      {layer.title}
                    </h3>
                    {/* Time commitment per time period toward right of heading */}
                    {layerCommitment && (
                      <TimeCommitmentPill
                        color={layer.color}
                        formattedTarget={layerCommitment.formattedPeriodTarget}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {layer.cards.length} {layer.cards.length === 1 ? "goal" : "goals"}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenAddCard(layer.id)}
                      className="p-1 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                      title={`Add card to ${layer.title}`}
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Active Card Body or Empty Placeholder */}
            {activeCard ? (() => {
              // Time commitment is strictly a layer-level variable
              const layerCommitment = parseTimeCommitment(
                layer.time_commitment_config,
                layer.time_commitment
              );
              const periodKey = getPeriodStorageKey(layerCommitment.period);
              const timerRecord = getCardTimer(cardTimersData, periodKey, activeCard.id);

              return (
                <div className="flex-1 flex flex-col justify-start min-h-0">
                  <GoalCard
                    card={activeCard}
                    layer={layer}
                    allLayers={layers}
                    isActive={true}
                    stampConfig={stampConfig}
                    isCompletedToday={completedTodayCardIds.includes(activeCard.id)}
                    timerElapsedSeconds={timerRecord.elapsedSeconds}
                    timerTargetSeconds={layerCommitment.totalTargetSeconds}
                    timerIsRunning={timerRecord.isRunning}
                    onToggleTimer={() => onToggleCardTimer?.(activeCard.id, layer.id)}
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
                  />
                </div>
              );
            })() : (
              <div className="flex items-center justify-between p-3 rounded-lg border border-dashed border-zinc-800 bg-zinc-900/30 text-xs text-zinc-400 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">No active focus set</span>
                </div>
                {layer.cards.length > 0 ? (
                  <button
                    type="button"
                    onClick={onToggleViewMode}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium underline-offset-2 hover:underline"
                  >
                    Pick from {layer.cards.length} cards →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAddCard(layer.id)}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                  >
                    + Add first goal
                  </button>
                )}
              </div>
            )}

            {/* Arrow button at the bottom of the active card */}
            <div className="flex items-center justify-center pt-2 mt-auto flex-shrink-0">
              <button
                type="button"
                onClick={() => toggleDailyExpand(layer.id)}
                className="group flex items-center justify-center gap-1.5 py-1 px-3.5 rounded-full bg-zinc-900/80 hover:bg-zinc-800/90 border border-zinc-700/60 hover:border-zinc-500 text-zinc-300 hover:text-white transition-all duration-200 cursor-pointer shadow-xs hover:scale-[1.02]"
                title={isDailyExpanded ? "Hide daily checklist" : "Show daily checklist"}
              >
                <span className="text-[10px] font-semibold tracking-wider text-zinc-300 group-hover:text-white uppercase">
                  Daily Tasks
                </span>
                {layerSubtasks.length > 0 && (
                  <span
                    className="text-[9px] font-mono px-1.5 py-0.2 rounded-full font-bold"
                    style={{
                      backgroundColor: `${layer.color}25`,
                      color: layer.color,
                      border: `1px solid ${layer.color}55`
                    }}
                  >
                    {completedSubtasksCount}/{layerSubtasks.length}
                  </span>
                )}
                <svg
                  className={`w-3.5 h-3.5 text-zinc-300 group-hover:text-white transition-transform duration-300 ease-out ${
                    isDailyExpanded ? "rotate-180" : ""
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            {/* Smooth Accordion Drawer: expands smoothly to reveal today's checklist */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out w-full ${
                isDailyExpanded
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0 pointer-events-none"
              }`}
            >
              <div className="overflow-hidden min-h-0">
                <DailySubtasksCard
                  layer={layer}
                  date={todayDate}
                  subtasks={layerSubtasks}
                  onAddSubtask={(text) => handleAddSubtask(layer.id, text)}
                  onToggleSubtask={(subtaskId, e) => handleToggleSubtask(layer.id, subtaskId)}
                  onDeleteSubtask={(subtaskId) => handleDeleteSubtask(layer.id, subtaskId)}
                  onRolloverYesterday={() => handleRolloverYesterday(layer.id)}
                  hasYesterdayUnfinished={hasYesterdayUnfinished}
                  themePreset={themePreset}
                />
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
