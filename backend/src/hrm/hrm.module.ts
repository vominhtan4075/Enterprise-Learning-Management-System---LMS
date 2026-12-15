import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { HrmController } from './hrm.controller.js';
import { HrmService } from './hrm.service.js';

@Module({
  imports: [AuthModule],
  controllers: [HrmController],
  providers: [HrmService],
  exports: [HrmService],
})
export class HrmModule {}