import { Module } from '@nestjs/common';
import { HealthcareController } from './healthcare.controller';

@Module({
  controllers: [HealthcareController],
})
export class HealthcareModule {}
