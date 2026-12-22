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
import { ArticlesModule } from '../articles.module.js';
import { ArticlesRepository } from '../articles.repository.js';

const id = '11111111-1111-4111-8111-111111111111';
const sectionId = '22222222-2222-4222-8222-222222222222';
const user = { id: 'user-1', name: 'A' };
const row = {
  id,
  title: 'Cài đặt',
  slug: 'cai-dat',
  status: 'PUBLISHED',
  current_version: 3,
  published_version: 2,
  created_at: new Date(),
  updated_at: new Date(),
  section: {
    id: sectionId,
    name: 'S',
    slug: 's',
    status: 'PUBLIC',
    category: { id: 'c', name: 'C', slug: 'c', status: 'PUBLIC' },
  },
  owner: user,
  creator: user,
  updater: user,
  deleter: null,
  revisions: [{ created_at: new Date() }],
};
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
const single = ['article.create', 'article.publish', 'article.change_owner'];
const base = '/workspace/articles';
const valid = { sectionId, title: 'A', slug: 'a', content: '# A' };

describe('Articles HTTP', () => {
  let app: INestApplication;
  const repository = {
    list: vi.fn(),
    findLive: vi.fn(),
    findRevision: vi.fn(),
    listRevisions: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    move: vi.fn(),
    changeOwner: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
    softDelete: vi.fn(),
    restore: vi.fn(),
    purgeMany: vi.fn(),
    purgeRevisions: vi.fn(),
  };
  const resolveIdentity = vi.fn();
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ArticlesModule],
      providers: authorizationProviders(resolveIdentity),
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ArticlesRepository)
      .useValue(repository)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.session = { userId: 'user-1' } as Request['session'];
      next();
    });
    setupBodyParser(app as NestExpressApplication);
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
    vi.resetAllMocks();
    resolveIdentity.mockResolvedValue(
      testIdentity('EDITOR', 't', [...own, ...single]),
    );
    const revision = {
      ...row,
      version: 3,
      content: '# A',
      restored_from: null,
    };
    repository.list.mockResolvedValue([[row], 1]);
    repository.findLive.mockResolvedValue(row);
    repository.findRevision.mockResolvedValue(revision);
    repository.listRevisions.mockResolvedValue([[revision], 1]);
    for (const name of [
      'create',
      'update',
      'move',
      'changeOwner',
      'publish',
      'unpublish',
    ] as const)
      repository[name].mockResolvedValue(row);
    for (const name of [
      'softDelete',
      'restore',
      'purgeMany',
      'purgeRevisions',
    ] as const)
      repository[name].mockResolvedValue({ count: 1 });
  });

  it('creates with cleaned values and keeps the Markdown as sent', async () => {
    const response = await http()
      .post(base)
      .send({
        sectionId,
        title: '  Cài   đặt ',
        slug: ' Cài đặt!! ',
        content: '  code\r\n\r\ntext  \n',
      })
      .expect(201);
    expect(repository.create).toHaveBeenCalledWith(
      { tenantId: 't', actorId: 'user-1' },
      {
        sectionId,
        title: 'Cài đặt',
        slug: 'cai-dat',
        content: '  code\n\ntext  \n',
      },
      expect.any(Date),
    );
    expect(response.body).toMatchObject({
      currentVersion: 3,
      publishedVersion: 2,
      hasUnpublishedChanges: true,
      category: { id: 'c', name: 'C', status: 'PUBLIC' },
    });
    expect(response.body).not.toHaveProperty('content');
  });

  it('accepts empty and 900 KB content', async () => {
    await http()
      .post(base)
      .send({ ...valid, content: '' })
      .expect(201);
    await http()
      .post(base)
      .send({ ...valid, content: 'a'.repeat(900 * 1024) })
      .expect(201);
  });

  it.each([
    { sectionId: 'x' },
    { sectionId: undefined },
    { title: '   ' },
    { title: 'a'.repeat(256) },
    { slug: '!!!' },
    { slug: 'a'.repeat(256) },
    { content: undefined },
    { content: null },
    { content: 5 },
    { content: ['a'] },
    { content: { type: 'doc' } },
    { content: 'a\0b' },
    { status: 'PUBLISHED' },
    { categoryId: id },
    { ownerId: id },
    { created_by: id },
  ])('rejects creating with %o', async (change) => {
    await http()
      .post(base)
      .send({ ...valid, ...change })
      .expect(400);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects content above 1 MB and requests above 2 MB', async () => {
    const send = (size: number) =>
      http()
        .post(base)
        .send({ ...valid, content: 'a'.repeat(size) });
    await send(1024 * 1024 + 1).expect(400);
    await send(2 * 1024 * 1024).expect(413);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it.each([
    { title: 'B' },
    { baseVersion: 0, title: 'B' },
    { baseVersion: 1.5, title: 'B' },
    { baseVersion: '1', title: 'B' },
    { baseVersion: 1, title: null },
    { baseVersion: 1, slug: null },
    { baseVersion: 1, content: null },
    { baseVersion: 1, status: 'PUBLISHED' },
    { baseVersion: 1, sectionId },
    { baseVersion: 1, ownerId: id },
  ])('rejects updating with %o', async (body) => {
    await http().patch(`${base}/${id}`).send(body).expect(400);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it.each([
    'status=DELETED',
    'status=PUBLIC',
    'items_per_page=101',
    'items_per_page=0',
    'page=0',
    'sectionId=x',
    'ownerId=x',
    'unknown=1',
  ])('rejects the list query %s', async (query) => {
    await http().get(`${base}?${query}`).expect(400);
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('has no status filter in the trash', async () => {
    await http().get(`${base}/trash?status=PRIVATE`).expect(400);
    await http().get(`${base}/trash`).expect(200);
    expect(repository.list).toHaveBeenCalledWith(
      expect.anything(),
      1,
      10,
      expect.objectContaining({ status: 'DELETED' }),
    );
  });

  it('needs to know which parent hides the articles', async () => {
    for (const query of ['', '?hiddenBy=TENANT', '?hiddenBy=SECTION&status=x'])
      await http().get(`${base}/hidden${query}`).expect(400);
    expect(repository.list).not.toHaveBeenCalled();
    await http().get(`${base}/hidden?hiddenBy=SECTION`).expect(200);
    expect(repository.list.mock.calls[0][3]).toMatchObject({
      hiddenBy: 'SECTION',
    });
    expect(repository.list.mock.calls[0][3].status).toBeUndefined();
  });

  it.each(['0', '-1', 'abc', '1.5'])(
    'rejects the version %s',
    async (version) => {
      await http().get(`${base}/${id}/revisions/${version}`).expect(400);
    },
  );

  it.each([
    ['delete', 'bulk', 'softDelete'],
    ['post', 'bulk-restore', 'restore'],
    ['delete', 'bulk-purge', 'purgeMany'],
  ] as const)(
    '%s %s takes 1 to 100 distinct IDs',
    async (method, path, name) => {
      const ids = (count: number) =>
        Array.from(
          { length: count },
          (_, index) =>
            `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`,
        );
      const send = (selectedIds: string[]) =>
        http()[method](`${base}/${path}`).send({ selectedIds });
      await send(ids(101)).expect(400);
      await send([]).expect(400);
      await send([id, id]).expect(400);
      expect(repository[name]).not.toHaveBeenCalled();
      await send(ids(100)).expect(200);
      expect(repository[name]).toHaveBeenCalledTimes(1);
    },
  );

  it('passes the save mode and save time on, and defaults to a new version', async () => {
    const savedAt = '2026-12-22T00:00:00.123Z';
    const send = (body: object) => http().patch(`${base}/${id}`).send(body);
    await send({ baseVersion: 3, content: 'x' }).expect(200);
    expect(repository.update.mock.calls[0].slice(2, 4)).toEqual([
      { version: 3, savedAt: undefined },
      { title: undefined, slug: undefined, content: 'x', overwrite: false },
    ]);
    const overwrite = { baseVersion: 3, saveMode: 'CURRENT_VERSION' };
    await send({ ...overwrite, baseSavedAt: savedAt }).expect(200);
    expect(repository.update.mock.calls[1].slice(2, 4)).toMatchObject([
      { version: 3, savedAt: new Date(savedAt) },
      { overwrite: true },
    ]);
    for (const body of [
      overwrite,
      { ...overwrite, baseSavedAt: 'yesterday' },
      { ...overwrite, baseSavedAt: null },
      { baseVersion: 3, saveMode: 'OTHER' },
      { baseVersion: 3, saveMode: null },
    ])
      await send(body).expect(400);
    expect(repository.update).toHaveBeenCalledTimes(2);
  });

  it('purges 1 to 100 distinct versions', async () => {
    const send = (versions: unknown) =>
      http().delete(`${base}/${id}/revisions/bulk-purge`).send({ versions });
    const upTo = (length: number) =>
      Array.from({ length }, (_, index) => index + 1);
    for (const versions of [
      [],
      [1, 1],
      [0],
      [1.5],
      ['1'],
      [2147483648],
      upTo(101),
      undefined,
    ])
      await send(versions).expect(400);
    expect(repository.purgeRevisions).not.toHaveBeenCalled();
    await send(upTo(100)).expect(200);
    expect(repository.purgeRevisions.mock.calls[0].slice(1)).toEqual([
      id,
      upTo(100),
      expect.any(Date),
    ]);
  });

  const scoped: [string, () => request.Test, keyof typeof repository][] = [
    ['read', () => http().get(base), 'list'],
    ['read', () => http().get(`${base}/${id}`), 'findLive'],
    ['trash.read', () => http().get(`${base}/trash`), 'list'],
    [
      'trash.read',
      () => http().get(`${base}/hidden?hiddenBy=CATEGORY`),
      'list',
    ],
    [
      'update',
      () => http().patch(`${base}/${id}`).send({ baseVersion: 1 }),
      'update',
    ],
    [
      'move',
      () => http().post(`${base}/${id}/move`).send({ sectionId }),
      'move',
    ],
    [
      'delete',
      () =>
        http()
          .delete(`${base}/bulk`)
          .send({ selectedIds: [id] }),
      'softDelete',
    ],
    [
      'restore',
      () =>
        http()
          .post(`${base}/bulk-restore`)
          .send({ selectedIds: [id] }),
      'restore',
    ],
    [
      'purge',
      () =>
        http()
          .delete(`${base}/bulk-purge`)
          .send({ selectedIds: [id] }),
      'purgeMany',
    ],
    [
      'purge',
      () =>
        http()
          .delete(`${base}/${id}/revisions/bulk-purge`)
          .send({ versions: [1] }),
      'purgeRevisions',
    ],
    ['revision.read', () => http().get(`${base}/${id}/revisions`), 'findLive'],
    [
      'revision.read',
      () => http().get(`${base}/${id}/revisions/1`),
      'findLive',
    ],
  ];
  it.each(scoped)(
    'limits %s to the owner unless its own .all is held',
    async (action, send, name) => {
      const code = `article.${action}`;
      const others = all.filter((other) => other !== `${code}.all`);
      resolveIdentity.mockResolvedValue(
        testIdentity('EDITOR', 't', [`${code}.own`, ...others]),
      );
      await send().expect(200);
      expect(repository[name].mock.calls[0][0]).toEqual({
        tenantId: 't',
        actorId: 'user-1',
        ownerId: 'user-1',
      });

      repository[name].mockClear();
      resolveIdentity.mockResolvedValue(
        testIdentity('EDITOR', 't', [`${code}.all`]),
      );
      await send().expect(200);
      expect(repository[name].mock.calls[0][0]).toEqual({
        tenantId: 't',
        actorId: 'user-1',
      });
    },
  );

  it.each([
    ['publish', { version: 3 }, 'publish'],
    ['unpublish', undefined, 'unpublish'],
  ] as const)('%s covers the whole tenant', async (path, body, name) => {
    const response = await http()
      .post(`${base}/${id}/${path}`)
      .send(body)
      .expect(200);
    expect(repository[name].mock.calls[0][0]).toEqual({
      tenantId: 't',
      actorId: 'user-1',
    });
    expect(response.body).not.toHaveProperty('content');
  });

  it('turns a unique index violation into 409', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: 'test',
    });
    repository.create.mockRejectedValue(error);
    repository.restore.mockRejectedValue(error);
    for (const response of [
      await http().post(base).send(valid).expect(409),
      await http()
        .post(`${base}/bulk-restore`)
        .send({ selectedIds: [id] })
        .expect(409),
    ])
      expect(response.body.code).toBe('ARTICLE_TITLE_OR_SLUG_ALREADY_EXISTS');
  });
});
