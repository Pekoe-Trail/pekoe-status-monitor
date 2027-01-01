import { describe, expect, it } from 'vitest';
import type { Alert, Severity } from '../scripts/lib/alerts.ts';
import { chartStart, days, duration, periods, stageDays } from '../site/lib/calendar.ts';

/**
 * Builds a PSA on one stage.
 *
 * @param number The register number.
 * @param severity Its severity.
 * @param publishedAt When it was published.
 * @returns The PSA.
 */
const psa = (number: string, severity: Severity, publishedAt: string) =>
  ({ id: number, number, severity: { value: severity, label: severity }, publishedAt }) as Alert;

const now = Date.parse('2026-09-22T12:00:00.000Z');
/** Newest first, as the API lists them. */
const alerts = [
  psa('5', 'ADVISORY', '2026-09-20T06:00:00.000Z'),
  psa('4', 'OK', '2026-09-15T06:00:00.000Z'),
  psa('3', 'CLOSED', '2026-09-13T06:00:00.000Z'),
  psa('2', 'CLOSED', '2026-09-12T06:00:00.000Z'),
  psa('1', 'PRECAUTION', '2026-09-10T20:00:00.000Z'),
];

describe('stageDays', () => {
  it('shows the last PSA published by the end of each day, Sri Lanka time, up to today', () => {
    const found = stageDays(alerts, days('2026-09-10', '2026-09-24'), now);
    expect(found.map(({ date, severity, number }) => `${date.slice(8)} ${severity} ${number}`)).toEqual([
      '11 PRECAUTION 1',
      '12 CLOSED 2',
      '13 CLOSED 3',
      '14 CLOSED 3',
      '15 OK 4',
      '16 OK 4',
      '17 OK 4',
      '18 OK 4',
      '19 OK 4',
      '20 ADVISORY 5',
      '21 ADVISORY 5',
      '22 ADVISORY 5',
    ]);
  });

  it('lets a milder PSA replace a more severe one the same day', () => {
    const same = [psa('2', 'ADVISORY', '2026-09-10T08:00:00.000Z'), psa('1', 'CLOSED', '2026-09-10T06:00:00.000Z')];
    expect(stageDays(same, ['2026-09-10'], now)[0].severity).toBe('ADVISORY');
  });

  it('keeps a colour from before the window', () => {
    expect(stageDays(alerts, ['2026-09-19'], now)[0]).toEqual({ date: '2026-09-19', severity: 'OK', number: '4' });
  });
});

describe('periods', () => {
  it('groups PSAs in a row with the same severity, and leaves the last one open', () => {
    expect(periods(alerts).map(({ severity, to, alerts: list }) => [severity, to === Infinity, list.map(({ number }) => number)])).toEqual([
      ['ADVISORY', true, ['5']],
      ['OK', false, ['4']],
      ['CLOSED', false, ['3', '2']],
      ['PRECAUTION', false, ['1']],
    ]);
    const closed = periods(alerts)[2];
    expect(new Date(closed.from).toISOString()).toBe('2026-09-12T06:00:00.000Z');
    expect(new Date(closed.to).toISOString()).toBe('2026-09-15T06:00:00.000Z');
  });

  it('is empty for a stage without a PSA', () => {
    expect(periods([])).toEqual([]);
  });
});

it('starts the chart a month before its earliest event, inside the window', () => {
  expect(chartStart([Date.parse('2026-09-10T00:00:00Z')], '2025-09-23')).toBe('2026-08-01');
  expect(chartStart([Date.parse('2020-01-01T00:00:00Z')], '2025-09-23')).toBe('2025-09-23');
  expect(chartStart([], '2025-09-23')).toBe('2025-09-23');
});

it('words how long something lasted', () => {
  expect(duration(0, 3_600_000)).toBe('1 hour');
  expect(duration(0, 86_400_000 * 12)).toBe('12 days');
});
