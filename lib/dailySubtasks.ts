import { DailySubtask, PersistentSubtasksData, DailySubtasksData } from "@/types/priorityMap";
import { loadFromDisk, saveToDisk } from "./diskStorage";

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
    saveToDisk("deleted_subtasks.json", JSON.stringify(list, null, 2)).catch(() => {});
  } catch (err) {
    console.warn("Failed to record deleted subtask:", err);
  }
}

/**
 * Load all subtasks from localStorage.
 * Automatically migrates legacy date-keyed maps `{ [date]: { [layerId]: subtasks } }`
 * into a single persistent map `{ [id]: subtasks }` so tasks persist daily.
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
 * Asynchronously loads subtasks from physical disk first, falling back to localStorage.
 */
export async function loadAllDailySubtasksAsync(): Promise<DailySubtasksData> {
  try {
    const diskContent = await loadFromDisk("daily_subtasks.json");
    if (diskContent) {
      const parsed = JSON.parse(diskContent) as DailySubtasksData;
      if (parsed && typeof parsed === "object") {
        saveAllDailySubtasks(parsed); // Sync to localStorage
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Failed to load daily subtasks from disk:", err);
  }
  const local = loadAllDailySubtasks();
  saveToDisk("daily_subtasks.json", JSON.stringify(local, null, 2)).catch(() => {});
  return local;
}

/**
 * Save all persistent subtasks to localStorage and physical disk
 */
export function saveAllDailySubtasks(data: DailySubtasksData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DAILY_SUBTASKS_STORAGE_KEY, JSON.stringify(data, null, 2));
    saveToDisk("daily_subtasks.json", JSON.stringify(data, null, 2)).catch(() => {});
  } catch (err) {
    console.error("Failed to save subtasks to storage:", err);
  }
}

/**
 * Get the persistent subtask list for a card (or fallback layer).
 * Compatible with (data, cardId, fallbackLayerId?) or legacy (data, date, layerId).
 * Returns uncompleted tasks followed by completed tasks.
 */
export function getDailySubtasks(
  data: DailySubtasksData,
  primaryId: string,
  secondaryId?: string
): DailySubtask[] {
  // Check primaryId (usually cardId)
  let directTasks = (data as any)[primaryId];
  // If not found and secondaryId provided (fallback layerId or date)
  if ((!directTasks || directTasks.length === 0) && secondaryId) {
    const fallbackTasks = (data as any)[secondaryId];
    if (Array.isArray(fallbackTasks) && fallbackTasks.length > 0) {
      directTasks = fallbackTasks;
    }
  }

  // Also check legacy date-nested structure
  if (!directTasks && secondaryId && (data as any)[primaryId]?.[secondaryId]) {
    directTasks = (data as any)[primaryId][secondaryId];
  }

  const tasks: DailySubtask[] = Array.isArray(directTasks) ? directTasks : [];
  const uncompleted = tasks.filter((t) => !t.completed);
  const completed = tasks.filter((t) => t.completed);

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
 * Add multiple persistent subtasks for a layer in bulk with creation timestamps
 */
export function addBulkDailySubtasks(
  prevData: DailySubtasksData,
  arg2: string,
  arg3: string | string[],
  arg4?: string | string[]
): { updatedData: DailySubtasksData; newSubtasks: DailySubtask[] } {
  // Support both (prev, layerId, texts) and (prev, date, layerId, texts)
  const layerId = arg4 !== undefined ? (arg3 as string) : arg2;
  const rawTexts = arg4 !== undefined ? arg4 : arg3;
  const textArray = Array.isArray(rawTexts) ? rawTexts : [rawTexts];

  const cleanTexts = textArray
    .map((t) => (typeof t === "string" ? t.trim() : ""))
    .filter((t) => t.length > 0);

  if (cleanTexts.length === 0) {
    return { updatedData: prevData, newSubtasks: [] };
  }

  const currentLayerTasks = Array.isArray((prevData as any)[layerId])
    ? [...(prevData as any)[layerId]]
    : [];

  const baseTime = Date.now();
  const newSubtasks: DailySubtask[] = cleanTexts.map((text, idx) => ({
    id: `subtask-${baseTime}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
    text,
    completed: false,
    createdAt: new Date(baseTime + idx * 10).toISOString()
  }));

  currentLayerTasks.push(...newSubtasks);

  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: currentLayerTasks
  };

  saveAllDailySubtasks(updatedData);
  return { updatedData, newSubtasks };
}

/**
 * Reorders persistent subtasks for a layer and commits to localStorage
 */
export function reorderDailySubtasks(
  prevData: DailySubtasksData,
  layerId: string,
  reorderedTasks: DailySubtask[]
): DailySubtasksData {
  const currentLayerTasks: DailySubtask[] = Array.isArray((prevData as any)[layerId])
    ? [...(prevData as any)[layerId]]
    : [];

  const taskMap = new Map<string, DailySubtask>();
  for (const t of currentLayerTasks) {
    taskMap.set(t.id, t);
  }

  const result: DailySubtask[] = [];
  for (const t of reorderedTasks) {
    const existing = taskMap.get(t.id);
    if (existing) {
      result.push(existing);
      taskMap.delete(t.id);
    }
  }

  // Any remaining tasks not explicitly in reorderedTasks are safely preserved at end
  for (const remaining of taskMap.values()) {
    result.push(remaining);
  }

  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: result
  };

  saveAllDailySubtasks(updatedData);
  return updatedData;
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
  let targetTask: DailySubtask | undefined;
  const updatedTasks = currentLayerTasks.map((t) => {
    if (t.id === subtaskId) {
      const nextCompleted = !t.completed;
      completed = nextCompleted;
      targetTask = {
        ...t,
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : undefined
      };
      return targetTask;
    }
    return t;
  });

  // Separate into incomplete vs completed
  const uncompleted = updatedTasks.filter((t) => !t.completed);
  const completedTasks = updatedTasks.filter((t) => t.completed);

  // If newly completed: place at the top of the completed section (most recently completed on top)
  // If newly uncompleted: place at the bottom of the incomplete section
  let finalCompleted = completedTasks;
  let finalUncompleted = uncompleted;

  if (completed && targetTask) {
    const otherCompleted = completedTasks.filter((t) => t.id !== subtaskId);
    finalCompleted = [targetTask, ...otherCompleted];
  } else if (!completed && targetTask) {
    const otherUncompleted = uncompleted.filter((t) => t.id !== subtaskId);
    finalUncompleted = [...otherUncompleted, targetTask];
  }

  const result = [...finalUncompleted, ...finalCompleted];

  const updatedData: DailySubtasksData = {
    ...prevData,
    [layerId]: result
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
