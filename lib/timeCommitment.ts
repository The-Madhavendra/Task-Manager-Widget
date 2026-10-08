export type TimeCommitmentPeriod = "daily" | "weekly" | "monthly";

export interface TimeCommitmentConfig {
  period: TimeCommitmentPeriod;
  hours: number;
  minutes: number;
}

export interface ParsedTimeCommitment {
  period: TimeCommitmentPeriod;
  hours: number;
  minutes: number;
  totalTargetSeconds: number; // quota for the defined period in seconds
  dailyTargetSeconds: number; // alias to totalTargetSeconds for compatibility
  formattedTarget: string; // e.g. "3:00", "14:00"
  formattedPeriodTarget: string; // e.g. "3:00 / day", "14:00 / week", "30:00 / month"
  formattedDailyTarget: string; // alias to formattedTarget
}

/**
 * Formats seconds into H:MM (e.g. 90 mins -> "1:30", 180 mins -> "3:00", 840 mins -> "14:00")
 */
export function formatHoursMinutes(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}:${m < 10 ? "0" : ""}${m}`;
}

/**
 * Formats duration with explicit units (e.g. "2 hr", "45 min", "1 hr 30 min").
 */
export function formatTargetWithUnits(hours: number, minutes: number): string {
  const safeHours = Math.max(0, Math.floor(hours || 0));
  const safeMinutes = Math.max(0, Math.floor(minutes || 0));

  if (safeHours > 0 && safeMinutes > 0) {
    return `${safeHours} hr ${safeMinutes} min`;
  }
  if (safeHours > 0) {
    return `${safeHours} hr`;
  }
  if (safeMinutes > 0) {
    return `${safeMinutes} min`;
  }
  return "0 min";
}

/**
 * Returns the period key for persistence:
 * - daily: YYYY-MM-DD (resets at 00:00 every day)
 * - weekly: week_YYYY-MM-DD (resets on Monday at 00:00)
 * - monthly: month_YYYY-MM-01 (resets on 1st of every month)
 */
export function getPeriodStorageKey(period: TimeCommitmentPeriod = "daily", date: Date = new Date()): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  if (period === "daily") {
    return `${year}-${month}-${day}`;
  }

  if (period === "weekly") {
    // Week starts on Monday: 0 = Sun, 1 = Mon, ..., 6 = Sat
    const dayOfWeek = d.getDay();
    const diffToMon = d.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    const monday = new Date(d);
    monday.setDate(diffToMon);
    const mYear = monday.getFullYear();
    const mMonth = String(monday.getMonth() + 1).padStart(2, "0");
    const mDay = String(monday.getDate()).padStart(2, "0");
    return `week_${mYear}-${mMonth}-${mDay}`;
  }

  if (period === "monthly") {
    // Month starts on the 1st of each month
    return `month_${year}-${month}-01`;
  }

  return `${year}-${month}-${day}`;
}

/**
 * Parses a layer or card's time commitment config or legacy text string into a normalized structure.
 * Quotas are calculated directly as per the defined time period without dividing into daily slices.
 */
export function parseTimeCommitment(
  timeCommitmentConfig?: TimeCommitmentConfig,
  legacyString?: string
): ParsedTimeCommitment {
  let period: TimeCommitmentPeriod = "daily";
  let hours = 3;
  let minutes = 0;

  if (timeCommitmentConfig) {
    period = timeCommitmentConfig.period || "daily";
    hours = Math.max(0, Number(timeCommitmentConfig.hours) || 0);
    minutes = Math.max(0, Math.min(59, Number(timeCommitmentConfig.minutes) || 0));
  } else if (legacyString) {
    const str = legacyString.toLowerCase().trim();
    if (str.includes("week")) period = "weekly";
    else if (str.includes("month")) period = "monthly";
    else period = "daily";

    // Match e.g. "3:30", "3.5", "3-4 hrs", "45 min", "14 hrs", "2 hr 30 min"
    const colonMatch = str.match(/(\d+):(\d+)/);
    if (colonMatch) {
      hours = parseInt(colonMatch[1], 10) || 0;
      minutes = parseInt(colonMatch[2], 10) || 0;
    } else {
      const hrMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:hr|h\b|hours?)/);
      const minMatch = str.match(/(\d+)\s*(?:min|m\b)/);

      if (hrMatch && minMatch) {
        hours = parseInt(hrMatch[1], 10) || 0;
        minutes = parseInt(minMatch[1], 10) || 0;
      } else if (minMatch && !hrMatch) {
        hours = 0;
        minutes = parseInt(minMatch[1], 10) || 0;
      } else if (hrMatch) {
        const floatHr = parseFloat(hrMatch[1]) || 0;
        hours = Math.floor(floatHr);
        minutes = Math.round((floatHr - hours) * 60);
      }
    }
  }

  // Fallback default if 0 hours & 0 mins
  if (hours === 0 && minutes === 0) {
    hours = period === "weekly" ? 14 : period === "monthly" ? 30 : 3;
    minutes = 0;
  }

  const periodSeconds = hours * 3600 + minutes * 60;
  const formattedTarget = formatTargetWithUnits(hours, minutes);
  const periodLabel = period === "daily" ? "day" : period === "weekly" ? "week" : "month";
  const formattedPeriodTarget = `${formattedTarget} / ${periodLabel}`;

  return {
    period,
    hours,
    minutes,
    totalTargetSeconds: periodSeconds,
    dailyTargetSeconds: periodSeconds, // direct period quota
    formattedTarget,
    formattedPeriodTarget,
    formattedDailyTarget: formattedTarget
  };
}
