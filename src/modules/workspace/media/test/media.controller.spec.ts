import {
  BadRequestException,
  type INestApplication,
  ServiceUnavailableException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { PrismaService } from '../../../../infrastructure/database/prisma/prisma.service.js';
import { StorageService } from '../../../../infrastructure/storage/storage.service.js';
import {
  authorizationProviders,
  testIdentity,
} from '../../../auth/test/authorization-test.providers.js';
import { MediaModule } from '../media.module.js';
import { MediaRepository } from '../media.repository.js';
import { imageNameTaken } from '../errors/media-errors.js';

const folderId = '11111111-1111-4111-8111-111111111111';
const imageId = '22222222-2222-4222-8222-222222222222';
const otherId = '33333333-3333-4333-8333-333333333333';
const base = '/workspace/media/folders';
const images = `${base}/${folderId}/images`;
const MB = 1024 * 1024;
const png = (size = 40) => {
  const file = Buffer.alloc(size);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(file);
  return file;
};
const jpeg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(32)]);
const actor = { id: 'user-1', name: 'A' };
const row = {
  id: imageId,
  folder_id: folderId,
  name: 'banner.png',
  name_search: 'banner.png',
  object_path: `t/${folderId}/x.png`,
  mime_type: 'image/png',
  size_bytes: 40,
  created_at: new Date(),
  updated_at: new Date(),
  creator: actor,
  updater: actor,
};

