import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service.js';
import {
  MediaErrorCode,
  folderNameTaken,
  folderNotFound,
  imageNameTaken,
  imageNotFound,
  mediaError,
} from './errors/media-errors.js';
import type { ImageCursor, ImageSort } from './utils/image-cursor.js';

type Tx = Prisma.TransactionClient;

const actor = { select: { id: true, name: true } } as const;

const folderSelect = {
  id: true,
  name: true,
  created_at: true,
  updated_at: true,
  creator: actor,
  updater: actor,
  _count: { select: { images: true } },
} as const;

const imageSelect = {
  id: true,
  folder_id: true,
  name: true,
  name_search: true,
  object_path: true,
  mime_type: true,
  size_bytes: true,
  created_at: true,
  updated_at: true,
  creator: actor,
  updater: actor,
} as const;

export type MediaFolderRow = Prisma.media_foldersGetPayload<{
  select: typeof folderSelect;
}>;
export type MediaImageRow = Prisma.media_imagesGetPayload<{
  select: typeof imageSelect;
}>;

interface NameChange {
  name: string;
  name_search: string;
  updated_at: Date;
  updated_by: string;
}

@Injectable()
export class MediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Writes of one tenant run one at a time, so name checks and the empty-folder check stay correct.
  private write<T>(tenantId: string, work: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  async findFolder(tenantId: string, id: string, db: Tx = this.prisma) {
    const folder = await db.media_folders.findFirst({
      where: { id, tenant_id: tenantId },
      select: folderSelect,
    });
    if (!folder) throw folderNotFound();
    return folder;
  }

  listFolders(
    tenantId: string,
    page: number,
    limit: number,
    search: string | undefined,
  ) {
    const where: Prisma.media_foldersWhereInput = {
      tenant_id: tenantId,
      // Prisma leaves LIKE wildcards as they are, so escape them here.
      ...(search
        ? { name_search: { contains: search.replace(/[\\%_]/g, '\\$&') } }
        : {}),
    };
    return this.prisma.$transaction([
      this.prisma.media_folders.findMany({
        where,
        select: folderSelect,
        orderBy: [{ updated_at: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.media_folders.count({ where }),
    ]);
  }

  createFolder(
    tenantId: string,
    data: NameChange & { created_at: Date; created_by: string },
  ) {
    return this.write(tenantId, async (tx) => {
      await this.assertFolderName(tx, tenantId, data.name);
      return tx.media_folders.create({
        data: { ...data, tenant_id: tenantId },
        select: folderSelect,
      });
    });
  }

  renameFolder(tenantId: string, id: string, data: NameChange) {
    return this.write(tenantId, async (tx) => {
      await this.findFolder(tenantId, id, tx);
      await this.assertFolderName(tx, tenantId, data.name, id);
      return tx.media_folders.update({
        where: { id },
        data,
        select: folderSelect,
      });
    });
  }

  deleteFolder(tenantId: string, id: string) {
    return this.write(tenantId, async (tx) => {
      const folder = await this.findFolder(tenantId, id, tx);
      if (folder._count.images > 0)
        throw mediaError(
          MediaErrorCode.FOLDER_NOT_EMPTY,
          'Media folder still has images.',
          409,
        );
      await tx.media_folders.delete({ where: { id } });
    });
  }

  listImages(
    tenantId: string,
    folderId: string,
    sort: ImageSort,
    take: number,
    cursor?: ImageCursor,
  ) {
    const direction = sort.endsWith('asc') ? 'asc' : 'desc';
    const column = sort.startsWith('date') ? 'created_at' : 'name_search';
    const after = direction === 'asc' ? 'gt' : 'lt';
    return this.prisma.media_images.findMany({
      where: {
        tenant_id: tenantId,
        folder_id: folderId,
        ...(cursor
          ? {
              OR: [
                { [column]: { [after]: cursor.value } },
                { [column]: cursor.value, id: { [after]: cursor.id } },
              ],
            }
          : {}),
      },
      select: imageSelect,
      orderBy: [{ [column]: direction }, { id: direction }],
      take,
    });
  }

  async findImage(
    tenantId: string,
    folderId: string,
    id: string,
    db: Tx = this.prisma,
  ) {
    const image = await db.media_images.findFirst({
      where: { id, tenant_id: tenantId, folder_id: folderId },
      select: imageSelect,
    });
    if (!image) throw imageNotFound();
    return image;
  }

  findImagePaths(tenantId: string, folderId: string, ids: string[]) {
    return this.prisma.media_images.findMany({
      where: { tenant_id: tenantId, folder_id: folderId, id: { in: ids } },
      select: { id: true, object_path: true },
    });
  }

  createImage(
    tenantId: string,
    folderId: string,
    data: NameChange & {
      object_path: string;
      mime_type: string;
      size_bytes: number;
      created_at: Date;
      created_by: string;
    },
  ) {
    return this.write(tenantId, async (tx) => {
      await this.findFolder(tenantId, folderId, tx);
      await this.assertImageName(tenantId, folderId, data.name, undefined, tx);
      return tx.media_images.create({
        data: { ...data, tenant_id: tenantId, folder_id: folderId },
        select: imageSelect,
      });
    });
  }

  renameImage(
    tenantId: string,
    folderId: string,
    id: string,
    data: NameChange,
  ) {
    return this.write(tenantId, async (tx) => {
      await this.findImage(tenantId, folderId, id, tx);
      await this.assertImageName(tenantId, folderId, data.name, id, tx);
      return tx.media_images.update({
        where: { id },
        data,
        select: imageSelect,
      });
    });
  }

  deleteImages(tenantId: string, folderId: string, ids: string[]) {
    return this.prisma.media_images.deleteMany({
      where: { tenant_id: tenantId, folder_id: folderId, id: { in: ids } },
    });
  }

  // Both checks compare with lower() to match the unique indexes.
  async assertImageName(
    tenantId: string,
    folderId: string,
    name: string,
    excludeId?: string,
    db: Tx = this.prisma,
  ) {
    const rows = await db.$queryRaw<unknown[]>(Prisma.sql`
      SELECT 1 FROM media_images
      WHERE tenant_id = ${tenantId}::uuid AND folder_id = ${folderId}::uuid
        AND lower(name) = lower(${name})
        ${excludeId ? Prisma.sql`AND id <> ${excludeId}::uuid` : Prisma.empty}
      LIMIT 1`);
    if (rows.length) throw imageNameTaken();
  }

  private async assertFolderName(
    tx: Tx,
    tenantId: string,
    name: string,
    excludeId?: string,
  ) {
    const rows = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT 1 FROM media_folders
      WHERE tenant_id = ${tenantId}::uuid AND lower(name) = lower(${name})
        ${excludeId ? Prisma.sql`AND id <> ${excludeId}::uuid` : Prisma.empty}
      LIMIT 1`);
    if (rows.length) throw folderNameTaken();
  }
}
