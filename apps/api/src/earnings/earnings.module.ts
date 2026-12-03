import { Module } from '@nestjs/common';
import { EarningsController } from './earnings.controller.js';
import { EarningsService } from './earnings.service.js';

// Read-only reports over orders (DECISIONS.md D22). Uses the DataSource directly, like dues().
@Module({
  controllers: [EarningsController],
  providers: [EarningsService],
})
export class EarningsModule {}
