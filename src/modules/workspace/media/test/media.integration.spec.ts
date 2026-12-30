import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  type INestApplication,
  ServiceUnavailableException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { PrismaClient } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import { StorageService } from '../../../../infrastructure/storage/storage.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { MediaModule } from '../media.module.js';

// Needs a migrated, disposable database. Storage is an in-memory map. Writes are
// committed, and everything of the two random tenants is removed at the end.
const url = process.env.CATEGORY_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

const codes = [
  'read',
  'upload',
  'update',
  'delete',
  'folder.create',
  'folder.update',
  'folder.purge',
].map((code) => `media.${code}`);
const png = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.alloc(32),
]);

suite('Media against PostgreSQL', () => {
  let app: INestApplication;
  let client: PrismaClient;
  const tenantId: string = randomUUID();
  const otherTenantId: string = randomUUID();
  const alice: string = randomUUID();
  const bob: string = randomUUID();
  const carol: string = randomUUID();
  let actor = alice;
  let tenant = tenantId;
  const as = (user: string, inTenant = tenantId) => {
    actor = user;
    tenant = inTenant;
  };

  const files = new Set<string>();
  let storageDown = false;
  const guard = () => {
    if (storageDown) throw new ServiceUnavailableException();
  };
  const storage = {
    upload: async (_bucket: string, path: string) => {
      guard();
      files.add(path);
    },
    remove: async (_bucket: string, path: string) => {
      files.delete(path);
    },
    removeAll: async (_bucket: string, paths: string[]) => {
      guard();
      paths.forEach((path) => files.delete(path));
    },
    publicUrl: (bucket: string, path: string) => `${bucket}/${path}`,
  };

  const base = '/workspace/media/folders';
  const http = () => request(app.getHttpServer());
  const text = (value: string) => `${value} ${randomUUID().slice(0, 8)}`;
  const data = async (test: request.Test, status = 200) =>
    (await test.expect(status)).body;
  const fails = async (test: request.Test, status: number, code: string) =>
    expect((await test.expect(status)).body.code).toBe(code);

  const postFolder = (name: string) => http().post(base).send({ name });
  const folder = async (name = text('Thư mục')) =>
    (await data(postFolder(name), 201)).id as string;
  const renameFolder = (id: string, name: string) =>
    http().patch(`${base}/${id}`).send({ name });
  const getFolder = (id: string) => http().get(`${base}/${id}`);
  const deleteFolder = (id: string) => http().delete(`${base}/${id}`);
  const upload = (folderId: string, name: string) =>
    http().post(`${base}/${folderId}/images`).attach('file', png, name);
  const image = async (folderId: string, name: string) =>
    (await data(upload(folderId, name), 201)) as { id: string; url: string };
  const listImages = (folderId: string, query = '') =>
    http().get(`${base}/${folderId}/images?${query}`);
  const names = async (folderId: string, query = '') =>
    (await data(listImages(folderId, query))).items.map(
      (item: { name: string }) => item.name,
    ) as string[];
  const renameImage = (folderId: string, id: string, name: string) =>
    http().patch(`${base}/${folderId}/images/${id}`).send({ name });
  const deleteImages = (folderId: string, selectedIds: string[]) =>
    http().delete(`${base}/${folderId}/images/bulk`).send({ selectedIds });
  const filesOf = (folderId: string) =>
    [...files].filter((path) => path.includes(folderId));

  beforeAll(async () => {
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    for (const id of [tenantId, otherTenantId])
      await client.tenants.create({
        data: { id, name: id, slug: `media-${id}`, email: `${id}@media.test` },
      });
    for (const [id, name, tenant_id] of [
      [alice, 'Alice', tenantId],
      [bob, 'Bob', tenantId],
      [carol, 'Carol', otherTenantId],
    ])
      await client.users.create({
        data: {
          id,
          name,
          tenant_id,
          email: `${id}@media.test`,
          password_hash: 'x',
        },
      });
    const module = await Test.createTestingModule({
      imports: [MediaModule],
      providers: authorizationProviders(() =>
        Promise.resolve({
          ...testIdentity('EDITOR', tenant, codes),
          id: actor,
        }),
      ),
    })
      .overrideProvider(PrismaService)
      .useValue(client)
      .overrideProvider(StorageService)
      .useValue(storage)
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
    await client.media_images.deleteMany({ where });
    await client.media_folders.deleteMany({ where });
    await client.users.deleteMany({ where });
    await client.tenants.deleteMany({
      where: { id: { in: [tenantId, otherTenantId] } },
    });
    await app.close();
    await client.$disconnect();
  });

  beforeEach(() => {
    as(alice);
    storageDown = false;
  });

  describe('folders', () => {
    it('records who created and who renamed a folder', async () => {
      const id = await folder();
      as(bob);
      const name = text('Đổi tên');
      const renamed = await data(renameFolder(id, name));
      expect(renamed).toMatchObject({
        name,
        imageCount: 0,
        createdBy: { id: alice, name: 'Alice' },
        updatedBy: { id: bob, name: 'Bob' },
      });
    });

    it('keeps names unique per tenant, ignoring case but not accents', async () => {
      const name = text('Ảnh');
      const id = await folder(name);
      const taken = 'MEDIA_FOLDER_NAME_ALREADY_EXISTS';
      await fails(postFolder(name.toUpperCase()), 409, taken);
      await fails(renameFolder(await folder(), name), 409, taken);
      await data(renameFolder(id, name.toUpperCase()));
      await folder(name.replace('Ảnh', 'Anh'));
      as(carol, otherTenantId);
      await folder(name);
    });

    it('lets one of two simultaneous creates win', async () => {
      const name = text('Đua');
      const results = await Promise.all([postFolder(name), postFolder(name)]);
      expect(new Set(results.map((result) => result.status))).toEqual(
        new Set([201, 409]),
      );
    });

    it('pages and searches without accents, reading wildcards literally', async () => {
      const key = randomUUID().slice(0, 8);
      for (let i = 0; i < 12; i++) await folder(`Ảnh Đẹp ${key} ${i}`);
      const query = `search=${encodeURIComponent(`anh dep ${key}`)}`;
      const page = await data(
        http().get(`${base}?${query}&page=2&items_per_page=10`),
      );
      expect(page.items.map((item: { name: string }) => item.name)).toEqual([
        `Ảnh Đẹp ${key} 1`,
        `Ảnh Đẹp ${key} 0`,
      ]);
      expect(page.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 12,
        totalPages: 2,
        hasPrevious: true,
        hasNext: false,
      });
      const none = await data(http().get(`${base}?search=${key}%25`));
      expect(none).toMatchObject({ items: [], pagination: { total: 0 } });
    });

    it('deletes only an empty folder and frees its name', async () => {
      const name = text('Xóa');
      const id = await folder(name);
      const { id: imageId } = await image(id, 'a.png');
      await fails(deleteFolder(id), 409, 'MEDIA_FOLDER_NOT_EMPTY');
      expect(await names(id)).toEqual(['a.png']);
      expect(filesOf(id)).toHaveLength(1);
      await data(deleteImages(id, [imageId]));
      await data(deleteFolder(id));
      await fails(getFolder(id), 404, 'MEDIA_FOLDER_NOT_FOUND');
      await folder(name);
    });

    it('never leaves an image without its folder when both race', async () => {
      for (let i = 0; i < 5; i++) {
        const id = await folder();
        const [removed, uploaded] = await Promise.all([
          deleteFolder(id),
          upload(id, 'a.png'),
        ]);
        expect([
          [200, 404],
          [409, 201],
        ]).toContainEqual([removed.status, uploaded.status]);
        expect(filesOf(id)).toHaveLength(uploaded.status === 201 ? 1 : 0);
      }
    });

    it('hides everything from another tenant', async () => {
      const id = await folder();
      const { id: imageId } = await image(id, 'a.png');
      as(carol, otherTenantId);
      const code = 'MEDIA_FOLDER_NOT_FOUND';
      await fails(getFolder(id), 404, code);
      await fails(renameFolder(id, 'x'), 404, code);
      await fails(deleteFolder(id), 404, code);
      await fails(upload(id, 'b.png'), 404, code);
      await fails(listImages(id), 404, code);
      await fails(deleteImages(id, [imageId]), 404, code);
      await fails(
        renameImage(id, imageId, 'b.png'),
        404,
        'MEDIA_IMAGE_NOT_FOUND',
      );
      expect((await data(http().get(base))).items).not.toContainEqual(
        expect.objectContaining({ id }),
      );
      as(alice);
      expect(await names(id)).toEqual(['a.png']);
      expect(filesOf(id)).toHaveLength(1);
    });

    it('is protected by the database itself', async () => {
      const id = await folder();
      await image(id, 'a.png');
      const row = {
        folder_id: id,
        name_search: 'x',
        mime_type: 'image/png',
        size_bytes: 1,
        created_by: alice,
        updated_by: alice,
      };
      const create = (tenant_id: string, name: string) =>
        client.media_images.create({
          data: { ...row, tenant_id, name, object_path: randomUUID() },
        });
      await expect(create(otherTenantId, 'b.png')).rejects.toMatchObject({
        code: 'P2003',
      });
      await expect(create(tenantId, 'A.PNG')).rejects.toMatchObject({
        code: 'P2002',
      });
      await expect(
        client.media_folders.delete({ where: { id } }),
      ).rejects.toThrow();
    });
  });

  describe('images', () => {
    it('stores the file and leaves the folder untouched', async () => {
      const id = await folder();
      const before = await data(getFolder(id));
      as(bob);
      const created = await image(id, 'Ảnh bìa.png');
      expect(created).toMatchObject({
        folderId: id,
        name: 'Ảnh bìa.png',
        mimeType: 'image/png',
        size: png.length,
        createdBy: { id: bob },
      });
      expect(filesOf(id)).toEqual([
        created.url.replace('helpcenter-media/', ''),
      ]);
      expect(filesOf(id)[0].startsWith(`${tenantId}/${id}/`)).toBe(true);
      expect(await data(getFolder(id))).toEqual({ ...before, imageCount: 1 });
    });

    it('keeps names unique per folder, ignoring case', async () => {
      const id = await folder();
      await image(id, 'banner.png');
      const taken = 'MEDIA_IMAGE_NAME_ALREADY_EXISTS';
      await fails(upload(id, 'Banner.PNG'), 409, taken);
      const { id: second } = await image(id, 'second.png');
      await fails(renameImage(id, second, 'BANNER.png'), 409, taken);
      await image(await folder(), 'banner.png');
      expect(filesOf(id)).toHaveLength(2);
    });

    it('lets one of two simultaneous uploads win and keeps one file', async () => {
      const id = await folder();
      const results = await Promise.all([
        upload(id, 'a.png'),
        upload(id, 'A.png'),
      ]);
      expect(new Set(results.map((result) => result.status))).toEqual(
        new Set([201, 409]),
      );
      expect(filesOf(id)).toHaveLength(1);
    });

    it('stores nothing when storage is down', async () => {
      const id = await folder();
      storageDown = true;
      await upload(id, 'a.png').expect(503);
      expect(await names(id)).toEqual([]);
    });

    it('renames an image of the folder without changing its url', async () => {
      const id = await folder();
      const created = await image(id, 'banner.png');
      as(bob);
      expect(await data(renameImage(id, created.id, 'bìa.PNG'))).toMatchObject({
        name: 'bìa.PNG',
        url: created.url,
        createdBy: { id: alice },
        updatedBy: { id: bob },
      });
      await fails(
        renameImage(await folder(), created.id, 'x.png'),
        404,
        'MEDIA_IMAGE_NOT_FOUND',
      );
      expect(await names(id)).toEqual(['bìa.PNG']);
    });

    it('deletes files and rows, skipping IDs of another folder', async () => {
      const id = await folder();
      const other = await folder();
      const mine = [await image(id, 'a.png'), await image(id, 'b.png')];
      const foreign = await image(other, 'c.png');
      const ids = [...mine, foreign].map((item) => item.id);

      storageDown = true;
      await deleteImages(id, ids).expect(503);
      expect(await names(id)).toHaveLength(2);

      storageDown = false;
      expect(await data(deleteImages(id, ids))).toEqual({ count: 2 });
      expect(await names(id)).toEqual([]);
      expect(filesOf(id)).toEqual([]);
      expect(await names(other)).toEqual(['c.png']);
      expect(filesOf(other)).toHaveLength(1);
    });

    describe('cursor list', () => {
      let id: string;
      const total = 25;
      // Every five images share one time, and every two share one search name ("anh"/"ảnh").
      const expected = Array.from({ length: total }, (_, i) => ({
        id: randomUUID() as string,
        name: `${i % 2 ? 'Ảnh' : 'anh'}-${String(Math.floor(i / 2)).padStart(2, '0')}.png`,
        name_search: `anh-${String(Math.floor(i / 2)).padStart(2, '0')}.png`,
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, 0, Math.floor(i / 5))),
      }));
      const order = (key: 'created_at' | 'name_search') =>
        [...expected]
          .sort((a, b) => {
            const [x, y] = [a[key], b[key]];
            return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : 1;
          })
          .map((item) => item.id);

      beforeAll(async () => {
        as(alice);
        id = await folder();
        await client.media_images.createMany({
          data: expected.map((item) => ({
            ...item,
            tenant_id: tenantId,
            folder_id: id,
            object_path: item.id,
            mime_type: 'image/png',
            size_bytes: 1,
            created_by: alice,
            updated_by: alice,
          })),
        });
      });

      it.each([
        ['date-asc', 'created_at', false],
        ['date-desc', 'created_at', true],
        ['name-asc', 'name_search', false],
        ['name-desc', 'name_search', true],
      ] as const)(
        '%s returns every image once, in order',
        async (sort, key, reverse) => {
          const wanted = reverse ? order(key).reverse() : order(key);
          for (const size of [1, 3, 5, 25]) {
            const seen: string[] = [];
            let cursor = '';
            do {
              const page = await data(
                listImages(id, `sort=${sort}&items_per_page=${size}${cursor}`),
              );
              seen.push(...page.items.map((item: { id: string }) => item.id));
              expect(page.hasMore).toBe(seen.length < total);
              expect(page.nextCursor === null).toBe(!page.hasMore);
              cursor = page.nextCursor && `&cursor=${page.nextCursor}`;
            } while (cursor);
            expect(seen).toEqual(wanted);
          }
        },
      );

      it('defaults to 20 images, newest first', async () => {
        const page = await data(listImages(id));
        expect(page.items.map((item: { id: string }) => item.id)).toEqual(
          order('created_at').reverse().slice(0, 20),
        );
        expect(Object.keys(page).sort()).toEqual([
          'hasMore',
          'items',
          'nextCursor',
        ]);
      });

      it('continues after the last image was deleted, but not with another sort', async () => {
        const first = await data(listImages(id, 'items_per_page=3'));
        await client.media_images.delete({ where: { id: first.items[2].id } });
        const rest = await data(
          listImages(id, `items_per_page=100&cursor=${first.nextCursor}`),
        );
        expect(rest.items).toHaveLength(total - 3);
        await fails(
          listImages(id, `sort=name-asc&cursor=${first.nextCursor}`),
          400,
          'MEDIA_INVALID_CURSOR',
        );
        await fails(
          listImages(await folder(), `cursor=${first.nextCursor}`),
          400,
          'MEDIA_INVALID_CURSOR',
        );
      });
    });

    it('sorts names without regard to case or accents', async () => {
      const id = await folder();
      for (const name of ['Cây.png', 'banner.png', 'Ảnh.png'])
        await image(id, name);
      const sorted = ['Ảnh.png', 'banner.png', 'Cây.png'];
      expect(await names(id, 'sort=name-asc')).toEqual(sorted);
      expect(await names(id, 'sort=name-desc')).toEqual(sorted.reverse());
    });
  });
});
