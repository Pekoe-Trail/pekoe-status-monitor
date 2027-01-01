import type { Alert, Severity } from '../../scripts/lib/alerts.ts';
import { addDays, localDay } from '../../scripts/lib/time.ts';
import { days, dayStart, duration, periods, stageDays, type Period } from '../lib/calendar.ts';
import { formatDate, formatDateTime } from '../lib/format.ts';
import { YEAR_DAYS, yearWeeks, type YearCell } from '../lib/year.ts';
import { readHistory } from './api.ts';
import { html } from './html.ts';
import { alertHref, alertTitle, channelPills, fill, icon, severityClass, SEVERITY_LABEL, severityTag } from './parts.ts';

const HEADLINE: Record<Severity, string> = {
  OK: 'Open',
  ADVISORY: 'Open, with an advisory',
  PRECAUTION: 'Open with caution',
  CLOSED: 'Closed',
};

const board = document.querySelector<HTMLElement>('[data-stage-board]')!;
const history = document.querySelector<HTMLElement>('[data-stage-history]')!;
const stage = Number(board.dataset.stageBoard);
const name = `Stage ${stage}`;
const base = `/stages/${stage}`;
const today = localDay(new Date());
const asked = new URLSearchParams(window.location.search).get('year');
const year = asked && /^20\d\d$/.test(asked) && asked <= today.slice(0, 4) ? asked : null;

/**
 * Gives the element id of a PSA in the timeline, so the yearly map can link to it.
 *
 * @param number The PSA's number.
 * @returns The id, such as `tpto-psa-00000010`.
 */
const anchor = (number: string) => number.toLowerCase();

/**
 * Colours the stage's board and names its current PSA.
 *
 * @param current The last PSA published for the stage, or undefined when it has none.
 */
function showNow(current: Alert | undefined): void {
  const severity = current?.severity.value ?? 'OK';
  board.classList.remove('sev-unknown', 'is-loading');
  board.classList.add(severityClass(severity));
  board.querySelector('[data-stage-icon]')!.innerHTML = icon(severity).markup;
  board.querySelector('[data-stage-headline]')!.textContent = HEADLINE[severity];
  board.querySelector('[data-stage-detail]')!.innerHTML = (
    current ? html`<a href="${alertHref(current, stage)}">${alertTitle(current)}</a>` : html`No alerts yet`
  ).markup;
}

/**
 * Reads the stage's PSAs, showing on its board that they are loading or could not be read.
 *
 * @returns The stage's PSAs, newest first.
 */
async function readStage(): Promise<Alert[]> {
  const headline = board.querySelector('[data-stage-headline]')!;
  board.classList.add('is-loading');
  headline.textContent = 'Loading status';
  try {
    return await readHistory({ stage: String(stage) });
  } catch (error) {
    board.classList.remove('is-loading');
    headline.textContent = 'Status not loaded';
    throw error;
  }
}

/**
 * Draws the stage's colour on each day of the window.
 *
 * @param alerts The stage's PSAs, newest first.
 * @param from The first day, as `YYYY-MM-DD`.
 * @param to The last day, as `YYYY-MM-DD`.
 * @param published The PSAs in the window, which a day can link to.
 * @returns The map.
 */
function yearMap(alerts: Alert[], from: string, to: string, published: Alert[]) {
  const weeks = yearWeeks(stageDays(alerts, days(from, to)), from, to);
  const cells = weeks.flatMap((week) => week.days).filter((cell): cell is YearCell => cell !== null);
  const count = (severity: Severity | null) => cells.filter((cell) => cell.severity === severity).length;
  const linked = new Set(published.map((alert) => alert.number));
  const summary = [
    `${count('OK')} days open`,
    `${count('ADVISORY')} with an advisory`,
    `${count('PRECAUTION')} with a precaution`,
    `${count('CLOSED')} closed`,
    ...(count(null) > 0 ? [`${count(null)} with no records`] : []),
  ].join(', ');
  const affected = cells.length - count('OK') - count(null);

  return html`<div class="card year">
    <div class="year-scroll">
      <div class="year-map" role="img" aria-label="${name}, ${year ? `in ${year}` : 'the past year'}: ${summary}">
        <div class="year-months" aria-hidden="true">${weeks.map((week) => html`<span>${week.month}</span>`)}</div>
        <div class="year-days" aria-hidden="true"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>
        <div class="year-grid">${weeks.flatMap((week) =>
          week.days.map((cell) => {
            if (!cell) return html`<span class="pad"></span>`;
            const css = cell.severity ? severityClass(cell.severity) : 'sev-none';
            const tip = [formatDate(cell.day), cell.severity ? SEVERITY_LABEL[cell.severity] : 'No records', ...(cell.number ? [cell.number] : [])].join(' · ');
            return cell.number && linked.has(cell.number)
              ? html`<a class="${css}" href="#${anchor(cell.number)}" data-tip="${tip}" tabindex="-1"></a>`
              : html`<span class="${css}" data-tip="${tip}"></span>`;
          }),
        )}</div>
      </div>
    </div>
    <div class="year-foot">
      <span>${count(null) === cells.length ? 'No records yet' : affected > 0 ? `${affected} ${affected === 1 ? 'day' : 'days'} with an alert` : 'Open every day on record'}</span>
      <ul class="stages-legend" aria-hidden="true">
        ${Object.entries(SEVERITY_LABEL).map(([severity, label]) => html`<li><span class="swatch ${severityClass(severity as Severity)}"></span>${label}</li>`)}
        <li><span class="swatch sev-none"></span>No records</li>
      </ul>
    </div>
  </div>`;
}

