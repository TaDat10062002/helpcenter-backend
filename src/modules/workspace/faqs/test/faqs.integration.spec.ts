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
import { FaqCategoriesModule } from '../../faq-categories/faq-categories.module.js';
import { FaqsModule } from '../faqs.module.js';

// Covers FAQ categories and FAQs. Needs a migrated, disposable database. Writes are
// committed, and everything of the two random tenants is removed at the end.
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
];
const own = actions.map((action) => `faq.${action}.own`);
const all = actions.map((action) => `faq.${action}.all`);
const common = [
  'faq.create',
  'faq.publish',
  'faq.change_owner',
  ...[
    'create',
    'read',
    'update',
    'delete',
    'trash.read',
    'restore',
    'reorder',
    'purge',
    'publish',
  ].map((action) => `faq_category.${action}`),
];

suite('FAQ categories and FAQs against PostgreSQL', () => {
  let app: INestApplication;
  let client: PrismaClient;
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const alice = randomUUID();
  const bob = randomUUID();
  const inactive = randomUUID();
  const carol = randomUUID();
  let actor: string = alice;
  let tenant: string = tenantId;
  let codes = [...all, ...common];
  const as = (
    userId: string,
    permissions = all,
    inTenant: string = tenantId,
  ) => {
    actor = userId;
    tenant = inTenant;
    codes = [...permissions, ...common];
  };

  const http = () => request(app.getHttpServer());
  const text = (value: string) => `${value} ${randomUUID().slice(0, 8)}`;
  const data = async (test: request.Test, status = 200) =>
    (await test.expect(status)).body.data;
  const fails = async (test: request.Test, status: number, code: string) =>
    expect((await test.expect(status)).body.code).toBe(code);

  const postCategory = (name: string, slug: string = randomUUID()) =>
    http().post('/workspace/faq-categories').send({ name, slug });
  const category = async (name = text('Danh mục')) =>
    (await data(postCategory(name), 201)).id as string;
  const onCategory = (id: string, action: string) =>
    http().post(`/workspace/faq-categories/${id}/${action}`);
  const post = (
    faqCategoryId: string,
    question = text('Câu hỏi?'),
    answer = 'Trả lời',
  ) => http().post('/workspace/faqs').send({ faqCategoryId, question, answer });
  const made = async (...args: Parameters<typeof post>) =>
    (await data(post(...args), 201)).id as string;
  const patch = (id: string, body: object) =>
    http().patch(`/workspace/faqs/${id}`).send(body);
  const move = (id: string, faqCategoryId: string) =>
    http().post(`/workspace/faqs/${id}/move`).send({ faqCategoryId });
  const owner = (id: string, ownerId: string) =>
    http().patch(`/workspace/faqs/${id}/owner`).send({ ownerId });
  const publish = (id: string) => http().post(`/workspace/faqs/${id}/publish`);
  const unpublish = (id: string) =>
    http().post(`/workspace/faqs/${id}/unpublish`);
  const bulk = (method: 'delete' | 'post', path: string, ids: string[]) =>
    http()[method](`/workspace/${path}`).send({ selectedIds: ids });
  const count = async (...args: Parameters<typeof bulk>) =>
    (await data(bulk(...args))).count as number;
  const ids = async (path: string) =>
    (await data(http().get(`/workspace/${path}`))).items.map(
      (item: { id: string }) => item.id,
    ) as string[];
  const stored = (id: string) => client.faqs.findUnique({ where: { id } });
  const trashCategory = (id: string) =>
    count('delete', 'faq-categories/bulk', [id]);

  beforeAll(async () => {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    for (const id of [tenantId, otherTenantId])
      await client.tenants.create({
        data: { id, name: id, slug: `faq-test-${id}`, email: `${id}@faq.test` },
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
          email: `${id}@faq.test`,
          password_hash: 'x',
        },
      });
    const module = await Test.createTestingModule({
      imports: [FaqCategoriesModule, FaqsModule],
      providers: [
        ...authorizationProviders(() =>
          Promise.resolve({
            ...testIdentity('EDITOR', tenant, codes),
            id: actor,
          }),
        ),
        { provide: APP_INTERCEPTOR, useClass: SuccessResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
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
  });

  afterAll(async () => {
    const where = { tenant_id: { in: [tenantId, otherTenantId] } };
    await client.faqs.deleteMany({ where });
    await client.faq_categories.deleteMany({ where });
    await client.users.deleteMany({ where });
    await client.tenants.deleteMany({
      where: { id: { in: [tenantId, otherTenantId] } },
    });
    await app?.close();
    await client.$disconnect();
  });

  beforeEach(() => as(alice));

  describe('FAQ categories', () => {
    it('checks name and slug only against live categories of the tenant', async () => {
      const name = text('Thanh toán');
      const slug = randomUUID();
      const first = (await data(postCategory(name, slug), 201)).id;
      await fails(
        postCategory(name.toUpperCase()),
        409,
        'FAQ_CATEGORY_NAME_ALREADY_EXISTS',
      );
      await fails(
        postCategory(text('Khác'), slug),
        409,
        'FAQ_CATEGORY_SLUG_ALREADY_EXISTS',
      );
      const second = await category();
      const rename = (body: object) =>
        http().patch(`/workspace/faq-categories/${second}`).send(body);
      await fails(rename({ slug }), 409, 'FAQ_CATEGORY_SLUG_ALREADY_EXISTS');
      as(carol, all, otherTenantId);
      await postCategory(name, slug).expect(201);
      as(alice);

      expect(await trashCategory(first)).toBe(1);
      await rename({ name, slug }).expect(200);
      expect(await trashCategory(second)).toBe(1);
      await postCategory(name, slug).expect(201);

      // Both deleted rows now clash with the new one, and with each other.
      await fails(
        bulk('post', 'faq-categories/bulk-restore', [first]),
        409,
        'FAQ_CATEGORY_NAME_ALREADY_EXISTS',
      );
      expect(await ids('faq-categories/trash')).toContain(first);
    });

    it('restores nothing when two deleted categories share a slug', async () => {
      const slug = randomUUID();
      const pair: string[] = [];
      for (const name of [text('A'), text('B')]) {
        const { id } = await data(postCategory(name, slug), 201);
        await trashCategory(id);
        pair.push(id);
      }
      await fails(
        bulk('post', 'faq-categories/bulk-restore', pair),
        409,
        'FAQ_CATEGORY_SLUG_ALREADY_EXISTS',
      );
      expect(await ids('faq-categories/trash')).toEqual(
        expect.arrayContaining(pair),
      );
    });

    it('lets one of two concurrent creates with the same slug win', async () => {
      const slug = randomUUID();
      const results = await Promise.all([
        postCategory(text('Một'), slug),
        postCategory(text('Hai'), slug),
      ]);
      expect(
        results.map((result) => result.status).toSorted((a, b) => a - b),
      ).toEqual([201, 409]);
    });

    it('may reuse the name and slug of an article category', async () => {
      const name = text('Chung');
      const slug = randomUUID();
      const article = await client.categories.create({
        data: {
          tenant_id: tenantId,
          name,
          name_search: name,
          slug,
          position: 1,
          created_by: alice,
          updated_by: alice,
        },
      });
      await postCategory(name, slug).expect(201);
      await client.categories.delete({ where: { id: article.id } });
    });

    it('publishes, unpublishes and refuses deleted categories', async () => {
      const id = await category();
      const faq = await made(id);
      expect((await data(onCategory(id, 'publish'))).status).toBe('PUBLIC');
      const again = await data(onCategory(id, 'publish'));
      expect(again.status).toBe('PUBLIC');
      expect((await stored(faq))?.status).toBe('PRIVATE');
      expect((await data(onCategory(id, 'unpublish'))).status).toBe('PRIVATE');
      const refused = 'FAQ_CATEGORY_STATUS_NOT_ALLOWED';
      await fails(onCategory(id, 'unpublish'), 409, refused);
      await trashCategory(id);
      await fails(onCategory(id, 'publish'), 409, refused);
      await fails(
        http().patch(`/workspace/faq-categories/${id}`).send({ name: 'X' }),
        409,
        refused,
      );
      await http().get(`/workspace/faq-categories/${id}`).expect(404);
    });

    it('reorders without changing updatedAt, all or nothing', async () => {
      const [a, b, c] = [await category(), await category(), await category()];
      const rows = () =>
        client.faq_categories.findMany({
          where: { id: { in: [a, b, c] } },
          orderBy: { position: 'asc' },
        });
      const before = await rows();
      const reorder = (orderedIds: string[]) =>
        http().patch('/workspace/faq-categories/reorder').send({ orderedIds });
      await reorder([c, a, b]).expect(200);
      const after = await rows();
      expect(after.map((row) => row.id)).toEqual([c, a, b]);
      expect(after.map((row) => row.position)).toEqual(
        before.map((row) => row.position),
      );
      expect(after.find((row) => row.id === a)?.updated_at).toEqual(
        before.find((row) => row.id === a)?.updated_at,
      );
      await trashCategory(b);
      await fails(reorder([a, b, c]), 404, 'FAQ_CATEGORY_NOT_FOUND');
      expect((await rows()).map((row) => row.id)).toEqual([c, a, b]);
    });

    it('records who deleted and restored', async () => {
      const id = await category();
      as(bob);
      await trashCategory(id);
      const trashed = await data(
        http().get('/workspace/faq-categories/trash?items_per_page=100'),
      );
      expect(
        trashed.items.find((item: { id: string }) => item.id === id).deletedBy
          .id,
      ).toBe(bob);
      as(alice);
      expect(await count('post', 'faq-categories/bulk-restore', [id])).toBe(1);
      const row = await data(http().get(`/workspace/faq-categories/${id}`));
      expect(row).toMatchObject({ status: 'PRIVATE', deletedBy: null });
      expect(row.updatedBy.id).toBe(alice);
    });

    it('purges a deleted category with every FAQ, and skips live ones', async () => {
      const [gone, live] = [await category(), await category()];
      const open = await made(gone);
      await publish(open).expect(200);
      const trashed = await made(gone);
      await count('delete', 'faqs/bulk', [trashed]);
      as(bob);
      const bobs = await made(gone);
      // The category permission is enough, also for FAQs of other owners.
      as(alice, []);
      const kept = await made(live);
      await trashCategory(gone);
      expect(
        await count('delete', 'faq-categories/bulk-purge', [gone, live]),
      ).toBe(1);
      for (const id of [open, trashed, bobs])
        expect(await stored(id)).toBeNull();
      expect(await stored(kept)).not.toBeNull();
    });

    it('rolls the FAQs back when the category cannot be purged', async () => {
      const id = await category();
      const faq = await made(id);
      await trashCategory(id);
      const original = client.$transaction.bind(client);
      const spy = vi.spyOn(client, '$transaction').mockImplementation(((
        work: (tx: object) => Promise<unknown>,
      ) =>
        original((tx) =>
          work(
            new Proxy(tx, {
              get: (target, key) =>
                key === 'faq_categories'
                  ? {
                      findMany: (args: never) =>
                        target.faq_categories.findMany(args),
                      deleteMany: () => Promise.reject(new Error('broken')),
                    }
                  : Reflect.get(target, key),
            }),
          ),
        )) as never);
      await bulk('delete', 'faq-categories/bulk-purge', [id]).expect(500);
      spy.mockRestore();
      expect(await stored(faq)).not.toBeNull();
    });
  });

  describe('FAQs', () => {
    it('creates a PRIVATE FAQ owned by the caller', async () => {
      const id = await category();
      const answer = '- một\n- [hai](https://example.com)\n';
      const faq = await data(post(id, text('Q?'), answer), 201);
      expect(faq).toMatchObject({
        status: 'PRIVATE',
        answer,
        owner: { id: alice },
        createdBy: { id: alice },
        deletedBy: null,
        faqCategory: { id },
      });
      const found = await data(http().get(`/workspace/faqs/${faq.id}`));
      expect(found.answer).toBe(answer);
    });

    it('checks the question only against live FAQs of the category', async () => {
      const [a, b] = [await category(), await category()];
      const question = text('Đổi mật khẩu?');
      const taken = 'FAQ_QUESTION_ALREADY_EXISTS';
      const first = await made(a, question);
      await fails(post(a, question.toUpperCase()), 409, taken);
      const second = await made(a);
      await fails(patch(second, { question }), 409, taken);
      await patch(first, { question, answer: 'Mới' }).expect(200);

      const elsewhere = await made(b, question);
      await fails(move(elsewhere, a), 409, taken);
      expect((await stored(elsewhere))?.faq_category_id).toBe(b);

      await count('delete', 'faqs/bulk', [first]);
      await patch(second, { question }).expect(200);
      await count('delete', 'faqs/bulk', [second]);
      await fails(
        bulk('post', 'faqs/bulk-restore', [first, second]),
        409,
        taken,
      );
      expect(await ids(`faqs/trash?faqCategoryId=${a}`)).toHaveLength(2);
      await move(elsewhere, a).expect(200);
      await fails(bulk('post', 'faqs/bulk-restore', [first]), 409, taken);
    });

    it('lets one of two concurrent creates win', async () => {
      const id = await category();
      const question = text('Cùng lúc?');
      const results = await Promise.all([
        post(id, question),
        post(id, question),
      ]);
      expect(
        results.map((result) => result.status).toSorted((a, b) => a - b),
      ).toEqual([201, 409]);
    });

    it('changes a PUBLIC FAQ at once and keeps its status', async () => {
      const faq = await made(await category());
      expect((await data(publish(faq))).status).toBe('PUBLIC');
      const before = await stored(faq);
      await publish(faq).expect(200);
      expect(await stored(faq)).toEqual(before);
      as(alice, own);
      expect(await data(patch(faq, { answer: 'Mới' }))).toMatchObject({
        status: 'PUBLIC',
        answer: 'Mới',
      });
      expect((await data(unpublish(faq))).status).toBe('PRIVATE');
      await fails(unpublish(faq), 409, 'FAQ_STATUS_NOT_ALLOWED');
    });

    it('limits .own permissions to FAQs of the caller', async () => {
      const id = await category();
      const mine = await made(id);
      as(bob);
      const theirs = await made(id);
      as(alice, own);
      expect(await ids(`faqs?faqCategoryId=${id}`)).toEqual([mine]);
      expect(await ids(`faqs?ownerId=${bob}`)).toEqual([]);
      await http().get(`/workspace/faqs/${theirs}`).expect(404);
      await fails(patch(theirs, { answer: 'X' }), 404, 'FAQ_NOT_FOUND');
      await fails(move(theirs, await category()), 404, 'FAQ_NOT_FOUND');
      // Reading everything does not allow updating everything.
      as(alice, ['faq.read.all', 'faq.update.own']);
      await http().get(`/workspace/faqs/${theirs}`).expect(200);
      await patch(theirs, { answer: 'X' }).expect(404);

      as(alice, own);
      expect(await count('delete', 'faqs/bulk', [mine, theirs])).toBe(1);
      as(bob);
      await count('delete', 'faqs/bulk', [theirs]);
      as(alice, own);
      expect(await ids(`faqs/trash?faqCategoryId=${id}`)).toEqual([mine]);
      expect(await count('post', 'faqs/bulk-restore', [mine, theirs])).toBe(1);
      expect(await count('delete', 'faqs/bulk-purge', [mine, theirs])).toBe(0);
      expect(await stored(theirs)).not.toBeNull();
    });

    it('changes the owner to an ACTIVE user of the tenant', async () => {
      const faq = await made(await category());
      await fails(owner(faq, alice), 400, 'FAQ_SAME_OWNER');
      await fails(owner(faq, carol), 404, 'FAQ_OWNER_NOT_FOUND');
      await fails(owner(faq, randomUUID()), 404, 'FAQ_OWNER_NOT_FOUND');
      await fails(owner(faq, inactive), 409, 'FAQ_OWNER_NOT_ACTIVE');
      expect(await data(owner(faq, bob))).toMatchObject({
        owner: { id: bob },
        createdBy: { id: alice },
      });
      as(alice, own);
      await http().get(`/workspace/faqs/${faq}`).expect(404);
    });

    it('moves between live categories and keeps the status', async () => {
      const [a, b, deleted] = [
        await category(),
        await category(),
        await category(),
      ];
      const faq = await made(a);
      await publish(faq).expect(200);
      await trashCategory(deleted);
      await fails(move(faq, a), 400, 'FAQ_SAME_CATEGORY');
      await fails(move(faq, deleted), 409, 'FAQ_CATEGORY_DELETED');
      await fails(move(faq, randomUUID()), 404, 'FAQ_CATEGORY_NOT_FOUND');
      expect(await data(move(faq, b))).toMatchObject({
        status: 'PUBLIC',
        faqCategory: { id: b },
      });
    });

    it('counts in the category list and detail the FAQs that are not deleted', async () => {
      const [id, empty] = [await category(), await category()];
      await publish(await made(id)).expect(200);
      as(bob);
      await made(id);
      await count('delete', 'faqs/bulk', [await made(id)]);
      const { items } = await data(
        http().get('/workspace/faq-categories?items_per_page=100'),
      );
      const countOf = (categoryId: string) =>
        items.find((item: { id: string }) => item.id === categoryId).faqCount;
      expect(countOf(id)).toBe(2);
      expect(countOf(empty)).toBe(0);
      const detail = await data(http().get(`/workspace/faq-categories/${id}`));
      expect(detail.faqCount).toBe(2);
    });

    it('puts every FAQ in exactly one list and brings hidden ones back', async () => {
      const id = await category();
      const [open, closed, trashed] = [
        await made(id),
        await made(id),
        await made(id),
      ];
      await publish(open).expect(200);
      await count('delete', 'faqs/bulk', [trashed]);
      const lists = async () => ({
        live: (await ids(`faqs?faqCategoryId=${id}`)).sort(),
        trash: await ids(`faqs/trash?faqCategoryId=${id}`),
        hidden: (await ids(`faqs/hidden?faqCategoryId=${id}`)).sort(),
      });
      const both = [open, closed].sort();
      expect(await lists()).toEqual({
        live: both,
        trash: [trashed],
        hidden: [],
      });

      const before = await stored(open);
      as(bob);
      await trashCategory(id);
      expect(await stored(open)).toEqual(before);
      expect(await lists()).toEqual({
        live: [],
        trash: [trashed],
        hidden: both,
      });
      const hidden = await data(
        http().get(`/workspace/faqs/hidden?faqCategoryId=${id}`),
      );
      expect(
        hidden.items.find((item: { id: string }) => item.id === open),
      ).toMatchObject({ status: 'PUBLIC', faqCategory: { status: 'DELETED' } });
      as(bob, own);
      expect((await lists()).hidden).toEqual([]);

      // Nothing but purge works on a hidden FAQ.
      as(alice);
      const refused = 'FAQ_CATEGORY_DELETED';
      await http().get(`/workspace/faqs/${open}`).expect(404);
      await fails(patch(open, { answer: 'X' }), 409, refused);
      await fails(move(open, await category()), 409, refused);
      await fails(owner(open, bob), 409, refused);
      await fails(publish(closed), 409, refused);
      await fails(post(id), 409, refused);
      await fails(bulk('post', 'faqs/bulk-restore', [trashed]), 409, refused);
      expect(await count('delete', 'faqs/bulk', [open])).toBe(0);

      await count('post', 'faq-categories/bulk-restore', [id]);
      expect(await lists()).toEqual({
        live: both,
        trash: [trashed],
        hidden: [],
      });
      expect((await stored(open))?.status).toBe('PUBLIC');
    });

    it('restores a once PUBLIC FAQ as PRIVATE', async () => {
      const faq = await made(await category());
      await publish(faq).expect(200);
      await count('delete', 'faqs/bulk', [faq]);
      await fails(patch(faq, { answer: 'X' }), 409, 'FAQ_STATUS_NOT_ALLOWED');
      expect(await count('post', 'faqs/bulk-restore', [faq])).toBe(1);
      expect(await stored(faq)).toMatchObject({
        status: 'PRIVATE',
        deleted_by: null,
      });
    });

    it('purges trashed and hidden FAQs, never live ones', async () => {
      const [live, deleted] = [await category(), await category()];
      const [used, trashed, hidden] = [
        await made(live),
        await made(live),
        await made(deleted),
      ];
      await count('delete', 'faqs/bulk', [trashed]);
      await trashCategory(deleted);
      expect(
        await count('delete', 'faqs/bulk-purge', [used, trashed, hidden]),
      ).toBe(2);
      expect(await stored(used)).not.toBeNull();
      expect(await stored(hidden)).toBeNull();
    });

    it('searches without case or accents and takes wildcards literally', async () => {
      const id = await category();
      const faq = await made(id, text('Giảm 50% thế nào?'));
      await made(id, text('Giảm 500 đồng?'));
      const search = (value: string) =>
        ids(`faqs?faqCategoryId=${id}&search=${encodeURIComponent(value)}`);
      expect(await search('GIAM 50%')).toEqual([faq]);
      expect(await search('giam 50')).toHaveLength(2);
    });

    it('never crosses tenants', async () => {
      const id = await category();
      const faq = await made(id);
      as(carol, all, otherTenantId);
      const foreign = await category();
      const own = await made(foreign);
      await http().get(`/workspace/faqs/${faq}`).expect(404);
      await http().get(`/workspace/faq-categories/${id}`).expect(404);
      await patch(faq, { answer: 'X' }).expect(404);
      await publish(faq).expect(404);
      await owner(faq, carol).expect(404);
      await onCategory(id, 'publish').expect(404);
      await fails(post(id), 404, 'FAQ_CATEGORY_NOT_FOUND');
      await fails(move(own, id), 404, 'FAQ_CATEGORY_NOT_FOUND');
      expect(await count('delete', 'faqs/bulk', [faq, own])).toBe(1);
      expect(await trashCategory(id)).toBe(0);
      expect(await ids('faqs')).toEqual([]);
      expect(await ids('faqs/trash')).toEqual([own]);
      expect(await ids('faqs/hidden')).toEqual([]);
      const seen = await ids('faq-categories?items_per_page=100');
      expect(seen).toContain(foreign);
      expect(seen).not.toContain(id);
    });
  });

  describe('database constraints', () => {
    const row = (faq_category_id: string, owner_id = alice) => ({
      tenant_id: tenantId,
      faq_category_id,
      owner_id,
      question: 'Ràng buộc?',
      question_search: 'rang buoc?',
      answer: 'x',
      created_by: alice,
      updated_by: alice,
    });

    it('rejects live duplicates but not deleted ones', async () => {
      const id = await category();
      await client.faqs.create({ data: { ...row(id), status: 'DELETED' } });
      await client.faqs.create({ data: row(id) });
      await expect(
        client.faqs.create({ data: { ...row(id), question: 'RÀNG BUỘC?' } }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });

    it('rejects a category or an owner of another tenant', async () => {
      as(carol, all, otherTenantId);
      const foreign = await category();
      as(alice);
      const id = await category();
      for (const data of [row(foreign), row(id, carol)])
        await expect(client.faqs.create({ data })).rejects.toMatchObject({
          code: 'P2003',
        });
    });
  });
});
