import { Card, DeadlineHistoryEntry, MasterDimensionsConfig, PriorityMapData } from "@/types/priorityMap";
import { INITIAL_PRIORITY_DATA } from "./initialData";

const STORAGE_KEY = "task_manager_priority_map_data_v1";
const MASTER_CONFIG_KEY = "task_manager_master_config_v1";

export const DEFAULT_MASTER_CONFIG: MasterDimensionsConfig = {
  compactWidth: 440,
  compactHeight: 600,
  expandedWidth: 920,
  expandedHeight: 640,
  cardMinWidth: 260,
  cardMaxWidth: 340,
  cardMinHeight: 145,
  layerMinHeight: 140,
  widgetTitle: "Task Tracker",
  themePreset: "floating",
  windowCustomStyle: {
    bgColor: "#090d16",
    bgOpacity: 0,
    blur: 0,
    borderColor: "#ffffff",
    borderOpacity: 0,
    borderWidth: 0,
    borderRadius: 24,
    hasBezel: false
  },
  stamp: {
    imageUrl: "/completed.png",
    width: 64,
    height: 64,
    topOffset: 8,
    rightOffset: 8,
    rotation: -12,
    opacity: 0.95
  }
};

/**
 * Load master dimensions and stamp config from localStorage
 */
export function loadMasterConfig(): MasterDimensionsConfig {
  if (typeof window === "undefined") {
    return DEFAULT_MASTER_CONFIG;
  }
  try {
    const raw = localStorage.getItem(MASTER_CONFIG_KEY);
    if (!raw) return DEFAULT_MASTER_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      compactWidth: Number(parsed.compactWidth) || DEFAULT_MASTER_CONFIG.compactWidth,
      compactHeight: Number(parsed.compactHeight) || DEFAULT_MASTER_CONFIG.compactHeight,
      expandedWidth: Number(parsed.expandedWidth) || DEFAULT_MASTER_CONFIG.expandedWidth,
      expandedHeight: Number(parsed.expandedHeight) || DEFAULT_MASTER_CONFIG.expandedHeight,
      cardMinWidth: Number(parsed.cardMinWidth) || DEFAULT_MASTER_CONFIG.cardMinWidth,
      cardMaxWidth: Number(parsed.cardMaxWidth) || DEFAULT_MASTER_CONFIG.cardMaxWidth,
      cardMinHeight: Number(parsed.cardMinHeight) || DEFAULT_MASTER_CONFIG.cardMinHeight,
      layerMinHeight: Number(parsed.layerMinHeight) || DEFAULT_MASTER_CONFIG.layerMinHeight,
      widgetTitle: parsed.widgetTitle || DEFAULT_MASTER_CONFIG.widgetTitle || "Task Tracker",
      themePreset: parsed.themePreset || DEFAULT_MASTER_CONFIG.themePreset || "floating",
      windowCustomStyle: parsed.windowCustomStyle || DEFAULT_MASTER_CONFIG.windowCustomStyle,
      stamp: {
        imageUrl: parsed.stamp?.imageUrl || DEFAULT_MASTER_CONFIG.stamp.imageUrl,
        width: Number(parsed.stamp?.width) || DEFAULT_MASTER_CONFIG.stamp.width,
        height: Number(parsed.stamp?.height) || DEFAULT_MASTER_CONFIG.stamp.height,
        topOffset: Number(parsed.stamp?.topOffset) ?? DEFAULT_MASTER_CONFIG.stamp.topOffset,
        rightOffset: Number(parsed.stamp?.rightOffset) ?? DEFAULT_MASTER_CONFIG.stamp.rightOffset,
        rotation: Number(parsed.stamp?.rotation) ?? DEFAULT_MASTER_CONFIG.stamp.rotation,
        opacity: Number(parsed.stamp?.opacity) ?? DEFAULT_MASTER_CONFIG.stamp.opacity
      }
    };
  } catch (err) {
    console.warn("Could not load master config:", err);
    return DEFAULT_MASTER_CONFIG;
  }
}

/**
 * Save master dimensions and stamp config to localStorage
 */
export function saveMasterConfig(config: MasterDimensionsConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MASTER_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error("Could not save master config:", err);
  }
}

/**
 * Derives current deadline from a card's deadline_history array.
 * As defined in plan.md Section 12:
 * The most recent entry by `created_on` is the current deadline.
 * If history is empty, returns null.
 */
export function getCurrentDeadline(card: Card): DeadlineHistoryEntry | null {
  if (!card.deadline_history || card.deadline_history.length === 0) {
    return null;
  }
  // Sort descending by created_on to get the latest
  const sorted = [...card.deadline_history].sort(
    (a, b) => new Date(b.created_on).getTime() - new Date(a.created_on).getTime()
  );
  return sorted[0] || null;
}

/**
 * Returns deadline history sorted chronologically (oldest to newest)
 * for the visual deadline trail.
 */
export function getSortedDeadlineTrail(card: Card): DeadlineHistoryEntry[] {
  if (!card.deadline_history || card.deadline_history.length === 0) {
    return [];
  }
  return [...card.deadline_history].sort(
    (a, b) => new Date(a.created_on).getTime() - new Date(b.created_on).getTime()
  );
}

