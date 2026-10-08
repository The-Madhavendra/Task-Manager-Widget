import { DailySubtask, PersistentSubtasksData, DailySubtasksData } from "@/types/priorityMap";

export const DAILY_SUBTASKS_STORAGE_KEY = "task_manager_daily_subtasks_v1";
export const DELETED_SUBTASKS_STORAGE_KEY = "task_manager_deleted_subtasks_v1";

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
 * Formats an ISO date string into short readable format, e.g. "Oct 8"
 */
export function formatTaskDate(isoDateStr?: string): string {
  if (!isoDateStr) return "";
  try {
    const d = new Date(isoDateStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  } catch {
    return "";
  }
}

/**
 * Records deleted task to permanent audit log with deletedAt timestamp
 */
export function recordDeletedSubtask(task: DailySubtask): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(DELETED_SUBTASKS_STORAGE_KEY);
    const list: Array<DailySubtask & { deletedAt: string }> = raw ? JSON.parse(raw) : [];
    list.push({
      ...task,
      deletedAt: new Date().toISOString()
    });
    localStorage.setItem(DELETED_SUBTASKS_STORAGE_KEY, JSON.stringify(list, null, 2));
  } catch (err) {
    console.warn("Failed to record deleted subtask:", err);
  }
}

/**
 * Load all subtasks from localStorage.
 * Automatically migrates legacy date-keyed maps `{ [date]: { [layerId]: subtasks } }`
 * into a single persistent per-layer map `{ [layerId]: subtasks }` so tasks persist daily.
 */
export function loadAllDailySubtasks(): DailySubtasksData {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DAILY_SUBTASKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);

    // Detect if legacy date-keyed format
    const isLegacyDateFormat = Object.keys(parsed).some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
    if (isLegacyDateFormat) {
      const merged: PersistentSubtasksData = {};
      for (const dateKey of Object.keys(parsed)) {
        const layerMap = parsed[dateKey];
        if (layerMap && typeof layerMap === "object") {
          for (const layerId of Object.keys(layerMap)) {
            if (!merged[layerId]) merged[layerId] = [];
            const existingIds = new Set(merged[layerId].map((t) => t.id));
            const tasks = Array.isArray(layerMap[layerId]) ? layerMap[layerId] : [];
            for (const t of tasks) {
              if (!existingIds.has(t.id)) {
                merged[layerId].push({
                  ...t,
                  createdAt: t.createdAt || new Date().toISOString()
                });
                existingIds.add(t.id);
              }
            }
          }
        }
      }
      saveAllDailySubtasks(merged);
      return merged;
    }

    return parsed as DailySubtasksData;
  } catch (err) {
    console.warn("Failed to load subtasks from storage:", err);
    return {};
  }
}

/**
 * Save all persistent subtasks to localStorage
 */
export function saveAllDailySubtasks(data: DailySubtasksData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DAILY_SUBTASKS_STORAGE_KEY, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Failed to save subtasks to storage:", err);
  }
}

/**
 * Get the persistent subtask list for a layer.
 * Compatible with either (data, layerId) or (data, date, layerId).
 * Returns uncompleted tasks followed by completed tasks sorted by completion time.
 */
export function getDailySubtasks(
  data: DailySubtasksData,
  arg2: string,
  arg3?: string
): DailySubtask[] {
  // Support both (data, layerId) and (data, date, layerId)
  const layerId = arg3 ? arg3 : arg2;
  const directTasks = (data as any)[layerId];
  const legacyTasks = (data as any)[arg2]?.[layerId];
  const tasks: DailySubtask[] = Array.isArray(directTasks)
    ? directTasks
    : Array.isArray(legacyTasks)
    ? legacyTasks
    : [];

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
 * Add a new persistent subtask for a layer with creation timestamp
 */
export function addDailySubtask(
  prevData: DailySubtasksData,
  arg2: string,
  arg3: string,
  arg4?: string
): { updatedData: DailySubtasksData; newSubtask: DailySubtask } {
  // Support (prev, layerId, text) or (prev, date, layerId, text)
  const layerId = arg4 !== undefined ? arg3 : arg2;
  const text = arg4 !== undefined ? arg4 : arg3;

  const newSubtask: DailySubtask = {
    id: `subtask-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    text: text.trim(),
    completed: false,
    createdAt: new Date().toISOString()
  };

  const currentLayerTasks = Array.isArray((prevData as any)[layerId])
    ? [...(prevData as any)[layerId]]
    : [];

  currentLayerTasks.push(newSubtask);

  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: currentLayerTasks
  };

  saveAllDailySubtasks(updatedData);
  return { updatedData, newSubtask };
}

/**
 * Toggle completion of a persistent subtask with completion timestamp
 */
export function toggleDailySubtask(
  prevData: DailySubtasksData,
  arg2: string,
  arg3: string,
  arg4?: string
): { updatedData: DailySubtasksData; completed: boolean } {
  // Support (prev, layerId, subtaskId) or (prev, date, layerId, subtaskId)
  const layerId = arg4 !== undefined ? arg3 : arg2;
  const subtaskId = arg4 !== undefined ? arg4 : arg3;

  const currentLayerTasks: DailySubtask[] = Array.isArray((prevData as any)[layerId])
    ? [...(prevData as any)[layerId]]
    : [];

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

  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: updatedTasks
  };

  saveAllDailySubtasks(updatedData);
  return { updatedData, completed };
}

/**
 * Delete a persistent subtask, recording deletion timestamp in audit history
 */
export function deleteDailySubtask(
  prevData: DailySubtasksData,
  arg2: string,
  arg3: string,
  arg4?: string
): DailySubtasksData {
  // Support (prev, layerId, subtaskId) or (prev, date, layerId, subtaskId)
  const layerId = arg4 !== undefined ? arg3 : arg2;
  const subtaskId = arg4 !== undefined ? arg4 : arg3;

  const currentLayerTasks: DailySubtask[] = Array.isArray((prevData as any)[layerId])
    ? [...(prevData as any)[layerId]]
    : [];

  const targetTask = currentLayerTasks.find((t) => t.id === subtaskId);
  if (targetTask) {
    recordDeletedSubtask(targetTask);
  }

  const updatedTasks = currentLayerTasks.filter((t) => t.id !== subtaskId);
  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: updatedTasks
  };

  saveAllDailySubtasks(updatedData);
  return updatedData;
}

/**
 * Legacy compatibility stub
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
 * Legacy compatibility stub
 */
export function rolloverYesterdaySubtasks(
  prevData: DailySubtasksData,
  _todayStr: string,
  _layerId: string
): DailySubtasksData {
  return prevData;
}
