import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { Grouping } from './earnings.dto.js';

// Revenue is the order value (after discount) of orders the kitchen took on, counted on their delivery
// date (D22). Requests not yet accepted, declined and cancelled orders don't count.
const EARNING = `o.status IN ('booked', 'ready', 'delivered')`;

// Bounds generate_series and the work per request; a 3-year view is the largest the app asks for.
export const MAX_RANGE_DAYS = 3 * 366;

export interface EarningsTotals {
  revenuePaise: number;
  collectedPaise: number; // paid so far on those orders
  discountPaise: number;
  orders: number;
  customers: number;
}

export interface SeriesPoint {
  period: string; // '2026-11-14' when by=day, '2026-11' when by=month
  revenuePaise: number;
  orders: number;
}

export interface WeekdayStat {
  weekday: number; // ISO: 1 = Monday … 7 = Sunday
  days: number; // how many of this weekday fall in the range, for averages
  revenuePaise: number;
  orders: number;
}

export interface DayStat {
  date: string;
  revenuePaise: number;
  orders: number;
}

export interface ItemStat {
  key: string; // 'menu-12' or 'custom-<name>', stable across two periods for comparing
  menuItemId: number | null;
  name: string;
  unit: string;
  qty: number;
  revenuePaise: number; // line totals, before the order-level discount
  orders: number; // how many orders included it
}

export interface EarningsReport {
  from: string;
  to: string;
  by: Grouping;
  totals: EarningsTotals;
  series: SeriesPoint[];
  weekdays: WeekdayStat[];
  topDays: DayStat[];
  items: ItemStat[];
}

// '2026-02-30' matches YYYY-MM-DD and JS rolls it over to 2 March, but Postgres rejects it.
export function isRealDate(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

// SUM() of integers is bigint, which the pg driver returns as a string.
const num = (v: unknown) => Number(v ?? 0);

@Injectable()
export class EarningsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async report(from: string, to: string, by: Grouping): Promise<EarningsReport> {
    if (!isRealDate(from) || !isRealDate(to)) throw new BadRequestException('from and to must be real dates');
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days < 0) throw new BadRequestException('from must be on or before to');
    if (days >= MAX_RANGE_DAYS) throw new BadRequestException('The range can be at most 3 years');

    const params = [from, to];
    const inRange = `o.delivery_date BETWEEN $1::date AND $2::date AND ${EARNING}`;

    // Five small reads over an indexed date range; run together on the pool.
    const [totals, series, weekdays, topDays, items] = await Promise.all([
      this.db.query(
        `SELECT SUM(o.total_paise) AS revenue, SUM(o.paid_paise) AS collected, SUM(o.discount_paise) AS discount,
                COUNT(*) AS orders, COUNT(DISTINCT o.customer_id) AS customers
         FROM orders o WHERE ${inRange}`,
        params,
      ),
      // Every day (or month) in the range gets a row, with zeros where nothing was sold, so the chart
      // has no gaps and two periods line up bar for bar.
      by === 'day'
        ? this.db.query(
            `SELECT d::date::text AS period, SUM(o.total_paise) AS revenue, COUNT(o.id) AS orders
             FROM generate_series($1::date, $2::date, interval '1 day') d
             LEFT JOIN orders o ON o.delivery_date = d::date AND ${EARNING}
             GROUP BY d ORDER BY d`,
            params,
          )
        : this.db.query(
            `SELECT to_char(m, 'YYYY-MM') AS period, SUM(o.total_paise) AS revenue, COUNT(o.id) AS orders
             FROM generate_series(date_trunc('month', $1::date)::date, $2::date, interval '1 month') m
             LEFT JOIN orders o ON o.delivery_date >= m AND o.delivery_date < m + interval '1 month' AND ${inRange}
             GROUP BY m ORDER BY m`,
            params,
          ),
      this.db.query(
        `SELECT EXTRACT(ISODOW FROM d)::int AS weekday, COUNT(DISTINCT d) AS days,
                SUM(o.total_paise) AS revenue, COUNT(o.id) AS orders
         FROM generate_series($1::date, $2::date, interval '1 day') d
         LEFT JOIN orders o ON o.delivery_date = d::date AND ${EARNING}
         GROUP BY 1 ORDER BY 1`,
        params,
      ),
      this.db.query(
        `SELECT o.delivery_date::text AS date, SUM(o.total_paise) AS revenue, COUNT(*) AS orders
         FROM orders o WHERE ${inRange}
         GROUP BY o.delivery_date ORDER BY revenue DESC, orders DESC, o.delivery_date LIMIT 5`,
        params,
      ),
      // Menu items group by id, under their current menu name (so a renamed item stays one row).
      // Custom items have no id, so they group by their typed name, ignoring case.
      this.db.query(
        `SELECT oi.menu_item_id, CASE WHEN oi.menu_item_id IS NULL THEN lower(trim(oi.name)) END AS custom_key,
                COALESCE(MAX(m.name), MAX(oi.name)) AS name, oi.unit,
                SUM(oi.qty) AS qty, SUM(oi.line_total_paise) AS revenue, COUNT(DISTINCT oi.order_id) AS orders
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN menu_items m ON m.id = oi.menu_item_id
         WHERE ${inRange}
         GROUP BY oi.menu_item_id, custom_key, oi.unit
         ORDER BY revenue DESC`,
        params,
      ),
    ]);

    const t = totals[0] as Record<string, unknown>;
    return {
      from,
      to,
      by,
      totals: {
        revenuePaise: num(t.revenue),
        collectedPaise: num(t.collected),
        discountPaise: num(t.discount),
        orders: num(t.orders),
        customers: num(t.customers),
      },
      series: (series as Record<string, unknown>[]).map((r) => ({
        period: r.period as string,
        revenuePaise: num(r.revenue),
        orders: num(r.orders),
      })),
      weekdays: (weekdays as Record<string, unknown>[]).map((r) => ({
        weekday: num(r.weekday),
        days: num(r.days),
        revenuePaise: num(r.revenue),
        orders: num(r.orders),
      })),
      topDays: (topDays as Record<string, unknown>[]).map((r) => ({
        date: r.date as string,
        revenuePaise: num(r.revenue),
        orders: num(r.orders),
      })),
      items: (items as Record<string, unknown>[]).map((r) => {
        const menuItemId = r.menu_item_id == null ? null : num(r.menu_item_id);
        return {
          key: menuItemId != null ? `menu-${menuItemId}-${r.unit}` : `custom-${r.custom_key}-${r.unit}`,
          menuItemId,
          name: r.name as string,
          unit: r.unit as string,
          qty: num(r.qty),
          revenuePaise: num(r.revenue),
          orders: num(r.orders),
        };
      }),
    };
  }
}
