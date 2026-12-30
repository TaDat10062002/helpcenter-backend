import { Injectable } from '@nestjs/common';
import { toSearchText } from '../../../common/utils/text.js';
import { Prisma } from '../../../generated/prisma/client.js';
import type { CreateFaqDto } from './dto/create-faq.dto.js';
import type { ListFaqsQueryDto } from './dto/list-faqs-query.dto.js';
import type { ListTrashedFaqsQueryDto } from './dto/list-trashed-faqs-query.dto.js';
import type { UpdateFaqDto } from './dto/update-faq.dto.js';
import { FaqErrorCode, faqError, questionTaken } from './errors/faq-errors.js';
import {
  FaqsRepository,
  type FaqDetailRow,
  type FaqFilters,
  type FaqRow,
} from './faqs.repository.js';
import type { FaqScope } from './utils/faq-scope.js';

@Injectable()
export class FaqsService {
  constructor(private readonly repository: FaqsRepository) {}

  private summary(row: FaqRow) {
    return {
      id: row.id,
      question: row.question,
      status: row.status,
      faqCategory: row.faq_category,
      owner: row.owner,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.creator,
      updatedBy: row.updater,
      deletedBy: row.deleter,
    };
  }

  private detail(row: FaqDetailRow) {
    return { ...this.summary(row), answer: row.answer };
  }

  // The unique index rejects two writes that raced past the duplicate check.
  private async guarded<T>(work: Promise<T>) {
    try {
      return await work;
    } catch (error) {
      throw error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
        ? questionTaken()
        : error;
    }
  }

  async create(scope: FaqScope, dto: CreateFaqDto) {
    return this.detail(
      await this.guarded(this.repository.create(scope, dto, new Date())),
    );
  }

  async update(scope: FaqScope, id: string, dto: UpdateFaqDto) {
    return this.detail(
      await this.guarded(this.repository.update(scope, id, dto, new Date())),
    );
  }

  async move(scope: FaqScope, id: string, faqCategoryId: string) {
    return this.summary(
      await this.guarded(
        this.repository.move(scope, id, faqCategoryId, new Date()),
      ),
    );
  }

  async changeOwner(scope: FaqScope, id: string, ownerId: string) {
    return this.summary(
      await this.repository.changeOwner(scope, id, ownerId, new Date()),
    );
  }

  async publish(scope: FaqScope, id: string) {
    return this.summary(await this.repository.publish(scope, id, new Date()));
  }

  async unpublish(scope: FaqScope, id: string) {
    return this.summary(await this.repository.unpublish(scope, id, new Date()));
  }

  async findOne(scope: FaqScope, id: string) {
    return this.detail(await this.repository.findLive(scope, id));
  }

  list(scope: FaqScope, query: ListFaqsQueryDto) {
    return this.page(scope, query, { status: query.status });
  }

  listTrash(scope: FaqScope, query: ListTrashedFaqsQueryDto) {
    return this.page(scope, query, { status: 'DELETED' });
  }

  listHidden(scope: FaqScope, query: ListTrashedFaqsQueryDto) {
    return this.page(scope, query, { hidden: true });
  }

  private async page(
    scope: FaqScope,
    query: ListTrashedFaqsQueryDto,
    filters: Pick<FaqFilters, 'status' | 'hidden'>,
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
      throw faqError(
        FaqErrorCode.INVALID_PAGINATION,
        'Invalid page or limit.',
        400,
      );
    const [items, total] = await this.repository.list(scope, page, limit, {
      ...filters,
      search: query.search ? toSearchText(query.search) : undefined,
      faqCategoryId: query.faqCategoryId,
      ownerId: query.ownerId,
    });
    const totalPages = Math.ceil(total / limit);
    return {
      items: items.map((item) => this.summary(item)),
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

  deleteMany(scope: FaqScope, ids: string[]) {
    return this.repository.softDelete(scope, ids, new Date());
  }

  restoreMany(scope: FaqScope, ids: string[]) {
    return this.guarded(this.repository.restore(scope, ids, new Date()));
  }

  purgeMany(scope: FaqScope, ids: string[]) {
    return this.repository.purgeMany(scope, ids);
  }
}
