import { getTodayDateKey } from "./dailySubtasks";
import { loadFromDisk, saveToDisk } from "./diskStorage";

export const CARD_TIMERS_STORAGE_KEY = "task_manager_card_timers_v1";

export interface TimeLogEntry {
  id: string;
  startedAt: string; // ISO date string e.g. "2026-10-12T09:15:00.000Z"
  endedAt?: string;  // ISO date string e.g. "2026-10-12T10:00:00.000Z", undefined if currently active
  seconds: number;   // Duration in seconds (for completed intervals)
}

export interface CardTimerRecord {
  elapsedSeconds: number;
  isRunning: boolean;
  lastStartedAt?: number; // timestamp in ms
  quotaNotified?: boolean;
  logs?: TimeLogEntry[];  // Starting and stopping intervals for this card in this period
}

export interface DailyCardTimersData {
  [periodKey: string]: {
    [cardId: string]: CardTimerRecord;
  };
}

/**
 * Loads all card timers from localStorage.
 * Automatically pauses any stale running timers so offline hours during shutdown are never counted.
 */
export function loadCardTimers(): DailyCardTimersData {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CARD_TIMERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as DailyCardTimersData;

    let hasStale = false;
    for (const pk of Object.keys(parsed)) {
      for (const cid of Object.keys(parsed[pk])) {
        if (parsed[pk][cid]?.isRunning) {
          // Pause timer on boot so it never runs during shutdown
          const now = Date.now();
          const rec = parsed[pk][cid];
          const logs = Array.isArray(rec.logs) ? [...rec.logs] : [];
          rec.isRunning = false;
          rec.lastStartedAt = undefined;
          rec.logs = logs.map((l) => {
            if (!l.endedAt) {
              return {
                ...l,
                endedAt: new Date(now).toISOString()
              };
            }
            return l;
          });
          hasStale = true;
        }
      }
    }
    if (hasStale) {
      saveCardTimers(parsed);
    }

    return parsed;
  } catch (err) {
    console.warn("Failed to load card timers:", err);
    return {};
  }
}

/**
 * Asynchronously loads card timers from disk first, falling back to localStorage.
 */
