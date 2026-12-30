import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import {
  authorizationProviders,
  testIdentity,
} from '../../auth/test/authorization-test.providers.js';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';
import { WorkspaceModule } from '../workspace.module.js';

type Method = 'get' | 'post' | 'patch' | 'delete';
const id = '11111111-1111-4111-8111-111111111111';

const endpoints: [Method, string, string, string[]][] = [
  [
    'get',
    '/workspace/reviews/queue',
    'review.queue.read',
    ['review.queue.read'],
  ],
  [
    'post',
    '/workspace/reviews/articles/:id/submit',
    'review.submit',
    ['review.submit.own', 'review.submit.all'],
  ],
  [
    'post',
    '/workspace/reviews/:id/decision',
    'review.decide',
    ['review.decide'],
  ],
  [
    'get',
    '/workspace/chatbot/settings',
    'chatbot.settings.view',
    ['chatbot.settings.view'],
  ],
  [
    'patch',
    '/workspace/chatbot/settings',
    'chatbot.settings.update',
    ['chatbot.settings.update'],
  ],
  [
    'post',
    '/workspace/chatbot/knowledge',
    'chatbot.knowledge.manage',
    ['chatbot.knowledge.manage'],
  ],
  [
    'get',
    '/workspace/chatbot/conversations',
    'chatbot.conversation.read',
    ['chatbot.conversation.read'],
  ],
  [
    'delete',
    '/workspace/chatbot/conversations/:id',
    'chatbot.conversation.delete',
    ['chatbot.conversation.delete'],
  ],
  [
    'get',
    '/workspace/chatbot/analytics',
    'chatbot.analytics.read',
    ['chatbot.analytics.read'],
  ],
  [
    'get',
    '/workspace/tenant-settings',
    'tenant_settings.view',
    ['tenant_settings.view'],
  ],
  [
    'patch',
    '/workspace/tenant-settings',
    'tenant_settings.update',
    ['tenant_settings.update'],
  ],
];
// The endpoints below are real; only their protection is checked here.
const categoryEndpoints: [Method, string, string][] = [
  ['post', '/workspace/categories', 'category.create'],
  ['get', '/workspace/categories', 'category.read'],
  ['get', '/workspace/categories/trash', 'category.trash.read'],
  ['get', '/workspace/categories/:id', 'category.read'],
  ['patch', '/workspace/categories/reorder', 'category.reorder'],
  ['patch', '/workspace/categories/:id', 'category.update'],
  ['delete', '/workspace/categories/bulk', 'category.delete'],
  ['post', '/workspace/categories/bulk-restore', 'category.restore'],
  ['delete', '/workspace/categories/bulk-purge', 'category.purge'],
];
const sectionEndpoints: [Method, string, string][] = [
  ['post', '/workspace/sections', 'section.create'],
  ['get', '/workspace/sections', 'section.read'],
  ['get', '/workspace/sections/trash', 'section.trash.read'],
  ['get', '/workspace/sections/hidden', 'section.trash.read'],
  ['get', '/workspace/sections/:id', 'section.read'],
  ['patch', '/workspace/sections/:id', 'section.update'],
  ['post', '/workspace/sections/:id/move', 'section.move'],
  ['delete', '/workspace/sections/bulk', 'section.delete'],
  ['post', '/workspace/sections/bulk-restore', 'section.restore'],
  ['delete', '/workspace/sections/bulk-purge', 'section.purge'],
  ['delete', '/workspace/sections/:id/purge', 'section.purge'],
];
const either = (action: string) => [`${action}.own`, `${action}.all`];
const articleEndpoints: [Method, string, string[]][] = [
  ['post', '/workspace/articles', ['article.create']],
  ['get', '/workspace/articles', either('article.read')],
  ['get', '/workspace/articles/trash', either('article.trash.read')],
  [
    'get',
    '/workspace/articles/hidden?hiddenBy=SECTION',
    either('article.trash.read'),
  ],
  ['delete', '/workspace/articles/bulk', either('article.delete')],
  ['post', '/workspace/articles/bulk-restore', either('article.restore')],
  ['delete', '/workspace/articles/bulk-purge', either('article.purge')],
  ['get', '/workspace/articles/:id', either('article.read')],
  ['patch', '/workspace/articles/:id', either('article.update')],
  ['post', '/workspace/articles/:id/move', either('article.move')],
  ['patch', '/workspace/articles/:id/owner', ['article.change_owner']],
  ['post', '/workspace/articles/:id/publish', ['article.publish']],
  ['post', '/workspace/articles/:id/unpublish', ['article.publish']],
  ['get', '/workspace/articles/:id/revisions', either('article.revision.read')],
  [
    'get',
    '/workspace/articles/:id/revisions/:version',
    either('article.revision.read'),
  ],
  [
    'delete',
    '/workspace/articles/:id/revisions/bulk-purge',
    either('article.purge'),
  ],
];
const faqEndpoints: [Method, string, string[]][] = [
  ['post', '/workspace/faq-categories', ['faq_category.create']],
  ['get', '/workspace/faq-categories', ['faq_category.read']],
  ['get', '/workspace/faq-categories/trash', ['faq_category.trash.read']],
  ['get', '/workspace/faq-categories/:id', ['faq_category.read']],
  ['patch', '/workspace/faq-categories/reorder', ['faq_category.reorder']],
  ['patch', '/workspace/faq-categories/:id', ['faq_category.update']],
  ['post', '/workspace/faq-categories/:id/publish', ['faq_category.publish']],
  ['post', '/workspace/faq-categories/:id/unpublish', ['faq_category.publish']],
  ['delete', '/workspace/faq-categories/bulk', ['faq_category.delete']],
  ['post', '/workspace/faq-categories/bulk-restore', ['faq_category.restore']],
  ['delete', '/workspace/faq-categories/bulk-purge', ['faq_category.purge']],
  ['post', '/workspace/faqs', ['faq.create']],
  ['get', '/workspace/faqs', ['faq.read.own', 'faq.read.all']],
  [
    'get',
    '/workspace/faqs/trash',
    ['faq.trash.read.own', 'faq.trash.read.all'],
  ],
  [
    'get',
    '/workspace/faqs/hidden',
    ['faq.trash.read.own', 'faq.trash.read.all'],
  ],
  ['get', '/workspace/faqs/:id', ['faq.read.own', 'faq.read.all']],
  ['patch', '/workspace/faqs/:id', ['faq.update.own', 'faq.update.all']],
  ['post', '/workspace/faqs/:id/move', ['faq.move.own', 'faq.move.all']],
  ['patch', '/workspace/faqs/:id/owner', ['faq.change_owner']],
  ['post', '/workspace/faqs/:id/publish', ['faq.publish']],
  ['post', '/workspace/faqs/:id/unpublish', ['faq.publish']],
  ['delete', '/workspace/faqs/bulk', ['faq.delete.own', 'faq.delete.all']],
  [
    'post',
    '/workspace/faqs/bulk-restore',
    ['faq.restore.own', 'faq.restore.all'],
  ],
  ['delete', '/workspace/faqs/bulk-purge', ['faq.purge.own', 'faq.purge.all']],
];
const mediaEndpoints: [Method, string, string[]][] = [
  ['post', '/workspace/media/folders', ['media.folder.create']],
  ['get', '/workspace/media/folders', ['media.read']],
  ['get', '/workspace/media/folders/:id', ['media.read']],
  ['patch', '/workspace/media/folders/:id', ['media.folder.update']],
  ['delete', '/workspace/media/folders/:id', ['media.folder.purge']],
  ['post', '/workspace/media/folders/:id/images', ['media.upload']],
  ['get', '/workspace/media/folders/:id/images', ['media.read']],
  ['patch', '/workspace/media/folders/:id/images/:imageId', ['media.update']],
  ['delete', '/workspace/media/folders/:id/images/bulk', ['media.delete']],
];
const realEndpoints: [Method, string, string[]][] = [
  ['get', '/workspace/dashboard/stats', ['dashboard.read']],
  ...articleEndpoints,
  ...faqEndpoints,
  ...mediaEndpoints,
  ...[...categoryEndpoints, ...sectionEndpoints].map(
    ([method, path, code]): [Method, string, string[]] => [
      method,
      path,
      [code],
    ],
  ),
];
const allCodes = [
  ...new Set([
    ...endpoints.flatMap((endpoint) => endpoint[3]),
    ...realEndpoints.flatMap((endpoint) => endpoint[2]),
  ]),
];

