import type { Alert } from '../../scripts/lib/alerts.ts';
import { addDays, localDay } from '../../scripts/lib/time.ts';
import { chartStart, days, dayStart, periods } from '../lib/calendar.ts';
import { formatDateTime } from '../lib/format.ts';
import { MONTHS } from '../lib/year.ts';
import { html } from './html.ts';
import { alertHref, alertTitle, severityClass } from './parts.ts';

export const W = 1160;
export const GUTTER = 72;
const PLOT_WIDTH = W - GUTTER - 10;
export const ROW = 26;
export const BAR = 8;
export const AXIS = 38;
const DAY = 86_400_000;
const NUDGE = 9;

/**
 * Draws every stage's colour over a window, a row per stage with a dot per PSA.
 *
 * @param alerts Every PSA, newest first, from before the window too: a stage keeps the colour
 *   it had when the window starts.
 * @param count How many stages the trail has.
 * @param from The first day of the window, as `YYYY-MM-DD`.
 * @param to The last day of the window, as `YYYY-MM-DD`.
 * @returns The chart.
 */
export function stageLanes(alerts: Alert[], count: number, from: string, to: string) {
  const end = Math.min(dayStart(addDays(to, 1)), Date.now());
  const windowStart = dayStart(from);
  const rows = Array.from({ length: count }, (_, i) => {
    const number = i + 1;
    const own = alerts.filter((alert) => alert.stages.some((stage) => stage.number === number));
    return {
      number,
      spans: periods(own).filter((span) => span.severity !== 'OK' && span.from < end && span.to > windowStart),
      dots: own.filter((alert) => {
        const at = Date.parse(alert.publishedAt);
        return at >= windowStart && at <= end;
      }),
    };
  });
  const first = chartStart(
    rows.flatMap((row) => [...row.spans.map((span) => span.from), ...row.dots.map((alert) => Date.parse(alert.publishedAt))]),
    from,
  );
  const start = dayStart(first);

  /**
   * Places an instant on the chart.
   *
   * @param t The instant, in milliseconds.
   * @returns Its x position, clamped to the window.
   */
  const x = (t: number) => GUTTER + ((Math.min(Math.max(t, start), end) - start) / (end - start)) * PLOT_WIDTH;

  /**
   * Picks which days get a date under the chart, as many as fit: every day, every other day,
   * each Monday, or the 1st and 15th of each month.
   *
   * @param day A day, as `YYYY-MM-DD`.
   * @returns True when the day gets a date.
   */
  function labelled(day: string): boolean {
    const perDay = PLOT_WIDTH / ((end - start) / DAY);
    const date = Number(day.slice(8, 10));
    if (perDay >= 26) return true;
    if (perDay >= 13) return date % 2 === 1;
    if (perDay * 7 >= 26) return new Date(`${day}T12:00:00+05:30`).getUTCDay() === 1;
    return date === 1 || date === 15;
  }

  /**
   * Spreads a stage's PSAs of the same day side by side, so each keeps its own dot.
   *
   * @param list The stage's PSAs, newest first.
   * @returns Each PSA with its x position.
   */
  function placed(list: Alert[]): { alert: Alert; cx: number }[] {
    const byDay = new Map<string, Alert[]>();
    for (const alert of [...list].reverse()) {
      const day = localDay(new Date(alert.publishedAt));
      byDay.set(day, [...(byDay.get(day) ?? []), alert]);
    }
    return [...byDay.values()].flatMap((group) => {
      const base = x(Date.parse(group[0].publishedAt));
      return group.map((alert, k) => ({ alert, cx: base + (k - (group.length - 1) / 2) * NUDGE }));
    });
  }

  const height = rows.length * ROW + AXIS;
  const plot = height - AXIS;
  const today = x(end);
  const shown = days(first, to);
  const months = shown.filter((day) => day.endsWith('-01'));
  const dates = shown.filter((day) => labelled(day) && today - x(dayStart(day)) > 48);
  const total = new Set(rows.flatMap((row) => row.dots)).size;

  return html`<div class="lanes-scroll">
    <svg class="lanes stage-lanes" viewBox="0 0 ${W} ${height}" role="group" aria-label="Each stage's status over time, with ${total} alerts as dots">
      ${dates.map((day) => {
        const at = x(dayStart(day));
        return html`<g class="lanes-date"><line x1="${at}" x2="${at}" y1="0" y2="${plot + 4}" /><text x="${at}" y="${plot + 15}">${Number(day.slice(8, 10))}</text></g>`;
      })}
      ${months.map((day) => {
        const at = x(dayStart(day));
        return html`<g class="lanes-month"><line x1="${at}" x2="${at}" y1="0" y2="${height - 12}" /><text x="${W - at < 30 ? at - 3 : at + 3}" y="${height - 2}" ${W - at < 30 && html`text-anchor="end"`}>${MONTHS[Number(day.slice(5, 7)) - 1]}</text></g>`;
      })}
      <g class="lanes-today"><line x1="${today}" x2="${today}" y1="0" y2="${plot + 4}" /><text x="${today}" y="${plot + 15}">Today</text></g>
      ${rows.map((row, i) => {
        const cy = i * ROW + ROW / 2;
        return html`<g class="stage-row">
          <a href="/stages/${row.number}"><text class="stage-row-label" x="0" y="${cy}">Stage ${row.number}</text></a>
          <rect class="lane-track" x="${GUTTER}" y="${cy - BAR / 2}" width="${W - GUTTER}" height="${BAR}" rx="${BAR / 2}" />
          ${row.spans.map(
            (span) =>
              html`<rect class="lane-seg ${severityClass(span.severity)}" x="${x(span.from)}" y="${cy - BAR / 2}" width="${Math.max(x(span.to) - x(span.from), 3)}" height="${BAR}" rx="${BAR / 2}" />`,
          )}
          ${placed(row.dots).map(({ alert, cx }) => {
            const label = `Stage ${row.number} · ${alert.number} · ${alert.severity.label} · ${alertTitle(alert)} · ${formatDateTime(new Date(alert.publishedAt))}`;
            return html`<a href="${alertHref(alert, row.number)}" aria-label="${label}"><title>${label}</title><circle class="lane-mark ${severityClass(alert.severity.value)}" cx="${cx}" cy="${cy}" r="4.5" /></a>`;
          })}
        </g>`;
      })}
    </svg>
  </div>`;
}
