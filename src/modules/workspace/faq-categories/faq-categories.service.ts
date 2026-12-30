import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  FaqCategoriesRepository,
  type FaqCategoryRow,
} from './faq-categories.repository.js';
import type { CreateFaqCategoryDto } from './dto/create-faq-category.dto.js';
import type { ListFaqCategoriesQueryDto } from './dto/list-faq-categories-query.dto.js';
import type { ListTrashedFaqCategoriesQueryDto } from './dto/list-trashed-faq-categories-query.dto.js';
import type { UpdateFaqCategoryDto } from './dto/update-faq-category.dto.js';
import {
  FaqCategoryErrorCode,
  faqCategoryError,
} from './errors/faq-category-errors.js';
import { toSearchText } from '../../../common/utils/text.js';

// The tenant every operation is limited to, and the user it is recorded as.
export interface FaqCategoryScope {
  tenantId: string;
  actorId: string;
}

@Injectable()
export class FaqCategoriesService {
  constructor(private readonly repository: FaqCategoriesRepository) {}

  private detail(row: FaqCategoryRow) {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      icon: row.icon,
      status: row.status,
      position: row.position,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.creator,
      updatedBy: row.updater,
      deletedBy: row.deleter,
    };
  }

  private isPrismaError(error: unknown, code: string) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    );
  }

  // The unique indexes reject two writes that raced past the duplicate checks.
  private conflict() {
    return faqCategoryError(
      FaqCategoryErrorCode.NAME_OR_SLUG_ALREADY_EXISTS,
      'FAQ category name or slug already exists.',
      409,
    );
  }

  async create(
    { tenantId, actorId }: FaqCategoryScope,
    dto: CreateFaqCategoryDto,
  ) {
    try {
      const now = new Date();
      const row = await this.repository.create(tenantId, {
        name: dto.name,
        name_search: toSearchText(dto.name),
        slug: dto.slug,
        description: dto.description ?? null,
        icon: dto.icon ?? null,
        status: 'PRIVATE',
        created_at: now,
        updated_at: now,
        created_by: actorId,
        updated_by: actorId,
      });
      return this.detail(row);
    } catch (error) {
      if (this.isPrismaError(error, 'P2002')) throw this.conflict();
      throw error;
    }
  }

  async update(
    { tenantId, actorId }: FaqCategoryScope,
    id: string,
    dto: UpdateFaqCategoryDto,
  ) {
    try {
      const row = await this.repository.update(tenantId, id, {
        name: dto.name,
        name_search:
          dto.name === undefined ? undefined : toSearchText(dto.name),
        slug: dto.slug,
        description: dto.description,
        icon: dto.icon,
        updated_at: new Date(),
        updated_by: actorId,
      });
      return this.detail(row);
    } catch (error) {
      if (this.isPrismaError(error, 'P2002')) throw this.conflict();
      throw error;
    }
  }

  async publish({ tenantId, actorId }: FaqCategoryScope, id: string) {
    return this.detail(
      await this.repository.publish(tenantId, id, actorId, new Date()),
    );
  }

  async unpublish({ tenantId, actorId }: FaqCategoryScope, id: string) {
    return this.detail(
      await this.repository.unpublish(tenantId, id, actorId, new Date()),
    );
  }

  async findOne({ tenantId }: FaqCategoryScope, id: string) {
    const row = await this.repository.findById(tenantId, id);
    if (!row || row.status === 'DELETED')
      throw faqCategoryError(
        FaqCategoryErrorCode.NOT_FOUND,
        'FAQ category not found.',
        404,
      );
    const counts = await this.repository.countFaqs(tenantId, [id]);
    return { ...this.detail(row), faqCount: counts.get(id) ?? 0 };
  }

  async list(scope: FaqCategoryScope, query: ListFaqCategoriesQueryDto) {
    const result = await this.page(scope, query, query.status);
    const counts = await this.repository.countFaqs(
      scope.tenantId,
      result.items.map((item) => item.id),
    );
    return {
      ...result,
      items: result.items.map((item) => ({
        ...item,
        faqCount: counts.get(item.id) ?? 0,
      })),
    };
  }

  listTrash(scope: FaqCategoryScope, query: ListTrashedFaqCategoriesQueryDto) {
    return this.page(scope, query, 'DELETED');
  }

  private async page(
    { tenantId }: FaqCategoryScope,
    query: ListTrashedFaqCategoriesQueryDto,
    status: 'PUBLIC' | 'PRIVATE' | 'DELETED' | undefined,
  ) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.items_per_page ?? 10);
    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100 ||
      (page - 1) * limit > Number.MAX_SAFE_INTEGER
    )
      throw faqCategoryError(
        FaqCategoryErrorCode.INVALID_PAGINATION,
        'Invalid page or limit.',
        400,
      );
    const search = query.search ? toSearchText(query.search) : undefined;
    const [items, total] = await this.repository.list(
      tenantId,
      page,
      limit,
      status,
      search,
    );
    const totalPages = Math.ceil(total / limit);
    return {
      items: items.map((item) => this.detail(item)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasPrevious: page > 1,
        hasNext: page < totalPages,
      },
    };
  }

  deleteMany({ tenantId, actorId }: FaqCategoryScope, ids: string[]) {
    return this.repository.softDelete(tenantId, ids, actorId, new Date());
  }

  async restoreMany({ tenantId, actorId }: FaqCategoryScope, ids: string[]) {
    try {
      return await this.repository.restore(tenantId, ids, actorId, new Date());
    } catch (error) {
      if (this.isPrismaError(error, 'P2002')) throw this.conflict();
      throw error;
    }
  }

  purgeMany({ tenantId }: FaqCategoryScope, ids: string[]) {
    return this.repository.purge(tenantId, ids);
  }

  reorder({ tenantId, actorId }: FaqCategoryScope, orderedIds: string[]) {
    return this.repository.reorder(tenantId, orderedIds, actorId);
  }
}
