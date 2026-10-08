import { DailySubtask, DailySubtasksData } from "@/types/priorityMap";

export const DAILY_SUBTASKS_STORAGE_KEY = "task_manager_daily_subtasks_v1";

/**
 * Returns today's date formatted as YYYY-MM-DD using local time
 */
export function getTodayDateKey(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns yesterday's date formatted as YYYY-MM-DD
 */
export function getYesterdayDateKey(todayStr: string = getTodayDateKey()): string {
  const [y, m, d] = todayStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD date into a friendly string, e.g. "Thu, Oct 8"
 */
export function formatFriendlyDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
  } catch {
    return dateStr;
  }
}

/**
 * Load all daily subtasks from localStorage
 */
export function loadAllDailySubtasks(): DailySubtasksData {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DAILY_SUBTASKS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as DailySubtasksData;
  } catch (err) {
    console.warn("Failed to load daily subtasks from storage:", err);
    return {};
  }
}

/**
 * Save all daily subtasks to localStorage
 */
export function saveAllDailySubtasks(data: DailySubtasksData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DAILY_SUBTASKS_STORAGE_KEY, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Failed to save daily subtasks to storage:", err);
  }
}

/**
 * Get the subtask list for a specific date and layer
 */
export function getDailySubtasks(
  data: DailySubtasksData,
  date: string,
  layerId: string
): DailySubtask[] {
  const tasks = data[date]?.[layerId] || [];
  const uncompleted = tasks.filter((t) => !t.completed);
  const completed = tasks
    .filter((t) => t.completed)
    .sort((a, b) => {
      const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
      const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
      return timeB - timeA;
    });
  return [...uncompleted, ...completed];
}

/**
 * Add a new daily subtask for a layer on a given date
 */
export function addDailySubtask(
  prevData: DailySubtasksData,
  date: string,
  layerId: string,
  text: string
): { updatedData: DailySubtasksData; newSubtask: DailySubtask } {
  const newSubtask: DailySubtask = {
    id: `subtask-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    text: text.trim(),
    completed: false,
    createdAt: new Date().toISOString()
  };

  const updatedDateMap = { ...(prevData[date] || {}) };
  const currentLayerTasks = [...(updatedDateMap[layerId] || [])];
  currentLayerTasks.push(newSubtask);
  updatedDateMap[layerId] = currentLayerTasks;

  const updatedData: DailySubtasksData = {
    ...prevData,
    [date]: updatedDateMap
  };

  saveAllDailySubtasks(updatedData);
  return { updatedData, newSubtask };
}

/**
 * Toggle completion of a daily subtask
 */
export function toggleDailySubtask(
  prevData: DailySubtasksData,
  date: string,
  layerId: string,
  subtaskId: string
): { updatedData: DailySubtasksData; completed: boolean } {
  const updatedDateMap = { ...(prevData[date] || {}) };
  const currentLayerTasks = [...(updatedDateMap[layerId] || [])];

  let completed = false;
  const updatedTasks = currentLayerTasks.map((t) => {
    if (t.id === subtaskId) {
      const nextCompleted = !t.completed;
      completed = nextCompleted;
      return {
        ...t,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined
      };
    }
    return t;
  });

  updatedDateMap[layerId] = updatedTasks;
  const updatedData: DailySubtasksData = {
    ...prevData,
    [date]: updatedDateMap
  };

  saveAllDailySubtasks(updatedData);
  return { updatedData, completed };
}

/**
 * Delete a daily subtask
 */
export function deleteDailySubtask(
  prevData: DailySubtasksData,
  date: string,
  layerId: string,
  subtaskId: string
): DailySubtasksData {
  const updatedDateMap = { ...(prevData[date] || {}) };
  const currentLayerTasks = [...(updatedDateMap[layerId] || [])];

  updatedDateMap[layerId] = currentLayerTasks.filter((t) => t.id !== subtaskId);
  const updatedData: DailySubtasksData = {
    ...prevData,
    [date]: updatedDateMap
  };

  saveAllDailySubtasks(updatedData);
  return updatedData;
}

/**
 * Rollover incomplete subtasks from yesterday to today
 */
export function rolloverYesterdaySubtasks(
  prevData: DailySubtasksData,
  todayStr: string,
  layerId: string
): DailySubtasksData {
  const yesterdayStr = getYesterdayDateKey(todayStr);
  const yesterdayTasks = prevData[yesterdayStr]?.[layerId] || [];
  const uncompletedYesterday = yesterdayTasks.filter((t) => !t.completed);

  if (uncompletedYesterday.length === 0) return prevData;

  const updatedDateMap = { ...(prevData[todayStr] || {}) };
  const currentTodayTasks = [...(updatedDateMap[layerId] || [])];

  // Avoid duplicates if text matches
  const existingTexts = new Set(currentTodayTasks.map((t) => t.text.toLowerCase()));
  const tasksToCopy = uncompletedYesterday
    .filter((t) => !existingTexts.has(t.text.toLowerCase()))
    .map((t) => ({
      id: `subtask-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      text: t.text,
      completed: false,
      createdAt: new Date().toISOString()
    }));

  if (tasksToCopy.length === 0) return prevData;

  updatedDateMap[layerId] = [...currentTodayTasks, ...tasksToCopy];
  const updatedData: DailySubtasksData = {
    ...prevData,
    [todayStr]: updatedDateMap
  };

  saveAllDailySubtasks(updatedData);
  return updatedData;
}

/**
 * Move a completed subtask to the end (bottom) of the layer subtask list
 */
export function moveSubtaskToBottom(
  prevData: DailySubtasksData,
  date: string,
  layerId: string,
  subtaskId: string
): DailySubtasksData {
  const updatedDateMap = { ...(prevData[date] || {}) };
  const currentLayerTasks = [...(updatedDateMap[layerId] || [])];

  const targetIdx = currentLayerTasks.findIndex((t) => t.id === subtaskId);
  if (targetIdx === -1) return prevData;

  const [target] = currentLayerTasks.splice(targetIdx, 1);
  currentLayerTasks.push(target);

  updatedDateMap[layerId] = currentLayerTasks;
  const updatedData: DailySubtasksData = {
    ...prevData,
    [date]: updatedDateMap
  };

  saveAllDailySubtasks(updatedData);
  return updatedData;
}
