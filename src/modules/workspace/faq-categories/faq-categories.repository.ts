import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';
import {
  FaqCategoryErrorCode,
  faqCategoryError,
} from './errors/faq-category-errors.js';

type Tx = Prisma.TransactionClient;

const actor = { select: { id: true, name: true } } as const;

export const faqCategorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  icon: true,
  status: true,
  position: true,
  created_at: true,
  updated_at: true,
  creator: actor,
  updater: actor,
  deleter: actor,
} as const;

export type FaqCategoryRow = Prisma.faq_categoriesGetPayload<{
  select: typeof faqCategorySelect;
}>;

const uuids = (ids: string[]) =>
  Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));

const notAllowed = () =>
  faqCategoryError(
    FaqCategoryErrorCode.STATUS_NOT_ALLOWED,
    'FAQ category status does not allow this operation.',
    409,
  );

@Injectable()
export class FaqCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Writes of one tenant run one at a time, so duplicate checks and positions stay correct.
  private write<T>(tenantId: string, work: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  findById(tenantId: string, id: string) {
    return this.prisma.faq_categories.findFirst({
      where: { id, tenant_id: tenantId },
      select: faqCategorySelect,
    });
  }

  list(
    tenantId: string,
    page: number,
    limit: number,
    status: 'PUBLIC' | 'PRIVATE' | 'DELETED' | undefined,
    search: string | undefined,
  ) {
    const where: Prisma.faq_categoriesWhereInput = {
      tenant_id: tenantId,
      status: status ?? { not: 'DELETED' },
      // Prisma leaves LIKE wildcards as they are, so escape them here.
      ...(search
        ? { name_search: { contains: search.replace(/[\\%_]/g, '\\$&') } }
        : {}),
    };
    return this.prisma.$transaction([
      this.prisma.faq_categories.findMany({
        where,
        select: faqCategorySelect,
        orderBy: [{ updated_at: 'desc' }, { position: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.faq_categories.count({ where }),
    ]);
  }

  // Counts what the FAQ list shows: FAQs that are not deleted.
  async countFaqs(tenantId: string, categoryIds: string[]) {
    const rows = await this.prisma.faqs.groupBy({
      by: ['faq_category_id'],
      where: {
        tenant_id: tenantId,
        faq_category_id: { in: categoryIds },
        status: { not: 'DELETED' },
      },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.faq_category_id, row._count._all]));
  }

  create(
    tenantId: string,
    data: Omit<
      Prisma.faq_categoriesUncheckedCreateInput,
      'tenant_id' | 'position'
    >,
  ) {
    return this.write(tenantId, async (tx) => {
      await this.assertUnique(tx, tenantId, data);
      return tx.faq_categories.create({
        data: {
          ...data,
          tenant_id: tenantId,
          position: await this.nextPosition(tx, tenantId),
        },
        select: faqCategorySelect,
      });
    });
  }

  update(
    tenantId: string,
    id: string,
    data: Prisma.faq_categoriesUncheckedUpdateInput & {
      name?: string;
      slug?: string;
    },
  ) {
    return this.write(tenantId, async (tx) => {
      await this.findEditable(tx, tenantId, id);
      await this.assertUnique(tx, tenantId, data, id);
      return tx.faq_categories.update({
        where: { id },
        data,
        select: faqCategorySelect,
      });
    });
  }

  // Publishing a PUBLIC category again changes nothing. Its FAQs keep their own status.
  publish(tenantId: string, id: string, actorId: string, now: Date) {
    return this.write(tenantId, async (tx) => {
      const current = await this.findEditable(tx, tenantId, id);
      if (current.status === 'PUBLIC') return current;
      return tx.faq_categories.update({
        where: { id },
        data: { status: 'PUBLIC', updated_at: now, updated_by: actorId },
        select: faqCategorySelect,
      });
    });
  }

  unpublish(tenantId: string, id: string, actorId: string, now: Date) {
    return this.write(tenantId, async (tx) => {
      const current = await this.findEditable(tx, tenantId, id);
      if (current.status === 'PRIVATE') throw notAllowed();
      return tx.faq_categories.update({
        where: { id },
        data: { status: 'PRIVATE', updated_at: now, updated_by: actorId },
        select: faqCategorySelect,
      });
    });
  }

  // FAQs are left as they are; a FAQ counts as live only while its category is live.
  softDelete(tenantId: string, ids: string[], actorId: string, now: Date) {
    return this.write(tenantId, (tx) =>
      tx.faq_categories.updateMany({
        where: {
          tenant_id: tenantId,
          id: { in: ids },
          status: { not: 'DELETED' },
        },
        data: {
          status: 'DELETED',
          updated_at: now,
          updated_by: actorId,
          deleted_by: actorId,
        },
      }),
    );
  }

  // Restores as PRIVATE at the end of the display order; one duplicate restores nothing.
  restore(tenantId: string, ids: string[], actorId: string, now: Date) {
    return this.write(tenantId, async (tx) => {
      const rows = await tx.faq_categories.findMany({
        where: { tenant_id: tenantId, id: { in: ids }, status: 'DELETED' },
        select: { id: true },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      if (!rows.length) return { count: 0 };
      const restored = rows.map((row) => row.id);
      const conflicts = await this.findRestoreConflicts(tx, tenantId, restored);
      if (conflicts.name)
        throw faqCategoryError(
          FaqCategoryErrorCode.NAME_ALREADY_EXISTS,
          'FAQ category name already exists.',
          409,
        );
      if (conflicts.slug)
        throw faqCategoryError(
          FaqCategoryErrorCode.SLUG_ALREADY_EXISTS,
          'FAQ category slug already exists.',
          409,
        );
      const firstPosition = await this.nextPosition(tx, tenantId);
      const values = restored.map(
        (id, index) => Prisma.sql`(${id}::uuid, ${firstPosition + index}::int)`,
      );
      const count = await tx.$executeRaw(Prisma.sql`
        UPDATE faq_categories AS c
        SET status = 'PRIVATE', position = v.position, deleted_by = NULL,
            updated_by = ${actorId}::uuid, updated_at = ${now}
        FROM (VALUES ${Prisma.join(values)}) AS v(id, position)
        WHERE c.id = v.id AND c.tenant_id = ${tenantId}::uuid`);
      return { count };
    });
  }

  // Also removes every FAQ of these categories, whatever its status or owner.
  purge(tenantId: string, ids: string[]) {
    return this.write(tenantId, async (tx) => {
      const deleted = await tx.faq_categories.findMany({
        where: { tenant_id: tenantId, id: { in: ids }, status: 'DELETED' },
        select: { id: true },
      });
      const deletedIds = deleted.map((row) => row.id);
      if (!deletedIds.length) return { count: 0 };
      await tx.faqs.deleteMany({
        where: { tenant_id: tenantId, faq_category_id: { in: deletedIds } },
      });
      return tx.faq_categories.deleteMany({
        where: { tenant_id: tenantId, id: { in: deletedIds } },
      });
    });
  }

  // The given FAQ categories swap the positions they already hold to match the order of `ids`.
  // updated_at stays as it is, so the admin list keeps its order.
  reorder(tenantId: string, ids: string[], actorId: string) {
    return this.write(tenantId, async (tx) => {
      const rows = await tx.faq_categories.findMany({
        where: {
          tenant_id: tenantId,
          id: { in: ids },
          status: { not: 'DELETED' },
        },
        select: { position: true },
      });
      if (rows.length !== ids.length)
        throw faqCategoryError(
          FaqCategoryErrorCode.NOT_FOUND,
          'FAQ category not found.',
          404,
        );
      const slots = rows.map((row) => row.position).sort((a, b) => a - b);
      const values = ids.map(
        (id, index) => Prisma.sql`(${id}::uuid, ${slots[index]}::int)`,
      );
      const count = await tx.$executeRaw(Prisma.sql`
        UPDATE faq_categories AS c
        SET position = v.position, updated_by = ${actorId}::uuid
        FROM (VALUES ${Prisma.join(values)}) AS v(id, position)
        WHERE c.id = v.id AND c.tenant_id = ${tenantId}::uuid`);
      return { count };
    });
  }

  private async findEditable(tx: Tx, tenantId: string, id: string) {
    const current = await tx.faq_categories.findFirst({
      where: { id, tenant_id: tenantId },
      select: faqCategorySelect,
    });
    if (!current)
      throw faqCategoryError(
        FaqCategoryErrorCode.NOT_FOUND,
        'FAQ category not found.',
        404,
      );
    if (current.status === 'DELETED') throw notAllowed();
    return current;
  }

  private async assertUnique(
    tx: Tx,
    tenantId: string,
    data: { name?: unknown; slug?: unknown },
    excludeId?: string,
  ) {
    if (
      typeof data.name === 'string' &&
      (await this.isNameTaken(tx, tenantId, data.name, excludeId))
    )
      throw faqCategoryError(
        FaqCategoryErrorCode.NAME_ALREADY_EXISTS,
        'FAQ category name already exists.',
        409,
      );
    if (
      typeof data.slug === 'string' &&
      (await this.isSlugTaken(tx, tenantId, data.slug, excludeId))
    )
      throw faqCategoryError(
        FaqCategoryErrorCode.SLUG_ALREADY_EXISTS,
        'FAQ category slug already exists.',
        409,
      );
  }

  // Compared with lower() to match the unique index.
  private async isNameTaken(
    tx: Tx,
    tenantId: string,
    name: string,
    excludeId?: string,
  ) {
    const rows = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT 1 FROM faq_categories
      WHERE tenant_id = ${tenantId}::uuid AND status <> 'DELETED'
        AND lower(name) = lower(${name})
        ${excludeId ? Prisma.sql`AND id <> ${excludeId}::uuid` : Prisma.empty}
      LIMIT 1`);
    return rows.length > 0;
  }

  private async isSlugTaken(
    tx: Tx,
    tenantId: string,
    slug: string,
    excludeId?: string,
  ) {
    const row = await tx.faq_categories.findFirst({
      where: {
        tenant_id: tenantId,
        slug,
        status: { not: 'DELETED' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    return row !== null;
  }

  private async nextPosition(tx: Tx, tenantId: string) {
    const result = await tx.faq_categories.aggregate({
      where: { tenant_id: tenantId, status: { not: 'DELETED' } },
      _max: { position: true },
    });
    return (result._max.position ?? 0) + 1;
  }

  // Whether restoring these rows would leave two live rows with one name or slug.
  private async findRestoreConflicts(tx: Tx, tenantId: string, ids: string[]) {
    const [result] = await tx.$queryRaw<{ name: boolean; slug: boolean }[]>(
      Prisma.sql`
      WITH live AS (
        SELECT name, slug FROM faq_categories
        WHERE tenant_id = ${tenantId}::uuid
          AND (status <> 'DELETED' OR id IN (${uuids(ids)}))
      )
      SELECT
        EXISTS (SELECT 1 FROM live GROUP BY lower(name) HAVING count(*) > 1) AS name,
        EXISTS (SELECT 1 FROM live GROUP BY slug HAVING count(*) > 1) AS slug`,
    );
    return result;
  }
}
