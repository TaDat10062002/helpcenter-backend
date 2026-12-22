import { Injectable } from '@nestjs/common';
import { toSearchText } from '../../../common/utils/text.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';
import { ArticleErrorCode, articleError } from './errors/article-errors.js';
import type { ArticleScope } from './utils/article-scope.js';

type Tx = Prisma.TransactionClient;

const actor = { select: { id: true, name: true } } as const;

const articleSelect = {
  id: true,
  title: true,
  slug: true,
  status: true,
  current_version: true,
  published_version: true,
  created_at: true,
  updated_at: true,
  section: {
    select: {
      id: true,
      name: true,
      status: true,
      category: { select: { id: true, name: true, status: true } },
    },
  },
  owner: actor,
  creator: actor,
  updater: actor,
  deleter: actor,
  // The current version is always the newest one, also after a purge.
  revisions: {
    select: { created_at: true },
    orderBy: { version: 'desc' },
    take: 1,
  },
} as const;

export type ArticleRow = Prisma.articlesGetPayload<{
  select: typeof articleSelect;
}>;

const revisionSelect = {
  version: true,
  title: true,
  restored_from: true,
  created_at: true,
  creator: actor,
} as const;

// The version a client was looking at. A version can be saved again under the
// same number, so its save time is compared too when it is known.
export interface BaseVersion {
  version: number;
  savedAt?: Date;
}

export interface ArticleFilters {
  status?: 'PRIVATE' | 'PUBLISHED' | 'DELETED';
  // Only articles that are not deleted but hidden by this deleted parent.
  hiddenBy?: 'CATEGORY' | 'SECTION';
  search?: string;
  categoryId?: string;
  sectionId?: string;
  ownerId?: string;
}

// An article is live only while its section and category are live too.
const inLiveParents = {
  section: {
    status: { not: 'DELETED' },
    category: { status: { not: 'DELETED' } },
  },
} satisfies Prisma.articlesWhereInput;

const inDeletedParent = {
  SECTION: { section: { status: 'DELETED' } },
  CATEGORY: { section: { category: { status: 'DELETED' } } },
} satisfies Record<string, Prisma.articlesWhereInput>;

// Part of every article query: the tenant, and the owner for `.own` permissions.
const inScope = (scope: ArticleScope) => ({
  tenant_id: scope.tenantId,
  ...(scope.ownerId ? { owner_id: scope.ownerId } : {}),
});

const oneInScope = (scope: ArticleScope, id: string) => ({
  tenant_id_id: { tenant_id: scope.tenantId, id },
  ...inScope(scope),
});

const uuids = (ids: string[]) =>
  Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));

const notFound = () =>
  articleError(ArticleErrorCode.NOT_FOUND, 'Article not found.', 404);

const notAllowed = () =>
  articleError(
    ArticleErrorCode.STATUS_NOT_ALLOWED,
    'Article status does not allow this operation.',
    409,
  );

const versionConflict = () =>
  articleError(
    ArticleErrorCode.VERSION_CONFLICT,
    'Article has changed since this version.',
    409,
  );

const assertBase = (current: ArticleRow, { version, savedAt }: BaseVersion) => {
  if (
    current.current_version !== version ||
    (savedAt && current.revisions[0].created_at.getTime() !== savedAt.getTime())
  )
    throw versionConflict();
};

const revisionInUse = (message: string) =>
  articleError(ArticleErrorCode.REVISION_IN_USE, message, 409);

// The list does not show a hidden article, so the message says where it is.
const duplicate = (field: 'title' | 'slug', hidden: boolean) =>
  articleError(
    field === 'title'
      ? ArticleErrorCode.TITLE_ALREADY_EXISTS
      : ArticleErrorCode.SLUG_ALREADY_EXISTS,
    `Article ${field} already exists.${hidden ? ' The other article is in a deleted section or category.' : ''}`,
    409,
  );

