import { Injectable } from '@nestjs/common';
import { toSearchText } from '../../../common/utils/text.js';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  ArticlesRepository,
  type ArticleFilters,
  type ArticleRow,
} from './articles.repository.js';
import type { CreateArticleDto } from './dto/create-article.dto.js';
import type { ListArticlesQueryDto } from './dto/list-articles-query.dto.js';
import type { ListRevisionsQueryDto } from './dto/list-revisions-query.dto.js';
import type { ListHiddenArticlesQueryDto } from './dto/list-hidden-articles-query.dto.js';
import type { ListTrashedArticlesQueryDto } from './dto/list-trashed-articles-query.dto.js';
import type { PublishArticleDto } from './dto/publish-article.dto.js';
import type { UpdateArticleDto } from './dto/update-article.dto.js';
import { ArticleErrorCode, articleError } from './errors/article-errors.js';
import type { ArticleScope } from './utils/article-scope.js';

@Injectable()
export class ArticlesService {
  constructor(private readonly repository: ArticlesRepository) {}

  // Without the content: lists and writes never return it.
  private summary(row: ArticleRow) {
    const { category, ...section } = row.section;
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      status: row.status,
      currentVersion: row.current_version,
      currentVersionSavedAt: row.revisions[0].created_at,
      publishedVersion: row.published_version,
      hasUnpublishedChanges:
        row.published_version !== null &&
        row.published_version !== row.current_version,
      section: { id: section.id, name: section.name, status: section.status },
      category: {
        id: category.id,
        name: category.name,
        status: category.status,
      },
      owner: row.owner,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.creator,
      updatedBy: row.updater,
      deletedBy: row.deleter,
    };
  }

  // The unique indexes reject two writes that raced past the duplicate checks.
  private async save(work: Promise<ArticleRow>) {
    try {
      return this.summary(await work);
    } catch (error) {
      throw this.asConflict(error);
    }
  }

  private asConflict(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
      ? articleError(
          ArticleErrorCode.TITLE_OR_SLUG_ALREADY_EXISTS,
          'Article title or slug already exists.',
          409,
        )
      : error;
  }

  create(scope: ArticleScope, dto: CreateArticleDto) {
    return this.save(this.repository.create(scope, dto, new Date()));
  }

  update(
    scope: ArticleScope,
    id: string,
    {
      baseVersion,
      baseSavedAt,
      saveMode,
      title,
      slug,
      content,
    }: UpdateArticleDto,
  ) {
    return this.save(
      this.repository.update(
        scope,
        id,
        {
          version: baseVersion,
          savedAt: baseSavedAt ? new Date(baseSavedAt) : undefined,
        },
        { title, slug, content, overwrite: saveMode === 'CURRENT_VERSION' },
        new Date(),
      ),
    );
  }

  move(scope: ArticleScope, id: string, sectionId: string) {
    return this.save(this.repository.move(scope, id, sectionId, new Date()));
  }

  changeOwner(scope: ArticleScope, id: string, ownerId: string) {
    return this.save(
      this.repository.changeOwner(scope, id, ownerId, new Date()),
    );
  }

  publish(
    scope: ArticleScope,
    id: string,
    { version, savedAt }: PublishArticleDto,
  ) {
    const base = { version, savedAt: savedAt ? new Date(savedAt) : undefined };
    return this.save(this.repository.publish(scope, id, base, new Date()));
  }

  unpublish(scope: ArticleScope, id: string) {
    return this.save(this.repository.unpublish(scope, id, new Date()));
  }

  async purgeRevisions(scope: ArticleScope, id: string, versions: number[]) {
    try {
      return await this.repository.purgeRevisions(
        scope,
        id,
        versions,
        new Date(),
      );
    } catch (error) {
      throw this.asConflict(error);
    }
  }

  async findOne(scope: ArticleScope, id: string) {
    const row = await this.repository.findLive(scope, id);
    const { content } = await this.repository.findRevision(
      scope.tenantId,
      id,
      row.current_version,
    );
    return { ...this.summary(row), content };
  }

  list(scope: ArticleScope, query: ListArticlesQueryDto) {
    return this.page(scope, query, { status: query.status });
  }

  listTrash(scope: ArticleScope, query: ListTrashedArticlesQueryDto) {
    return this.page(scope, query, { status: 'DELETED' });
  }

  listHidden(scope: ArticleScope, query: ListHiddenArticlesQueryDto) {
    return this.page(scope, query, { hiddenBy: query.hiddenBy });
  }

  private async page(
    scope: ArticleScope,
    query: ListTrashedArticlesQueryDto,
    filters: Pick<ArticleFilters, 'status' | 'hiddenBy'>,
  ) {
    const { page, limit } = this.pageOf(query);
    const [items, total] = await this.repository.list(scope, page, limit, {
      ...filters,
      search: query.search ? toSearchText(query.search) : undefined,
      categoryId: query.categoryId,
      sectionId: query.sectionId,
      ownerId: query.ownerId,
    });
    return {
      items: items.map((item) => this.summary(item)),
      pagination: this.pagination(page, limit, total),
    };
  }

  async listRevisions(
    scope: ArticleScope,
    id: string,
    query: ListRevisionsQueryDto,
  ) {
    const { page, limit } = this.pageOf(query);
    const article = await this.repository.findLive(scope, id);
    const [items, total] = await this.repository.listRevisions(
      scope.tenantId,
      id,
      page,
      limit,
    );
    return {
      items: items.map((item) => this.revision(article, item)),
      pagination: this.pagination(page, limit, total),
    };
  }

  async findRevision(scope: ArticleScope, id: string, version: number) {
    const article = await this.repository.findLive(scope, id);
    const row = await this.repository.findRevision(scope.tenantId, id, version);
    return { ...this.revision(article, row), content: row.content };
  }

  private revision(
    article: ArticleRow,
    row: {
      version: number;
      title: string;
      restored_from: number | null;
      created_at: Date;
      creator: { id: string; name: string };
    },
  ) {
    return {
      version: row.version,
      title: row.title,
      restoredFrom: row.restored_from,
      isCurrent: row.version === article.current_version,
      isPublished: row.version === article.published_version,
      createdAt: row.created_at,
      createdBy: row.creator,
    };
  }

  private pageOf(query: ListRevisionsQueryDto) {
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
      throw articleError(
        ArticleErrorCode.INVALID_PAGINATION,
        'Invalid page or limit.',
        400,
      );
    return { page, limit };
  }

  private pagination(page: number, limit: number, total: number) {
    const totalPages = Math.ceil(total / limit);
    return {
      page,
      limit,
      total,
      totalPages,
      hasPrevious: page > 1,
      hasNext: page < totalPages,
    };
  }

  deleteMany(scope: ArticleScope, ids: string[]) {
    return this.repository.softDelete(scope, ids, new Date());
  }

  async restoreMany(scope: ArticleScope, ids: string[]) {
    try {
      return await this.repository.restore(scope, ids, new Date());
    } catch (error) {
      throw this.asConflict(error);
    }
  }

  purgeMany(scope: ArticleScope, ids: string[]) {
    return this.repository.purgeMany(scope, ids);
  }
}
