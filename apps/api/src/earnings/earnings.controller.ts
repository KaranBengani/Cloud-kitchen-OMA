import { Controller, Get, Query } from '@nestjs/common';
import { EarningsQuery } from './earnings.dto.js';
import { EarningsService } from './earnings.service.js';

@Controller('earnings')
export class EarningsController {
  constructor(private readonly earnings: EarningsService) {}

  // One report per date range. Comparing two periods is two calls, so the server stays simple.
  @Get()
  report(@Query() query: EarningsQuery) {
    return this.earnings.report(query.from, query.to, query.by ?? 'day');
  }
}
