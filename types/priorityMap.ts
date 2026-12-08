export interface DeadlineHistoryEntry {
  deadline: string; // Format: YYYY-MM-DD
  reason?: string;
  created_on: string; // ISO-8601 string
}

export type TimeCommitmentPeriod = "daily" | "weekly" | "monthly";

export interface TimeCommitmentConfig {
  period: TimeCommitmentPeriod;
  hours: number;
  minutes: number;
}

export interface Card {
  id: string;
  title: string;
  description: string;
  time_commitment?: string; // e.g. "3-4 hrs", "30-60 min/day", "1 hr/week"
  time_commitment_config?: TimeCommitmentConfig;
  completed: boolean;
  completed_at?: string;
  created_at?: string;
  deadline_history: DeadlineHistoryEntry[];
  subtasks?: DailySubtask[];
}

export interface Layer {
  id: string;
  title: string;
  color: string; // Hex color code, e.g. "#ef4444"
  time_commitment?: string; // e.g. "3:00 hrs / day", "14:00 hrs / week"
  time_commitment_config?: TimeCommitmentConfig;
  active_id: string | null;
  cards: Card[];
  hidden?: boolean; // When true, hidden in compact view and faded in expanded view
  groupId?: string; // ID of the connected group this layer belongs to
}

export interface PriorityMapData {
  layers: Layer[];
}

export interface DailySubtask {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
  completedAt?: string;
  deletedAt?: string;
}

export interface DailySubtasksByLayer {
  [layerId: string]: DailySubtask[];
}

export interface PersistentSubtasksData {
  [layerId: string]: DailySubtask[];
}

export type DailySubtasksData = PersistentSubtasksData & {
  [dateOrLayer: string]: DailySubtasksByLayer | DailySubtask[];
};

export type ViewMode = 'compact' | 'expanded';
export type WidgetThemePreset = 'floating' | 'glass' | 'opaque';

export interface CompletedStampConfig {
  enabled?: boolean; // When false, completed stamp graphic is removed/hidden
  imageUrl: string;
  width: number; // in pixels
  height: number; // in pixels
  topOffset: number; // in pixels
  rightOffset: number; // in pixels
  rotation: number; // in degrees
  opacity: number; // 0.1 to 1.0
}

export interface WindowCustomStyle {
  bgColor: string; // Hex color code, e.g. "#0f172a"
  bgOpacity: number; // 0 to 100%
  blur: number; // 0 to 40 px
  borderColor: string; // Hex color code, e.g. "#ffffff"
  borderOpacity: number; // 0 to 100%
  borderWidth: number; // 0 to 4 px
  borderRadius: number; // 0 to 36 px
  hasBezel: boolean; // Glass specular bezel highlight & deep shadows
}

export interface MasterDimensionsConfig {
  compactWidth: number;
  compactHeight: number;
  expandedWidth: number;
  expandedHeight: number;
  cardMinWidth: number;
  cardMaxWidth: number;
  cardMinHeight: number;
  layerMinHeight: number;
  widgetTitle?: string;
  themePreset?: WidgetThemePreset;
  windowCustomStyle?: WindowCustomStyle;
  stamp: CompletedStampConfig;
}
