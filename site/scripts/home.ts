import { SEVERITIES, type Severity } from '../../scripts/lib/alerts.ts';
import { addDays, localDay } from '../../scripts/lib/time.ts';
import { YEAR_DAYS } from '../lib/year.ts';
import { readHistory, readStages } from './api.ts';
import { html } from './html.ts';
import { stageLanes } from './lanes.ts';
import { fill, icon, severityClass, SEVERITY_LABEL } from './parts.ts';

const TALLY_LABEL: Record<Severity, string> = { ...SEVERITY_LABEL, OK: 'Good' };

const board = document.querySelector<HTMLElement>('[data-trail-board]')!;
const timeline = document.querySelector<HTMLElement>('[data-trail-timeline]')!;
const count = Number(board.dataset.stages);

/**
 * Renders how many stages show each severity now, and which.
 *
 * @param stages Each stage's severity.
 * @returns The four tallies.
 */
const tallies = (stages: Map<number, Severity>) => html`<ul class="tallies" aria-label="Stages by status">${SEVERITIES.map(
  (severity) => {
    const numbers = [...stages].filter(([, value]) => value === severity).map(([number]) => number);
    const label = TALLY_LABEL[severity];
    return html`<li class="tally ${severityClass(severity)} ${numbers.length === 0 && 'is-empty'}">
      <div class="tally-top">${icon(severity)}<span class="tally-label">${label}</span></div>
      <p class="tally-count"><span class="tally-number">${numbers.length}</span> <span class="tally-of">of ${count} stages</span></p>
      <svg class="tally-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
        <rect class="tally-track" width="100" height="6" rx="3" />
        ${numbers.length > 0 && html`<rect class="tally-fill" width="${Math.max((numbers.length / count) * 100, 3)}" height="6" rx="3" />`}
      </svg>
      ${
        numbers.length > 0
          ? html`<ul class="tally-stages" aria-label="${label} stages">${numbers.map(
              (n) => html`<li><a href="/stages/${n}" title="Stage ${n}">${n}</a></li>`,
            )}</ul>`
          : html`<p class="tally-none">No stages right now</p>`
      }
    </li>`;
  },
)}</ul>`;

/**
 * Colours the stage cards, which the page already holds without a status.
 *
 * @param stages Each stage's severity.
 */
function colourCards(stages: Map<number, Severity>): void {
  for (const card of document.querySelectorAll<HTMLElement>('[data-stage-card]')) {
    const severity = stages.get(Number(card.dataset.stageCard));
    if (!severity) continue;
    const pill = card.querySelector('.stage-pill')!;
    card.classList.add(severityClass(severity));
    pill.classList.add(severityClass(severity));
    pill.querySelector('[data-stage-label]')!.textContent = SEVERITY_LABEL[severity];
    pill.removeAttribute('hidden');
  }
}

void fill(board, async () => {
  const stages = await readStages(count);
  colourCards(stages);
  return tallies(stages);
});

void fill(timeline, async () => {
  const alerts = await readHistory();
  const to = localDay(new Date());
  return html`<div class="card lanes-card">
    <p class="lanes-note">One row per stage, in its colour at the time. Each dot is an alert; select one to read it.</p>
    ${stageLanes(alerts, count, addDays(to, 1 - YEAR_DAYS), to)}
  </div>`;
});