export async function loadCardTimersAsync(): Promise<DailyCardTimersData> {
  try {
    const diskContent = await loadFromDisk("card_timers.json");
    if (diskContent) {
      const parsed = JSON.parse(diskContent) as DailyCardTimersData;
      if (parsed && typeof parsed === "object") {
        saveCardTimers(parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Failed to load card timers from disk:", err);
  }
  const local = loadCardTimers();
  saveToDisk("card_timers.json", JSON.stringify(local, null, 2)).catch(() => {});
  return local;
}

/**
 * Pauses all running timers immediately and commits their elapsed time up to this instant.
 * Called on application shutdown, beforeunload, or window close.
 */
export function pauseAllCardTimers(prevData?: DailyCardTimersData): DailyCardTimersData {
  const data = prevData || loadCardTimers();
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(data || {}));
  const now = Date.now();
  let changed = false;

  for (const pk of Object.keys(updatedData)) {
    for (const cid of Object.keys(updatedData[pk])) {
      const timer = updatedData[pk][cid];
      if (timer && timer.isRunning) {
        let addSec = 0;
        if (timer.lastStartedAt) {
          addSec = Math.max(0, Math.floor((now - timer.lastStartedAt) / 1000));
        }

        const logs = Array.isArray(timer.logs) ? [...timer.logs] : [];
        let closedOpenLog = false;
        const finalizedLogs = logs.map((l) => {
          if (!l.endedAt) {
            closedOpenLog = true;
            return {
              ...l,
              endedAt: new Date(now).toISOString(),
              seconds: addSec
            };
          }
          return l;
        });

        if (!closedOpenLog && timer.lastStartedAt) {
          finalizedLogs.push({
            id: `log-${now}-${Math.random().toString(36).substring(2, 6)}`,
            startedAt: new Date(timer.lastStartedAt).toISOString(),
            endedAt: new Date(now).toISOString(),
            seconds: addSec
          });
        }

        updatedData[pk][cid] = {
          ...timer,
          elapsedSeconds: timer.elapsedSeconds + addSec,
          isRunning: false,
          lastStartedAt: undefined,
          logs: finalizedLogs
        };
        changed = true;
      }
    }
  }

  if (changed) {
    saveCardTimers(updatedData);
  }
  return updatedData;
}

/**
 * Saves all card timers to localStorage and physical disk
 */
export function saveCardTimers(data: DailyCardTimersData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CARD_TIMERS_STORAGE_KEY, JSON.stringify(data));
    saveToDisk("card_timers.json", JSON.stringify(data, null, 2)).catch(() => {});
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
 * Starts the timer for a card in the given period, pausing any other actively running timers.
 * Automatically creates and tracks time log entries for starting and stopping.
 */
export function startCardTimer(
  prevData: DailyCardTimersData,
  periodKey: string,
  cardId: string
): DailyCardTimersData {
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(prevData || {}));
  const now = Date.now();

  // Pause any other running timers across all period keys and close their active session logs
  for (const pk of Object.keys(updatedData)) {
    for (const cid of Object.keys(updatedData[pk])) {
      if ((pk !== periodKey || cid !== cardId) && updatedData[pk][cid]?.isRunning) {
        const other = updatedData[pk][cid];
        let addSec = 0;
        if (other.lastStartedAt) {
          addSec = Math.max(0, Math.floor((now - other.lastStartedAt) / 1000));
        }

        const otherLogs = Array.isArray(other.logs) ? [...other.logs] : [];
        let closedOpenLog = false;
        const finalizedOtherLogs = otherLogs.map((l) => {
          if (!l.endedAt) {
            closedOpenLog = true;
            return {
              ...l,
              endedAt: new Date(now).toISOString(),
              seconds: addSec
            };
          }
          return l;
        });

        if (!closedOpenLog && other.lastStartedAt) {
          finalizedOtherLogs.push({
            id: `log-${now}-${Math.random().toString(36).substring(2, 6)}`,
            startedAt: new Date(other.lastStartedAt).toISOString(),
            endedAt: new Date(now).toISOString(),
            seconds: addSec
          });
        }

        updatedData[pk][cid] = {
          ...other,
          elapsedSeconds: other.elapsedSeconds + addSec,
          isRunning: false,
          lastStartedAt: undefined,
          logs: finalizedOtherLogs
        };
      }
    }
  }

  if (!updatedData[periodKey]) {
    updatedData[periodKey] = {};
  }

  const current = updatedData[periodKey][cardId] || { elapsedSeconds: 0, isRunning: false };
  const currentLogs: TimeLogEntry[] = Array.isArray(current.logs) ? [...current.logs] : [];

  // If there are legacy elapsed seconds with no logs, backfill an initial entry
  if (currentLogs.length === 0 && current.elapsedSeconds > 0) {
    currentLogs.push({
      id: `log-prev-${now}`,
      startedAt: new Date(now - current.elapsedSeconds * 1000).toISOString(),
      endedAt: new Date(now).toISOString(),
      seconds: current.elapsedSeconds
    });
  }

  // Create new active time log entry for this session
  currentLogs.push({
    id: `log-${now}-${Math.random().toString(36).substring(2, 6)}`,
    startedAt: new Date(now).toISOString(),
    endedAt: undefined,
    seconds: 0
  });

  updatedData[periodKey][cardId] = {
    ...current,
    isRunning: true,
    lastStartedAt: now,
    logs: currentLogs
  };

  saveCardTimers(updatedData);
  return updatedData;
}

/**
 * Pauses the timer for a card and commits accumulated elapsed seconds and finalized session log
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

  const currentLogs: TimeLogEntry[] = Array.isArray(current.logs) ? [...current.logs] : [];
  let closedOpenLog = false;
  const finalizedLogs = currentLogs.map((l) => {
    if (!l.endedAt) {
      closedOpenLog = true;
      return {
        ...l,
        endedAt: new Date(now).toISOString(),
        seconds: addSec
      };
    }
    return l;
  });

  if (!closedOpenLog && current.lastStartedAt) {
    finalizedLogs.push({
      id: `log-${now}-${Math.random().toString(36).substring(2, 6)}`,
      startedAt: new Date(current.lastStartedAt).toISOString(),
      endedAt: new Date(now).toISOString(),
      seconds: addSec
    });
  }

  updatedData[periodKey][cardId] = {
    ...current,
    elapsedSeconds: current.elapsedSeconds + addSec,
    isRunning: false,
    lastStartedAt: undefined,
    logs: finalizedLogs
  };

  saveCardTimers(updatedData);
  return updatedData;
}

/**
 * Returns all time logs for a card in the given period, including live active session if running
 */
export function getCardTimeLogs(
  data: DailyCardTimersData,
  periodKey: string,
  cardId: string
): TimeLogEntry[] {
  const record = data[periodKey]?.[cardId];
  if (!record) return [];

  const logs = Array.isArray(record.logs) ? [...record.logs] : [];

  // Fallback for cards with accumulated time before log tracking
  if (logs.length === 0 && record.elapsedSeconds > 0) {
    const now = Date.now();
    return [
      {
        id: `log-initial-${cardId}`,
        startedAt: new Date(now - record.elapsedSeconds * 1000).toISOString(),
        endedAt: record.isRunning ? undefined : new Date(now).toISOString(),
        seconds: record.elapsedSeconds
      }
    ];
  }

  // Ensure running session is represented as an open log
  if (record.isRunning && record.lastStartedAt && !logs.some((l) => !l.endedAt)) {
    const liveSec = Math.max(0, Math.floor((Date.now() - record.lastStartedAt) / 1000));
    logs.push({
      id: `log-active-${cardId}`,
      startedAt: new Date(record.lastStartedAt).toISOString(),
      endedAt: undefined,
      seconds: liveSec
    });
  }

  return logs;
}

/**
 * Saves user-adjusted time logs, recalculating total elapsed seconds and active session timestamps
 */
export function saveAdjustedTimeLogs(
  prevData: DailyCardTimersData,
  periodKey: string,
  cardId: string,
  newLogs: TimeLogEntry[]
): DailyCardTimersData {
  const updatedData: DailyCardTimersData = JSON.parse(JSON.stringify(prevData || {}));
  if (!updatedData[periodKey]) {
    updatedData[periodKey] = {};
  }
  const current = updatedData[periodKey][cardId] || { elapsedSeconds: 0, isRunning: false };

  let completedSeconds = 0;
  let activeLog: TimeLogEntry | undefined;

  for (const log of newLogs) {
    if (log.endedAt) {
      const startMs = new Date(log.startedAt).getTime();
      const endMs = new Date(log.endedAt).getTime();
      const sec = Math.max(0, Math.floor((endMs - startMs) / 1000));
      completedSeconds += sec;
    } else {
      activeLog = log;
    }
  }

  let isRunning = false;
  let lastStartedAt: number | undefined;

  if (activeLog) {
    isRunning = true;
    const startMs = new Date(activeLog.startedAt).getTime();
    lastStartedAt = startMs;
  }

  updatedData[periodKey][cardId] = {
    ...current,
    elapsedSeconds: Math.max(0, completedSeconds),
    isRunning,
    lastStartedAt,
    logs: newLogs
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
