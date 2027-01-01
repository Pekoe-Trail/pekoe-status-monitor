import type { Severity } from '../../scripts/lib/alerts.ts';
import { days, type DayColour } from './calendar.ts';

/** Days in the rolling window the stage page opens on */
export const YEAR_DAYS = 365;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface YearCell {
  /** The Sri Lanka calendar date, as `YYYY-MM-DD` */
  day: string;
  /** The stage's colour at the end of the day; null before its first PSA */
  severity: Severity | null;
  /** The PSA that set the colour, such as `TPTO-PSA-00000042` */
  number: string | null;
}

export interface YearWeek {
  /** Seven days, Sunday first; null pads the first week before the window starts */
  days: (YearCell | null)[];
  /** The month's short name when a month starts in this week, for the label above it */
  month: string | null;
}

/**
 * Lays out a stretch of a stage's calendar as weeks of days, like a contribution graph.
 *
 * @param colours The stage's days that ended with a PSA on it. A day left out has no records.
 * @param from The first day to show, as `YYYY-MM-DD`.
 * @param to The last day to show, as `YYYY-MM-DD`.
 * @returns The weeks, oldest first, each Sunday to Saturday. The last week stops at `to`.
 */
export function yearWeeks(colours: DayColour[], from: string, to: string): YearWeek[] {
  const byDate = new Map(colours.map((colour) => [colour.date, colour]));
  const range = days(from, to);
  if (range.length === 0) return [];
  const cells: (YearCell | null)[] = [
    ...Array.from({ length: new Date(`${range[0]}T00:00:00Z`).getUTCDay() }, () => null),
    ...range.map((day) => {
      const found = byDate.get(day);
      return { day, severity: found?.severity ?? null, number: found?.number ?? null };
    }),
  ];
  const weeks: YearWeek[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const week = cells.slice(i, i + 7);
    const first = week.find((cell) => cell?.day.endsWith('-01'));
    weeks.push({ days: week, month: first ? MONTHS[Number(first.day.slice(5, 7)) - 1] : null });
  }
  return weeks;
}
