import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { HttpExceptionFilter } from '../../../../common/filters/indext.js';
import { SuccessResponseInterceptor } from '../../../../common/response/success-response.interceptor.js';
import {
  PrismaClient,
  type article_status,
  type faq_status,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { ArticlesModule } from '../../articles/articles.module.js';
import { FaqsModule } from '../../faqs/faqs.module.js';
import { DashboardModule } from '../dashboard.module.js';

// Needs a migrated, disposable database. Everything of the random tenants of
// each test is removed after it.
const url = process.env.CATEGORY_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

suite('Dashboard stats against PostgreSQL', () => {
  let app: INestApplication;
  let client: PrismaClient;
  let tenantId: string;
  let otherTenantId: string;
  let admin: string;
  let otherAdmin: string;
  let adminRoleId: string;
  let loggedIn: boolean;
  let identity: ReturnType<typeof testIdentity>;

  const get = (path: string) => request(app.getHttpServer()).get(path);
  const stats = async (query = '') =>
    (await get(`/workspace/dashboard/stats${query}`).expect(200)).body.data;
  const listTotal = async (path: string) =>
    (await get(`/workspace/${path}`).expect(200)).body.data.pagination.total;
  const as = (id: string, tenant: string, ...codes: string[]) => {
    identity = {
      ...testIdentity('EDITOR', tenant, ['dashboard.read', ...codes]),
      id,
    };
  };

  const user = async (
    tenant_id: string,
    status: 'ACTIVE' | 'INACTIVE' | 'RETAINED' | 'DELETED',
    role_id?: string,
  ) => {
    const id = randomUUID();
    await client.users.create({
      data: {
        id,
        tenant_id,
        status,
        role_id,
        name: id,
        email: `${id}@dashboard.test`,
        password_hash: 'x',
      },
    });
    return id;
  };
  const role = (tenant_id: string) =>
    client.roles.create({
      data: {
        tenant_id,
        code: `R${randomUUID().replaceAll('-', '').toUpperCase()}`,
        name: 'Role',
      },
    });
  const named = (tenant_id: string, by: string) => {
    const name = randomUUID();
    return {
      tenant_id,
      name,
      name_search: name,
      slug: name,
      created_by: by,
      updated_by: by,
    };
  };
  const section = async (tenant_id: string, by: string) => {
    const category = await client.categories.create({
      data: { ...named(tenant_id, by), position: 1 },
    });
    return client.sections.create({
      data: { ...named(tenant_id, by), category_id: category.id },
    });
  };
  // Version 1 is needed before an article can be PUBLISHED.
  const article = async (
    parent: { id: string; tenant_id: string; category_id: string },
    owner_id: string,
    status: article_status,
  ) => {
    const title = randomUUID();
    const { id } = await client.articles.create({
      data: {
        tenant_id: parent.tenant_id,
        category_id: parent.category_id,
        section_id: parent.id,
        owner_id,
        title,
        title_search: title,
        slug: title,
        created_by: owner_id,
        updated_by: owner_id,
      },
    });
    await client.article_revisions.create({
      data: {
        article_id: id,
        version: 1,
        tenant_id: parent.tenant_id,
        title,
        content: 'x',
        created_by: owner_id,
      },
    });
    await client.articles.update({
      where: { id },
      data: {
        status,
        published_version: status === 'PUBLISHED' ? 1 : null,
        deleted_by: status === 'DELETED' ? owner_id : null,
      },
    });
  };
  const faqCategory = (tenant_id: string, by: string) =>
    client.faq_categories.create({
      data: { ...named(tenant_id, by), position: 1 },
    });
  const faq = (
    parent: { id: string; tenant_id: string },
    owner_id: string,
    status: faq_status,
  ) => {
    const question = randomUUID();
    return client.faqs.create({
      data: {
        tenant_id: parent.tenant_id,
        faq_category_id: parent.id,
        owner_id,
        question,
        question_search: question,
        answer: 'x',
        status,
        created_by: owner_id,
        updated_by: owner_id,
      },
    });
  };

  beforeAll(async () => {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    adminRoleId = (
      await client.roles.findFirstOrThrow({
        where: { tenant_id: null, code: 'ADMIN' },
      })
    ).id;
    const module = await Test.createTestingModule({
      imports: [DashboardModule, ArticlesModule, FaqsModule],
      providers: [
        ...authorizationProviders(() => Promise.resolve(identity)),
        { provide: APP_INTERCEPTOR, useClass: SuccessResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(client)
      .compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.session = (
        loggedIn ? { userId: identity.id } : {}
      ) as Request['session'];
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await client.$disconnect();
  });

  // Each tenant starts with one ACTIVE user that has the system ADMIN role.
  beforeEach(async () => {
    loggedIn = true;
    tenantId = randomUUID();
    otherTenantId = randomUUID();
    for (const id of [tenantId, otherTenantId])
      await client.tenants.create({
        data: { id, name: id, slug: id, email: `${id}@dashboard.test` },
      });
    admin = await user(tenantId, 'ACTIVE', adminRoleId);
    otherAdmin = await user(otherTenantId, 'ACTIVE', adminRoleId);
    as(admin, tenantId);
  });

  afterEach(async () => {
    const where = { tenant_id: { in: [tenantId, otherTenantId] } };
    await client.articles.updateMany({
      where,
      data: { status: 'PRIVATE', published_version: null },
    });
    await client.article_revisions.deleteMany({ where });
    await client.articles.deleteMany({ where });
    await client.sections.deleteMany({ where });
    await client.categories.deleteMany({ where });
    await client.faqs.deleteMany({ where });
    await client.faq_categories.deleteMany({ where });
    await client.users.deleteMany({ where });
    await client.roles.deleteMany({ where });
    await client.tenants.deleteMany({
      where: { id: { in: [tenantId, otherTenantId] } },
    });
  });

  it('returns 0 for a tenant without content', async () => {
    const { body } = await get('/workspace/dashboard/stats').expect(200);
    expect(body).toEqual({
      success: true,
      message: 'Dashboard stats retrieved successfully',
      data: { totalUsers: 1, totalArticles: 0, totalRoles: 0, totalFaqs: 0 },
    });
  });

  it('counts every user that is not deleted, ADMIN included', async () => {
    await user(tenantId, 'INACTIVE');
    await user(tenantId, 'RETAINED');
    await user(tenantId, 'DELETED');
    expect((await stats()).totalUsers).toBe(3);
  });

  it('counts only the roles of the tenant, not system roles', async () => {
    await role(tenantId);
    await role(tenantId);
    expect((await stats()).totalRoles).toBe(2);
  });

  it('counts articles like the article list', async () => {
    as(admin, tenantId, 'article.read.all');
    const live = await section(tenantId, admin);
    const other = await section(tenantId, admin);
    await article(live, admin, 'PRIVATE');
    await article(live, admin, 'PUBLISHED');
    await article(live, admin, 'DELETED');
    await article(other, admin, 'PUBLISHED');
    const expectTotal = async (total: number) => {
      expect((await stats()).totalArticles).toBe(total);
      expect(await listTotal('articles')).toBe(total);
    };
    await expectTotal(3);

    const setSection = (status: 'PRIVATE' | 'DELETED') =>
      client.sections.update({ where: { id: other.id }, data: { status } });
    const setCategory = (status: 'PRIVATE' | 'DELETED') =>
      client.categories.update({
        where: { id: other.category_id },
        data: { status },
      });
    await setSection('DELETED');
    await expectTotal(2);
    await setCategory('DELETED');
    await setSection('PRIVATE');
    await expectTotal(2);
    await setCategory('PRIVATE');
    await expectTotal(3);
  });

  it('counts FAQs like the FAQ list', async () => {
    as(admin, tenantId, 'faq.read.all');
    const live = await faqCategory(tenantId, admin);
    const other = await faqCategory(tenantId, admin);
    await faq(live, admin, 'PRIVATE');
    await faq(live, admin, 'PUBLIC');
    await faq(live, admin, 'DELETED');
    await faq(other, admin, 'PUBLIC');
    const expectTotal = async (total: number) => {
      expect((await stats()).totalFaqs).toBe(total);
      expect(await listTotal('faqs')).toBe(total);
    };
    await expectTotal(3);

    const setCategory = (status: 'PRIVATE' | 'DELETED') =>
      client.faq_categories.update({
        where: { id: other.id },
        data: { status },
      });
    await setCategory('DELETED');
    await expectTotal(2);
    await setCategory('PRIVATE');
    await expectTotal(3);
  });

  it('gives a caller with only .own permissions the totals of the tenant', async () => {
    const editor = await user(tenantId, 'ACTIVE');
    await article(await section(tenantId, admin), admin, 'PRIVATE');
    await faq(await faqCategory(tenantId, admin), admin, 'PRIVATE');
    await role(tenantId);
    as(editor, tenantId, 'article.read.own', 'faq.read.own');
    expect(await listTotal('articles')).toBe(0);
    expect(await listTotal('faqs')).toBe(0);
    expect(await stats()).toEqual({
      totalUsers: 2,
      totalArticles: 1,
      totalRoles: 1,
      totalFaqs: 1,
    });
  });

  it('never counts another tenant, even when the client asks for it', async () => {
    await user(otherTenantId, 'ACTIVE');
    await role(otherTenantId);
    await article(
      await section(otherTenantId, otherAdmin),
      otherAdmin,
      'PUBLISHED',
    );
    await faq(
      await faqCategory(otherTenantId, otherAdmin),
      otherAdmin,
      'PUBLIC',
    );
    const own = {
      totalUsers: 1,
      totalArticles: 0,
      totalRoles: 0,
      totalFaqs: 0,
    };
    expect(await stats()).toEqual(own);
    expect(await stats(`?tenant_id=${otherTenantId}`)).toEqual(own);
    as(otherAdmin, otherTenantId);
    expect(await stats()).toEqual({
      totalUsers: 2,
      totalArticles: 1,
      totalRoles: 1,
      totalFaqs: 1,
    });
  });

  it('rejects callers without a session, the permission or a tenant', async () => {
    const path = '/workspace/dashboard/stats';
    identity = testIdentity('ADMIN', tenantId, ['article.read.all']);
    await get(path).expect(403);
    identity = testIdentity('SUPERADMIN', null, ['dashboard.read']);
    await get(path).expect(403);
    loggedIn = false;
    await get(path).expect(401);
  });
});
