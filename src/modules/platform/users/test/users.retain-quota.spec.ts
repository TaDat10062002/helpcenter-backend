import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AvatarService } from '../../../auth/services/avatar.service.js';
import type { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import type { RedisService } from '../../../../infrastructure/redis/redis.service.js';
import { UsersRepository } from '../users.repository.js';
import { UsersService } from '../users.service.js';

const scope = { tenantId: 'tenant', actorId: 'admin' };

describe('retain quota', () => {
  const findRegistration = vi.fn();
  const count = vi.fn();
  const repository = new UsersRepository({
    tenant_registrations: { findUnique: findRegistration },
    users: { count },
  } as unknown as PrismaService);
  const service = new UsersService(
    repository,
    { client: { del: vi.fn(), incr: vi.fn() } } as unknown as RedisService,
    { toUrl: (value: string | null) => value } as unknown as AvatarService,
  );

  beforeEach(() => {
    findRegistration
      .mockReset()
      .mockResolvedValue({ packages: { max_users: 5 } });
    count.mockReset().mockResolvedValue(2);
  });

  it('returns the package limit, the seats left after the ADMIN and the RETAINED count', async () => {
    await expect(service.retainQuota(scope)).resolves.toEqual({
      maxUsers: 5,
      retainLimit: 4,
      retainedCount: 2,
    });
    expect(findRegistration).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant' },
      select: { packages: { select: { max_users: true } } },
    });
    expect(count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant', status: 'RETAINED' },
    });
  });

  it('never returns a negative limit', async () => {
    findRegistration.mockResolvedValue({ packages: { max_users: 0 } });
    await expect(service.retainQuota(scope)).resolves.toMatchObject({
      retainLimit: 0,
    });
  });

  it('rejects with USER_TENANT_PACKAGE_MISSING when the tenant has no package', async () => {
    findRegistration.mockResolvedValue(null);
    await expect(service.retainQuota(scope)).rejects.toMatchObject({
      status: 409,
      response: { code: 'USER_TENANT_PACKAGE_MISSING' },
    });
  });
});
