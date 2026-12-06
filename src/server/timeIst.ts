import type { DateRangePreset } from '../types/analytics';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Formats an epoch timestamp (ms) as YYYY-MM-DD in Asia/Kolkata (IST, UTC+05:30).
 */
export function toIstDateString(epochMs: number): string {
  const shifted = new Date(epochMs + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIstDateStartMs(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new RangeError('Invalid IST date format (expected YYYY-MM-DD)');
  }
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const utc = new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m || utc.getUTCDate() !== d) {
    throw new RangeError('Invalid IST calendar date');
  }
  return utc.getTime() - IST_OFFSET_MS;
}

export interface IstDateRange {
  startIst: string;
  endIst: string;
  startMs: number;
  endMs: number;
}

export function resolveIstDateRange(
  preset: DateRangePreset,
  customStart?: string | null,
  customEnd?: string | null,
  nowMs: number = Date.now(),
): IstDateRange {
  const todayIst = toIstDateString(nowMs);
  const todayStartMs = parseIstDateStartMs(todayIst);

  switch (preset) {
    case 'today':
      return {
        startIst: todayIst,
        endIst: todayIst,
        startMs: todayStartMs,
        endMs: todayStartMs + DAY_MS - 1,
      };
    case 'yesterday': {
      const yStart = todayStartMs - DAY_MS;
      const yIst = toIstDateString(yStart);
      return {
        startIst: yIst,
        endIst: yIst,
        startMs: yStart,
        endMs: todayStartMs - 1,
      };
    }
    case '7d': {
      const sMs = todayStartMs - 6 * DAY_MS;
      return {
        startIst: toIstDateString(sMs),
        endIst: todayIst,
        startMs: sMs,
        endMs: todayStartMs + DAY_MS - 1,
      };
    }
    case '30d': {
      const sMs = todayStartMs - 29 * DAY_MS;
      return {
        startIst: toIstDateString(sMs),
        endIst: todayIst,
        startMs: sMs,
        endMs: todayStartMs + DAY_MS - 1,
      };
    }
    case '90d': {
      const sMs = todayStartMs - 89 * DAY_MS;
      return {
        startIst: toIstDateString(sMs),
        endIst: todayIst,
        startMs: sMs,
        endMs: todayStartMs + DAY_MS - 1,
      };
    }
    case 'custom': {
      if (customStart && customEnd) {
        try {
          const sMs = parseIstDateStartMs(customStart);
          const eMs = parseIstDateStartMs(customEnd) + DAY_MS - 1;
          if (sMs <= eMs) {
            return {
              startIst: customStart,
              endIst: customEnd,
              startMs: sMs,
              endMs: eMs,
            };
          }
        } catch {
          // Fall back to 30d when custom dates are malformed or out of calendar range
        }
      }
      // Fall back to 30d if invalid custom range
      const sMs = todayStartMs - 29 * DAY_MS;
      return {
        startIst: toIstDateString(sMs),
        endIst: todayIst,
        startMs: sMs,
        endMs: todayStartMs + DAY_MS - 1,
      };
    }
    case 'all':
    default:
      return {
        startIst: '2025-01-01',
        endIst: todayIst,
        startMs: 0,
        endMs: todayStartMs + DAY_MS - 1,
      };
  }
}
