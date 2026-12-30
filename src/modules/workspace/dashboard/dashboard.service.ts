import { Injectable } from '@nestjs/common';
import { DashboardRepository } from './dashboard.repository.js';

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async stats(tenantId: string) {
    const [totalUsers, totalArticles, totalRoles, totalFaqs] =
      await this.repository.countAll(tenantId);
    return { totalUsers, totalArticles, totalRoles, totalFaqs };
  }
}
