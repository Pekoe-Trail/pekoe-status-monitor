import type { Alert, Severity } from '../../scripts/lib/alerts.ts';
import { addDays, localDay } from '../../scripts/lib/time.ts';

/** A stage's colour at the end of one day */
export interface DayColour {
  /** The Sri Lanka calendar date, as `YYYY-MM-DD` */
  date: string;
  severity: Severity;
  /** The PSA the stage showed then, such as `TPTO-PSA-00000042` */
  number: string;
}

/** How long a stage kept one severity: one PSA, or several in a row with the same one */
export interface Period {
  severity: Severity;
  from: number;
  /** When a PSA with another severity replaced it; Infinity while it stands */
  to: number;
  /** The PSAs published in it, newest first */
  alerts: Alert[];
}

/**
 * The first instant of a Sri Lanka calendar day.
 *
 * @param day The date as `YYYY-MM-DD`.
 * @returns Milliseconds since the epoch.
 */
export const dayStart = (day: string) => Date.parse(`${day}T00:00:00+05:30`);

/**
 * Lists the days of a window.
 *
 * @param from The first day, as `YYYY-MM-DD`.
 * @param to The last day, as `YYYY-MM-DD`.
 * @returns Every day from `from` to `to`, oldest first; empty when `to` is before `from`.
 */
export function days(from: string, to: string): string[] {
  const list: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) list.push(day);
  return list;
}

/**
 * Splits a stage's PSAs into the periods it kept one severity. A stage shows the last PSA
 * published for it, whatever its severity, until the next one.
 *
 * @param alerts The stage's PSAs, newest first.
 * @returns The periods, newest first.
 */
export function periods(alerts: Alert[]): Period[] {
  const list: Period[] = [];
  let to = Infinity;
  for (const alert of alerts) {
    const at = Date.parse(alert.publishedAt);
    const newer = list.at(-1);
    if (newer?.severity === alert.severity.value) {
      newer.alerts.push(alert);
      newer.from = at;
    } else {
      list.push({ severity: alert.severity.value, from: at, to, alerts: [alert] });
    }
    to = at;
  }
  return list;
}

/**
 * Works out a stage's colour at the end of each day of a window: the severity of the last PSA
 * published by then. Today is read as of now.
 *
 * @param alerts The stage's PSAs, newest first.
 * @param window The days to work out, oldest first.
 * @param now The current instant, in milliseconds.
 * @returns The days that ended with a PSA on the stage, oldest first. A day still to come is
 *   left out.
 */
export function stageDays(alerts: Alert[], window: string[], now: number = Date.now()): DayColour[] {
  return window.flatMap((date) => {
    if (dayStart(date) > now) return [];
    const end = Math.min(dayStart(addDays(date, 1)) - 1, now);
    const shown = alerts.find((alert) => Date.parse(alert.publishedAt) <= end);
    return shown ? [{ date, severity: shown.severity.value, number: shown.number }] : [];
  });
}

/**
 * Picks a timeline's first day: the start of the month before its earliest event, so the chart
 * isn't mostly empty months, and never before the window's first day.
 *
 * @param times The instants on the chart, in milliseconds.
 * @param from The window's first day, as `YYYY-MM-DD`.
 * @returns The first day to draw, as `YYYY-MM-DD`.
 */
export function chartStart(times: number[], from: string): string {
  const earliest = Math.max(Math.min(...times), dayStart(from));
  if (!Number.isFinite(earliest)) return from;
  const [year, month] = localDay(new Date(earliest)).split('-').map(Number);
  const before = month === 1 ? `${year - 1}-12-01` : `${year}-${String(month - 1).padStart(2, '0')}-01`;
  return before > from ? before : from;
}

/**
 * Says how long something lasted, in whole days, or hours under a day.
 *
 * @param from When it started, in milliseconds.
 * @param to When it ended, in milliseconds.
 * @returns Text such as "12 days", "1 day" or "5 hours".
 */
export function duration(from: number, to: number): string {
  const hours = Math.max(0, Math.round((to - from) / 3_600_000));
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const count = Math.round(hours / 24);
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}
