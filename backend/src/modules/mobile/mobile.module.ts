import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MobileController } from './mobile.controller.js';
import { MobileRepository } from './mobile.repository.js';
import { MobileService } from './mobile.service.js';

@Module({
  imports: [AuthModule],
  controllers: [MobileController],
  providers: [MobileService, MobileRepository],
})
export class MobileModule {}