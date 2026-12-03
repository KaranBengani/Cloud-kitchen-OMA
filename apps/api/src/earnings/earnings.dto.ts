import { IsIn, IsOptional, Matches } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const GROUPINGS = ['day', 'month'] as const;
export type Grouping = (typeof GROUPINGS)[number];

// GET /earnings?from=2026-11-01&to=2026-11-30&by=day. Both dates are kitchen days, inclusive.
export class EarningsQuery {
  @Matches(DATE, { message: 'from must be YYYY-MM-DD' })
  from: string;

  @Matches(DATE, { message: 'to must be YYYY-MM-DD' })
  to: string;

  // day: one bar per day (a month or a short custom range); month: one per month (a year).
  @IsOptional()
  @IsIn(GROUPINGS)
  by?: Grouping;
}
