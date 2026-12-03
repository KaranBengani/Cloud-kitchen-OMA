import { BadRequestException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { EarningsService, isRealDate } from './earnings.service.js';

describe('isRealDate', () => {
  it('accepts real days, including 29 Feb in a leap year', () => {
    expect(isRealDate('2026-11-30')).toBe(true);
    expect(isRealDate('2028-02-29')).toBe(true);
  });

  it('rejects days that only look like dates', () => {
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('2026-02-29')).toBe(false);
    expect(isRealDate('2026-13-01')).toBe(false);
  });
});

describe('EarningsService.report range checks', () => {
  const query = vi.fn();
  const service = new EarningsService({ query } as unknown as DataSource);

  it.each([
    ['2026-02-30', '2026-03-01'],
    ['2026-12-01', '2026-11-01'],
    ['2023-01-01', '2026-12-31'],
  ])('rejects %s to %s before touching the database', async (from, to) => {
    await expect(service.report(from, to, 'day')).rejects.toBeInstanceOf(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });
});
