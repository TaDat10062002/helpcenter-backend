import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../infrastructure/database/prisma/prisma.module.js';
import { FaqsController } from './faqs.controller.js';
import { FaqsRepository } from './faqs.repository.js';
import { FaqsService } from './faqs.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [FaqsController],
  providers: [FaqsRepository, FaqsService],
})
export class FaqsModule {}
