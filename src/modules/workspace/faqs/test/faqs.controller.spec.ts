import {
  BadRequestException,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { setupBodyParser } from '../../../../common/http/setup-body-parser.js';
import { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { FaqsModule } from '../faqs.module.js';
import { FaqsRepository } from '../faqs.repository.js';

const id = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const user = { id: 'user-1', name: 'A' };
const row = {
  id,
  question: 'Làm sao đổi mật khẩu?',
  answer: 'Vào **Cài đặt**.',
  status: 'PRIVATE',
  created_at: new Date(),
  updated_at: new Date(),
  faq_category: { id: other, name: 'Tài khoản', status: 'PUBLIC' },
  owner: user,
  creator: user,
  updater: user,
  deleter: null,
};
const valid = { faqCategoryId: other, question: 'Q?', answer: 'A' };
const base = '/workspace/faqs';

// Method, path, body, repository method and the permissions that open the route.
const routes = [
  ['post', '', valid, 'create', ['faq.create']],
  ['get', '', undefined, 'list', ['faq.read.own', 'faq.read.all']],
  [
    'get',
    '/trash',
    undefined,
    'list',
    ['faq.trash.read.own', 'faq.trash.read.all'],
  ],
  [
    'get',
    '/hidden',
    undefined,
    'list',
    ['faq.trash.read.own', 'faq.trash.read.all'],
  ],
  ['get', `/${id}`, undefined, 'findLive', ['faq.read.own', 'faq.read.all']],
  [
    'patch',
    `/${id}`,
    { answer: 'B' },
    'update',
    ['faq.update.own', 'faq.update.all'],
  ],
  [
    'post',
    `/${id}/move`,
    { faqCategoryId: other },
    'move',
    ['faq.move.own', 'faq.move.all'],
  ],
  [
    'patch',
    `/${id}/owner`,
    { ownerId: other },
    'changeOwner',
    ['faq.change_owner'],
  ],
  ['post', `/${id}/publish`, undefined, 'publish', ['faq.publish']],
  ['post', `/${id}/unpublish`, undefined, 'unpublish', ['faq.publish']],
  [
    'delete',
    '/bulk',
    { selectedIds: [id] },
    'softDelete',
    ['faq.delete.own', 'faq.delete.all'],
  ],
  [
    'post',
    '/bulk-restore',
    { selectedIds: [id] },
    'restore',
    ['faq.restore.own', 'faq.restore.all'],
  ],
  [
    'delete',
    '/bulk-purge',
    { selectedIds: [id] },
    'purgeMany',
    ['faq.purge.own', 'faq.purge.all'],
  ],
] as const;
const allCodes = [...new Set(routes.flatMap((route) => [...route[4]]))];

describe('FAQs HTTP', () => {
  let app: INestApplication;
  const repository = {
    list: vi.fn(),
    findLive: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    move: vi.fn(),
    changeOwner: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
    softDelete: vi.fn(),
    restore: vi.fn(),
    purgeMany: vi.fn(),
  };
  const resolveIdentity = vi.fn();
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [FaqsModule],
      providers: authorizationProviders(resolveIdentity),
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(FaqsRepository)
      .useValue(repository)
      .compile();
    app = module.createNestApplication();
    setupBodyParser(app as NestExpressApplication);
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.session = { userId: 'user-1' } as Request['session'];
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
  afterAll(async () => app.close());

  beforeEach(() => {
    vi.clearAllMocks();
    resolveIdentity.mockResolvedValue(testIdentity('EDITOR', 't', allCodes));
    for (const work of Object.values(repository)) work.mockResolvedValue(row);
    for (const work of [
      repository.softDelete,
      repository.restore,
      repository.purgeMany,
    ])
      work.mockResolvedValue({ count: 1 });
    repository.list.mockResolvedValue([[row], 1]);
  });

  it.each(routes)(
    '%s %s needs its own permission and passes the right scope',
    async (method, path, body, work, codes) => {
      const send = () => http()[method](`${base}${path}`).send(body);
      resolveIdentity.mockResolvedValue(
        testIdentity(
          'ADMIN',
          't',
          allCodes.filter(
            (code) => !(codes as readonly string[]).includes(code),
          ),
        ),
      );
      await send().expect(403);
      expect(repository[work]).not.toHaveBeenCalled();

      for (const code of codes) {
        resolveIdentity.mockResolvedValue(testIdentity('EDITOR', 't', [code]));
        expect((await send()).status).toBeLessThan(300);
        expect(repository[work].mock.lastCall?.[0]).toEqual({
          tenantId: 't',
          actorId: 'user-1',
          ...(code.endsWith('.own') ? { ownerId: 'user-1' } : {}),
        });
      }
    },
  );

  it('cleans the question and keeps the answer except its line breaks', async () => {
    await http()
      .post(base)
      .send({
        faqCategoryId: other,
        question: '  Đổi   mật khẩu? ',
        answer: '  - a\r\n- b  ',
      })
      .expect(201);
    expect(repository.create).toHaveBeenCalledWith(
      expect.anything(),
      {
        faqCategoryId: other,
        question: 'Đổi mật khẩu?',
        answer: '  - a\n- b  ',
      },
      expect.any(Date),
    );
  });

  it.each([
    { ...valid, status: 'PUBLIC' },
    { ...valid, ownerId: other },
    { ...valid, tenantId: other },
    { ...valid, faqCategoryId: 'x' },
    { ...valid, question: '   ' },
    { ...valid, question: 'a'.repeat(501) },
    { ...valid, answer: '' },
    { ...valid, answer: ' \n ' },
    { ...valid, answer: 'a\0b' },
    { ...valid, answer: 'đ'.repeat(51201) },
    { ...valid, answer: 5 },
    { faqCategoryId: other, question: 'Q?' },
  ])('rejects invalid create body %#', async (body) => {
    await http().post(base).send(body).expect(400);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('accepts an answer of exactly 100 KB', async () => {
    await http()
      .post(base)
      .send({ ...valid, answer: 'đ'.repeat(51200) })
      .expect(201);
  });

  it.each([
    { status: 'PUBLIC' },
    { faqCategoryId: other },
    { ownerId: other },
    { question: null },
    { answer: null },
  ])('rejects updating with %o', async (body) => {
    await http().patch(`${base}/${id}`).send(body).expect(400);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('returns the answer in details, never in lists', async () => {
    const detail = await http().get(`${base}/${id}`).expect(200);
    expect(detail.body.answer).toBe(row.answer);
    for (const path of ['', '/trash', '/hidden']) {
      const list = await http().get(`${base}${path}`).expect(200);
      expect(list.body.items[0]).not.toHaveProperty('answer');
      expect(list.body.items[0].faqCategory).toEqual(row.faq_category);
    }
  });

  it('separates the normal, trash and hidden lists', async () => {
    const query = `?search=${encodeURIComponent('Đổi')}&faqCategoryId=${other}&ownerId=${id}`;
    const filters = { search: 'doi', faqCategoryId: other, ownerId: id };
    for (const [path, expected] of [
      [`${query}&status=PUBLIC`, { ...filters, status: 'PUBLIC' }],
      [`/trash${query}`, { ...filters, status: 'DELETED' }],
      [`/hidden${query}`, { ...filters, hidden: true }],
    ] as const) {
      await http().get(`${base}${path}`).expect(200);
      expect(repository.list).toHaveBeenLastCalledWith(
        expect.anything(),
        1,
        10,
        expected,
      );
    }
  });

  it.each([
    '?status=DELETED',
    '?items_per_page=101',
    '?page=0',
    '?faqCategoryId=x',
    '/trash?status=PUBLIC',
    '/hidden?status=PUBLIC',
    `/hidden?tenantId=${other}`,
  ])('rejects the query %s', async (query) => {
    await http().get(`${base}${query}`).expect(400);
    expect(repository.list).not.toHaveBeenCalled();
  });

  it.each([
    ['delete', 'bulk'],
    ['post', 'bulk-restore'],
    ['delete', 'bulk-purge'],
  ] as const)('%s /%s limits selectedIds', async (method, path) => {
    const tooMany = Array.from(
      { length: 101 },
      (_, index) =>
        `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`,
    );
    for (const selectedIds of [[], tooMany, [id, id], ['x']])
      await http()[method](`${base}/${path}`).send({ selectedIds }).expect(400);
  });

  it('turns a unique index violation into a conflict', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    for (const work of ['create', 'update', 'move', 'restore'] as const)
      repository[work].mockRejectedValue(error);
    for (const [method, path, body] of [
      ['post', '', valid],
      ['patch', `/${id}`, { question: 'Q?' }],
      ['post', `/${id}/move`, { faqCategoryId: other }],
      ['post', '/bulk-restore', { selectedIds: [id] }],
    ] as const) {
      const response = await http()
        [method](`${base}${path}`)
        .send(body)
        .expect(409);
      expect(response.body.code).toBe('FAQ_QUESTION_ALREADY_EXISTS');
    }
  });
});