describe('Workspace stub endpoints', () => {
  let app: INestApplication;
  const resolveIdentity = vi.fn();
  const call = (method: Method, path: string) =>
    request(app.getHttpServer())[method](
      path.replace(':id', id).replace(':imageId', id).replace(':version', '1'),
    );
  const signedIn = (method: Method, path: string) =>
    call(method, path).set('x-session', '1');

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [WorkspaceModule],
      providers: authorizationProviders(resolveIdentity),
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      if (req.get('x-session'))
        req.session = { userId: 'user-1' } as Request['session'];
      next();
    });
    await app.init();
  });
  afterAll(async () => app.close());

  it.each(endpoints)(
    '%s %s requires its permission',
    async (method, path, action, codes) => {
      await call(method, path).expect(401);

      for (const code of codes) {
        resolveIdentity.mockResolvedValue(testIdentity('EDITOR', 't', [code]));
        const response = await signedIn(method, path).expect(200);
        expect(response.body).toEqual({
          action,
          requiredPermissions: codes,
          stub: true,
        });
      }

      const others = allCodes.filter((code) => !codes.includes(code));
      for (const identity of [
        testIdentity('EDITOR', 't', others),
        testIdentity('ADMIN', 't', others),
        testIdentity('SUPERADMIN'),
        testIdentity('SUPERADMIN', null, allCodes),
      ]) {
        resolveIdentity.mockResolvedValue(identity);
        const response = await signedIn(method, path).expect(403);
        expect(response.body.code).toBe('AUTHZ_PERMISSION_DENIED');
      }
    },
  );

  it.each(realEndpoints)('%s %s requires %s', async (method, path, codes) => {
    await call(method, path).expect(401);

    const others = allCodes.filter((code) => !codes.includes(code));
    for (const identity of [
      testIdentity('ADMIN', 't', others),
      testIdentity('SUPERADMIN', null, allCodes),
    ]) {
      resolveIdentity.mockResolvedValue(identity);
      const response = await signedIn(method, path).expect(403);
      expect(response.body.code).toBe('AUTHZ_PERMISSION_DENIED');
    }
  });

  it('no longer serves the media stub routes', async () => {
    resolveIdentity.mockResolvedValue(testIdentity('EDITOR', 't', allCodes));
    await signedIn('get', '/workspace/media').expect(404);
    await signedIn('delete', '/workspace/media/:id').expect(404);
  });

  it('documents every route with its tag and guard responses', () => {
    const { paths } = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    const operations = Object.values(paths).flatMap((item) =>
      Object.values(item),
    );
    expect(operations).toHaveLength(endpoints.length + realEndpoints.length);
    const labels: Record<string, string> = {
      dashboard: 'Dashboard',
      articles: 'Articles',
      categories: 'Categories',
      sections: 'Sections',
      'faq-categories': 'FAQ categories',
      faqs: 'FAQs',
      media: 'Media',
      reviews: 'Reviews',
      chatbot: 'Chatbot',
      'tenant-settings': 'Tenant settings',
    };
    for (const [path, item] of Object.entries(paths)) {
      const group = path.split('/')[2];
      const prefix = [
        'dashboard',
        'articles',
        'categories',
        'sections',
        'faq-categories',
        'faqs',
        'media',
      ].includes(group)
        ? 'Workspace'
        : 'Workspace (stub)';
      for (const operation of Object.values(item))
        expect(operation).toMatchObject({
          tags: [`${prefix} - ${labels[group]}`],
        });
    }
    for (const operation of operations) {
      expect(
        Object.keys((operation as { responses: object }).responses),
      ).toEqual(expect.arrayContaining(['401', '403', '503']));
    }
  });
});
