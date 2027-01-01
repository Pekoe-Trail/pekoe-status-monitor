import { z } from 'zod/mini';

export const SEVERITIES = ['OK', 'ADVISORY', 'PRECAUTION', 'CLOSED'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** The channels a PSA can go out on, in the SOP's order. */
export const CHANNELS = ['WEBSITE', 'HOMEPAGE', 'APP', 'PUSH', 'EMAIL'] as const;
export type Channel = (typeof CHANNELS)[number];

const severity = z.object({ value: z.enum(SEVERITIES), label: z.string() });
const text = z.nullish(z.string());

/**
 * One PSA. Older ones also carry a category and an incident, which are left out, so both
 * shapes read the same.
 */
const alert = z.object({
  id: z.string(),
  number: z.string(),
  severity,
  title: text,
  impact: text,
  action: text,
  links: z._default(z.array(z.object({ url: z.string(), label: text })), []),
  stages: z._default(z.array(z.object({ number: z.number() })), []),
  publishedAt: z.iso.datetime({ offset: true }),
  /** A channel this site doesn't know is dropped, not a reason to skip the PSA. */
  channels: z.pipe(
    z._default(z.array(z.string()), []),
    z.transform((list) => CHANNELS.filter((channel) => list.includes(channel))),
  ),
});

export type Alert = z.infer<typeof alert>;

const page = z.object({
  data: z.object({
    data: z.array(z.unknown()),
    meta: z.object({ lastPage: z.number() }),
  }),
});

const status = z.object({
  data: z.object({
    stages: z.array(z.object({ stage: z.object({ number: z.number() }), status: severity })),
  }),
});

/**
 * Validates one page of the API's PSA history. Only the fields the site shows are kept, and
 * only `https://` links, so a bad link can't become a script URL. A PSA that doesn't match the
 * expected shape is skipped rather than failing the page.
 *
 * @param body The parsed JSON response, shaped `{ data: { data: [...], meta: { lastPage } } }`.
 * @returns The valid PSAs on the page, and how many pages there are.
 */
export function parsePage(body: unknown): { alerts: Alert[]; lastPage: number } {
  const { data } = page.parse(body);
  const alerts = data.data.flatMap((item) => {
    const parsed = alert.safeParse(item);
    if (!parsed.success) return [];
    const links = parsed.data.links.filter((link) => link.url.startsWith('https://'));
    return [{ ...parsed.data, links }];
  });
  return { alerts, lastPage: data.meta.lastPage };
}

/**
 * Validates the API's answer for several stages.
 *
 * @param body The parsed JSON response, shaped `{ data: { stages: [...] } }`.
 * @returns Each stage's severity now, by stage number.
 */
export function parseStages(body: unknown): Map<number, Severity> {
  const { data } = status.parse(body);
  return new Map(data.stages.map(({ stage, status: now }) => [stage.number, now.value]));
}
