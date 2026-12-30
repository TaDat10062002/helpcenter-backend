import { Injectable } from '@nestjs/common';
import { toSearchText } from '../../../common/utils/text.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';
import { FaqErrorCode, faqError, questionTaken } from './errors/faq-errors.js';
import type { FaqScope } from './utils/faq-scope.js';

type Tx = Prisma.TransactionClient;

const actor = { select: { id: true, name: true } } as const;

// Without the answer: lists never return it.
const faqSelect = {
  id: true,
  question: true,
  status: true,
  created_at: true,
  updated_at: true,
  faq_category: { select: { id: true, name: true, status: true } },
  owner: actor,
  creator: actor,
  updater: actor,
  deleter: actor,
} as const;

const faqDetailSelect = { ...faqSelect, answer: true } as const;

export type FaqRow = Prisma.faqsGetPayload<{ select: typeof faqSelect }>;
export type FaqDetailRow = Prisma.faqsGetPayload<{
  select: typeof faqDetailSelect;
}>;

export interface FaqFilters {
  status?: 'PUBLIC' | 'PRIVATE' | 'DELETED';
  // Only FAQs that are not deleted but hidden by their deleted category.
  hidden?: boolean;
  search?: string;
  faqCategoryId?: string;
  ownerId?: string;
}

// A FAQ is live only while its category is live too.
const inLiveCategory = {
  faq_category: { status: { not: 'DELETED' } },
} satisfies Prisma.faqsWhereInput;

const inDeletedCategory = {
  faq_category: { status: 'DELETED' },
} satisfies Prisma.faqsWhereInput;

// Part of every FAQ query: the tenant, and the owner for `.own` permissions.
const inScope = (scope: FaqScope) => ({
  tenant_id: scope.tenantId,
  ...(scope.ownerId ? { owner_id: scope.ownerId } : {}),
});

const uuids = (ids: string[]) =>
  Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));

const notFound = () => faqError(FaqErrorCode.NOT_FOUND, 'FAQ not found.', 404);

const notAllowed = () =>
  faqError(
    FaqErrorCode.STATUS_NOT_ALLOWED,
    'FAQ status does not allow this operation.',
    409,
  );

const assertCategoryLive = (category: { status: string }) => {
  if (category.status === 'DELETED')
    throw faqError(
      FaqErrorCode.CATEGORY_DELETED,
      'FAQ category is deleted.',
      409,
    );
};

