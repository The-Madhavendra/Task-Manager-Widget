"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, DailySubtask, DeadlineHistoryEntry, Layer, MasterDimensionsConfig, PriorityMapData, ViewMode, TimeCommitmentConfig } from "@/types/priorityMap";
import { INITIAL_PRIORITY_DATA } from "@/lib/initialData";
import {
  DEFAULT_MASTER_CONFIG,
  loadMasterConfig,
  loadMasterConfigAsync,
  loadPriorityMapData,
  loadPriorityMapDataAsync,
  saveMasterConfig,
  savePriorityMapData
} from "@/lib/storage";
import { positionTopRight, resizeForViewMode, setAlwaysOnTop, setAlwaysOnBottom, setSkipTaskbar, setMinimizable, enableAutostart } from "@/lib/tauriBridge";
import { saveToDisk } from "@/lib/diskStorage";
import { loadDailyLogCsvAsync, setCardDailyCompletion, syncDailyLogOnStartup } from "@/lib/dailyLog";
import { getThemeConfig, resolveWindowShellStyle } from "@/lib/theme";
import {
  DailyCardTimersData,
  loadCardTimers,
  loadCardTimersAsync,
  startCardTimer,
  pauseCardTimer,
  pauseAllCardTimers,
  getCardTimer,
  markQuotaNotified,
  sendQuotaReachedNotification,
  saveAdjustedTimeLogs,
  TimeLogEntry
} from "@/lib/cardTimers";
import { getPeriodStorageKey, parseTimeCommitment } from "@/lib/timeCommitment";
import { getTodayDateKey } from "@/lib/dailySubtasks";

import { WidgetHeader } from "@/components/WidgetHeader";
import { CompactView } from "@/components/CompactView";
import { ExpandedView } from "@/components/ExpandedView";
import { AddCardModal } from "@/components/AddCardModal";
import { EditCardModal } from "@/components/EditCardModal";
import { ExtendDeadlineModal } from "@/components/ExtendDeadlineModal";
import { LayerModal } from "@/components/LayerModal";
import { MasterSettingsModal } from "@/components/MasterSettingsModal";
import { AdjustTimeLogsModal } from "@/components/AdjustTimeLogsModal";

