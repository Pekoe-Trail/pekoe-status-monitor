import { describe, expect, it } from 'vitest';
import { parsePage, parseStages } from '../scripts/lib/alerts.ts';

const psa = {
  id: 'a',
  number: 'TPTO-PSA-00000042',
  severity: { value: 'PRECAUTION', label: 'Precaution', hex: '#FB862B' },
  title: 'Bridge damage near km 3.',
  impact: 'Adds 30 minutes.',
  action: 'Use the detour.',
  links: [{ url: 'https://example.com/a', label: 'Map' }],
  stages: [{ id: 's', number: 5 }],
  publishedAt: '2026-12-01T06:00:00.000Z',
  channels: ['WEBSITE', 'PUSH'],
};
const page = (data: unknown[], lastPage = 1) => ({ data: { data, meta: { lastPage, next: null } } });

describe('parsePage', () => {
  it('reads a PSA in the new shape and in the old one, with its category and incident, alike', () => {
    const old = { ...psa, category: { label: 'Weather' }, incident: { id: 'i', number: 'n', description: 'd', status: 'OPEN' }, reviewAt: null };
    const read = parsePage(page([psa, old], 3));
    expect(read.lastPage).toBe(3);
    expect(read.alerts[0]).toEqual({ ...psa, severity: { value: 'PRECAUTION', label: 'Precaution' }, stages: [{ number: 5 }] });
    expect(read.alerts[1]).toEqual(read.alerts[0]);
  });

  it('skips a PSA it cannot read, and drops a channel it does not know', () => {
    const { alerts } = parsePage(page([{ ...psa, severity: { value: 'PURPLE', label: '' } }, { ...psa, channels: ['FAX', 'APP'] }]));
    expect(alerts.map((alert) => alert.channels)).toEqual([['APP']]);
  });

  it('drops links that are not https', () => {
    const links = ['javascript:alert(1)', 'http://example.com', 'https://example.com'].map((url) => ({ url, label: 'x' }));
    expect(parsePage(page([{ ...psa, links }])).alerts[0].links.map(({ url }) => url)).toEqual(['https://example.com']);
  });

  it('throws on an answer that is not a history page', () => {
    expect(() => parsePage({ message: 'nope' })).toThrow();
  });
});

describe('parseStages', () => {
  it("reads each stage's severity", () => {
    const stages = [
      { stage: { number: 1 }, status: { value: 'OK', label: 'OK' } },
      { stage: { number: 2 }, status: { value: 'CLOSED', label: 'Closed' } },
    ];
    expect([...parseStages({ data: { stages } })]).toEqual([[1, 'OK'], [2, 'CLOSED']]);
  });

  it('throws on a severity it does not know rather than calling the stage open', () => {
    expect(() => parseStages({ data: { stages: [{ stage: { number: 1 }, status: { value: 'PURPLE', label: '' } }] } })).toThrow();
  });
});