/**
 * Renders a period the stage kept one severity, with the PSAs published in it.
 *
 * @param period The period, holding only the PSAs to list.
 * @param current The PSA the stage shows now.
 * @returns The card.
 */
function periodCard(period: Period, current: Alert | undefined) {
  const live = period.to === Infinity;
  const from = formatDate(new Date(period.from));
  return html`<article class="story ${severityClass(period.severity)} ${live && 'is-live'}">
    <header class="story-head">
      <div class="story-tags">
        ${live ? html`<span class="story-live"><span class="story-live-dot" aria-hidden="true"></span>Now</span>` : html`<span class="story-ended">Past</span>`}
        <span class="story-number">${live ? `Since ${from}` : `${from} – ${formatDate(new Date(period.to))}`} · ${duration(period.from, live ? Date.now() : period.to)}</span>
      </div>
      <h4 class="story-title">${SEVERITY_LABEL[period.severity]}</h4>
    </header>
    <ol class="story-rail">${period.alerts.map(
      (alert) => html`<li id="${anchor(alert.number)}" class="story-alert ${severityClass(alert.severity.value)} ${alert === current && 'is-showing'}">
        <div class="story-alert-meta"><time datetime="${alert.publishedAt}">${formatDateTime(new Date(alert.publishedAt))}</time><span>${alert.number}</span></div>
        <div class="story-alert-head">
          ${severityTag(alert)}
          <a class="story-alert-title" href="${alertHref(alert, stage)}">${alertTitle(alert)}</a>
          ${alert === current && html`<span class="story-showing"><span class="story-live-dot" aria-hidden="true"></span>Showing now</span>`}
          <span class="story-open" aria-hidden="true">Open alert →</span>
        </div>
        ${alert.impact && html`<p class="story-impact">${alert.impact}</p>`}
        ${alert.action && html`<p class="story-action">${alert.action}</p>`}
        ${channelPills(alert.channels)}
      </li>`,
    )}</ol>
  </article>`;
}

/**
 * Renders the links to each year the stage has PSAs in.
 *
 * @param alerts The stage's PSAs, newest first.
 * @returns The links, or nothing.
 */
function yearLinks(alerts: Alert[]) {
  const years = [...new Set(alerts.map((alert) => localDay(new Date(alert.publishedAt)).slice(0, 4)))];
  return (
    years.length > 0 &&
    html`<nav class="year-links" aria-label="Year">
      <a href="${base}" ${!year && html`aria-current="page"`}>Past year</a>
      ${years.map((value) => html`<a href="${base}?year=${value}" ${value === year && html`aria-current="page"`}>${value}</a>`)}
    </nav>`
  );
}

if (year) document.querySelector('[data-history-title]')!.textContent = year;

void fill(history, async () => {
  const alerts = await readStage();
  const from = year ? `${year}-01-01` : addDays(today, 1 - YEAR_DAYS);
  const to = year && `${year}-12-31` < today ? `${year}-12-31` : today;
  const inWindow = (alert: Alert) => {
    const at = Date.parse(alert.publishedAt);
    return at >= dayStart(from) && at < dayStart(addDays(to, 1));
  };
  const published = alerts.filter(inWindow);
  const cards = periods(alerts)
    .map((period) => ({ ...period, alerts: period.alerts.filter(inWindow) }))
    .filter((period) => period.alerts.length > 0);

  showNow(alerts[0]);
  return html`${yearLinks(alerts)}
    ${yearMap(alerts, from, to, published)}
    <h3 class="zone-sub">Timeline</h3>
    ${
      cards.length > 0
        ? html`<div class="story-stack">${cards.map((period) => periodCard(period, alerts[0]))}</div>`
        : html`<div class="card"><p class="empty">No alerts on this stage ${year ? `in ${year}` : 'in the past year'}.</p></div>`
    }
    <p class="small muted">Times are Sri Lanka time.</p>`;
});