/**
 * Load priority map data from local storage, falling back to initial data.
 */
export function loadPriorityMapData(): PriorityMapData {
  if (typeof window === "undefined") {
    return INITIAL_PRIORITY_DATA;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return INITIAL_PRIORITY_DATA;
    }
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.layers)) {
      // Basic normalization
      return {
        layers: parsed.layers.map((layer: any, index: number) => {
          const initialLayer = INITIAL_PRIORITY_DATA.layers.find(
            (il) => il.id === layer.id
          );

          // Infer default based on initial data or layer position/ID if missing in storage
          const defaultPeriod =
            layer.id === "high_priority" || index === 0
              ? "daily"
              : layer.id === "dream_growth" || index === 1
              ? "weekly"
              : layer.id === "exploration" || index === 2
              ? "monthly"
              : "daily";

          const defaultHours =
            defaultPeriod === "daily" ? 3 : defaultPeriod === "weekly" ? 7 : 10;
          const defaultLabel = `${defaultHours} hr / ${
            defaultPeriod === "daily" ? "day" : defaultPeriod === "weekly" ? "week" : "month"
          }`;

          const resolvedConfig =
            layer.time_commitment_config ||
            initialLayer?.time_commitment_config || {
              period: defaultPeriod,
              hours: defaultHours,
              minutes: 0
            };

          const resolvedCommitment =
            layer.time_commitment ||
            initialLayer?.time_commitment ||
            defaultLabel;

          return {
            id: String(layer.id || `layer_${Date.now()}`),
            title: String(layer.title || "Untitled Layer"),
            color: String(layer.color || "#3b82f6"),
            time_commitment: resolvedCommitment,
            time_commitment_config: resolvedConfig,
            active_id: layer.active_id ?? null,
            cards: Array.isArray(layer.cards)
              ? layer.cards.map((c: any) => ({
                  id: String(c.id || `card_${Date.now()}`),
                  title: String(c.title || "Untitled Goal"),
                  description: String(c.description || ""),
                  completed: Boolean(c.completed),
                  deadline_history: Array.isArray(c.deadline_history)
                    ? c.deadline_history.map((d: any) => ({
                        deadline: String(d.deadline),
                        reason: d.reason ? String(d.reason) : undefined,
                        created_on: String(d.created_on || new Date().toISOString())
                      }))
                    : []
                }))
              : []
          };
        })
      };
    }
  } catch (err) {
    console.warn("Failed to load priority data from localStorage, using fallback:", err);
  }

  return INITIAL_PRIORITY_DATA;
}

/**
 * Persist priority map data to localStorage.
 */
export function savePriorityMapData(data: PriorityMapData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error("Failed to save priority data to localStorage:", err);
  }
}

/**
 * Export data as formatted JSON string.
 */
export function exportDataAsJson(data: PriorityMapData): string {
  return JSON.stringify(data, null, 2);
}

/**
 * Validate imported JSON data to ensure structural adherence to PriorityMapData.
 */
export function validateAndParseImport(jsonString: string): PriorityMapData | null {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.layers)) {
      return null;
    }

    const validatedLayers = parsed.layers.map((l: any, index: number) => {
      const initialLayer = INITIAL_PRIORITY_DATA.layers.find((il) => il.id === l.id);
      const defaultPeriod =
        l.id === "high_priority" || index === 0
          ? "daily"
          : l.id === "dream_growth" || index === 1
          ? "weekly"
          : l.id === "exploration" || index === 2
          ? "monthly"
          : "daily";
      const defaultHours =
        defaultPeriod === "daily" ? 3 : defaultPeriod === "weekly" ? 7 : 10;
      const defaultLabel = `${defaultHours} hr / ${
        defaultPeriod === "daily" ? "day" : defaultPeriod === "weekly" ? "week" : "month"
      }`;

      return {
        id: String(l.id || `layer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`),
        title: String(l.title || "Layer"),
        color: String(l.color || "#3b82f6"),
        time_commitment: l.time_commitment || initialLayer?.time_commitment || defaultLabel,
        time_commitment_config: l.time_commitment_config || initialLayer?.time_commitment_config || {
          period: defaultPeriod,
          hours: defaultHours,
          minutes: 0
        },
        active_id: l.active_id ?? null,
        cards: Array.isArray(l.cards)
          ? l.cards.map((c: any) => ({
              id: String(c.id || `card_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`),
              title: String(c.title || "Card"),
              description: String(c.description || ""),
              completed: Boolean(c.completed),
              deadline_history: Array.isArray(c.deadline_history)
                ? c.deadline_history.map((d: any) => ({
                    deadline: String(d.deadline),
                    reason: d.reason ? String(d.reason) : undefined,
                    created_on: String(d.created_on || new Date().toISOString())
                  }))
                : []
            }))
          : []
      };
    });

    return { layers: validatedLayers };
  } catch (err) {
    console.error("Failed to parse imported JSON:", err);
    return null;
  }
}
