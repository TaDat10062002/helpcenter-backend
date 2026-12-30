import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { HttpExceptionFilter } from '../../../../common/filters/indext.js';
import { SuccessResponseInterceptor } from '../../../../common/response/success-response.interceptor.js';
import { PrismaClient } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { CategoriesModule } from '../../categories/categories.module.js';
import { SectionsModule } from '../../sections/sections.module.js';
import { ArticlesModule } from '../articles.module.js';

// Needs a migrated, disposable database. Writes are committed, so that locks and
// rollbacks are real, and everything of the two random tenants is removed at the end.
const url = process.env.CATEGORY_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

const actions = [
  'read',
  'trash.read',
  'update',
  'move',
  'delete',
  'restore',
  'purge',
  'revision.read',
];
const own = actions.map((action) => `article.${action}.own`);
const all = actions.map((action) => `article.${action}.all`);
const common = [
  'article.create',
  'article.publish',
  'article.change_owner',
  'section.move',
  'section.delete',
  'section.restore',
  'section.purge',
  'category.delete',
  'category.restore',
  'category.purge',
];

suite('Articles against PostgreSQL', () => {
  let app: INestApplication;
  let client: PrismaClient<'query'>;
  const queries: string[] = [];
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const alice = randomUUID();
  const bob = randomUUID();
  const inactive = randomUUID();
  const carol = randomUUID();
  let actor = alice;
  let tenant = tenantId;
  let codes = [...all, ...common];
  const as = (
    userId: string,
    permissions: string[] = all,
    inTenant = tenantId,
  ) => {
    actor = userId;
    tenant = inTenant;
    codes = [...permissions, ...common];
  };

  const base = '/workspace/articles';
  const http = () => request(app.getHttpServer());
  const text = (value: string) => `${value} ${randomUUID().slice(0, 8)}`;
  let position = 0;
  const category = async (inTenant = tenantId, by = alice) =>
    (
      await client.categories.create({
        data: {
          tenant_id: inTenant,
          name: text('Category'),
          name_search: 'category',
          slug: randomUUID(),
          position: ++position,
          created_by: by,
          updated_by: by,
        },
      })
    ).id;
  const section = async (categoryId: string, inTenant = tenantId, by = alice) =>
    (
      await client.sections.create({
        data: {
          tenant_id: inTenant,
          category_id: categoryId,
          name: text('Section'),
          name_search: 'section',
          slug: randomUUID(),
          created_by: by,
          updated_by: by,
        },
      })
    ).id;
  const place = async () => {
    const categoryId = await category();
    return { categoryId, sectionId: await section(categoryId) };
  };
  const create = (
    sectionId: string,
    title: string,
    slug: string = randomUUID(),
    content = '# One',
  ) => http().post(base).send({ sectionId, title, slug, content });
  const made = async (...args: Parameters<typeof create>) =>
    (await create(...args).expect(201)).body.data;
  const patch = (id: string, body: object) =>
    http().patch(`${base}/${id}`).send(body);
  const publish = (id: string, version: number) =>
    http().post(`${base}/${id}/publish`).send({ version });
  const bulk = (method: 'delete' | 'post', path: string, ids: string[]) =>
    http()[method](`/workspace/${path}`).send({ selectedIds: ids });
  const trash = async (...ids: string[]) =>
    (await bulk('delete', 'articles/bulk', ids).expect(200)).body.data.count;
  const get = async (path: string) =>
    (await http().get(`${base}${path}`).expect(200)).body.data;
  const ids = async (query: string) =>
    (await get(query)).items.map((item: { id: string }) => item.id);
  const stored = (id: string) =>
    client.articles.findUniqueOrThrow({
      where: { tenant_id_id: { tenant_id: tenantId, id } },
      include: { revisions: { orderBy: { version: 'asc' } } },
    });
  const fails = async (test: request.Test, status: number, code: string) => {
    const response = await test.expect(status);
    expect(response.body.code).toBe(code);
    return response.body.message as string;
  };

  beforeAll(async () => {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
      log: [{ emit: 'event', level: 'query' }],
    });
    for (const [id, name] of [
      [tenantId, 'one'],
      [otherTenantId, 'two'],
    ])
      await client.tenants.create({
        data: {
          id,
          name,
          slug: `article-test-${id}`,
          email: `${id}@article.test`,
        },
      });
    for (const [id, name, tenant_id, status] of [
      [alice, 'Alice', tenantId, 'ACTIVE'],
      [bob, 'Bob', tenantId, 'ACTIVE'],
      [inactive, 'Ivan', tenantId, 'INACTIVE'],
      [carol, 'Carol', otherTenantId, 'ACTIVE'],
    ] as const)
      await client.users.create({
        data: {
          id,
          name,
          tenant_id,
          status,
          email: `${id}@article.test`,
          password_hash: 'unused',
        },
      });

    const module = await Test.createTestingModule({
      imports: [ArticlesModule, SectionsModule, CategoriesModule],
      providers: [
        ...authorizationProviders(async () => ({
          ...testIdentity('EDITOR', tenant, codes),
          id: actor,
        })),
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: SuccessResponseInterceptor },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(client)
      .compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.session = { userId: actor } as Request['session'];
      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: () => new BadRequestException('Validation failed'),
      }),
    );
    await app.init();
    client.$on('query', (event) => queries.push(event.query));
  }, 60_000);

  beforeEach(() => as(alice));

  afterAll(async () => {
    await app?.close();
    if (!client) return;
    const where = { tenant_id: { in: [tenantId, otherTenantId] } };
    await client.articles.deleteMany({ where });
    await client.sections.deleteMany({ where });
    await client.categories.deleteMany({ where });
    await client.users.deleteMany({ where });
    await client.tenants.deleteMany({
      where: { id: { in: [tenantId, otherTenantId] } },
    });
    await client.$disconnect();
  }, 60_000);

  it('lets the database refuse broken rows', async () => {
    const { categoryId, sectionId } = await place();
    const foreignCategory = await category(otherTenantId, carol);
    const foreignSection = await section(foreignCategory, otherTenantId, carol);
    const insert = (change: object) =>
      client.articles.create({
        data: {
          tenant_id: tenantId,
          category_id: categoryId,
          section_id: sectionId,
          owner_id: alice,
          title: text('Row'),
          title_search: 'row',
          slug: randomUUID(),
          created_by: alice,
          updated_by: alice,
          ...change,
        },
      });
    const violation = (name: string) => new RegExp(name);
    await expect(
      insert({ category_id: foreignCategory, section_id: foreignSection }),
    ).rejects.toThrow(violation('articles_section_fkey'));
    await expect(insert({ category_id: await category() })).rejects.toThrow(
      violation('articles_section_fkey'),
    );
    await expect(insert({ owner_id: carol })).rejects.toThrow(
      violation('articles_owner_fkey'),
    );
    await expect(insert({ status: 'PUBLISHED' })).rejects.toThrow(
      violation('articles_published_status_check'),
    );
    await expect(insert({ published_version: 1 })).rejects.toThrow(
      violation('articles_published_status_check'),
    );
    await expect(
      insert({ status: 'PUBLISHED', published_version: 2 }),
    ).rejects.toThrow(violation('articles_versions_check'));
    await expect(
      insert({ status: 'PUBLISHED', published_version: 1 }),
    ).rejects.toThrow(violation('articles_published_version_fkey'));
    const row = await insert({});
    await client.articles.delete({ where: { id: row.id } });
  }, 60_000);

  it('creates articles and reads the Markdown back unchanged', async () => {
    const { categoryId, sectionId } = await place();
    const markdown =
      '# Tiêu đề  \n\n- một\n  - hai\n\n| a | b |\n| - | - |\n\n```ts\n\tconst a = 1;\n```\n\n';
    const title = text('Cài đặt');
    const article = await made(sectionId, title, randomUUID(), markdown);
    expect(article).toMatchObject({
      title,
      status: 'PRIVATE',
      currentVersion: 1,
      publishedVersion: null,
      hasUnpublishedChanges: false,
      section: { id: sectionId, status: 'PRIVATE' },
      category: { id: categoryId, status: 'PRIVATE' },
      owner: { id: alice, name: 'Alice' },
      createdBy: { id: alice },
      updatedBy: { id: alice },
      deletedBy: null,
    });
    expect(article).not.toHaveProperty('content');
    expect((await get(`/${article.id}`)).content).toBe(markdown);

    await fails(
      create(randomUUID(), text('x')),
      404,
      'ARTICLE_SECTION_NOT_FOUND',
    );
    const deletedSection = await section(categoryId);
    await bulk('delete', 'sections/bulk', [deletedSection]).expect(200);
    await fails(
      create(deletedSection, text('x')),
      409,
      'ARTICLE_SECTION_DELETED',
    );
    const hidden = await place();
    await bulk('delete', 'categories/bulk', [hidden.categoryId]).expect(200);
    await fails(
      create(hidden.sectionId, text('x')),
      409,
      'ARTICLE_CATEGORY_DELETED',
    );
  }, 60_000);

  it('keeps titles and slugs unique in the whole tenant', async () => {
    const one = await place();
    const two = await place();
    const title = text('Cài đặt');
    const slug = randomUUID();
    const article = await made(one.sectionId, title, slug);

    const message = await fails(
      create(two.sectionId, title.toUpperCase()),
      409,
      'ARTICLE_TITLE_ALREADY_EXISTS',
    );
    expect(message).toBe('Article title already exists.');
    await fails(
      create(two.sectionId, text('x'), slug),
      409,
      'ARTICLE_SLUG_ALREADY_EXISTS',
    );
    // Accents make another title.
    const other = await made(two.sectionId, title.replace('Cài', 'Cai'));
    await fails(
      patch(other.id, { baseVersion: 1, title }),
      409,
      'ARTICLE_TITLE_ALREADY_EXISTS',
    );
    expect((await stored(other.id)).current_version).toBe(1);
    // Not a duplicate of itself.
    await patch(article.id, { baseVersion: 1, title, content: 'new' }).expect(
      200,
    );

    // Another tenant is not affected.
    as(carol, all, otherTenantId);
    const foreign = await section(
      await category(otherTenantId, carol),
      otherTenantId,
      carol,
    );
    await made(foreign, title, slug);

    // A hidden article still holds its title, a deleted one does not.
    as(alice);
    await bulk('delete', 'sections/bulk', [one.sectionId]).expect(200);
    expect(
      await fails(
        create(two.sectionId, title),
        409,
        'ARTICLE_TITLE_ALREADY_EXISTS',
      ),
    ).toContain('deleted section or category');
    await bulk('post', 'sections/bulk-restore', [one.sectionId]).expect(200);
    expect(await trash(article.id)).toBe(1);
    await made(two.sectionId, title, slug);
  }, 60_000);

  it('creates only one of two simultaneous duplicates', async () => {
    const { sectionId } = await place();
    const title = text('Đồng thời');
    const responses = await Promise.all([
      create(sectionId, title),
      create(sectionId, title),
      create(sectionId, title),
    ]);
    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([201, 409, 409]);
    expect(
      await client.articles.count({ where: { tenant_id: tenantId, title } }),
    ).toBe(1);
  }, 60_000);

  it('adds versions, detects stale edits and keeps the public version', async () => {
    const { sectionId } = await place();
    const article = await made(
      sectionId,
      text('Phiên bản'),
      'v-' + randomUUID(),
    );
    const id = article.id;

    // Nothing changed: no version and no new update time.
    const same = await patch(id, {
      baseVersion: 1,
      title: article.title,
      slug: article.slug,
      content: '# One',
    }).expect(200);
    expect(same.body.data).toEqual(article);

    as(bob);
    const second = await patch(id, { baseVersion: 1, content: 'Two' }).expect(
      200,
    );
    expect(second.body.data).toMatchObject({
      currentVersion: 2,
      owner: { id: alice },
      createdBy: { id: alice },
      updatedBy: { id: bob },
    });
    await fails(
      patch(id, { baseVersion: 1, content: 'Lost' }),
      409,
      'ARTICLE_VERSION_CONFLICT',
    );

    // Only one of two simultaneous edits of the same version wins.
    const race = await Promise.all([
      patch(id, { baseVersion: 2, content: 'Three' }),
      patch(id, { baseVersion: 2, content: 'Three too' }),
    ]);
    expect(
      race.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409]);

    const slug = randomUUID();
    const renamed = await patch(id, { baseVersion: 3, slug }).expect(200);
    expect(renamed.body.data).toMatchObject({ slug, currentVersion: 3 });

    await fails(publish(id, 2), 409, 'ARTICLE_VERSION_CONFLICT');
    await fails(
      http().post(`${base}/${id}/unpublish`),
      409,
      'ARTICLE_STATUS_NOT_ALLOWED',
    );
    const published = await publish(id, 3).expect(200);
    expect(published.body.data).toMatchObject({
      status: 'PUBLISHED',
      publishedVersion: 3,
      hasUnpublishedChanges: false,
    });
    expect(published.body.data).not.toHaveProperty('content');
    // Publishing again changes nothing.
    as(alice);
    expect((await publish(id, 3).expect(200)).body.data).toEqual(
      published.body.data,
    );

    await fails(
      patch(id, { baseVersion: 3, slug: randomUUID(), content: 'x' }),
      409,
      'ARTICLE_SLUG_LOCKED',
    );
    expect((await stored(id)).current_version).toBe(3);
    await patch(id, { baseVersion: 3, slug, content: 'Four' }).expect(200);
    expect(await get(`/${id}`)).toMatchObject({
      status: 'PUBLISHED',
      currentVersion: 4,
      publishedVersion: 3,
      hasUnpublishedChanges: true,
      content: 'Four',
    });

    const unpublished = await http()
      .post(`${base}/${id}/unpublish`)
      .expect(200);
    expect(unpublished.body.data).toMatchObject({
      status: 'PRIVATE',
      currentVersion: 4,
      publishedVersion: null,
    });
    const { revisions } = await stored(id);
    expect(revisions.map((revision) => revision.version)).toEqual([1, 2, 3, 4]);
    expect(revisions[0].content).toBe('# One');
  }, 60_000);

  it('saves into the current version without losing a concurrent change', async () => {
    const { sectionId } = await place();
    const { id, currentVersionSavedAt: created } = await made(
      sectionId,
      text('Overwrite'),
    );
    const overwrite = (baseSavedAt: string, content: string) =>
      patch(id, {
        baseVersion: 1,
        baseSavedAt,
        saveMode: 'CURRENT_VERSION',
        content,
      });
    expect((await get(`/${id}`)).currentVersionSavedAt).toBe(created);

    as(bob);
    const saved = (await overwrite(created, 'Two').expect(200)).body.data;
    expect(saved).toMatchObject({ currentVersion: 1, updatedBy: { id: bob } });
    expect(saved.currentVersionSavedAt).not.toBe(created);
    expect((await stored(id)).revisions).toMatchObject([
      { version: 1, content: 'Two', created_by: bob },
    ]);

    // The number is still 1, so only the save time shows the change.
    as(alice);
    await fails(overwrite(created, 'Lost'), 409, 'ARTICLE_VERSION_CONFLICT');
    await fails(
      patch(id, { baseVersion: 1, baseSavedAt: created, content: 'Lost' }),
      409,
      'ARTICLE_VERSION_CONFLICT',
    );
    await fails(
      http()
        .post(`${base}/${id}/publish`)
        .send({ version: 1, savedAt: created }),
      409,
      'ARTICLE_VERSION_CONFLICT',
    );
    expect(await get(`/${id}`)).toMatchObject({
      content: 'Two',
      status: 'PRIVATE',
    });
    const race = await Promise.all([
      overwrite(saved.currentVersionSavedAt, 'Three'),
      overwrite(saved.currentVersionSavedAt, 'Three too'),
    ]);
    expect(race.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);

    // Saving the same text again changes nothing.
    const { content, currentVersionSavedAt } = await get(`/${id}`);
    const same = await overwrite(currentVersionSavedAt, content).expect(200);
    expect(same.body.data.currentVersionSavedAt).toBe(currentVersionSavedAt);

    // A public version only changes by publishing.
    await http()
      .post(`${base}/${id}/publish`)
      .send({ version: 1, savedAt: currentVersionSavedAt })
      .expect(200);
    await fails(
      overwrite(currentVersionSavedAt, 'Four'),
      409,
      'ARTICLE_REVISION_IN_USE',
    );
    await patch(id, { baseVersion: 1, content: 'Four' }).expect(200);
    expect((await get(`/${id}/revisions/1`)).content).toBe(content);
  });

  it('purges old versions, never the published one or all of them', async () => {
    const { sectionId } = await place();
    const { id } = await made(sectionId, text('Purge versions'));
    const other = await made(sectionId, text('Other versions'));
    for (const version of [1, 2, 3, 4])
      await patch(id, { baseVersion: version, content: `v${version}` }).expect(
        200,
      );
    await patch(other.id, { baseVersion: 1, content: 'x' }).expect(200);
    const purge = (...versions: number[]) =>
      http().delete(`${base}/${id}/revisions/bulk-purge`).send({ versions });
    const left = async () =>
      (await stored(id)).revisions.map(({ version }) => version);

    await publish(id, 5).expect(200);
    await patch(id, { baseVersion: 5, content: 'v5' }).expect(200);
    await fails(purge(1, 5), 409, 'ARTICLE_REVISION_IN_USE');
    await fails(purge(1, 6, 5), 409, 'ARTICLE_REVISION_IN_USE');
    expect(await left()).toEqual([1, 2, 3, 4, 5, 6]);

    expect((await purge(1, 3, 99).expect(200)).body.data).toEqual({
      count: 2,
      currentVersion: 6,
    });
    expect(await left()).toEqual([2, 4, 5, 6]);
    expect((await get(`/${id}/revisions`)).pagination.total).toBe(4);
    await fails(
      http().get(`${base}/${id}/revisions/1`),
      404,
      'ARTICLE_REVISION_NOT_FOUND',
    );
    expect((await stored(other.id)).revisions).toHaveLength(2);

    as(bob, own);
    await fails(purge(2), 404, 'ARTICLE_NOT_FOUND');
    as(carol, all, otherTenantId);
    await fails(purge(2), 404, 'ARTICLE_NOT_FOUND');
    as(alice);
    await trash(id);
    await fails(purge(2), 409, 'ARTICLE_STATUS_NOT_ALLOWED');
    expect(await left()).toEqual([2, 4, 5, 6]);
  });

  it('makes the newest version left current when the current one is purged', async () => {
    const { sectionId } = await place();
    const first = text('Tên đầu');
    const { id } = await made(sectionId, first);
    const purge = (...versions: number[]) =>
      http().delete(`${base}/${id}/revisions/bulk-purge`).send({ versions });
    await fails(purge(1), 409, 'ARTICLE_REVISION_IN_USE');
    await patch(id, { baseVersion: 1, content: 'Two' }).expect(200);
    await patch(id, { baseVersion: 2, title: text('Tên sau') }).expect(200);
    await publish(id, 2).expect(409);
    await patch(id, { baseVersion: 3, content: 'Four' }).expect(200);
    await fails(purge(1, 2, 3, 4), 409, 'ARTICLE_REVISION_IN_USE');

    // The title of version 2 now belongs to another article.
    const thief = await made(sectionId, first);
    await fails(purge(3, 4), 409, 'ARTICLE_TITLE_ALREADY_EXISTS');
    expect((await stored(id)).revisions).toHaveLength(4);
    await trash(thief.id);

    as(bob);
    expect((await purge(4, 3).expect(200)).body.data).toEqual({
      count: 2,
      currentVersion: 2,
    });
    const now = await get(`/${id}`);
    expect(now).toMatchObject({
      title: first,
      content: 'Two',
      currentVersion: 2,
      status: 'PRIVATE',
      updatedBy: { id: bob },
    });
    expect(await ids(`?sectionId=${sectionId}&search=ten%20dau`)).toEqual([id]);
    await fails(
      patch(id, { baseVersion: 4, content: 'x' }),
      409,
      'ARTICLE_VERSION_CONFLICT',
    );

    // Falling back to the published version keeps the article published.
    await publish(id, 2).expect(200);
    await patch(id, { baseVersion: 2, content: 'Three' }).expect(200);
    expect((await purge(1, 3).expect(200)).body.data).toEqual({
      count: 2,
      currentVersion: 1,
    });
    expect(await get(`/${id}`)).toMatchObject({
      content: 'Two',
      status: 'PUBLISHED',
      publishedVersion: 1,
      hasUnpublishedChanges: false,
    });
  }, 60_000);

  it('renumbers the only version left to 1', async () => {
    const { sectionId } = await place();
    for (const isPublished of [false, true]) {
      const { id } = await made(sectionId, text('Renumber'));
      await patch(id, { baseVersion: 1, content: 'Two' }).expect(200);
      await patch(id, { baseVersion: 2, content: 'Three' }).expect(200);
      if (isPublished) await publish(id, 3).expect(200);
      const before = await get(`/${id}`);
      const purge = async (...versions: number[]) =>
        (
          await http()
            .delete(`${base}/${id}/revisions/bulk-purge`)
            .send({ versions })
            .expect(200)
        ).body.data;

      // Two versions left: numbers stay.
      expect(await purge(1)).toEqual({ count: 1, currentVersion: 3 });
      expect(await purge(2)).toEqual({ count: 1, currentVersion: 1 });
      // Only the numbers change, not the content or any time.
      expect(await get(`/${id}`)).toEqual({
        ...before,
        currentVersion: 1,
        publishedVersion: isPublished ? 1 : null,
      });
      expect((await get(`/${id}/revisions`)).items).toMatchObject([
        { version: 1, restoredFrom: null, isPublished },
      ]);

      // A page opened before the change cannot save over it.
      await fails(
        patch(id, { baseVersion: 3, content: 'x' }),
        409,
        'ARTICLE_VERSION_CONFLICT',
      );
      const { currentVersionSavedAt: baseSavedAt } = before;
      const next = await patch(id, {
        baseVersion: 1,
        baseSavedAt,
        content: 'Next',
      }).expect(200);
      expect(next.body.data.currentVersion).toBe(2);
    }
  });

  it('lists and reads revisions', async () => {
    const { sectionId } = await place();
    const title = text('Cũ');
    const { id } = await made(sectionId, title);
    const newTitle = text('Mới');
    await patch(id, { baseVersion: 1, title: newTitle }).expect(200);
    await publish(id, 2).expect(200);
    await patch(id, { baseVersion: 2, content: 'Three' }).expect(200);

    const history = await get(`/${id}/revisions`);
    expect(history.pagination).toMatchObject({ total: 3 });
    expect(
      history.items.map((item: Record<string, unknown>) => [
        item.version,
        item.isCurrent,
        item.isPublished,
      ]),
    ).toEqual([
      [3, true, false],
      [2, false, true],
      [1, false, false],
    ]);
    expect(history.items[0]).not.toHaveProperty('content');
    expect(
      (await get(`/${id}/revisions?items_per_page=1&page=2`)).items[0].version,
    ).toBe(2);
    expect(await get(`/${id}/revisions/1`)).toMatchObject({
      version: 1,
      title,
      content: '# One',
      restoredFrom: null,
      createdBy: { id: alice },
    });
    for (const version of ['99', '99999999999999999999'])
      await fails(
        http().get(`${base}/${id}/revisions/${version}`),
        404,
        'ARTICLE_REVISION_NOT_FOUND',
      );
  }, 60_000);

  it('lists, filters and searches', async () => {
    const one = await place();
    const two = await place();
    const a = await made(one.sectionId, text('Cài đặt ứng dụng'));
    const b = await made(one.sectionId, text('Bàn làm việc'));
    as(bob);
    const c = await made(two.sectionId, text('Cài đặt máy in'));
    as(alice);
    await publish(a.id, 1).expect(200);
    const inOne = `categoryId=${one.categoryId}`;

    expect(await ids(`?${inOne}`)).toEqual([a.id, b.id]);
    expect(await ids(`?sectionId=${two.sectionId}`)).toEqual([c.id]);
    expect(await ids(`?${inOne}&status=PUBLISHED`)).toEqual([a.id]);
    expect(await ids(`?${inOne}&status=PRIVATE`)).toEqual([b.id]);
    expect(await ids(`?${inOne}&search=cai%20dat`)).toEqual([a.id]);
    expect(await ids(`?${inOne}&search=%25`)).toEqual([]);
    expect(await ids(`?ownerId=${bob}&search=may%20in`)).toEqual([c.id]);
    expect(await ids(`?${inOne}&ownerId=${bob}`)).toEqual([]);
    const page = await get(`?${inOne}&items_per_page=1&page=2`);
    expect(page.items[0].id).toBe(b.id);
    expect(page.items[0]).not.toHaveProperty('content');
    expect(page.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
      hasPrevious: true,
      hasNext: false,
    });

    // The filter never widens the scope.
    as(alice, own);
    expect(await ids(`?ownerId=${bob}`)).toEqual([]);
    expect(await ids(`?sectionId=${two.sectionId}`)).toEqual([]);
    expect((await get(`?${inOne}`)).pagination.total).toBe(2);
  }, 60_000);

  it.each(['sections', 'categories'] as const)(
    'hides articles of deleted %s without changing them',
    async (parents) => {
      const { categoryId, sectionId } = await place();
      const target = await place();
      const parent = parents === 'sections' ? sectionId : categoryId;
      const code =
        parents === 'sections'
          ? 'ARTICLE_SECTION_DELETED'
          : 'ARTICLE_CATEGORY_DELETED';
      const live = await made(sectionId, text('Đang dùng'));
      const shown = await made(sectionId, text('Công khai'));
      await publish(shown.id, 1).expect(200);
      const gone = await made(sectionId, text('Đã xóa'));
      await trash(gone.id);
      const before = await Promise.all([stored(live.id), stored(shown.id)]);

      await bulk('delete', `${parents}/bulk`, [parent]).expect(200);
      expect(await Promise.all([stored(live.id), stored(shown.id)])).toEqual(
        before,
      );
      const filter = `?categoryId=${categoryId}`;
      expect(await get(filter)).toMatchObject({
        items: [],
        pagination: { total: 0 },
      });
      const [item, ...rest] = (await get(`/trash${filter}`)).items;
      expect(rest).toEqual([]);
      expect(item).toMatchObject({
        id: gone.id,
        [parents === 'sections' ? 'section' : 'category']: {
          status: 'DELETED',
        },
      });
      for (const path of ['', '/revisions', '/revisions/1'])
        await fails(
          http().get(`${base}/${live.id}${path}`),
          404,
          'ARTICLE_NOT_FOUND',
        );
      const post = (path: string, body: object) =>
        http().post(`${base}/${live.id}/${path}`).send(body);
      for (const blocked of [
        () => patch(live.id, { baseVersion: 1, content: 'x' }),
        () => post('move', { sectionId: target.sectionId }),
        () => post('publish', { version: 1 }),
        () => http().patch(`${base}/${live.id}/owner`).send({ ownerId: bob }),
        () => bulk('post', 'articles/bulk-restore', [gone.id]),
      ])
        await fails(blocked(), 409, code);
      expect(await trash(live.id)).toBe(0);

      await bulk('post', `${parents}/bulk-restore`, [parent]).expect(200);
      expect(new Set(await ids(filter))).toEqual(new Set([live.id, shown.id]));
      expect(await Promise.all([stored(live.id), stored(shown.id)])).toEqual(
        before,
      );
    },
    60_000,
  );

  it('counts sections per category and articles per section', async () => {
    const { categoryId, sectionId } = await place();
    const emptyCategory = await category();
    const emptySection = await section(categoryId);
    const trashedSection = await section(categoryId);
    const published = await made(sectionId, text('Đếm'));
    await publish(published.id, 1).expect(200);
    as(bob);
    await made(sectionId, text('Đếm'));
    await trash((await made(sectionId, text('Đếm'))).id);
    await made(trashedSection, text('Đếm'));
    await bulk('delete', 'sections/bulk', [trashedSection]).expect(200);

    as(bob, [...all, 'category.read', 'section.read']);
    const list = async (path: string) =>
      (await http().get(`/workspace/${path}`).expect(200)).body.data.items;
    const categories = await list('categories?items_per_page=100');
    const sectionCount = (id: string) =>
      categories.find((item: { id: string }) => item.id === id).sectionCount;
    expect(sectionCount(categoryId)).toBe(2);
    expect(sectionCount(emptyCategory)).toBe(0);
    const detail = await http()
      .get(`/workspace/categories/${categoryId}`)
      .expect(200);
    expect(detail.body.data).toMatchObject({
      sectionCount: 2,
      articleCount: 2,
    });
    const sectionDetail = await http()
      .get(`/workspace/sections/${sectionId}`)
      .expect(200);
    expect(sectionDetail.body.data.articleCount).toBe(2);
    const sections = await list(`sections?categoryId=${categoryId}`);
    expect(
      Object.fromEntries(
        sections.map((item: { id: string; articleCount: number }) => [
          item.id,
          item.articleCount,
        ]),
      ),
    ).toEqual({ [sectionId]: 2, [emptySection]: 0 });
    as(alice);
  });

  it('lists and purges articles hidden by a deleted parent', async () => {
    const one = await place();
    const two = await place();
    const both = await place();
    const live = await made((await place()).sectionId, text('Đang dùng'));
    const byCategory = await made(one.sectionId, text('Ẩn theo danh mục'));
    await publish(byCategory.id, 1).expect(200);
    const trashed = await made(one.sectionId, text('Đã xóa'));
    await trash(trashed.id);
    const bySection = await made(two.sectionId, text('Ẩn theo chuyên mục'));
    as(bob);
    const byBoth = await made(both.sectionId, text('Ẩn theo cả hai'));
    await bulk('delete', 'sections/bulk', [
      two.sectionId,
      both.sectionId,
    ]).expect(200);
    await bulk('delete', 'categories/bulk', [
      one.categoryId,
      both.categoryId,
    ]).expect(200);

    const all4 = [live.id, byCategory.id, trashed.id, bySection.id, byBoth.id];
    const hidden = async (by: string, extra = '') =>
      (
        await get(`/hidden?hiddenBy=${by}&items_per_page=100${extra}`)
      ).items.filter((item: { id: string }) => all4.includes(item.id));
    const hiddenIds = async (by: string, extra = '') =>
      new Set((await hidden(by, extra)).map((item: { id: string }) => item.id));
    expect(await hiddenIds('CATEGORY')).toEqual(
      new Set([byCategory.id, byBoth.id]),
    );
    expect(await hiddenIds('SECTION')).toEqual(
      new Set([bySection.id, byBoth.id]),
    );
    expect(await hidden('CATEGORY', `&search=an%20theo%20danh`)).toMatchObject([
      {
        id: byCategory.id,
        status: 'PUBLISHED',
        category: { status: 'DELETED' },
        section: { status: 'PRIVATE' },
      },
    ]);

    as(alice, own);
    expect(await hiddenIds('CATEGORY')).toEqual(new Set([byCategory.id]));
    const purge = async (...selected: string[]) =>
      (await bulk('delete', 'articles/bulk-purge', selected).expect(200)).body
        .data.count;
    expect(await purge(byBoth.id)).toBe(0);
    as(carol, all, otherTenantId);
    expect(await hiddenIds('CATEGORY')).toEqual(new Set([]));
    expect(await purge(byCategory.id)).toBe(0);

    // A parent restored in the meantime saves its articles.
    as(alice);
    await bulk('post', 'sections/bulk-restore', [two.sectionId]).expect(200);
    expect(await purge(live.id, bySection.id, byCategory.id, byBoth.id)).toBe(
      2,
    );
    expect(
      await client.article_revisions.count({
        where: {
          tenant_id: tenantId,
          article_id: { in: [byCategory.id, byBoth.id] },
        },
      }),
    ).toBe(0);
    await get(`/${live.id}`);
    await get(`/${bySection.id}`);
    // The parent and its other articles stay.
    await bulk('post', 'categories/bulk-restore', [one.categoryId]).expect(200);
    expect((await stored(trashed.id)).status).toBe('DELETED');
  }, 60_000);

  it('moves articles, and lets the category follow a moved section', async () => {
    const one = await place();
    const two = await place();
    const { id } = await made(one.sectionId, text('Chuyển'));
    const other = await made(one.sectionId, text('Ở lại'));
    await publish(id, 1).expect(200);
    const move = (sectionId: string) =>
      http().post(`${base}/${id}/move`).send({ sectionId });

    await fails(move(one.sectionId), 400, 'ARTICLE_SAME_SECTION');
    await fails(move(randomUUID()), 404, 'ARTICLE_SECTION_NOT_FOUND');
    const dead = await section(two.categoryId);
    await bulk('delete', 'sections/bulk', [dead]).expect(200);
    await fails(move(dead), 409, 'ARTICLE_SECTION_DELETED');
    const hidden = await place();
    await bulk('delete', 'categories/bulk', [hidden.categoryId]).expect(200);
    await fails(move(hidden.sectionId), 409, 'ARTICLE_CATEGORY_DELETED');
    expect((await stored(id)).section_id).toBe(one.sectionId);
    expect((await move(two.sectionId).expect(200)).body.data).toMatchObject({
      section: { id: two.sectionId },
      category: { id: two.categoryId },
      status: 'PUBLISHED',
      currentVersion: 1,
      publishedVersion: 1,
    });

    // Moving the section changes the category of every article, even deleted ones.
    const deleted = await made(two.sectionId, text('Đã xóa'));
    await trash(deleted.id);
    const before = await Promise.all([stored(id), stored(deleted.id)]);
    as(bob);
    await http()
      .post(`/workspace/sections/${two.sectionId}/move`)
      .send({ categoryId: one.categoryId })
      .expect(200);
    expect(await Promise.all([stored(id), stored(deleted.id)])).toEqual(
      before.map((row) => ({ ...row, category_id: one.categoryId })),
    );
    expect(new Set(await ids(`?categoryId=${one.categoryId}`))).toEqual(
      new Set([id, other.id]),
    );

    await trash(id);
    await fails(move(one.sectionId), 409, 'ARTICLE_STATUS_NOT_ALLOWED');
  }, 60_000);

  it('changes the owner', async () => {
    const { sectionId } = await place();
    const { id } = await made(sectionId, text('Chủ sở hữu'));
    const give = (ownerId: string) =>
      http().patch(`${base}/${id}/owner`).send({ ownerId });
    await fails(give(alice), 400, 'ARTICLE_SAME_OWNER');
    await fails(give(randomUUID()), 404, 'ARTICLE_OWNER_NOT_FOUND');
    await fails(give(carol), 404, 'ARTICLE_OWNER_NOT_FOUND');
    await fails(give(inactive), 409, 'ARTICLE_OWNER_NOT_ACTIVE');
    expect((await stored(id)).owner_id).toBe(alice);

    as(alice, own);
    await http().get(`${base}/${id}`).expect(200);
    expect((await give(bob).expect(200)).body.data).toMatchObject({
      owner: { id: bob },
      createdBy: { id: alice },
      currentVersion: 1,
    });
    await fails(http().get(`${base}/${id}`), 404, 'ARTICLE_NOT_FOUND');
    as(bob, own);
    await http().get(`${base}/${id}`).expect(200);
    await trash(id);
    await fails(give(alice), 409, 'ARTICLE_STATUS_NOT_ALLOWED');
  }, 60_000);

  it('limits .own permissions to the articles of the caller', async () => {
    const { sectionId } = await place();
    const mine = await made(sectionId, text('Của Alice'));
    as(bob);
    const theirs = await made(sectionId, text('Của Bob'));
    const target = await place();

    // Reading everything does not allow changing everything.
    as(alice, [...own, 'article.read.all', 'article.trash.read.all']);
    await http().get(`${base}/${theirs.id}`).expect(200);
    const path = `${base}/${theirs.id}`;
    for (const hidden of [
      () => http().get(`${path}/revisions`),
      () => http().get(`${path}/revisions/1`),
      () => patch(theirs.id, { baseVersion: 1, content: 'x' }),
      () => http().post(`${path}/move`).send({ sectionId: target.sectionId }),
      () =>
        http()
          .delete(`${path}/revisions/bulk-purge`)
          .send({ versions: [1] }),
    ])
      await fails(hidden(), 404, 'ARTICLE_NOT_FOUND');

    expect(await trash(mine.id, theirs.id)).toBe(1);
    expect((await stored(theirs.id)).status).toBe('PRIVATE');
    as(bob);
    expect(await trash(theirs.id)).toBe(1);
    as(alice, own);
    expect(await ids(`/trash?sectionId=${sectionId}`)).toEqual([mine.id]);
    for (const [method, route] of [
      ['post', 'articles/bulk-restore'],
      ['delete', 'articles/bulk-purge'],
    ] as const) {
      const response = await bulk(method, route, [theirs.id]).expect(200);
      expect(response.body.data).toEqual({ count: 0 });
    }
    expect((await stored(theirs.id)).status).toBe('DELETED');
    // Publishing has no .own form and covers the tenant.
    as(bob);
    const again = await made(sectionId, text('Của Bob nữa'));
    as(alice, own);
    await publish(again.id, 1).expect(200);
  }, 60_000);

  it('deletes, restores and purges in bulk', async () => {
    const one = await place();
    const two = await place();
    const restore = (...selected: string[]) =>
      bulk('post', 'articles/bulk-restore', selected);
    const purge = async (...selected: string[]) =>
      (await bulk('delete', 'articles/bulk-purge', selected).expect(200)).body
        .data.count;

    const title = text('Xóa');
    const slug = randomUUID();
    const a = await made(one.sectionId, title);
    const b = await made(one.sectionId, text('Xóa hai'), slug);
    await patch(a.id, { baseVersion: 1, content: 'Two' }).expect(200);
    await publish(a.id, 2).expect(200);
    as(bob);
    expect(await trash(a.id, b.id, randomUUID())).toBe(2);
    expect(await trash(a.id)).toBe(0);
    const [removed] = (
      await get(`/trash?search=xoa&sectionId=${one.sectionId}`)
    ).items.filter((item: { id: string }) => item.id === a.id);
    expect(removed).toMatchObject({
      status: 'DELETED',
      publishedVersion: null,
      currentVersion: 2,
      deletedBy: { id: bob },
      updatedBy: { id: bob },
      owner: { id: alice },
    });
    expect((await stored(a.id)).revisions).toHaveLength(2);
    await fails(http().get(`${base}/${a.id}`), 404, 'ARTICLE_NOT_FOUND');
    await fails(
      patch(a.id, { baseVersion: 2, content: 'x' }),
      409,
      'ARTICLE_STATUS_NOT_ALLOWED',
    );

    // One duplicate in another section keeps the whole batch in the trash.
    const blocker = await made(two.sectionId, title);
    await fails(restore(a.id, b.id), 409, 'ARTICLE_TITLE_ALREADY_EXISTS');
    expect((await stored(b.id)).status).toBe('DELETED');
    await trash(blocker.id);
    // So do two duplicates inside the batch.
    const twin = await made(two.sectionId, text('Khác'), slug);
    await trash(twin.id);
    await fails(restore(b.id, twin.id), 409, 'ARTICLE_SLUG_ALREADY_EXISTS');
    expect((await stored(b.id)).status).toBe('DELETED');

    expect((await restore(a.id, b.id).expect(200)).body.data.count).toBe(2);
    expect((await restore(a.id).expect(200)).body.data.count).toBe(0);
    expect(await get(`/${a.id}`)).toMatchObject({
      status: 'PRIVATE',
      publishedVersion: null,
      currentVersion: 2,
      deletedBy: null,
      updatedBy: { id: bob },
      content: 'Two',
    });

    await trash(a.id);
    expect(await purge(a.id, b.id)).toBe(1);
    expect(
      await client.article_revisions.count({
        where: { tenant_id: tenantId, article_id: a.id },
      }),
    ).toBe(0);
    expect((await stored(b.id)).revisions).toHaveLength(1);
  }, 60_000);

  it('purges articles and revisions with their section or category', async () => {
    const setup = async () => {
      const where = await place();
      const shown = await made(where.sectionId, text('Công khai'));
      await publish(shown.id, 1).expect(200);
      const hidden = await made(where.sectionId, text('Riêng tư'));
      const gone = await made(where.sectionId, text('Đã xóa'));
      await trash(gone.id);
      return { ...where, articles: [shown.id, hidden.id, gone.id] };
    };
    const left = (articles: string[]) =>
      Promise.all([
        client.articles.count({
          where: { tenant_id: tenantId, id: { in: articles } },
        }),
        client.article_revisions.count({
          where: { tenant_id: tenantId, article_id: { in: articles } },
        }),
      ]);
    const [single, many, whole, kept] = [
      await setup(),
      await setup(),
      await setup(),
      await setup(),
    ];

    // Only a deleted section can be purged.
    await http()
      .delete(`/workspace/sections/${single.sectionId}/purge`)
      .expect(404);
    expect(await left(single.articles)).toEqual([3, 3]);
    await bulk('delete', 'sections/bulk', [
      single.sectionId,
      many.sectionId,
    ]).expect(200);
    await http()
      .delete(`/workspace/sections/${single.sectionId}/purge`)
      .expect(200);
    const sections = await bulk('delete', 'sections/bulk-purge', [
      many.sectionId,
      kept.sectionId,
    ]).expect(200);
    expect(sections.body.data).toEqual({ count: 1 });
    await bulk('delete', 'categories/bulk', [whole.categoryId]).expect(200);
    const categories = await bulk('delete', 'categories/bulk-purge', [
      whole.categoryId,
      kept.categoryId,
    ]).expect(200);
    expect(categories.body.data).toEqual({ count: 1 });

    for (const { articles } of [single, many, whole])
      expect(await left(articles)).toEqual([0, 0]);
    expect(await left(kept.articles)).toEqual([3, 3]);
  }, 60_000);

  it('hides every route from other tenants', async () => {
    const { sectionId } = await place();
    const live = await made(sectionId, text('Của tenant một'));
    const gone = await made(sectionId, text('Đã xóa của tenant một'));
    await trash(gone.id);
    const before = await Promise.all([stored(live.id), stored(gone.id)]);

    as(carol, all, otherTenantId);
    const foreign = await section(
      await category(otherTenantId, carol),
      otherTenantId,
      carol,
    );
    const mine = await made(foreign, text('Của tenant hai'));
    const path = `${base}/${live.id}`;
    for (const missing of [
      () => http().get(path),
      () => http().get(`${path}/revisions`),
      () => http().get(`${path}/revisions/1`),
      () => patch(live.id, { baseVersion: 1, content: 'x' }),
      () => http().post(`${path}/move`).send({ sectionId: foreign }),
      () => http().patch(`${path}/owner`).send({ ownerId: carol }),
      () => publish(live.id, 1),
      () => http().post(`${path}/unpublish`),
      () =>
        http()
          .delete(`${path}/revisions/bulk-purge`)
          .send({ versions: [1] }),
    ])
      await fails(missing(), 404, 'ARTICLE_NOT_FOUND');
    await fails(create(sectionId, text('x')), 404, 'ARTICLE_SECTION_NOT_FOUND');
    await fails(
      http().post(`${base}/${mine.id}/move`).send({ sectionId }),
      404,
      'ARTICLE_SECTION_NOT_FOUND',
    );
    expect(await ids(`?sectionId=${sectionId}`)).toEqual([]);
    expect(await ids(`/trash?sectionId=${sectionId}`)).toEqual([]);
    expect(await trash(live.id, mine.id)).toBe(1);
    for (const [method, route] of [
      ['post', 'articles/bulk-restore'],
      ['delete', 'articles/bulk-purge'],
    ] as const)
      expect(
        (await bulk(method, route, [gone.id]).expect(200)).body.data,
      ).toEqual({ count: 0 });
    expect(await Promise.all([stored(live.id), stored(gone.id)])).toEqual(
      before,
    );
  }, 60_000);

  // Runs last: checks the SQL of every request made above.
  it('filters every article query by tenant', () => {
    const touching = queries.filter((query) =>
      /(FROM|JOIN|UPDATE|INTO)\s+("public"\.)?"?(articles|article_revisions)\b/.test(
        query,
      ),
    );
    expect(touching.length).toBeGreaterThan(100);
    const unscoped = touching.filter((query) => {
      if (/^\s*INSERT/.test(query)) return !query.includes('"tenant_id"');
      const where = query.slice(query.lastIndexOf('WHERE'));
      return !query.includes('WHERE') || !where.includes('tenant_id');
    });
    expect([...new Set(unscoped)]).toEqual([]);
  });
});
