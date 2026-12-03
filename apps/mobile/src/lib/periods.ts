import { addDays, daysBetween, parseISO, toISO } from './format';
import type { EarningsGrouping } from './types';

// The Earnings tab looks at one period at a time, optionally against a second one (D22).
// A period is a kitchen-day range plus how to bar it: by day for a month, by month for a year.
export type PeriodMode = 'month' | 'year' | 'custom';

export interface Period {
  from: string;
  to: string;
  by: EarningsGrouping;
}

// Ranges longer than about two months are barred by month; 60+ day bars are unreadable on a phone.
const MAX_DAILY_DAYS = 62;
// Same limit as the API (MAX_RANGE_DAYS).
export const MAX_RANGE_DAYS = 3 * 366;

export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

export function addMonths(iso: string, months: number): string {
  const d = parseISO(monthStart(iso));
  d.setMonth(d.getMonth() + months);
  return toISO(d);
}

export function monthPeriod(anyDayInMonth: string): Period {
  const from = monthStart(anyDayInMonth);
  return { from, to: addDays(addMonths(from, 1), -1), by: 'day' };
}

export const yearPeriod = (year: number): Period => ({ from: `${year}-01-01`, to: `${year}-12-31`, by: 'month' });

export const customPeriod = (from: string, to: string): Period => ({
  from,
  to,
  by: daysBetween(from, to) + 1 > MAX_DAILY_DAYS ? 'month' : 'day',
});

// What "Compare" starts with: the month or year before, or the same number of days just before a custom range.
export function previousPeriod(period: Period, mode: PeriodMode): Period {
  if (mode === 'month') return monthPeriod(addMonths(period.from, -1));
  if (mode === 'year') return yearPeriod(Number(period.from.slice(0, 4)) - 1);
  const length = daysBetween(period.from, period.to) + 1;
  return customPeriod(addDays(period.from, -length), addDays(period.from, -1));
}

// Moves a period one step back or forward: a month, a year, or its own length for a custom range.
export function shiftPeriod(period: Period, mode: PeriodMode, step: 1 | -1): Period {
  if (mode === 'month') return monthPeriod(addMonths(period.from, step));
  if (mode === 'year') return yearPeriod(Number(period.from.slice(0, 4)) + step);
  const length = daysBetween(period.from, period.to) + 1;
  return customPeriod(addDays(period.from, step * length), addDays(period.to, step * length));
}

// 'November 2026', '2026', or '1 Nov – 20 Dec 2026'.
export function periodLabel(period: Period, mode: PeriodMode, locale: string): string {
  if (mode === 'month') return parseISO(period.from).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  if (mode === 'year') return period.from.slice(0, 4);
  const sameYear = period.from.slice(0, 4) === period.to.slice(0, 4);
  const from = parseISO(period.from).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  });
  const to = parseISO(period.to).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${from} – ${to}`;
}

// Short label under a bar: '14' for a day, 'Nov' for a month.
export function barLabel(point: string, by: EarningsGrouping, locale: string): string {
  if (by === 'day') return String(Number(point.slice(8, 10)));
  return parseISO(`${point}-01`).toLocaleDateString(locale, { month: 'short' });
}

// Full label in the tap caption: 'Sat, 14 Nov 2026' or 'November 2026'.
export function pointTitle(point: string, by: EarningsGrouping, locale: string): string {
  if (by === 'day') {
    return parseISO(point).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return parseISO(`${point}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

// ISO weekday (1 = Monday) → 'Mon' / 'सोम'. 2 Nov 2026 was a Monday.
export const weekdayName = (weekday: number, locale: string, style: 'short' | 'long' = 'short') =>
  parseISO(addDays('2026-11-02', weekday - 1)).toLocaleDateString(locale, { weekday: style });

// The 12 months ending with the given month, for the month-on-month trend.
export const last12Months = (anyDayInMonth: string): Period => ({
  from: addMonths(anyDayInMonth, -11),
  to: monthPeriod(anyDayInMonth).to,
  by: 'month',
});

// +12.5 when now is 12.5% above before; null when there's nothing to compare against.
export function percentChange(now: number, before: number): number | null {
  if (before === 0) return null;
  return ((now - before) / before) * 100;
}
