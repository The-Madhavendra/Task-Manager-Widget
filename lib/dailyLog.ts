export interface DailyLogEntry {
  date: string; // YYYY-MM-DD
  card_id: string;
  card_title: string;
  layer_id: string;
  layer_title: string;
  completed: boolean;
  completed_at: string; // ISO string or empty
}

export const DAILY_LOG_STORAGE_KEY = "task_manager_daily_log_csv_v1";
export const CSV_HEADER = "date,card_id,card_title,layer_id,layer_title,completed,completed_at";

/**
 * Returns local date as YYYY-MM-DD
 */
export function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Safely escape CSV value
 */
export function escapeCsvValue(val: string | boolean | undefined | null): string {
  if (val === undefined || val === null) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Basic robust CSV line parser handling quotes
 */
export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        result.push(current);
        current = "";
      } else {
        current += char;
      }
    }
  }
  result.push(current);
  return result;
}

/**
 * Parse CSV string to DailyLogEntry array
 */
export function parseDailyLogCsv(csv: string): DailyLogEntry[] {
  if (!csv || !csv.trim()) return [];
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [];

  const entries: DailyLogEntry[] = [];
  // Skip header line 0
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length >= 6) {
      entries.push({
        date: cols[0]?.trim() || "",
        card_id: cols[1]?.trim() || "",
        card_title: cols[2] || "",
        layer_id: cols[3]?.trim() || "",
        layer_title: cols[4] || "",
        completed: cols[5]?.trim().toLowerCase() === "true",
        completed_at: cols[6]?.trim() || ""
      });
    }
  }
  return entries;
}

/**
 * Convert DailyLogEntry array to CSV string
 */
export function formatDailyLogCsv(entries: DailyLogEntry[]): string {
  const rows = [CSV_HEADER];
  for (const e of entries) {
    rows.push(
      [
        escapeCsvValue(e.date),
        escapeCsvValue(e.card_id),
        escapeCsvValue(e.card_title),
        escapeCsvValue(e.layer_id),
        escapeCsvValue(e.layer_title),
        escapeCsvValue(e.completed),
        escapeCsvValue(e.completed_at)
      ].join(",")
    );
  }
  return rows.join("\n");
}

import { loadFromDisk, saveToDisk } from "./diskStorage";

/**
 * Load raw CSV from localStorage
 */
export function loadDailyLogCsv(): string {
  if (typeof window === "undefined") {
    return CSV_HEADER + "\n";
  }
  try {
    const raw = localStorage.getItem(DAILY_LOG_STORAGE_KEY);
    if (!raw || !raw.trim()) {
      return CSV_HEADER + "\n";
    }
    return raw;
  } catch (err) {
    console.warn("Could not load daily log CSV:", err);
    return CSV_HEADER + "\n";
  }
}

/**
 * Asynchronously loads daily log CSV from disk first, falling back to localStorage
 */
export async function loadDailyLogCsvAsync(): Promise<string> {
  try {
    const diskContent = await loadFromDisk("daily_log.csv");
    if (diskContent && diskContent.trim().length > 0) {
      saveDailyLogCsv(diskContent);
      return diskContent;
    }
  } catch (err) {
    console.warn("Failed to load daily log from disk:", err);
  }
  const local = loadDailyLogCsv();
  saveToDisk("daily_log.csv", local).catch(() => {});
  return local;
}

/**
 * Save raw CSV to localStorage and physical disk
 */
export function saveDailyLogCsv(csv: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DAILY_LOG_STORAGE_KEY, csv);
    saveToDisk("daily_log.csv", csv).catch(() => {});
  } catch (err) {
    console.error("Could not save daily log CSV:", err);
  }
}

/**
 * Synchronize daily log on startup:
 * Checks if entries exist for today (YYYY-MM-DD) for all active cards in layers.
 * If not, creates entries with completed=false.
 * Returns the set of card IDs marked completed for today.
 */
export function syncDailyLogOnStartup(
  layers: { id: string; title: string; cards: { id: string; title: string }[] }[]
): { csv: string; completedCardIdsForToday: string[] } {
  const rawCsv = loadDailyLogCsv();
  const entries = parseDailyLogCsv(rawCsv);
  const today = getLocalDateString();

  let modified = false;
  const completedIds: string[] = [];

  for (const layer of layers) {
    for (const card of layer.cards) {
      const existing = entries.find((e) => e.date === today && e.card_id === card.id);
      if (!existing) {
        entries.push({
          date: today,
          card_id: card.id,
          card_title: card.title,
          layer_id: layer.id,
          layer_title: layer.title,
          completed: false,
          completed_at: ""
        });
        modified = true;
      } else {
        if (existing.completed) {
          completedIds.push(card.id);
        }
      }
    }
  }

  const updatedCsv = formatDailyLogCsv(entries);
  if (modified || !rawCsv.includes(CSV_HEADER)) {
    saveDailyLogCsv(updatedCsv);
  }

  return {
    csv: updatedCsv,
    completedCardIdsForToday: completedIds
  };
}

/**
 * Manually mark or unmark a task as completed for today.
 * Updates the CSV entry for today and persists it.
 */
export function setCardDailyCompletion(
  cardId: string,
  layerId: string,
  cardTitle: string,
  layerTitle: string,
  completed: boolean
): { csv: string; completedCardIdsForToday: string[] } {
  const rawCsv = loadDailyLogCsv();
  const entries = parseDailyLogCsv(rawCsv);
  const today = getLocalDateString();

  const index = entries.findIndex((e) => e.date === today && e.card_id === cardId);
  const completedAt = completed ? new Date().toISOString() : "";

  if (index >= 0) {
    entries[index] = {
      ...entries[index],
      card_title: cardTitle,
      layer_title: layerTitle,
      completed,
      completed_at: completedAt
    };
  } else {
    entries.push({
      date: today,
      card_id: cardId,
      card_title: cardTitle,
      layer_id: layerId,
      layer_title: layerTitle,
      completed,
      completed_at: completedAt
    });
  }

  const updatedCsv = formatDailyLogCsv(entries);
  saveDailyLogCsv(updatedCsv);

  const completedIds = entries
    .filter((e) => e.date === today && e.completed)
    .map((e) => e.card_id);

  return {
    csv: updatedCsv,
    completedCardIdsForToday: completedIds
  };
}
