import { Injectable, type HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { toSearchText } from '../../../common/utils/text.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { StorageService } from '../../../infrastructure/storage/storage.service.js';
import type { ListMediaFoldersQueryDto } from './dto/list-media-folders-query.dto.js';
import type { ListMediaImagesQueryDto } from './dto/list-media-images-query.dto.js';
import {
  MediaErrorCode,
  folderNameTaken,
  imageNameTaken,
  mediaError,
} from './errors/media-errors.js';
import {
  MediaRepository,
  type MediaFolderRow,
  type MediaImageRow,
} from './media.repository.js';
import { decodeImageCursor, encodeImageCursor } from './utils/image-cursor.js';
import {
  assertRenamable,
  readImageFile,
  type UploadedImage,
} from './utils/image-file.js';

// The tenant every operation is limited to, and the user it is recorded as.
export interface MediaScope {
  tenantId: string;
  actorId: string;
}

@Injectable()
export class MediaService {
  private readonly bucket: string;

  constructor(
    private readonly repository: MediaRepository,
    private readonly storage: StorageService,
    config: ConfigService,
  ) {
    this.bucket = config.get<string>('MEDIA_BUCKET') || 'helpcenter-media';
  }

  private folderDetail(row: MediaFolderRow) {
    return {
      id: row.id,
      name: row.name,
      imageCount: row._count.images,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.creator,
      updatedBy: row.updater,
    };
  }

  private imageDetail(row: MediaImageRow) {
    return {
      id: row.id,
      folderId: row.folder_id,
      name: row.name,
      url: this.storage.publicUrl(this.bucket, row.object_path),
      mimeType: row.mime_type,
      size: row.size_bytes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.creator,
      updatedBy: row.updater,
    };
  }

  private nameChange(name: string, actorId: string, now = new Date()) {
    return {
      name,
      name_search: toSearchText(name),
      updated_at: now,
      updated_by: actorId,
    };
  }

  // The unique indexes reject two writes that raced past the duplicate checks.
  private async orConflict<T>(work: Promise<T>, conflict: () => HttpException) {
    try {
      return await work;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw conflict();
      throw error;
    }
  }

  async createFolder({ tenantId, actorId }: MediaScope, name: string) {
    const now = new Date();
    const row = await this.orConflict(
      this.repository.createFolder(tenantId, {
        ...this.nameChange(name, actorId, now),
        created_at: now,
        created_by: actorId,
      }),
      folderNameTaken,
    );
    return this.folderDetail(row);
  }

  async listFolders({ tenantId }: MediaScope, query: ListMediaFoldersQueryDto) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.items_per_page ?? 10);
    if (limit > 100 || !Number.isSafeInteger(page * limit))
      throw mediaError(
        MediaErrorCode.INVALID_PAGINATION,
        'Invalid page or limit.',
        400,
      );
    const search = query.search ? toSearchText(query.search) : undefined;
    const [items, total] = await this.repository.listFolders(
      tenantId,
      page,
      limit,
      search,
    );
    const totalPages = Math.ceil(total / limit);
    return {
      items: items.map((item) => this.folderDetail(item)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasPrevious: page > 1,
        hasNext: page < totalPages,
      },
    };
  }

  async findFolder({ tenantId }: MediaScope, id: string) {
    return this.folderDetail(await this.repository.findFolder(tenantId, id));
  }

  async renameFolder(
    { tenantId, actorId }: MediaScope,
    id: string,
    name: string,
  ) {
    const row = await this.orConflict(
      this.repository.renameFolder(
        tenantId,
        id,
        this.nameChange(name, actorId),
      ),
      folderNameTaken,
    );
    return this.folderDetail(row);
  }

  async deleteFolder({ tenantId }: MediaScope, id: string) {
    await this.repository.deleteFolder(tenantId, id);
    return null;
  }

  // The file is stored before the row, so every row has a file. Without a row the file is removed again.
  async uploadImage(
    { tenantId, actorId }: MediaScope,
    folderId: string,
    file: UploadedImage | undefined,
  ) {
    const { name, extension, mimeType } = readImageFile(file);
    await this.repository.findFolder(tenantId, folderId);
    await this.repository.assertImageName(tenantId, folderId, name);
    const path = `${tenantId}/${folderId}/${randomUUID()}.${extension}`;
    await this.storage.upload(this.bucket, path, file!.buffer, mimeType);
    const now = new Date();
    try {
      const row = await this.orConflict(
        this.repository.createImage(tenantId, folderId, {
          ...this.nameChange(name, actorId, now),
          object_path: path,
          mime_type: mimeType,
          size_bytes: file!.size,
          created_at: now,
          created_by: actorId,
        }),
        imageNameTaken,
      );
      return this.imageDetail(row);
    } catch (error) {
      await this.storage.remove(this.bucket, path);
      throw error;
    }
  }

  async listImages(
    { tenantId }: MediaScope,
    folderId: string,
    query: ListMediaImagesQueryDto,
  ) {
    const limit = Number(query.items_per_page ?? 20);
    const sort = query.sort ?? 'date-desc';
    const cursor =
      query.cursor === undefined
        ? undefined
        : decodeImageCursor(query.cursor, folderId, sort);
    await this.repository.findFolder(tenantId, folderId);
    // One extra row tells whether there is a next page.
    const rows = await this.repository.listImages(
      tenantId,
      folderId,
      sort,
      limit + 1,
      cursor,
    );
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const last = items.at(-1);
    return {
      items: items.map((row) => this.imageDetail(row)),
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeImageCursor({
              v: 1,
              folderId,
              sort,
              value: sort.startsWith('date')
                ? last.created_at.toISOString()
                : last.name_search,
              id: last.id,
            })
          : null,
    };
  }

  async renameImage(
    { tenantId, actorId }: MediaScope,
    folderId: string,
    id: string,
    name: string,
  ) {
    const current = await this.repository.findImage(tenantId, folderId, id);
    assertRenamable(current.name, name);
    const row = await this.orConflict(
      this.repository.renameImage(
        tenantId,
        folderId,
        id,
        this.nameChange(name, actorId),
      ),
      imageNameTaken,
    );
    return this.imageDetail(row);
  }

  // Order matters: read the rows, remove their files, then delete the rows.
  // When storage fails the rows stay, so the same request can be sent again.
  async deleteImages(
    { tenantId }: MediaScope,
    folderId: string,
    ids: string[],
  ) {
    await this.repository.findFolder(tenantId, folderId);
    const images = await this.repository.findImagePaths(
      tenantId,
      folderId,
      ids,
    );
    if (!images.length) return { count: 0 };
    await this.storage.removeAll(
      this.bucket,
      images.map((image) => image.object_path),
    );
    return this.repository.deleteImages(
      tenantId,
      folderId,
      images.map((image) => image.id),
    );
  }
}