describe('Media HTTP', () => {
  let app: INestApplication;
  const calls: string[] = [];
  const repository = {
    findFolder: vi.fn(),
    assertImageName: vi.fn(),
    createImage: vi.fn(),
    findImage: vi.fn(),
    renameImage: vi.fn(),
    listImages: vi.fn(),
    findImagePaths: vi.fn(),
    deleteImages: vi.fn(),
    createFolder: vi.fn(),
    listFolders: vi.fn(),
  };
  const storage = {
    upload: vi.fn(),
    remove: vi.fn(),
    removeAll: vi.fn(),
    publicUrl: (bucket: string, path: string) =>
      `https://cdn/${bucket}/${path}`,
  };
  const http = () => request(app.getHttpServer());
  const upload = (file: Buffer, filename: string) =>
    http().post(images).attach('file', file, filename);
  const removeImages = (selectedIds: unknown) =>
    http().delete(`${images}/bulk`).send({ selectedIds });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [MediaModule],
      providers: authorizationProviders(() =>
        Promise.resolve(
          testIdentity('EDITOR', 't', [
            'media.read',
            'media.upload',
            'media.update',
            'media.delete',
            'media.folder.create',
          ]),
        ),
      ),
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(MediaRepository)
      .useValue(repository)
      .overrideProvider(StorageService)
      .useValue(storage)
      .compile();
    app = module.createNestApplication();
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
    vi.resetAllMocks();
    calls.length = 0;
    repository.findFolder.mockResolvedValue({ id: folderId });
    repository.createImage.mockResolvedValue(row);
    repository.findImage.mockResolvedValue(row);
    repository.renameImage.mockResolvedValue(row);
    repository.listImages.mockResolvedValue([row]);
    repository.findImagePaths.mockImplementation(() => {
      calls.push('read rows');
      return Promise.resolve([{ id: imageId, object_path: row.object_path }]);
    });
    storage.removeAll.mockImplementation(() => {
      calls.push('remove files');
      return Promise.resolve();
    });
    repository.deleteImages.mockImplementation(() => {
      calls.push('delete rows');
      return Promise.resolve({ count: 1 });
    });
  });

  it('stores an image under tenant and folder, keeping a Vietnamese name', async () => {
    const response = await upload(png(), 'Ảnh  bìa.png').expect(201);
    const [bucket, path, , mime] = storage.upload.mock.calls[0];
    expect(bucket).toBe('helpcenter-media');
    expect(path).toMatch(new RegExp(`^t/${folderId}/[0-9a-f-]{36}\\.png$`));
    expect(mime).toBe('image/png');
    expect(repository.createImage).toHaveBeenCalledWith(
      't',
      folderId,
      expect.objectContaining({
        name: 'Ảnh bìa.png',
        name_search: 'anh bia.png',
        object_path: path,
        size_bytes: 40,
        created_by: 'user-1',
        updated_by: 'user-1',
      }),
    );
    expect(response.body.url).toBe(
      `https://cdn/helpcenter-media/${row.object_path}`,
    );
    expect(response.body).not.toHaveProperty('object_path');
  });

  it.each(['a.jpg', 'a.jpeg', 'A.JPG'])('accepts JPEG as %s', async (name) => {
    await upload(jpeg, name).expect(201);
  });

  it.each([
    ['a PDF named .png', Buffer.from('%PDF-1.7 content'), 'a.png'],
    ['PNG content named .jpg', png(), 'a.jpg'],
    ['a GIF', Buffer.from('GIF89a-content'), 'a.gif'],
    ['no extension', png(), 'image'],
    ['only an extension', png(), '.png'],
    ['a name over 255 characters', png(), `${'a'.repeat(252)}.png`],
    ['an empty file', Buffer.alloc(0), 'a.png'],
  ])('rejects %s', async (_case, file, name) => {
    await upload(file, name).expect(400);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('accepts exactly 1MB and answers 413 above it', async () => {
    await upload(png(MB), 'a.png').expect(201);
    storage.upload.mockClear();
    await upload(png(MB + 1), 'a.png').expect(413);
    await upload(png(MB + 5000), 'a.png').expect(413);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('needs exactly one file and nothing else', async () => {
    await http().post(images).expect(400);
    await upload(png(), 'a.png').attach('file', png(), 'b.png').expect(400);
    await upload(png(), 'a.png').field('created_by', imageId).expect(400);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('checks the name before storing the file', async () => {
    repository.assertImageName.mockRejectedValue(imageNameTaken());
    await upload(png(), 'a.png').expect(409);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('creates no row when storage fails', async () => {
    storage.upload.mockRejectedValue(new ServiceUnavailableException());
    await upload(png(), 'a.png').expect(503);
    expect(repository.createImage).not.toHaveBeenCalled();
  });

  it('removes the stored file when the row cannot be written', async () => {
    repository.createImage.mockRejectedValue(imageNameTaken());
    await upload(png(), 'a.png').expect(409);
    expect(storage.remove).toHaveBeenCalledExactlyOnceWith(
      'helpcenter-media',
      storage.upload.mock.calls[0][1],
    );
  });

  it('deletes images: reads the rows, removes the files, then deletes the rows', async () => {
    const response = await removeImages([imageId, otherId]).expect(200);
    expect(response.body).toEqual({ count: 1 });
    expect(calls).toEqual(['read rows', 'remove files', 'delete rows']);
    expect(storage.removeAll).toHaveBeenCalledWith('helpcenter-media', [
      row.object_path,
    ]);
    expect(repository.deleteImages).toHaveBeenCalledWith('t', folderId, [
      imageId,
    ]);
  });

  it('keeps the rows when storage fails, and deletes them on retry', async () => {
    storage.removeAll.mockRejectedValueOnce(new ServiceUnavailableException());
    await removeImages([imageId]).expect(503);
    expect(repository.deleteImages).not.toHaveBeenCalled();
    await removeImages([imageId]).expect(200);
    expect(repository.deleteImages).toHaveBeenCalledOnce();
  });

  it('does not call storage when no ID is in the folder', async () => {
    repository.findImagePaths.mockResolvedValue([]);
    const response = await removeImages([otherId]).expect(200);
    expect(response.body).toEqual({ count: 0 });
    expect(storage.removeAll).not.toHaveBeenCalled();
  });

  it('accepts 1 to 100 different IDs', async () => {
    const ids = (count: number) =>
      Array.from(
        { length: count },
        (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`,
      );
    await removeImages(ids(100)).expect(200);
    for (const invalid of [[], ids(101), [imageId, imageId], ['x'], undefined])
      await removeImages(invalid).expect(400);
  });

  it.each(['banner.jpg', 'banner', '.png', '  ', `${'a'.repeat(252)}.png`])(
    'rejects renaming banner.png to %j',
    async (name) => {
      await http().patch(`${images}/${imageId}`).send({ name }).expect(400);
      expect(repository.renameImage).not.toHaveBeenCalled();
    },
  );

  it.each([
    'sort=size',
    'items_per_page=0',
    'items_per_page=101',
    'cursor=abc',
    'cursor=',
    'page=1',
  ])('rejects listing images with %s', async (query) => {
    await http().get(`${images}?${query}`).expect(400);
  });

  it.each([
    { name: '  ' },
    { name: 'a'.repeat(151) },
    {},
    { name: 'A', created_by: imageId },
    { name: 'A', tenantId: imageId },
  ])('rejects creating a folder with %o', async (body) => {
    await http().post(base).send(body).expect(400);
  });

  it.each(['page=0', 'items_per_page=101', 'items_per_page=x'])(
    'rejects listing folders with %s',
    async (query) => {
      await http().get(`${base}?${query}`).expect(400);
    },
  );
});
