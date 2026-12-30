import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { DashboardModule } from '../dashboard.module.js';
import { DashboardRepository } from '../dashboard.repository.js';

describe('Dashboard HTTP', () => {
  let app: INestApplication;
  const repository = { countAll: vi.fn() };
  const resolveIdentity = vi.fn();
  const get = (query = '') =>
    request(app.getHttpServer()).get(`/workspace/dashboard/stats${query}`);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [DashboardModule],
      providers: authorizationProviders(resolveIdentity),
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(DashboardRepository)
      .useValue(repository)
      .compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.session = { userId: 'user-1' } as Request['session'];
      next();
    });
    await app.init();
  });
  afterAll(async () => app.close());

  beforeEach(() => {
    vi.clearAllMocks();
    repository.countAll.mockResolvedValue([4, 3, 2, 0]);
  });

  it('returns the four totals of the tenant in the identity', async () => {
    resolveIdentity.mockResolvedValue(
      testIdentity('EDITOR', 't', ['dashboard.read']),
    );
    const { body } = await get('?tenant_id=other').expect(200);
    expect(body).toEqual({
      totalUsers: 4,
      totalArticles: 3,
      totalRoles: 2,
      totalFaqs: 0,
    });
    expect(repository.countAll.mock.calls).toEqual([['t']]);
  });

  it.each([
    ['no dashboard.read', testIdentity('ADMIN', 't', ['article.read.all'])],
    ['no tenant', testIdentity('SUPERADMIN', null, ['dashboard.read'])],
  ])('rejects a caller with %s', async (_name, identity) => {
    resolveIdentity.mockResolvedValue(identity);
    await get().expect(403);
    expect(repository.countAll).not.toHaveBeenCalled();
  });
});