export default function PriorityMapApp() {
  const [data, setData] = useState<PriorityMapData>(INITIAL_PRIORITY_DATA);
  const [masterConfig, setMasterConfig] = useState<MasterDimensionsConfig>(DEFAULT_MASTER_CONFIG);
  const [viewMode, setViewMode] = useState<ViewMode>("compact");
  const [isPinned, setIsPinned] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [completedTodayCardIds, setCompletedTodayCardIds] = useState<string[]>([]);
  const [cardTimersData, setCardTimersData] = useState<DailyCardTimersData>({});
  const [, setTimerTick] = useState(0);
  const [showTitleBar, setShowTitleBar] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isClosed, setIsClosed] = useState(false);

  // Modal States
  const [isAddCardOpen, setIsAddCardOpen] = useState(false);
  const [addCardTargetLayerId, setAddCardTargetLayerId] = useState<string | undefined>(undefined);

  const [editCardModal, setEditCardModal] = useState<{
    isOpen: boolean;
    card: Card | null;
    layerId: string;
  }>({ isOpen: false, card: null, layerId: "" });

  const [extendModal, setExtendModal] = useState<{
    isOpen: boolean;
    card: Card | null;
  }>({ isOpen: false, card: null });

  const [layerModal, setLayerModal] = useState<{
    isOpen: boolean;
    layer: Layer | null;
  }>({ isOpen: false, layer: null });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [timeLogsModal, setTimeLogsModal] = useState<{
    isOpen: boolean;
    card: Card | null;
    layer: Layer | null;
  }>({ isOpen: false, card: null, layer: null });

  // Drag and Drop state for cards
  const [draggedCardInfo, setDraggedCardInfo] = useState<{
    layerId: string;
    cardId: string;
  } | null>(null);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);

  // Load persistent data, master config & sync daily log on mount
  useEffect(() => {
    // 1. Synchronous load for immediate initial render
    const loadedData = loadPriorityMapData();
    setData(loadedData);
    setMasterConfig(loadMasterConfig());
    setCardTimersData(loadCardTimers());

    // Clean up legacy detached subtask stores to eliminate ghost variables
    saveToDisk("daily_subtasks.json", "{}").catch(() => {});
    saveToDisk("deleted_subtasks.json", "[]").catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("task_manager_daily_subtasks_v1");
      localStorage.removeItem("task_manager_deleted_subtasks_v1");
    }

    // 2. Asynchronous permanent disk loading
    loadPriorityMapDataAsync().then((diskData) => {
      if (diskData && diskData.layers && diskData.layers.length > 0) {
        setData(diskData);
        const dailySync = syncDailyLogOnStartup(diskData.layers);
        setCompletedTodayCardIds(dailySync.completedCardIdsForToday);
      }
    });

    loadMasterConfigAsync().then((diskConfig) => {
      if (diskConfig) {
        setMasterConfig(diskConfig);
      }
    });

    loadCardTimersAsync().then((diskTimers) => {
      if (diskTimers) {
        setCardTimersData(diskTimers);
      }
    });

    loadDailyLogCsvAsync().then(() => {
      const dailySync = syncDailyLogOnStartup(loadedData.layers);
      setCompletedTodayCardIds(dailySync.completedCardIdsForToday);
    });

    // Position window to top-right corner of screen by default
    positionTopRight();

    // Desktop widget mode: hide from taskbar & stay at back of screen behind other windows
    setSkipTaskbar(true);
    setMinimizable(false);
    setAlwaysOnBottom(true);

    // Launch widget on system startup
    enableAutostart();

    // Synchronize daily task CSV log on startup
    const dailySync = syncDailyLogOnStartup(loadedData.layers);
    setCompletedTodayCardIds(dailySync.completedCardIdsForToday);

    const handleMin = () => setIsMinimized(true);
    const handleClose = () => {
      pauseAllCardTimers();
      setIsClosed(true);
    };
    const handleShutdown = () => {
      pauseAllCardTimers();
    };

    window.addEventListener("widget:minimize", handleMin);
    window.addEventListener("widget:close", handleClose);
    window.addEventListener("beforeunload", handleShutdown);
    window.addEventListener("pagehide", handleShutdown);

    let unlistenClose: (() => void) | undefined;
    if (typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)) {
      import("@tauri-apps/api/window")
        .then(({ getCurrentWindow }) => {
          getCurrentWindow()
            .onCloseRequested(() => {
              pauseAllCardTimers();
            })
            .then((unlisten) => {
              unlistenClose = unlisten;
            })
            .catch(() => {});
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("widget:minimize", handleMin);
      window.removeEventListener("widget:close", handleClose);
      window.removeEventListener("beforeunload", handleShutdown);
      window.removeEventListener("pagehide", handleShutdown);
      if (unlistenClose) unlistenClose();
    };
  }, []);

  // Live 1-second tick loop for running card timers & quota notifications
  useEffect(() => {
    const interval = setInterval(() => {
      let anyRunning = false;

      for (const layer of data.layers) {
        const layerCommitment = parseTimeCommitment(
          layer.time_commitment_config,
          layer.time_commitment
        );
        const periodKey = getPeriodStorageKey(layerCommitment.period);

        for (const card of layer.cards) {
          const rec = cardTimersData[periodKey]?.[card.id];
          if (rec?.isRunning) {
            anyRunning = true;
            const live = getCardTimer(cardTimersData, periodKey, card.id);

            if (live.elapsedSeconds >= layerCommitment.totalTargetSeconds && !rec.quotaNotified) {
              sendQuotaReachedNotification(card.title, layerCommitment.formattedTarget);
              setCardTimersData((prev) => markQuotaNotified(prev, periodKey, card.id));
            }
          }
        }
      }

      if (anyRunning) {
        setTimerTick((t) => t + 1);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [data.layers, cardTimersData]);

  // Start / Pause Focus Timer for a card in its layer's time period
  const handleToggleCardTimer = (cardId: string, layerId?: string) => {
    const targetLayer = data.layers.find(
      (l) => l.id === layerId || l.cards.some((c) => c.id === cardId)
    );
    const layerCommitment = parseTimeCommitment(
      targetLayer?.time_commitment_config,
      targetLayer?.time_commitment
    );
    const periodKey = getPeriodStorageKey(layerCommitment.period);

    const current = getCardTimer(cardTimersData, periodKey, cardId);
    let updated: DailyCardTimersData;

    if (current.isRunning) {
      updated = pauseCardTimer(cardTimersData, periodKey, cardId);
      showToast("Timer paused");
    } else {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
      }
      updated = startCardTimer(cardTimersData, periodKey, cardId);
      showToast(`Timer started (${layerCommitment.formattedPeriodTarget})`);
    }

    setCardTimersData(updated);
  };

  const handleOpenTimeLogsModal = (card: Card, layer: Layer) => {
    setTimeLogsModal({
      isOpen: true,
      card,
      layer
    });
  };

  const handleSaveTimeLogs = (cardId: string, periodKey: string, logs: TimeLogEntry[]) => {
    setCardTimersData((prev) => saveAdjustedTimeLogs(prev, periodKey, cardId, logs));
    showToast("Time logs adjusted successfully");
  };

  // Save changes to storage whenever data changes
  const updateDataAndPersist = useCallback((updater: (prev: PriorityMapData) => PriorityMapData) => {
    setData((prev) => {
      const next = updater(prev);
      savePriorityMapData(next);
      return next;
    });
  }, []);

  const handleSaveMasterConfig = (newConfig: MasterDimensionsConfig) => {
    setMasterConfig(newConfig);
    saveMasterConfig(newConfig);
    showToast("Master settings updated");
  };

  // Toast feedback helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  // Toggle View Mode (Compact vs Expanded)
  const handleToggleViewMode = () => {
    const nextMode = viewMode === "compact" ? "expanded" : "compact";
    setViewMode(nextMode);
    resizeForViewMode(
      nextMode,
      nextMode === "compact" ? masterConfig.compactWidth : masterConfig.expandedWidth,
      nextMode === "compact" ? masterConfig.compactHeight : masterConfig.expandedHeight
    );
    showToast(nextMode === "expanded" ? "Expanded to Kanban View" : "Compact Widget View");
  };

  // Always on top / stay at back toggle
  const handleToggleAlwaysOnTop = async () => {
    const nextVal = !isPinned;
    setIsPinned(nextVal);
    if (nextVal) {
      await setAlwaysOnBottom(false);
      await setAlwaysOnTop(true);
      showToast("Pinned Always on Top");
    } else {
      await setAlwaysOnTop(false);
      await setAlwaysOnBottom(true);
      showToast("Set to Stay at Back (Behind other windows)");
    }
  };

  // Card Operations: Complete / Incomplete
  // Rule: completed tasks move to the last of the list
  const handleToggleComplete = (layerId: string, cardId: string) => {
    let wasCompleted = false;

    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId) return layer;

        const targetCard = layer.cards.find((c) => c.id === cardId);
        if (!targetCard) return layer;

        const nextCompleted = !targetCard.completed;
        wasCompleted = nextCompleted;
        const updatedCard: Card = {
          ...targetCard,
          completed: nextCompleted,
          completed_at: nextCompleted ? new Date().toISOString() : undefined
        };

        const remaining = layer.cards.filter((c) => c.id !== cardId);
        let newIncomplete = remaining.filter((c) => !c.completed);
        let newCompleted = remaining.filter((c) => c.completed);

        if (nextCompleted) {
          newCompleted.push(updatedCard);
        } else {
          newIncomplete.push(updatedCard);
        }

        // If active card was completed, clear active focus so user chooses their next task in expanded view
        let nextActiveId = layer.active_id;
        if (nextCompleted && layer.active_id === cardId) {
          nextActiveId = null;
        }

        showToast(nextCompleted ? `Completed "${targetCard.title}"` : `Reopened "${targetCard.title}"`);

        return {
          ...layer,
          active_id: nextActiveId,
          cards: [...newIncomplete, ...newCompleted]
        };
      })
    }));

    // If marked complete in compact view, open expanded view so user can choose from incomplete tasks
    if (viewMode === "compact" && wasCompleted) {
      setViewMode("expanded");
      resizeForViewMode(
        "expanded",
        masterConfig.expandedWidth,
        masterConfig.expandedHeight
      );
    }
  };

  // Toggle hiding a layer from compact view
  const handleToggleHideLayer = (layerId: string) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const nextHidden = !layer.hidden;
        showToast(nextHidden ? `Layer "${layer.title}" hidden from Compact View` : `Layer "${layer.title}" restored to Compact View`);
        return {
          ...layer,
          hidden: nextHidden
        };
      })
    }));
  };

  // Toggle Daily Task Completion (Compact View Checkbox & Three-dot menu)
  const handleToggleCompletedToday = (cardId: string) => {
    let cardTitle = "";
    let layerId = "";
    let layerTitle = "";

    for (const l of data.layers) {
      const c = l.cards.find((card) => card.id === cardId);
      if (c) {
        cardTitle = c.title;
        layerId = l.id;
        layerTitle = l.title;
        break;
      }
    }

    const currentlyCompleted = completedTodayCardIds.includes(cardId);
    const nextCompleted = !currentlyCompleted;

    const result = setCardDailyCompletion(
      cardId,
      layerId,
      cardTitle,
      layerTitle,
      nextCompleted
    );

    setCompletedTodayCardIds(result.completedCardIdsForToday);
    showToast(nextCompleted ? `Daily task completed: "${cardTitle}"` : `Reopened daily task: "${cardTitle}"`);
  };

  // Set Active card
  // Rule: active card shown first among the cards in the layer
  const handleSetActive = (layerId: string, cardId: string) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const isCurrentActive = layer.active_id === cardId;
        const targetCard = layer.cards.find((c) => c.id === cardId);

        if (isCurrentActive) {
          showToast("Cleared active focus");
          return {
            ...layer,
            active_id: null
          };
        }

        showToast(`Set "${targetCard?.title}" as active focus`);

        // Move newly active card to first position among incomplete cards
        const incomplete = layer.cards.filter((c) => !c.completed && c.id !== cardId);
        const completed = layer.cards.filter((c) => c.completed && c.id !== cardId);
        const activeCard = targetCard ? [{ ...targetCard, completed: false }] : [];

        return {
          ...layer,
          active_id: cardId,
          cards: [...activeCard, ...incomplete, ...completed]
        };
      })
    }));
  };

  const handleAddCard = (
    layerId: string,
    title: string,
    description: string,
    initialDeadline?: string,
    initialReason?: string,
    setAsActive?: boolean
  ) => {
    const newCardId = `card_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const deadlineHistory = initialDeadline
      ? [
          {
            deadline: initialDeadline,
            reason: initialReason || "Initial deadline",
            created_on: new Date().toISOString()
          }
        ]
      : [];

    const newCard: Card = {
      id: newCardId,
      title,
      description,
      completed: false,
      created_at: new Date().toISOString(),
      deadline_history: deadlineHistory
    };

    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const incomplete = layer.cards.filter((c) => !c.completed);
        const completed = layer.cards.filter((c) => c.completed);

        const newCards = setAsActive
          ? [newCard, ...incomplete, ...completed]
          : [...incomplete, newCard, ...completed];

        return {
          ...layer,
          active_id: setAsActive ? newCardId : (layer.active_id || (incomplete.length === 0 ? newCardId : layer.active_id)),
          cards: newCards
        };
      })
    }));

    showToast(`Added goal "${title}"`);
  };

  const handleSaveCard = (
    cardId: string,
    targetLayerId: string,
    updatedData: {
      title: string;
      description: string;
      completed: boolean;
      isActive: boolean;
    }
  ) => {
    updateDataAndPersist((prev) => {
      let existingCard: Card | null = null;
      let sourceLayerId: string | null = null;

      for (const l of prev.layers) {
        const found = l.cards.find((c) => c.id === cardId);
        if (found) {
          existingCard = found;
          sourceLayerId = l.id;
          break;
        }
      }

      if (!existingCard || !sourceLayerId) return prev;

      const modifiedCard: Card = {
        ...existingCard,
        title: updatedData.title,
        description: updatedData.description,
        completed: updatedData.completed
      };

      // If moving layers
      if (sourceLayerId !== targetLayerId) {
        return {
          layers: prev.layers.map((l) => {
            if (l.id === sourceLayerId) {
              return {
                ...l,
                active_id: l.active_id === cardId ? null : l.active_id,
                cards: l.cards.filter((c) => c.id !== cardId)
              };
            }
            if (l.id === targetLayerId) {
              const incomplete = l.cards.filter((c) => !c.completed);
              const completed = l.cards.filter((c) => c.completed);
              const newCards = modifiedCard.completed
                ? [...incomplete, ...completed, modifiedCard]
                : updatedData.isActive
                ? [modifiedCard, ...incomplete, ...completed]
                : [...incomplete, modifiedCard, ...completed];

              return {
                ...l,
                active_id: updatedData.isActive ? cardId : l.active_id,
                cards: newCards
              };
            }
            return l;
          })
        };
      }

      // Same layer update
      return {
        layers: prev.layers.map((l) => {
          if (l.id !== sourceLayerId) return l;

          const remaining = l.cards.filter((c) => c.id !== cardId);
          const incomplete = remaining.filter((c) => !c.completed);
          const completed = remaining.filter((c) => c.completed);

          let newCards: Card[];
          if (modifiedCard.completed) {
            newCards = [...incomplete, ...completed, modifiedCard];
          } else if (updatedData.isActive) {
            newCards = [modifiedCard, ...incomplete, ...completed];
          } else {
            newCards = [...incomplete, modifiedCard, ...completed];
          }

          return {
            ...l,
            active_id: updatedData.isActive
              ? cardId
              : l.active_id === cardId
              ? null
              : l.active_id,
            cards: newCards
          };
        })
      };
    });

    showToast(`Updated "${updatedData.title}"`);
  };

  const handleDeleteCard = (layerId: string, cardId: string) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((l) => {
        if (l.id !== layerId) return l;
        return {
          ...l,
          active_id: l.active_id === cardId ? null : l.active_id,
          cards: l.cards.filter((c) => c.id !== cardId)
        };
      })
    }));
    showToast("Deleted card");
  };

  const handleMoveCardLayer = (
    sourceLayerId: string,
    targetLayerId: string,
    cardId: string
  ) => {
    updateDataAndPersist((prev) => {
      const sourceLayer = prev.layers.find((l) => l.id === sourceLayerId);
      const cardToMove = sourceLayer?.cards.find((c) => c.id === cardId);
      if (!cardToMove) return prev;

      return {
        layers: prev.layers.map((l) => {
          if (l.id === sourceLayerId) {
            return {
              ...l,
              active_id: l.active_id === cardId ? null : l.active_id,
              cards: l.cards.filter((c) => c.id !== cardId)
            };
          }
          if (l.id === targetLayerId) {
            const incomplete = l.cards.filter((c) => !c.completed);
            const completed = l.cards.filter((c) => c.completed);
            const newCards = cardToMove.completed
              ? [...incomplete, ...completed, cardToMove]
              : [...incomplete, cardToMove, ...completed];

            return {
              ...l,
              cards: newCards
            };
          }
          return l;
        })
      };
    });
    showToast("Moved card to new layer");
  };

  // Extend Deadline
  const handleSaveDeadline = (cardId: string, newDeadline: string, reason?: string) => {
    const newEntry = {
      deadline: newDeadline,
      reason,
      created_on: new Date().toISOString()
    };

    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          return {
            ...card,
            deadline_history: [...(card.deadline_history || []), newEntry]
          };
        })
      }))
    }));

    showToast(`Deadline extended: ${newDeadline}`);
  };

  // Delete Deadline Trail Milestone
  const handleDeleteDeadlinePoint = (
    cardId: string,
    entryToDelete: DeadlineHistoryEntry
  ) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          const newHistory = (card.deadline_history || []).filter(
            (entry) =>
              !(
                entry.created_on === entryToDelete.created_on &&
                entry.deadline === entryToDelete.deadline
              )
          );
          return {
            ...card,
            deadline_history: newHistory
          };
        })
      }))
    }));
    showToast("Deadline milestone deleted");
  };

  // Subtasks checklist handlers directly tied to card.subtasks in PriorityMapData (SSOT)
  const handleAddSubtask = (cardId: string, textOrTexts: string | string[]) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          const current = card.subtasks ? [...card.subtasks] : [];
          const texts = Array.isArray(textOrTexts) ? textOrTexts : [textOrTexts];
          const newItems: DailySubtask[] = texts
            .map((t) => (typeof t === "string" ? t.trim() : ""))
            .filter(Boolean)
            .map((text, idx) => ({
              id: `subtask-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
              text,
              completed: false,
              createdAt: new Date().toISOString()
            }));
          return {
            ...card,
            subtasks: [...current, ...newItems]
          };
        })
      }))
    }));
  };

  const handleToggleSubtask = (cardId: string, subtaskId: string) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          const current = card.subtasks ? [...card.subtasks] : [];
          let targetTask: DailySubtask | undefined;
          let isNowCompleted = false;
          const updated = current.map((st) => {
            if (st.id === subtaskId) {
              isNowCompleted = !st.completed;
              targetTask = {
                ...st,
                completed: isNowCompleted,
                completedAt: isNowCompleted ? new Date().toISOString() : undefined
              };
              return targetTask;
            }
            return st;
          });
          const incomplete = updated.filter((st) => !st.completed);
          const completed = updated.filter((st) => st.completed);
          let finalCompleted = completed;
          let finalIncomplete = incomplete;
          if (isNowCompleted && targetTask) {
            finalCompleted = [targetTask, ...completed.filter((st) => st.id !== subtaskId)];
          } else if (!isNowCompleted && targetTask) {
            finalIncomplete = [...incomplete.filter((st) => st.id !== subtaskId), targetTask];
          }
          return {
            ...card,
            subtasks: [...finalIncomplete, ...finalCompleted]
          };
        })
      }))
    }));
  };

  const handleDeleteSubtask = (cardId: string, subtaskId: string) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          return {
            ...card,
            subtasks: (card.subtasks || []).filter((st) => st.id !== subtaskId)
          };
        })
      }))
    }));
  };

  const handleReorderSubtasks = (cardId: string, reorderedTasks: DailySubtask[]) => {
    updateDataAndPersist((prev) => ({
      layers: prev.layers.map((layer) => ({
        ...layer,
        cards: layer.cards.map((card) => {
          if (card.id !== cardId) return card;
          return {
            ...card,
            subtasks: reorderedTasks
          };
        })
      }))
    }));
  };

  // Drag and drop cards
  // Rule: moving a card to first position sets it as active
  const handleDragStartCard = (e: React.DragEvent, layerId: string, cardId: string) => {
    setDraggedCardInfo({ layerId, cardId });
    e.dataTransfer.setData("application/card-id", cardId);
    e.dataTransfer.setData("application/layer-id-source", layerId);
    e.dataTransfer.setData("text/plain", JSON.stringify({ layerId, cardId }));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOverCard = (e: React.DragEvent, _cardId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDropOnCard = (
    e: React.DragEvent | null,
    targetLayerId: string,
    targetCardId: string,
    position: "before" | "after" = "before",
    sourceInfo?: { layerId: string; cardId: string }
  ) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    // Resolve source card & layer info from sourceInfo, state or dataTransfer
    let srcLayerId = sourceInfo?.layerId || draggedCardInfo?.layerId;
    let srcCardId = sourceInfo?.cardId || draggedCardInfo?.cardId;

    if (!srcLayerId || !srcCardId) {
      if (e?.dataTransfer) {
        try {
          const jsonStr = e.dataTransfer.getData("text/plain");
          if (jsonStr) {
            const parsed = JSON.parse(jsonStr);
            srcLayerId = parsed.layerId;
            srcCardId = parsed.cardId;
          }
        } catch {
          // ignore
        }
        if (!srcLayerId || !srcCardId) {
          srcCardId = e.dataTransfer.getData("application/card-id") || undefined;
          srcLayerId = e.dataTransfer.getData("application/layer-id-source") || undefined;
        }
      }
    }

    if (!srcLayerId || !srcCardId) return;
    if (srcCardId === targetCardId) {
      setDraggedCardInfo(null);
      return;
    }

    updateDataAndPersist((prev) => {
      const srcLayer = prev.layers.find((l) => l.id === srcLayerId);
      const card = srcLayer?.cards.find((c) => c.id === srcCardId);
      if (!card) return prev;

      // Same layer reorder
      if (srcLayerId === targetLayerId) {
        return {
          layers: prev.layers.map((l) => {
            if (l.id !== targetLayerId) return l;

            const remaining = l.cards.filter((c) => c.id !== srcCardId);
            const targetIdx = remaining.findIndex((c) => c.id === targetCardId);
            if (targetIdx === -1) return l;

            const insertIdx = position === "after" ? targetIdx + 1 : targetIdx;

            const inserted = [...remaining];
            inserted.splice(insertIdx, 0, card);

            // Rule: moving a card to first position sets it as active
            let newActiveId = l.active_id;
            if (insertIdx === 0 && !card.completed) {
              newActiveId = card.id;
            } else if (l.active_id === card.id && insertIdx > 0) {
              // If active card moved away from first position, make first incomplete card active
              const firstIncomplete = inserted.find((c) => !c.completed);
              newActiveId = firstIncomplete ? firstIncomplete.id : null;
            }

            return { ...l, active_id: newActiveId, cards: inserted };
          })
        };
      }

      // Cross-layer transfer
      return {
        layers: prev.layers.map((l) => {
          if (l.id === srcLayerId) {
            const nextIncomplete = l.cards.filter((c) => c.id !== srcCardId && !c.completed);
            return {
              ...l,
              active_id: l.active_id === srcCardId ? (nextIncomplete[0]?.id || null) : l.active_id,
              cards: l.cards.filter((c) => c.id !== srcCardId)
            };
          }
          if (l.id === targetLayerId) {
            const targetIdx = l.cards.findIndex((c) => c.id === targetCardId);
            const insertIdx = targetIdx >= 0 ? (position === "after" ? targetIdx + 1 : targetIdx) : 0;
            const newCards = [...l.cards];
            newCards.splice(insertIdx, 0, card);

            let newActiveId = l.active_id;
            if (insertIdx === 0 && !card.completed) {
              newActiveId = card.id;
            } else if (!newActiveId && !card.completed) {
              newActiveId = card.id;
            }

            return { ...l, active_id: newActiveId, cards: newCards };
          }
          return l;
        })
      };
    });

    setDraggedCardInfo(null);
  };

  const handleDropOnLayer = (
    e: React.DragEvent | null,
    targetLayerId: string,
    sourceInfo?: { layerId: string; cardId: string }
  ) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    let srcLayerId = sourceInfo?.layerId || draggedCardInfo?.layerId;
    let srcCardId = sourceInfo?.cardId || draggedCardInfo?.cardId;

    if (!srcLayerId || !srcCardId) {
      if (e?.dataTransfer) {
        try {
          const jsonStr = e.dataTransfer.getData("text/plain");
          if (jsonStr) {
            const parsed = JSON.parse(jsonStr);
            srcLayerId = parsed.layerId;
            srcCardId = parsed.cardId;
          }
        } catch {
          // ignore
        }
        if (!srcLayerId || !srcCardId) {
          srcCardId = e.dataTransfer.getData("application/card-id") || undefined;
          srcLayerId = e.dataTransfer.getData("application/layer-id-source") || undefined;
        }
      }
    }

    if (!srcLayerId || !srcCardId) return;

    if (srcLayerId === targetLayerId) {
      // Same layer: move to end of incomplete cards
      updateDataAndPersist((prev) => ({
        layers: prev.layers.map((l) => {
          if (l.id !== targetLayerId) return l;
          const card = l.cards.find((c) => c.id === srcCardId);
          if (!card) return l;

          const remainingIncomplete = l.cards.filter((c) => c.id !== srcCardId && !c.completed);
          const remainingCompleted = l.cards.filter((c) => c.id !== srcCardId && c.completed);

          const newCards = card.completed
            ? [...remainingIncomplete, ...remainingCompleted, card]
            : [...remainingIncomplete, card, ...remainingCompleted];

          let newActiveId = l.active_id;
          if (l.active_id === srcCardId && remainingIncomplete.length > 0) {
            newActiveId = remainingIncomplete[0].id;
          }

          return { ...l, active_id: newActiveId, cards: newCards };
        })
      }));
    } else {
      // Cross-layer transfer
      handleMoveCardLayer(srcLayerId, targetLayerId, srcCardId);
    }

    setDraggedCardInfo(null);
  };

  // Reorder layers by Drag & Drop
  const handleReorderLayersByDrag = (sourceLayerId: string, targetLayerId: string) => {
    if (sourceLayerId === targetLayerId) return;

    updateDataAndPersist((prev) => {
      const srcIdx = prev.layers.findIndex((l) => l.id === sourceLayerId);
      const tgtIdx = prev.layers.findIndex((l) => l.id === targetLayerId);
      if (srcIdx === -1 || tgtIdx === -1) return prev;

      const newLayers = [...prev.layers];
      const [movedLayer] = newLayers.splice(srcIdx, 1);
      newLayers.splice(tgtIdx, 0, movedLayer);

      showToast(`Moved "${movedLayer.title}" layer`);
      return { layers: newLayers };
    });
  };

  // Layer CRUD Operations
  const handleSaveLayer = (
    id: string | null,
    title: string,
    color: string,
    timeCommitment?: string,
    timeCommitmentConfig?: TimeCommitmentConfig,
    connectionOption?: string | null
  ) => {
    updateDataAndPersist((prev) => {
      let targetGroupId: string | undefined = undefined;

      if (connectionOption && connectionOption !== "none") {
        if (connectionOption.startsWith("new_with_")) {
          targetGroupId = `group_${Date.now()}`;
          const otherLayerId = connectionOption.replace("new_with_", "");
          prev = {
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === otherLayerId ? { ...l, groupId: targetGroupId } : l
            )
          };
        } else {
          targetGroupId = connectionOption;
        }
      }

      if (id) {
        const oldLayer = prev.layers.find((l) => l.id === id);
        const oldGroupId = oldLayer?.groupId;

        let updatedLayers = prev.layers.map((l) => {
          if (l.id !== id) return l;
          return {
            ...l,
            title,
            color,
            time_commitment: timeCommitment,
            time_commitment_config: timeCommitmentConfig,
            groupId: targetGroupId
          };
        });

        // If old group now has only 1 layer remaining, clean up its groupId
        if (oldGroupId && oldGroupId !== targetGroupId) {
          const remainingInOld = updatedLayers.filter((l) => l.groupId === oldGroupId);
          if (remainingInOld.length <= 1) {
            updatedLayers = updatedLayers.map((l) =>
              l.groupId === oldGroupId ? { ...l, groupId: undefined } : l
            );
          }
        }

        return { layers: updatedLayers };
      } else {
        const newLayerId = `layer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const newLayer: Layer = {
          id: newLayerId,
          title,
          color,
          time_commitment: timeCommitment,
          time_commitment_config: timeCommitmentConfig,
          active_id: null,
          cards: [],
          groupId: targetGroupId
        };
        return {
          layers: [...prev.layers, newLayer]
        };
      }
    });

    showToast(id ? `Updated layer "${title}"` : `Created layer "${title}"`);
  };

  const handleDeleteLayer = (layerId: string) => {
    const layer = data.layers.find((l) => l.id === layerId);
    if (!confirm(`Are you sure you want to delete layer "${layer?.title}" and its cards?`)) {
      return;
    }
    updateDataAndPersist((prev) => {
      const filtered = prev.layers.filter((l) => l.id !== layerId);
      if (layer?.groupId) {
        const remaining = filtered.filter((l) => l.groupId === layer.groupId);
        if (remaining.length <= 1) {
          return {
            layers: filtered.map((l) =>
              l.groupId === layer.groupId ? { ...l, groupId: undefined } : l
            )
          };
        }
      }
      return { layers: filtered };
    });
    showToast("Deleted layer");
  };

  const handleReorderLayer = (layerId: string, direction: "up" | "down") => {
    updateDataAndPersist((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.layers.length) return prev;

      const newLayers = [...prev.layers];
      const [moved] = newLayers.splice(idx, 1);
      newLayers.splice(targetIdx, 0, moved);
      return { layers: newLayers };
    });
  };

  // Backup / Import / Reset
  const handleImportData = (imported: PriorityMapData) => {
    setData(imported);
    savePriorityMapData(imported);
    showToast("Data imported successfully");
  };

  const handleResetToDefault = () => {
    setData(INITIAL_PRIORITY_DATA);
    savePriorityMapData(INITIAL_PRIORITY_DATA);
    showToast("Reset to default priorities");
  };

  const currentTheme = getThemeConfig(masterConfig.themePreset);
  const windowShellStyle = resolveWindowShellStyle(
    masterConfig.themePreset,
    masterConfig.windowCustomStyle
  );

  const isFloatingTheme =
    masterConfig.themePreset === "floating" &&
    (masterConfig.windowCustomStyle?.bgOpacity ?? 0) === 0;

  return (
    <main
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      className="w-screen h-screen flex flex-col select-none group/widget relative bg-transparent overflow-hidden p-0"
    >
      {/* Frosted Acrylic Glass Window Shell - Straight edges without corner clipping */}
      <div
        style={windowShellStyle}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        className={`w-full h-full flex flex-col overflow-hidden relative ${
          masterConfig.windowCustomStyle ? "" : currentTheme.styles.windowShell
        }`}
      >
        {/* Borderless Title Bar & Controls: hidden in compact mode unless toggled */}
        {(viewMode === "expanded" || showTitleBar) && (
        <WidgetHeader
          title={masterConfig.widgetTitle || "Task Tracker"}
          viewMode={viewMode}
          onToggleViewMode={handleToggleViewMode}
          onOpenAddCard={() => {
            setAddCardTargetLayerId(data.layers[0]?.id);
            setIsAddCardOpen(true);
          }}
          onOpenAddLayer={() => setLayerModal({ isOpen: true, layer: null })}
          onOpenBackupModal={() => setIsSettingsOpen(true)}
          isAlwaysOnTop={isPinned}
          onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
          onCloseTitleBar={() => setShowTitleBar(false)}
          themePreset={masterConfig.themePreset}
        />
      )}

      {/* Primary Dynamic Content Area (Compact vs Expanded Horizontal Kanban) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
        className="flex-1 flex flex-col min-h-0 overflow-hidden relative z-20"
      >
        {viewMode === "compact" ? (
          <div className="w-full flex-1 min-h-0 flex flex-col max-w-md mx-auto pb-0 relative">
            {/* Settings icon in compact view: smoothly fades in/out on widget hover, aligned to the right */}
            {!showTitleBar && (
              <div
                data-no-drag
                className="absolute top-2 right-4 z-40 pointer-events-none opacity-0 transition-opacity duration-200 ease-in-out group-hover/widget:opacity-100 group-hover/widget:pointer-events-auto"
              >
                <button
                  id="compact-settings-btn"
                  type="button"
                  data-no-drag
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowTitleBar(true);
                  }}
                  className="group/btn w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900/95 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700/80 shadow-2xl backdrop-blur-md cursor-pointer select-none transition-all duration-150 hover:scale-110 active:scale-95"
                  title="Task Tracker Settings & Controls"
                  aria-label="Settings"
                >
                  <svg
                    className="w-4 h-4 text-indigo-400 transition-transform duration-500 group-hover/btn:rotate-90"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              </div>
            )}
            <CompactView
              layers={data.layers}
              stampConfig={masterConfig.stamp}
              masterConfig={masterConfig}
              completedTodayCardIds={completedTodayCardIds}
              themePreset={masterConfig.themePreset}
              cardTimersData={cardTimersData}
              onToggleCardTimer={handleToggleCardTimer}
              onToggleCompletedToday={handleToggleCompletedToday}
              onToggleComplete={handleToggleComplete}
              onSetActive={handleSetActive}
              onOpenEditModal={(layerId, card) =>
                setEditCardModal({ isOpen: true, card, layerId })
              }
              onOpenExtendModal={(card) => setExtendModal({ isOpen: true, card })}
              onDeleteCard={handleDeleteCard}
              onMoveCardLayer={handleMoveCardLayer}
              onOpenAddCard={(targetLayerId) => {
                setAddCardTargetLayerId(targetLayerId);
                setIsAddCardOpen(true);
              }}
              onToggleViewMode={handleToggleViewMode}
              onExpandLayerGroup={(groupId) => {
                setExpandedGroupId(groupId);
                setViewMode("expanded");
              }}
              onDeleteDeadlinePoint={handleDeleteDeadlinePoint}
              onOpenTimeLogsModal={handleOpenTimeLogsModal}
              onAddSubtask={handleAddSubtask}
              onToggleSubtask={handleToggleSubtask}
              onDeleteSubtask={handleDeleteSubtask}
              onReorderSubtasks={handleReorderSubtasks}
            />
          </div>
        ) : (
          <ExpandedView
            layers={data.layers}
            masterConfig={masterConfig}
            completedTodayCardIds={completedTodayCardIds}
            cardTimersData={cardTimersData}
            initialExpandedGroupId={expandedGroupId}
            onToggleCardTimer={handleToggleCardTimer}
            onOpenTimeLogsModal={handleOpenTimeLogsModal}
            onToggleCompletedToday={handleToggleCompletedToday}
            onToggleComplete={handleToggleComplete}
            onToggleHideLayer={handleToggleHideLayer}
            onSetActive={handleSetActive}
            onOpenEditModal={(layerId, card) =>
              setEditCardModal({ isOpen: true, card, layerId })
            }
            onOpenExtendModal={(card) => setExtendModal({ isOpen: true, card })}
            onDeleteCard={handleDeleteCard}
            onMoveCardLayer={handleMoveCardLayer}
            onOpenAddCard={(targetLayerId) => {
              setAddCardTargetLayerId(targetLayerId);
              setIsAddCardOpen(true);
            }}
            onOpenAddLayer={() => setLayerModal({ isOpen: true, layer: null })}
            onOpenEditLayer={(layer) => setLayerModal({ isOpen: true, layer })}
            onDeleteLayer={handleDeleteLayer}
            onReorderLayer={handleReorderLayer}
            onReorderLayersByDrag={handleReorderLayersByDrag}
            onDragStartCard={handleDragStartCard}
            onDragOverCard={handleDragOverCard}
            onDropOnCard={handleDropOnCard}
            onDropOnLayer={handleDropOnLayer}
            onDragEndCard={() => setDraggedCardInfo(null)}
            onDeleteDeadlinePoint={handleDeleteDeadlinePoint}
          />
        )}

        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-zinc-900/95 border border-zinc-700/80 shadow-2xl text-xs text-zinc-200 backdrop-blur-md flex items-center gap-2 animate-bounce">
            <span className="w-2 h-2 rounded-full bg-indigo-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
      </div>

      {/* Modal Dialogs */}
      <AddCardModal
        layers={data.layers}
        initialLayerId={addCardTargetLayerId}
        isOpen={isAddCardOpen}
        onClose={() => setIsAddCardOpen(false)}
        onAddCard={handleAddCard}
      />

      <EditCardModal
        card={editCardModal.card}
        currentLayerId={editCardModal.layerId}
        layers={data.layers}
        isOpen={editCardModal.isOpen}
        onClose={() => setEditCardModal({ isOpen: false, card: null, layerId: "" })}
        onSaveCard={handleSaveCard}
        onDeleteCard={handleDeleteCard}
      />

      <ExtendDeadlineModal
        card={extendModal.card}
        isOpen={extendModal.isOpen}
        onClose={() => setExtendModal({ isOpen: false, card: null })}
        onSaveDeadline={handleSaveDeadline}
      />

      <LayerModal
        layer={layerModal.layer}
        allLayers={data.layers}
        isOpen={layerModal.isOpen}
        onClose={() => setLayerModal({ isOpen: false, layer: null })}
        onSaveLayer={handleSaveLayer}
      />

      {timeLogsModal.card && timeLogsModal.layer && (
        <AdjustTimeLogsModal
          card={timeLogsModal.card}
          layer={timeLogsModal.layer}
          periodKey={getPeriodStorageKey(
            parseTimeCommitment(
              timeLogsModal.layer.time_commitment_config,
              timeLogsModal.layer.time_commitment
            ).period
          )}
          isOpen={timeLogsModal.isOpen}
          cardTimersData={cardTimersData}
          onClose={() => setTimeLogsModal({ isOpen: false, card: null, layer: null })}
          onSaveLogs={handleSaveTimeLogs}
        />
      )}

      {/* Master Settings & Customizer Modal */}
      <MasterSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={masterConfig}
        onSaveConfig={handleSaveMasterConfig}
        priorityData={data}
        onImportData={handleImportData}
        onResetData={handleResetToDefault}
      />

      {/* Minimized Floating Pill (for browser testing / graceful fallback) */}
      {isMinimized && (
        <div className="fixed bottom-4 right-4 z-50">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-zinc-900/95 border border-zinc-700/80 shadow-2xl text-xs text-zinc-200 backdrop-blur-md hover:bg-zinc-800 transition-all cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold">{masterConfig.widgetTitle || "Task Tracker"}</span>
            <span className="text-[10px] text-zinc-400 font-normal">— Click to restore</span>
          </button>
        </div>
      )}

      {/* Closed Overlay (for browser testing / graceful fallback) */}
      {isClosed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md select-none">
          <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl text-center space-y-3 max-w-xs">
            <div className="w-9 h-9 rounded-full bg-zinc-800 text-zinc-300 flex items-center justify-center mx-auto text-sm font-bold">
              ✕
            </div>
            <h3 className="text-sm font-bold text-zinc-100">{masterConfig.widgetTitle || "Task Tracker"} Closed</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Window has been closed. Click below to reopen the widget.
            </p>
            <button
              type="button"
              onClick={() => setIsClosed(false)}
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
            >
              Reopen Widget
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
