import { TIME_ZONE } from '../../scripts/lib/time.ts';

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const dateOnly = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Formats a date and time in Sri Lanka time.
 *
 * @param d The instant.
 * @returns Text such as "21 Sep 2026, 14:07".
 */
export const formatDateTime = (d: Date) => dateTime.format(d);
/**
 * Formats a date in Sri Lanka time.
 *
 * @param d A `YYYY-MM-DD` day or a Date.
 * @returns Text such as "21 Sep 2026".
 */
export const formatDate = (d: Date | string) =>
  dateOnly.format(typeof d === 'string' ? new Date(`${d}T12:00:00+05:30`) : d);
