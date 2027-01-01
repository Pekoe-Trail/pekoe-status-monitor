import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readHistory, readStages } from '../site/scripts/api.ts';

const psa = (n: number) => ({
  id: `id-${n}`,
  number: `TPTO-PSA-${String(n).padStart(8, '0')}`,
  severity: { value: 'OK', label: 'OK' },
  publishedAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
});
const answer = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('document', { querySelector: () => ({ content: 'https://api.test/v1/alerts/public' }) });
});
afterEach(() => vi.unstubAllGlobals());

describe('readHistory', () => {
  it('reads every page, once per PSA, newest first', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const number = Number(new URL(url).searchParams.get('pageNumber'));
      return answer({ data: { data: [psa(20 - number), psa(19 - number)], meta: { lastPage: 7 } } });
    });
    const alerts = await readHistory({ stage: '4' });
    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/v1/alerts/public/history?stage=4&perPage=50&pageNumber=1');
    expect(alerts.map(({ number }) => Number(number.slice(-2)))).toEqual([19, 18, 17, 16, 15, 14, 13, 12]);
  });

  it('throws when a page fails, rather than showing part of the history', async () => {
    fetchMock.mockResolvedValueOnce(answer({ data: { data: [], meta: { lastPage: 2 } } })).mockResolvedValueOnce(answer({}, false));
    await expect(readHistory()).rejects.toThrow('HTTP 500');
  });
});

describe('readStages', () => {
  it('throws when a stage is missing from the answer', async () => {
    const stages = [{ stage: { number: 1 }, status: { value: 'OK', label: 'OK' } }];
    fetchMock.mockResolvedValue(answer({ data: { stages } }));
    expect((await readStages(1)).get(1)).toBe('OK');
    await expect(readStages(2)).rejects.toThrow('Incomplete');
  });
});
