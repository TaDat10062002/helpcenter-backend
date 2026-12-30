import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../infrastructure/database/prisma/prisma.module.js';
import { FaqCategoriesController } from './faq-categories.controller.js';
import { FaqCategoriesRepository } from './faq-categories.repository.js';
import { FaqCategoriesService } from './faq-categories.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [FaqCategoriesController],
  providers: [FaqCategoriesRepository, FaqCategoriesService],
})
export class FaqCategoriesModule {}
