import { getTodayDateKey } from "./dailySubtasks";

export const CARD_TIMERS_STORAGE_KEY = "task_manager_card_timers_v1";

export interface CardTimerRecord {
  elapsedSeconds: number;
  isRunning: boolean;
  lastStartedAt?: number; // timestamp in ms
  quotaNotified?: boolean;
}

export interface DailyCardTimersData {
  [periodKey: string]: {
    [cardId: string]: CardTimerRecord;
  };
}

/**
 * Loads all card timers from localStorage
 */
export function loadCardTimers(): DailyCardTimersData {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CARD_TIMERS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as DailyCardTimersData;
  } catch (err) {
    console.warn("Failed to load card timers:", err);
    return {};
  }
}

/**
 * Saves all card timers to localStorage
 */
export function saveCardTimers(data: DailyCardTimersData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CARD_TIMERS_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error("Failed to save card timers:", err);
  }
}

/**
 * Gets the timer record for a specific card on a given periodKey, calculating live elapsed time if running
 */
export function getCardTimer(
  data: DailyCardTimersData,
  periodKey: string,
  cardId: string
): CardTimerRecord {
  const record = data[periodKey]?.[cardId];
  if (!record) {
    return {
      elapsedSeconds: 0,
      isRunning: false
    };
  }

  let liveElapsed = record.elapsedSeconds;
  if (record.isRunning && record.lastStartedAt) {
    const deltaSeconds = Math.max(0, Math.floor((Date.now() - record.lastStartedAt) / 1000));
    liveElapsed += deltaSeconds;
  }

  return {
    ...record,
    elapsedSeconds: liveElapsed
  };
}

/**
 * Starts the timer for a card in the given period, pausing any other actively running timers
 */
export function startCardTimer(
  prevData: DailyCardTimersData,
  periodKey: string,
  cardId: string
): DailyCardTimersData {
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(prevData || {}));
  const now = Date.now();

  // Pause any other running timers across all period keys
  for (const pk of Object.keys(updatedData)) {
    for (const cid of Object.keys(updatedData[pk])) {
      if ((pk !== periodKey || cid !== cardId) && updatedData[pk][cid]?.isRunning) {
        const other = updatedData[pk][cid];
        let addSec = 0;
        if (other.lastStartedAt) {
          addSec = Math.max(0, Math.floor((now - other.lastStartedAt) / 1000));
        }
        updatedData[pk][cid] = {
          ...other,
          elapsedSeconds: other.elapsedSeconds + addSec,
          isRunning: false,
          lastStartedAt: undefined
        };
      }
    }
  }

  if (!updatedData[periodKey]) {
    updatedData[periodKey] = {};
  }

  const current = updatedData[periodKey][cardId] || { elapsedSeconds: 0, isRunning: false };
  updatedData[periodKey][cardId] = {
    ...current,
    isRunning: true,
    lastStartedAt: now
  };

  saveCardTimers(updatedData);
  return updatedData;
}

/**
 * Pauses the timer for a card and commits accumulated elapsed seconds
 */
export function pauseCardTimer(
  prevData: DailyCardTimersData,
  periodKey: string,
  cardId: string
): DailyCardTimersData {
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(prevData || {}));
  const current = updatedData[periodKey]?.[cardId];
  if (!current || !current.isRunning) return prevData;

  const now = Date.now();
  let addSec = 0;
  if (current.lastStartedAt) {
    addSec = Math.max(0, Math.floor((now - current.lastStartedAt) / 1000));
  }

  updatedData[periodKey][cardId] = {
    ...current,
    elapsedSeconds: current.elapsedSeconds + addSec,
    isRunning: false,
    lastStartedAt: undefined
  };

  saveCardTimers(updatedData);
  return updatedData;
}

/**
 * Marks that a notification has already been triggered for reaching the quota in this period
 */
export function markQuotaNotified(
  prevData: DailyCardTimersData,
  periodKey: string,
  cardId: string
): DailyCardTimersData {
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(prevData || {}));
  const current = updatedData[periodKey]?.[cardId];
  if (!current) return prevData;

  updatedData[periodKey][cardId] = {
    ...current,
    quotaNotified: true
  };

  saveCardTimers(updatedData);
  return updatedData;
}

/**
 * Sends a native Windows/System Notification when the quota is reached
 */
export function sendQuotaReachedNotification(cardTitle: string, targetFormatted: string): void {
  if (typeof window === "undefined") return;

  try {
    if ("Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification("Target Quota Reached! 🎉", {
          body: `Great job! You reached your ${targetFormatted} goal for "${cardTitle}".`,
          icon: "/completed.png"
        });
      } else if (Notification.permission !== "denied") {
        Notification.requestPermission().then((perm) => {
          if (perm === "granted") {
            new Notification("Target Quota Reached! 🎉", {
              body: `Great job! You reached your ${targetFormatted} goal for "${cardTitle}".`,
              icon: "/completed.png"
            });
          }
        });
      }
    }
  } catch (err) {
    console.warn("Unable to trigger desktop notification:", err);
  }
}
