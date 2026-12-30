import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';

@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Totals of users, articles, roles and FAQs, in that order.
  countAll(tenantId: string) {
    return this.prisma.$transaction([
      // The same statuses as the user limit of a package, ADMIN included.
      this.prisma.users.count({
        where: {
          tenant_id: tenantId,
          status: { in: ['ACTIVE', 'INACTIVE', 'RETAINED'] },
        },
      }),
      // Like the article list: hidden by a deleted section or category means not counted.
      this.prisma.articles.count({
        where: {
          tenant_id: tenantId,
          status: { not: 'DELETED' },
          section: {
            status: { not: 'DELETED' },
            category: { status: { not: 'DELETED' } },
          },
        },
      }),
      // System roles have no tenant, so they are left out.
      this.prisma.roles.count({ where: { tenant_id: tenantId } }),
      // Like the FAQ list: hidden by a deleted category means not counted.
      this.prisma.faqs.count({
        where: {
          tenant_id: tenantId,
          status: { not: 'DELETED' },
          faq_category: { status: { not: 'DELETED' } },
        },
      }),
    ]);
  }
}