const assertSectionLive = (section: {
  status: string;
  category: { status: string };
}) => {
  if (section.status === 'DELETED')
    throw articleError(
      ArticleErrorCode.SECTION_DELETED,
      'Section is deleted.',
      409,
    );
  if (section.category.status === 'DELETED')
    throw articleError(
      ArticleErrorCode.CATEGORY_DELETED,
      'Category is deleted.',
      409,
    );
};

@Injectable()
export class ArticlesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Writes of one tenant run one at a time, so duplicate and version checks stay correct.
  private write<T>(tenantId: string, work: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  list(
    scope: ArticleScope,
    page: number,
    limit: number,
    {
      status,
      hiddenBy,
      search,
      categoryId,
      sectionId,
      ownerId,
    }: ArticleFilters,
  ) {
    const where: Prisma.articlesWhereInput = {
      ...inScope(scope),
      status: status ?? { not: 'DELETED' },
      // The trash also shows articles whose section or category is deleted.
      ...(status === 'DELETED'
        ? {}
        : hiddenBy
          ? inDeletedParent[hiddenBy]
          : inLiveParents),
      ...(categoryId ? { category_id: categoryId } : {}),
      ...(sectionId ? { section_id: sectionId } : {}),
      // Prisma leaves LIKE wildcards as they are, so escape them here.
      ...(search
        ? { title_search: { contains: search.replace(/[\\%_]/g, '\\$&') } }
        : {}),
      // Kept apart from the scope so the filter cannot replace its owner.
      ...(ownerId ? { AND: { owner_id: ownerId } } : {}),
    };
    return this.prisma.$transaction([
      this.prisma.articles.findMany({
        where,
        select: articleSelect,
        orderBy: [{ updated_at: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.articles.count({ where }),
    ]);
  }

  // Deleted articles and those hidden by a deleted parent are not found.
  async findLive(scope: ArticleScope, id: string) {
    const row = await this.prisma.articles.findFirst({
      where: {
        id,
        ...inScope(scope),
        status: { not: 'DELETED' },
        ...inLiveParents,
      },
      select: articleSelect,
    });
    if (!row) throw notFound();
    return row;
  }

  async findRevision(tenantId: string, id: string, version: number) {
    const row = await this.prisma.article_revisions.findFirst({
      where: { tenant_id: tenantId, article_id: id, version },
      select: { ...revisionSelect, content: true },
    });
    if (!row) throw this.revisionNotFound();
    return row;
  }

  listRevisions(tenantId: string, id: string, page: number, limit: number) {
    const where = { tenant_id: tenantId, article_id: id };
    return this.prisma.$transaction([
      this.prisma.article_revisions.findMany({
        where,
        select: revisionSelect,
        orderBy: { version: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.article_revisions.count({ where }),
    ]);
  }

  create(
    { tenantId, actorId }: ArticleScope,
    data: { sectionId: string; title: string; slug: string; content: string },
    now: Date,
  ) {
    return this.write(tenantId, async (tx) => {
      const categoryId = await this.findLiveSectionCategory(
        tx,
        tenantId,
        data.sectionId,
      );
      await this.assertUnique(tx, tenantId, data);
      const { id } = await tx.articles.create({
        data: {
          tenant_id: tenantId,
          category_id: categoryId,
          section_id: data.sectionId,
          owner_id: actorId,
          title: data.title,
          title_search: toSearchText(data.title),
          slug: data.slug,
          created_at: now,
          updated_at: now,
          created_by: actorId,
          updated_by: actorId,
        },
        select: { id: true },
      });
      await tx.article_revisions.create({
        data: {
          tenant_id: tenantId,
          article_id: id,
          version: 1,
          title: data.title,
          content: data.content,
          created_by: actorId,
          created_at: now,
        },
        select: { version: true },
      });
      return this.reread(tx, tenantId, id);
    });
  }

  update(
    scope: ArticleScope,
    id: string,
    base: BaseVersion,
    changes: {
      title?: string;
      slug?: string;
      content?: string;
      overwrite?: boolean;
    },
    now: Date,
  ) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      assertBase(current, base);
      return this.save(tx, scope, current, changes, now);
    });
  }

  // Removes versions for good. Versions that do not exist are skipped.
  // When the current version goes, the newest one left takes its place.
  // When only one version is left, it becomes version 1.
  purgeRevisions(
    scope: ArticleScope,
    id: string,
    versions: number[],
    now: Date,
  ) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (versions.some((version) => version === current.published_version))
        throw revisionInUse('The published version cannot be deleted.');
      const ofArticle = { tenant_id: scope.tenantId, article_id: id };
      let currentVersion = current.current_version;
      if (versions.includes(currentVersion)) {
        const next = await tx.article_revisions.findFirst({
          where: { ...ofArticle, version: { notIn: versions } },
          select: { version: true, title: true },
          orderBy: { version: 'desc' },
        });
        if (!next) throw revisionInUse('The only version cannot be deleted.');
        const { title } = next;
        await this.assertUnique(
          tx,
          scope.tenantId,
          { title, slug: current.slug },
          id,
        );
        await this.updateOne(tx, scope, id, now, {
          title,
          title_search: toSearchText(title),
          current_version: next.version,
        });
        currentVersion = next.version;
      }
      const { count } = await tx.article_revisions.deleteMany({
        where: { ...ofArticle, version: { in: versions } },
      });
      const isOnlyOne =
        count > 0 &&
        (await tx.article_revisions.count({ where: ofArticle })) === 1;
      if (!isOnlyOne || currentVersion === 1) return { count, currentVersion };

      // published_version references the row, so its number cannot be changed
      // in place: copy it, point the article to the copy, delete the original.
      const last = await tx.article_revisions.findFirstOrThrow({
        where: ofArticle,
      });
      await tx.article_revisions.create({
        // The version it was restored from no longer exists.
        data: { ...last, version: 1, restored_from: null },
      });
      await tx.articles.updateMany({
        where: { tenant_id: scope.tenantId, id },
        data: {
          current_version: 1,
          published_version: current.published_version === null ? null : 1,
        },
      });
      await tx.article_revisions.deleteMany({
        where: { ...ofArticle, version: last.version },
      });
      return { count, currentVersion: 1 };
    });
  }

  move(scope: ArticleScope, id: string, sectionId: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.section.id === sectionId)
        throw articleError(
          ArticleErrorCode.SAME_SECTION,
          'Article is already in this section.',
          400,
        );
      const categoryId = await this.findLiveSectionCategory(
        tx,
        scope.tenantId,
        sectionId,
      );
      return this.updateOne(tx, scope, id, now, {
        section_id: sectionId,
        category_id: categoryId,
      });
    });
  }

  changeOwner(scope: ArticleScope, id: string, ownerId: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.owner.id === ownerId)
        throw articleError(
          ArticleErrorCode.SAME_OWNER,
          'User already owns this article.',
          400,
        );
      const owner = await tx.users.findFirst({
        where: { id: ownerId, tenant_id: scope.tenantId },
        select: { status: true },
      });
      if (!owner)
        throw articleError(
          ArticleErrorCode.OWNER_NOT_FOUND,
          'User not found.',
          404,
        );
      if (owner.status !== 'ACTIVE')
        throw articleError(
          ArticleErrorCode.OWNER_NOT_ACTIVE,
          'User is not active.',
          409,
        );
      return this.updateOne(tx, scope, id, now, { owner_id: ownerId });
    });
  }

  publish(scope: ArticleScope, id: string, base: BaseVersion, now: Date) {
    const { version } = base;
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      assertBase(current, base);
      if (current.published_version === version) return current;
      return this.updateOne(tx, scope, id, now, {
        status: 'PUBLISHED',
        published_version: version,
      });
    });
  }

  unpublish(scope: ArticleScope, id: string, now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const current = await this.findEditable(tx, scope, id);
      if (current.status !== 'PUBLISHED') throw notAllowed();
      return this.updateOne(tx, scope, id, now, {
        status: 'PRIVATE',
        published_version: null,
      });
    });
  }

  softDelete(scope: ArticleScope, ids: string[], now: Date) {
    return this.write(scope.tenantId, (tx) =>
      tx.articles.updateMany({
        where: {
          ...inScope(scope),
          id: { in: ids },
          status: { not: 'DELETED' },
          ...inLiveParents,
        },
        data: {
          status: 'DELETED',
          published_version: null,
          updated_at: now,
          updated_by: scope.actorId,
          deleted_by: scope.actorId,
        },
      }),
    );
  }

  // Restores as PRIVATE. A deleted parent or one duplicate restores nothing.
  restore(scope: ArticleScope, ids: string[], now: Date) {
    return this.write(scope.tenantId, async (tx) => {
      const rows = await tx.articles.findMany({
        where: { ...inScope(scope), id: { in: ids }, status: 'DELETED' },
        select: {
          id: true,
          section: {
            select: { status: true, category: { select: { status: true } } },
          },
        },
      });
      if (!rows.length) return { count: 0 };
      for (const row of rows) assertSectionLive(row.section);
      const restored = rows.map((row) => row.id);
      await this.assertRestorable(tx, scope.tenantId, restored);
      return tx.articles.updateMany({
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

  // Takes deleted articles and those hidden by a deleted parent, never live ones.
  // Revisions go with their article through the foreign key.
  purgeMany(scope: ArticleScope, ids: string[]) {
    return this.write(scope.tenantId, (tx) =>
      tx.articles.deleteMany({
        where: {
          ...inScope(scope),
          id: { in: ids },
          OR: [
            { status: 'DELETED' },
            inDeletedParent.SECTION,
            inDeletedParent.CATEGORY,
          ],
        },
      }),
    );
  }

  private revisionNotFound() {
    return articleError(
      ArticleErrorCode.REVISION_NOT_FOUND,
      'Revision not found.',
      404,
    );
  }

  private async findEditable(tx: Tx, scope: ArticleScope, id: string) {
    const current = await tx.articles.findFirst({
      where: { id, ...inScope(scope) },
      select: articleSelect,
    });
    if (!current) throw notFound();
    if (current.status === 'DELETED') throw notAllowed();
    assertSectionLive(current.section);
    return current;
  }

  // Prisma reads relations selected in create() or update() back by id alone,
  // so writes select only the id and the row is read here with its tenant.
  private reread(tx: Tx, tenantId: string, id: string) {
    return tx.articles.findFirstOrThrow({
      where: { id, tenant_id: tenantId },
      select: articleSelect,
    });
  }

  private async updateOne(
    tx: Tx,
    scope: ArticleScope,
    id: string,
    now: Date,
    data: Prisma.articlesUncheckedUpdateInput,
  ) {
    await tx.articles.update({
      where: oneInScope(scope, id),
      data: { ...data, updated_by: scope.actorId, updated_at: now },
      select: { id: true },
    });
    return this.reread(tx, scope.tenantId, id);
  }

  // Adds a revision, or saves into the current one with `overwrite`, only when
  // the title or content really changes.
  // The published version never changes here.
  private async save(
    tx: Tx,
    scope: ArticleScope,
    current: ArticleRow,
    changes: {
      title?: string;
      slug?: string;
      content?: string;
      overwrite?: boolean;
    },
    now: Date,
  ) {
    const { tenantId, actorId } = scope;
    const { title = current.title, slug = current.slug } = changes;
    const slugChanged = slug !== current.slug;
    if (slugChanged && current.status === 'PUBLISHED')
      throw articleError(
        ArticleErrorCode.SLUG_LOCKED,
        'Slug cannot change while the article is published.',
        409,
      );
    await this.assertUnique(tx, tenantId, { title, slug }, current.id);

    const latest = await tx.article_revisions.findFirstOrThrow({
      where: {
        tenant_id: tenantId,
        article_id: current.id,
        version: current.current_version,
      },
      select: { content: true },
    });
    const { content = latest.content } = changes;
    const revised = title !== current.title || content !== latest.content;
    if (!revised && !slugChanged) return current;

    const overwrite = revised && changes.overwrite === true;
    if (overwrite && current.published_version === current.current_version)
      throw revisionInUse('The published version cannot be overwritten.');
    const version = current.current_version + (revised && !overwrite ? 1 : 0);
    if (overwrite)
      await tx.article_revisions.updateMany({
        where: { tenant_id: tenantId, article_id: current.id, version },
        data: {
          title,
          content,
          // It is no longer a copy of the restored version.
          restored_from: null,
          created_by: actorId,
          created_at: now,
        },
      });
    else if (revised)
      await tx.article_revisions.create({
        data: {
          tenant_id: tenantId,
          article_id: current.id,
          version,
          title,
          content,
          created_by: actorId,
          created_at: now,
        },
        select: { version: true },
      });
    return this.updateOne(tx, scope, current.id, now, {
      title,
      title_search: toSearchText(title),
      slug,
      current_version: version,
    });
  }

  private async findLiveSectionCategory(
    tx: Tx,
    tenantId: string,
    sectionId: string,
  ) {
    const section = await tx.sections.findFirst({
      where: { id: sectionId, tenant_id: tenantId },
      select: {
        status: true,
        category_id: true,
        category: { select: { status: true } },
      },
    });
    if (!section)
      throw articleError(
        ArticleErrorCode.SECTION_NOT_FOUND,
        'Section not found.',
        404,
      );
    assertSectionLive(section);
    return section.category_id;
  }

  // Titles are compared with lower() to match the unique index.
  private async assertUnique(
    tx: Tx,
    tenantId: string,
    { title, slug }: { title: string; slug: string },
    excludeId?: string,
  ) {
    const [taken] = await tx.$queryRaw<
      { same_title: boolean; hidden: boolean }[]
    >(Prisma.sql`
      SELECT lower(a.title) = lower(${title}) AS same_title,
        (s.status = 'DELETED' OR c.status = 'DELETED') AS hidden
      FROM articles a
      JOIN sections s ON s.tenant_id = a.tenant_id AND s.id = a.section_id
      JOIN categories c ON c.tenant_id = a.tenant_id AND c.id = a.category_id
      WHERE a.tenant_id = ${tenantId}::uuid AND a.status <> 'DELETED'
        AND (lower(a.title) = lower(${title}) OR a.slug = ${slug})
        ${excludeId ? Prisma.sql`AND a.id <> ${excludeId}::uuid` : Prisma.empty}
      ORDER BY same_title DESC
      LIMIT 1`);
    if (taken)
      throw duplicate(taken.same_title ? 'title' : 'slug', taken.hidden);
  }

  // Compares the restored articles with live ones and with each other.
  private async assertRestorable(tx: Tx, tenantId: string, ids: string[]) {
    const [taken] = await tx.$queryRaw<
      { same_title: boolean; hidden: boolean }[]
    >(Prisma.sql`
      SELECT lower(a.title) = lower(r.title) AS same_title,
        (s.status = 'DELETED' OR c.status = 'DELETED') AS hidden
      FROM articles r
      JOIN articles a ON a.tenant_id = r.tenant_id AND a.id <> r.id
        AND (lower(a.title) = lower(r.title) OR a.slug = r.slug)
        AND (a.status <> 'DELETED' OR a.id IN (${uuids(ids)}))
      JOIN sections s ON s.tenant_id = a.tenant_id AND s.id = a.section_id
      JOIN categories c ON c.tenant_id = a.tenant_id AND c.id = a.category_id
      WHERE r.tenant_id = ${tenantId}::uuid AND r.id IN (${uuids(ids)})
      ORDER BY same_title DESC
      LIMIT 1`);
    if (taken)
      throw duplicate(taken.same_title ? 'title' : 'slug', taken.hidden);
  }
}