@Injectable()
export class FaqsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Writes of one tenant run one at a time, so duplicate and category checks stay correct.
  private write<T>(tenantId: string, work: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  list(
    scope: FaqScope,
    page: number,
    limit: number,
    { status, hidden, search, faqCategoryId, ownerId }: FaqFilters,
  ) {
    const where: Prisma.faqsWhereInput = {
      ...inScope(scope),
      status: status ?? { not: 'DELETED' },
      // The trash also shows FAQs whose category is deleted.
      ...(status === 'DELETED'
        ? {}
        : hidden
          ? inDeletedCategory
          : inLiveCategory),
      ...(faqCategoryId ? { faq_category_id: faqCategoryId } : {}),
      // Prisma leaves LIKE wildcards as they are, so escape them here.
      ...(search
        ? { question_search: { contains: search.replace(/[\\%_]/g, '\\$&') } }
        : {}),
      // Kept apart from the scope so the filter cannot replace its owner.
      ...(ownerId ? { AND: { owner_id: ownerId } } : {}),
    };
    return this.prisma.$transaction([
      this.prisma.faqs.findMany({
        where,
        select: faqSelect,
        orderBy: [{ updated_at: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.faqs.count({ where }),
    ]);
  }

  // Deleted FAQs and those hidden by a deleted category are not found.
  async findLive(scope: FaqScope, id: string) {
    const row = await this.prisma.faqs.findFirst({
      where: {
        id,
        ...inScope(scope),
        status: { not: 'DELETED' },
        ...inLiveCategory,
      },
      select: faqDetailSelect,
    });
    if (!row) throw notFound();
    return row;
  }

  create(
    scope: FaqScope,
    data: { faqCategoryId: string; question: string; answer: string },
    now: Date,
  ) {
    return this.write(scope.tenantId, async (tx) => {
      await this.assertCategory(tx, scope.tenantId, data.faqCategoryId);
      await this.assertUnique(
        tx,
        scope.tenantId,
        data.faqCategoryId,
        data.question,
      );
      const { id } = await tx.faqs.create({
        data: {
          tenant_id: scope.tenantId,
          faq_category_id: data.faqCategoryId,
          owner_id: scope.actorId,
          question: data.question,
          question_search: toSearchText(data.question),
          answer: data.answer,
          status: 'PRIVATE',
          created_at: now,
          updated_at: now,
          created_by: scope.actorId,
          updated_by: scope.actorId,
        },
        select: { id: true },
      });
      return this.reread(tx, scope.tenantId, id);
    });
  }

  // There is no draft: the new text of a PUBLIC FAQ is public at once.
  update(
    scope: FaqScope,
    id: string,
    { question, answer }: { question?: string; answer?: string },
    now: Date,
  ) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (question !== undefined)
        await this.assertUnique(
          tx,
          scope.tenantId,
          current.faq_category.id,
          question,
          id,
        );
      return this.updateOne(tx, scope, id, now, {
        question,
        question_search:
          question === undefined ? undefined : toSearchText(question),
        answer,
      });
    });
  }

  move(scope: FaqScope, id: string, faqCategoryId: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.faq_category.id === faqCategoryId)
        throw faqError(
          FaqErrorCode.SAME_CATEGORY,
          'FAQ is already in this category.',
          400,
        );
      await this.assertCategory(tx, scope.tenantId, faqCategoryId);
      await this.assertUnique(
        tx,
        scope.tenantId,
        faqCategoryId,
        current.question,
      );
      return this.updateOne(tx, scope, id, now, {
        faq_category_id: faqCategoryId,
      });
    });
  }

  changeOwner(scope: FaqScope, id: string, ownerId: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.owner.id === ownerId)
        throw faqError(
          FaqErrorCode.SAME_OWNER,
          'User already owns this FAQ.',
          400,
        );
      const owner = await tx.users.findFirst({
        where: { id: ownerId, tenant_id: scope.tenantId },
        select: { status: true },
      });
      if (!owner)
        throw faqError(FaqErrorCode.OWNER_NOT_FOUND, 'User not found.', 404);
      if (owner.status !== 'ACTIVE')
        throw faqError(
          FaqErrorCode.OWNER_NOT_ACTIVE,
          'User is not active.',
          409,
        );
      return this.updateOne(tx, scope, id, now, { owner_id: ownerId });
    });
  }

  // Publishing a PUBLIC FAQ again changes nothing.
  publish(scope: FaqScope, id: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.status === 'PUBLIC') return current;
      return this.updateOne(tx, scope, id, now, { status: 'PUBLIC' });
    });
  }

  unpublish(scope: FaqScope, id: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.status === 'PRIVATE') throw notAllowed();
      return this.updateOne(tx, scope, id, now, { status: 'PRIVATE' });
    });
  }

  softDelete(scope: FaqScope, ids: string[], now: Date) {
    return this.write(scope.tenantId, (tx) =>
      tx.faqs.updateMany({
        where: {
          ...inScope(scope),
          id: { in: ids },
          status: { not: 'DELETED' },
          ...inLiveCategory,
        },
        data: {
          status: 'DELETED',
          updated_at: now,
          updated_by: scope.actorId,
          deleted_by: scope.actorId,
        },
      }),
    );
  }

  // Restores as PRIVATE. A deleted category or one duplicate restores nothing.
  restore(scope: FaqScope, ids: string[], now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const rows = await tx.faqs.findMany({
        where: { ...inScope(scope), id: { in: ids }, status: 'DELETED' },
        select: { id: true, faq_category: { select: { status: true } } },
      });
      if (!rows.length) return { count: 0 };
      for (const row of rows) assertCategoryLive(row.faq_category);
      const restored = rows.map((row) => row.id);
      await this.assertRestorable(tx, scope.tenantId, restored);
      return tx.faqs.updateMany({
        where: { ...inScope(scope), id: { in: restored }, status: 'DELETED' },
        data: {
          status: 'PRIVATE',
          deleted_by: null,
          updated_by: scope.actorId,
          updated_at: now,
        },
      });
    });
  }

  // Takes deleted FAQs and those hidden by a deleted category, never live ones.
  purgeMany(scope: FaqScope, ids: string[]) {
    return this.write(scope.tenantId, (tx) =>
      tx.faqs.deleteMany({
        where: {
          ...inScope(scope),
          id: { in: ids },
          OR: [{ status: 'DELETED' }, inDeletedCategory],
        },
      }),
    );
  }

  private async findEditable(tx: Tx, scope: FaqScope, id: string) {
    const current = await tx.faqs.findFirst({
      where: { id, ...inScope(scope) },
      select: faqDetailSelect,
    });
    if (!current) throw notFound();
    if (current.status === 'DELETED') throw notAllowed();
    assertCategoryLive(current.faq_category);
    return current;
  }

  private reread(tx: Tx, tenantId: string, id: string) {
    return tx.faqs.findFirstOrThrow({
      where: { id, tenant_id: tenantId },
      select: faqDetailSelect,
    });
  }

  private async updateOne(
    tx: Tx,
    scope: FaqScope,
    id: string,
    now: Date,
    data: Prisma.faqsUncheckedUpdateInput,
  ) {
    await tx.faqs.update({
      where: { id, ...inScope(scope) },
      data: { ...data, updated_by: scope.actorId, updated_at: now },
      select: { id: true },
    });
    return this.reread(tx, scope.tenantId, id);
  }

  private async assertCategory(tx: Tx, tenantId: string, id: string) {
    const category = await tx.faq_categories.findFirst({
      where: { id, tenant_id: tenantId },
      select: { status: true },
    });
    if (!category)
      throw faqError(
        FaqErrorCode.CATEGORY_NOT_FOUND,
        'FAQ category not found.',
        404,
      );
    assertCategoryLive(category);
  }

  // Questions are compared with lower() to match the unique index.
  private async assertUnique(
    tx: Tx,
    tenantId: string,
    faqCategoryId: string,
    question: string,
    excludeId?: string,
  ) {
    const taken = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT 1 FROM faqs
      WHERE tenant_id = ${tenantId}::uuid AND status <> 'DELETED'
        AND faq_category_id = ${faqCategoryId}::uuid
        AND lower(question) = lower(${question})
        ${excludeId ? Prisma.sql`AND id <> ${excludeId}::uuid` : Prisma.empty}
      LIMIT 1`);
    if (taken.length) throw questionTaken();
  }

  // Compares the restored FAQs with live ones and with each other.
  private async assertRestorable(tx: Tx, tenantId: string, ids: string[]) {
    const taken = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT 1
      FROM faqs r
      JOIN faqs f ON f.tenant_id = r.tenant_id
        AND f.faq_category_id = r.faq_category_id AND f.id <> r.id
        AND lower(f.question) = lower(r.question)
        AND (f.status <> 'DELETED' OR f.id IN (${uuids(ids)}))
      WHERE r.tenant_id = ${tenantId}::uuid AND r.id IN (${uuids(ids)})
      LIMIT 1`);
    if (taken.length) throw questionTaken();
  }
}
