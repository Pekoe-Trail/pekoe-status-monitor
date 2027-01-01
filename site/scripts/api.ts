import { parsePage, parseStages, type Alert, type Severity } from '../../scripts/lib/alerts.ts';

const TIMEOUT_MS = 15_000;
/** Pages read at once. The API allows 15 requests a second from one address. */
const AT_ONCE = 5;

/**
 * Finds the API's public alerts address, which the build writes into every trail page.
 *
 * @returns The address.
 */
const apiUrl = () => document.querySelector<HTMLMetaElement>('meta[name="alerts-api"]')!.content;

/**
 * Reads JSON from the public alerts API.
 *
 * @param path The path under the public alerts address, or an empty string for itself.
 * @param params The query parameters.
 * @returns The parsed body. Throws when the API can't be reached or refuses.
 */
async function read(path: string, params: Record<string, string>): Promise<unknown> {
  const url = `${apiUrl()}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Reads what the stages show now.
 *
 * @param count How many stages the trail has.
 * @returns Each stage's severity, by stage number. Throws when a stage is missing, so an
 *   incomplete answer is never shown as open.
 */
export async function readStages(count: number): Promise<Map<number, Severity>> {
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  const stages = parseStages(await read('', { stages: numbers.join(',') }));
  if (numbers.some((number) => !stages.has(number))) throw new Error('Incomplete answer');
  return stages;
}

/**
 * Reads the PSA history, every page of it. A PSA published between two reads moves the pages
 * along, so one that arrives twice is kept once.
 *
 * @param filter What to narrow it to: a stage, or one PSA by its ID.
 * @returns The PSAs, newest first.
 */
export async function readHistory(filter: { stage?: string; number?: string } = {}): Promise<Alert[]> {
  const load = async (pageNumber: number) =>
    parsePage(await read('/history', { ...filter, perPage: '50', pageNumber: String(pageNumber) }));
  const first = await load(1);
  const alerts = [...first.alerts];
  for (let next = 2; next <= first.lastPage; next += AT_ONCE) {
    const size = Math.min(AT_ONCE, first.lastPage - next + 1);
    const pages = await Promise.all(Array.from({ length: size }, (_, i) => load(next + i)));
    alerts.push(...pages.flatMap((page) => page.alerts));
  }
  return [...new Map(alerts.map((alert) => [alert.id, alert])).values()].sort(newestFirst);
}

/**
 * Orders PSAs the way the API decides which one is current: by time, then by number.
 *
 * @param a One PSA.
 * @param b The other.
 * @returns A negative number when `a` is newer.
 */
export const newestFirst = (a: Alert, b: Alert) =>
  Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.number.localeCompare(a.number);
