import type { Alert, Channel, Severity } from '../../scripts/lib/alerts.ts';
import { SEVERITY_ICON } from '../lib/icons.ts';
import { html, render, type Html } from './html.ts';

export const SEVERITY_LABEL: Record<Severity, string> = {
  OK: 'Open',
  ADVISORY: 'Advisory',
  PRECAUTION: 'Precaution',
  CLOSED: 'Closed',
};

const CHANNEL_LABEL: Record<Channel, string> = {
  WEBSITE: 'Posted on the website',
  HOMEPAGE: 'On the homepage banner',
  APP: 'Shown in the app',
  PUSH: 'Phone notification',
  EMAIL: 'Sent by email',
};

/**
 * Names the CSS class for a severity. The colours live in the stylesheet, because the
 * Content-Security-Policy forbids inline styles.
 *
 * @param severity The severity.
 * @returns A class such as `sev-closed`.
 */
export const severityClass = (severity: Severity) => `sev-${severity.toLowerCase()}`;

/**
 * Builds the link to a PSA's page.
 *
 * @param alert The PSA.
 * @param stage The stage the visitor is following, so the page opens on that stage's previous
 *   and next PSAs.
 * @returns Its path, such as `/alerts?id=TPTO-PSA-00000042&stage=4`.
 */
export const alertHref = (alert: Alert, stage: number) =>
  `/alerts?${new URLSearchParams({ id: alert.number, stage: String(stage) })}`;

/**
 * Names a PSA: its title, or its number when it has none.
 *
 * @param alert The PSA.
 * @returns The name to show.
 */
export const alertTitle = (alert: Alert) => alert.title || alert.number;

/**
 * Renders a severity's icon.
 *
 * @param severity The severity.
 * @returns The icon.
 */
export const icon = (severity: Severity) => html`<span class="status-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${SEVERITY_ICON[severity]}" /></svg></span>`;

/**
 * Renders a severity's small coloured label.
 *
 * @param alert The PSA.
 * @returns The label.
 */
export const severityTag = (alert: Alert) =>
  html`<span class="sev sev-small ${severityClass(alert.severity.value)}">${alert.severity.label}</span>`;

/**
 * Renders the channels a PSA went out on.
 *
 * @param channels The channels.
 * @returns The pills, or nothing.
 */
export const channelPills = (channels: Channel[]) =>
  channels.length > 0 &&
  html`<div class="channels"><ul>${channels.map(
    (channel) => html`<li class="channel channel-${channel.toLowerCase()}">${CHANNEL_LABEL[channel]}</li>`,
  )}</ul></div>`;

/** What every trail page says when the API can't be read. It never falls back to a colour. */
const FAILED = html`<div class="card load-failed" role="alert"><p>Trail conditions can't be loaded right now.</p><button class="button" type="button" data-retry>Try again</button></div>`;

/**
 * Fills part of a page from the API. The page is built with a placeholder in the shape of the
 * content, which stays until the data arrives and comes back on a retry. When the read fails
 * the page says so, with a button to try again.
 *
 * @param target The element to fill.
 * @param load Reads the data and gives the content.
 */
export async function fill(target: Element, load: () => Promise<Html>): Promise<void> {
  const placeholder = target.innerHTML;
  target.classList.remove('is-loaded');
  target.setAttribute('aria-busy', 'true');
  try {
    render(target, await load());
    target.classList.add('is-loaded');
  } catch (error) {
    console.error('Trail conditions could not be loaded', error);
    render(target, FAILED);
    target.querySelector('[data-retry]')!.addEventListener('click', () => {
      target.innerHTML = placeholder;
      void fill(target, load);
    });
  } finally {
    target.setAttribute('aria-busy', 'false');
  }
}
