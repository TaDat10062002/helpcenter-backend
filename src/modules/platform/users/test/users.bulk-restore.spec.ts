import type { AvatarService } from '../../../auth/services/avatar.service.js';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { UsersRepository } from '../users.repository.js';
import { UsersService } from '../users.service.js';
import type { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import type { RedisService } from '../../../../infrastructure/redis/redis.service.js';

type TenantState = {
  tenant_status: string | null; // null: tenant row missing
  registration_status: string | null;
  max_users: number | null; // null: no package
  extra_used: number;
};

// Stateful mock answers the admission reads from the rows and rolls back on
// error. It does not emulate PostgreSQL locking, isolation, RLS, or the
// partial unique index.
describe('Bulk restore to ACTIVE without database', () => {
  let ids = [randomUUID(), randomUUID()];
  const tenantIds = [randomUUID(), randomUUID()].sort();
  const makeRows = () =>
    ids.map((id, i) => ({
      id,
      tenant_id: tenantIds[i % 2],
      roles: { code: 'EDITOR' } as { code: string } | null,
      name: 'An',
      email: `${i}@example.com`,
      avatar_url: null,
      status: 'DELETED',
      created_at: new Date(0),
      updated_at: new Date(0),
    }));
  let rows = makeRows();
  let tenants: Record<string, TenantState> = {};
  let existingAdmin = false;
  let committed = false;
  const tx = {
    $queryRaw: vi.fn(),
    users: { findMany: vi.fn(), updateMany: vi.fn() },
  };
  const transaction = vi.fn();
  const repository = new UsersRepository({
    $transaction: transaction,
  } as unknown as PrismaService);
  const del = vi.fn();
  const service = new UsersService(
    repository,
    { client: { del, incr: vi.fn(async () => 1) } } as unknown as RedisService,
    { toUrl: (value: string | null) => value } as unknown as AvatarService,
  );
  const state = (tenantId: string) => tenants[tenantId];
  const admissionReads = () =>
    tx.$queryRaw.mock.calls.filter(([q]) =>
      /"max_users"|"has_admin"/.test(q.text),
    ).length;

  beforeEach(() => {
    vi.resetAllMocks();
    ids = [randomUUID(), randomUUID()];
    rows = makeRows();
    tenants = Object.fromEntries(
      tenantIds.map((id) => [
        id,
        {
          tenant_status: 'ACTIVE',
          registration_status: 'ACTIVE',
          max_users: 2,
          extra_used: 0,
        },
      ]),
    );
    existingAdmin = false;
    committed = false;
    tx.$queryRaw.mockImplementation(
      async (query: { text: string; values: string[] }) => {
        if (query.text.includes('"max_users"'))
          return query.values
            .filter(
              (id) =>
                state(id).registration_status === 'ACTIVE' &&
                state(id).max_users !== null,
            )
            .map((id) => ({ tenant_id: id, max_users: state(id).max_users }));
        if (query.text.includes('"has_admin"'))
          return query.values
            .filter((id) => state(id).tenant_status !== null)
            .map((id) => ({
              id,
              tenant_status: state(id).tenant_status,
              registration_status: state(id).registration_status,
              used:
                state(id).extra_used +
                rows.filter((r) => r.tenant_id === id && r.status !== 'DELETED')
                  .length,
              has_admin: existingAdmin,
            }));
        return [];
      },
    );
    tx.users.findMany.mockImplementation(async () => structuredClone(rows));
    tx.users.updateMany.mockImplementation(async ({ where, data }) => {
      const hit = rows.filter(
        (r) => where.id.in.includes(r.id) && r.status === where.status,
      );
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    });
    transaction.mockImplementation(async (callback) => {
      const snapshot = structuredClone(rows);
      try {
        const result = await callback(tx);
        committed = true;
        return result;
      } catch (error) {
        rows = snapshot;
        throw error;
      }
    });
    del.mockImplementation(async () => {
      expect(committed).toBe(true);
      return 1;
    });
  });

  it.each([false, true])(
    'restores users to ACTIVE in one write and preserves links (same tenant: %s)',
    async (sameTenant) => {
      if (sameTenant) rows[1].tenant_id = rows[0].tenant_id;
      const before = structuredClone(rows);
      expect(await service.bulkRestore('platform', { ids })).toEqual({
        restoredCount: 2,
      });
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(tx.users.updateMany).toHaveBeenCalledTimes(1);
      rows.forEach((row, i) =>
        expect(row).toEqual({
          ...before[i],
          status: 'ACTIVE',
          updated_at: expect.any(Date),
        }),
      );
      expect(del).toHaveBeenCalledTimes(2);
      const sql = tx.$queryRaw.mock.calls
        .slice(0, 4)
        .map(([query]) => query.text);
      expect(sql[0]).toContain('tenant_registrations');
      expect(sql[1]).toContain('tenants');
      expect(sql[2]).toContain('ORDER BY "id" FOR UPDATE');
      expect(sql[3]).toContain('FOR SHARE OF p');
    },
  );

  it('uses the same number of queries for 2 or 50 users', async () => {
    const count = async (n: number) => {
      vi.clearAllMocks();
      ids = Array.from({ length: n }, () => randomUUID());
      rows = makeRows();
      tenantIds.forEach((id) => (tenants[id].max_users = n));
      await service.bulkRestore('platform', { ids });
      return (
        tx.$queryRaw.mock.calls.length +
        tx.users.findMany.mock.calls.length +
        tx.users.updateMany.mock.calls.length
      );
    };
    expect(await count(50)).toBe(await count(2));
    expect(admissionReads()).toBe(2);
  });

  it.each(['ADMIN', 'EDITOR', 'SUPPORT', null])(
    'preserves tenant and role on bulk restore for %s',
    async (role) => {
      rows[0].roles = role === null ? null : { code: role };
      const before = structuredClone(rows);
      await service.bulkRestore('platform', { ids });
      rows.forEach((row, i) =>
        expect(row).toEqual({
          ...before[i],
          status: 'ACTIVE',
          updated_at: expect.any(Date),
        }),
      );
    },
  );

  it('counts the entire batch against capacity, without writing', async () => {
    rows[1].tenant_id = rows[0].tenant_id;
    state(rows[0].tenant_id).max_users = 1;
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.users.updateMany).not.toHaveBeenCalled();
    expect(rows.every((row) => row.status === 'DELETED')).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });

  it('rejects two DELETED ADMINs from one tenant, without writing', async () => {
    rows[1].tenant_id = rows[0].tenant_id;
    rows.forEach((row) => {
      row.roles!.code = 'ADMIN';
    });
    await expect(service.bulkRestore('platform', { ids })).rejects.toThrow(
      'ACTIVE ADMIN',
    );
    expect(tx.users.updateMany).not.toHaveBeenCalled();
    expect(rows.every((row) => row.status === 'DELETED')).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });

  it('restores ADMINs of different tenants together', async () => {
    rows.forEach((row) => {
      row.roles!.code = 'ADMIN';
    });
    await expect(service.bulkRestore('platform', { ids })).resolves.toEqual({
      restoredCount: 2,
    });
  });

  it('rejects an existing ACTIVE ADMIN', async () => {
    rows[0].roles!.code = 'ADMIN';
    existingAdmin = true;
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.users.updateMany).not.toHaveBeenCalled();
  });

  it.each(['ACTIVE', 'INACTIVE'])(
    'rejects %s users before any write',
    async (status) => {
      rows[1].status = status;
      await expect(
        service.bulkRestore('platform', { ids }),
      ).rejects.toMatchObject({ status: 409 });
      expect(tx.users.updateMany).not.toHaveBeenCalled();
      expect(del).not.toHaveBeenCalled();
    },
  );

  it.each([false, true])(
    'returns 404 for a missing/out-of-scope user (after lock: %s)',
    async (afterLock) => {
      if (afterLock)
        tx.users.findMany
          .mockResolvedValueOnce(structuredClone(rows))
          .mockResolvedValue([rows[0]]);
      else tx.users.findMany.mockResolvedValue([rows[0]]);
      await expect(
        service.bulkRestore('platform', { ids }),
      ).rejects.toMatchObject({ status: 404 });
      expect(tx.users.updateMany).not.toHaveBeenCalled();
      expect(del).not.toHaveBeenCalled();
    },
  );

  it.each([
    'missing-tenant',
    'inactive-tenant',
    'deleted-tenant',
    'missing-registration',
    'pending-registration',
    'missing-package',
    'full',
  ] as const)('rejects %s', async (s) => {
    const t = state(tenantIds[0]);
    if (s === 'missing-tenant') t.tenant_status = null;
    if (s === 'inactive-tenant') t.tenant_status = 'INACTIVE';
    if (s === 'deleted-tenant') t.tenant_status = 'DELETED';
    if (s === 'missing-registration') t.registration_status = null;
    if (s === 'pending-registration') t.registration_status = 'PENDING';
    if (s === 'missing-package') t.max_users = null;
    if (s === 'full') t.extra_used = 2;
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: s === 'missing-tenant' ? 404 : 409 });
    expect(tx.users.updateMany).not.toHaveBeenCalled();
  });

  it('rejects the batch when a later tenant fails admission', async () => {
    state(tenantIds[1]).tenant_status = 'INACTIVE';
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.users.updateMany).not.toHaveBeenCalled();
    expect(rows.every((row) => row.status === 'DELETED')).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });

  it('rolls back on a write error, hiding internal arguments', async () => {
    tx.users.updateMany.mockRejectedValue(new Error('private-write'));
    await expect(service.bulkRestore('platform', { ids })).rejects.toThrow(
      'Unable to restore users.',
    );
    expect(rows.every((row) => row.status === 'DELETED')).toBe(true);
    expect(del).not.toHaveBeenCalled();
  });

  it('retries stale tenant locks three times, without writing', async () => {
    let reads = 0;
    tx.users.findMany.mockImplementation(async () => {
      const result = structuredClone(rows);
      if (++reads % 2 === 0) result[0].tenant_id = randomUUID();
      return result;
    });
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(transaction).toHaveBeenCalledTimes(3);
    expect(tx.users.updateMany).not.toHaveBeenCalled();
  });

  it('retries when the write misses a row', async () => {
    tx.users.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(transaction).toHaveBeenCalledTimes(3);
  });

  it('maps the ADMIN unique constraint to 409', async () => {
    tx.users.updateMany.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('private-write', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.bulkRestore('platform', { ids }),
    ).rejects.toMatchObject({ status: 409 });
    expect(del).not.toHaveBeenCalled();
  });

  it('continues identity invalidation when Redis fails after commit', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    del.mockRejectedValueOnce(new Error('redis down'));
    await expect(service.bulkRestore('platform', { ids })).resolves.toEqual({
      restoredCount: 2,
    });
    expect(del).toHaveBeenNthCalledWith(2, `auth:identity:${ids[1]}`);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
