import type { Alert } from '../../scripts/lib/alerts.ts';
import { formatDateTime } from '../lib/format.ts';
import { readHistory } from './api.ts';
import { html } from './html.ts';
import { alertHref, alertTitle, channelPills, fill, icon, severityClass, severityTag } from './parts.ts';

const target = document.querySelector<HTMLElement>('[data-alert]')!;
const params = new URLSearchParams(window.location.search);
const id = params.get('id');

/**
 * Renders the link to the stage's PSA before or after this one.
 *
 * @param other The other PSA, or undefined at that end.
 * @param stage The stage.
 * @param next Whether it is the one after.
 * @returns The link, or a note that there is none.
 */
function neighbour(other: Alert | undefined, stage: number, next: boolean) {
  const css = next ? 'is-next' : 'is-prev';
  const label = next ? 'Next →' : '← Previous';
  if (!other) {
    return html`<div class="stage-nav-link ${css} is-none"><span class="stage-nav-dir">${label}</span><span class="stage-nav-none">This is the ${next ? 'latest' : 'first'} alert on Stage ${stage}.</span></div>`;
  }
  return html`<a class="stage-nav-link ${css}" href="${alertHref(other, stage)}" rel="${next ? 'next' : 'prev'}">
    <span class="stage-nav-dir">${label}</span>
    <span class="stage-nav-title">${severityTag(other)}${alertTitle(other)}</span>
    <span class="stage-nav-when">${other.number} · ${formatDateTime(new Date(other.publishedAt))}</span>
  </a>`;
}

/**
 * Renders a PSA as it stands on one of its stages.
 *
 * @param alert The PSA.
 * @param stage The stage, or undefined for a PSA without one.
 * @param onStage The stage's PSAs, newest first.
 * @returns The page's content.
 */
function alertPage(alert: Alert, stage: number | undefined, onStage: Alert[]) {
  const css = severityClass(alert.severity.value);
  const at = onStage.findIndex((other) => other.id === alert.id);
  const next = onStage[at - 1];
  const published = formatDateTime(new Date(alert.publishedAt));
  const stages = alert.stages.map(({ number }) => number).sort((a, b) => a - b);
  const links =
    alert.links.length > 0 &&
    html`<ul class="alert-links" aria-label="Links">${alert.links.map(
      (link) => html`<li><a href="${link.url}" rel="noopener noreferrer">${link.label ?? 'Learn more'} ↗</a></li>`,
    )}</ul>`;

  return html`<header class="board-card board-trail alert-head ${css}">
      ${stage !== undefined && html`<div class="alert-stage"><span class="alert-stage-label">Stage</span><span class="alert-stage-num">${String(stage).padStart(2, '0')}</span></div>`}
      <span class="board-label">${icon(alert.severity.value)}${alert.severity.label} · ${alert.number}</span>
      <h1 class="board-headline">${alertTitle(alert)}</h1>
      <p class="alert-head-meta">
        ${at === 0 && html`<span class="alert-state is-showing"><span class="story-live-dot" aria-hidden="true"></span>Showing now</span>`}
        ${next && html`<span class="alert-state">Replaced</span>`}
        <span>Published ${published}</span>
      </p>
    </header>
    ${
      stage !== undefined &&
      html`<section class="stage-nav" aria-label="Previous and next alerts">
        <h2 class="stage-nav-for">Stage ${stage} alerts</h2>
        <div class="stage-nav-pair">${neighbour(onStage[at + 1], stage, false)}${neighbour(next, stage, true)}</div>
      </section>`
    }
    <div class="alert-layout">
      <div class="alert-main">
        ${alert.impact && html`<section class="card alert-section"><h2>What's happening</h2><p>${alert.impact}</p>${links}</section>`}
        ${alert.action && html`<section class="card alert-section alert-action ${css}"><h2>${icon(alert.severity.value)}What to do</h2><p>${alert.action}</p></section>`}
        ${!alert.impact && links}
      </div>
      <aside class="card alert-details" aria-labelledby="details-title">
        <h2 id="details-title">Details</h2>
        <dl>
          ${stages.length > 0 && html`<div><dt>${stages.length === 1 ? 'Stage' : 'Stages'}</dt><dd><ul class="stage-chips">${stages.map((n) => html`<li><a href="/stages/${n}" title="Stage ${n}">${n}</a></li>`)}</ul></dd></div>`}
          <div><dt>Published</dt><dd>${published}</dd></div>
          ${next && html`<div><dt>Replaced on Stage ${stage}</dt><dd>${formatDateTime(new Date(next.publishedAt))}</dd></div>`}
          ${alert.channels.length > 0 && html`<div><dt>Sent via</dt><dd>${channelPills(alert.channels)}</dd></div>`}
        </dl>
      </aside>
    </div>
    <p class="small muted">Times are Sri Lanka time.</p>`;
}

if (!id) {
  window.location.replace('/');
} else {
  void fill(target, async () => {
    const [alert] = await readHistory({ number: id });
    if (!alert) {
      return html`<div class="card"><p class="empty">There is no alert ${id}.</p></div>`;
    }
    const numbers = alert.stages.map(({ number }) => number).sort((a, b) => a - b);
    const asked = Number(params.get('stage'));
    const stage = numbers.includes(asked) ? asked : numbers[0];
    document.title = `${alertTitle(alert)} · Pekoe Trail Status`;
    return alertPage(alert, stage, stage === undefined ? [] : await readHistory({ stage: String(stage) }));
  });
}
