import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BulkDeleteDto } from '../../../common/dto/bulk-delete.dto.js';
import { ResponseMessage } from '../../../common/response/response-message.decorator.js';
import type { Identity } from '../../auth/auth.service.js';
import { ApiAuthorizationResponses } from '../../auth/decorators/api-authorization-responses.decorator.js';
import { CurrentIdentity } from '../../auth/decorators/current-identity.decorator.js';
import { RequirePermissions } from '../../auth/decorators/require-permissions.decorator.js';
import { ListMediaFoldersQueryDto } from './dto/list-media-folders-query.dto.js';
import { ListMediaImagesQueryDto } from './dto/list-media-images-query.dto.js';
import { RenameMediaImageDto } from './dto/rename-media-image.dto.js';
import { SaveMediaFolderDto } from './dto/save-media-folder.dto.js';
import { MediaService } from './media.service.js';
import { IMAGE_MAX_BYTES, type UploadedImage } from './utils/image-file.js';

const actor = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Nguyễn An',
};
const folderExample = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Ảnh bài viết',
  imageCount: 0,
  createdAt: '2026-12-31T00:00:00.000Z',
  updatedAt: '2026-12-31T00:00:00.000Z',
  createdBy: actor,
  updatedBy: actor,
};
const imageExample = {
  id: '44444444-4444-4444-8444-444444444444',
  folderId: folderExample.id,
  name: 'anh-bia.png',
  url: 'https://PROJECT.supabase.co/storage/v1/object/public/helpcenter-media/TENANT_ID/FOLDER_ID/FILE_ID.png',
  mimeType: 'image/png',
  size: 20480,
  createdAt: '2026-12-31T00:00:00.000Z',
  updatedAt: '2026-12-31T00:00:00.000Z',
  createdBy: actor,
  updatedBy: actor,
};
const response = (message: string, data: unknown) => ({
  'application/json': { example: { success: true, message, data } },
});

// The guard only lets identities with a tenant through permission checks.
const scope = (identity: Identity) => ({
  tenantId: identity.tenantId!,
  actorId: identity.id,
});

@Controller('workspace/media/folders')
@ApiTags('Workspace - Media')
@ApiCookieAuth('helpcenter.sid')
@ApiAuthorizationResponses()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @RequirePermissions('media.folder.create')
  @ApiOperation({ summary: 'Create a media folder (media.folder.create)' })
  @ApiCreatedResponse({
    description: 'New folder.',
    content: response('Media folder created successfully', folderExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiConflictResponse({ description: 'Name is already used in the tenant.' })
  @ResponseMessage('Media folder created successfully')
  createFolder(
    @CurrentIdentity() identity: Identity,
    @Body() dto: SaveMediaFolderDto,
  ) {
    return this.media.createFolder(scope(identity), dto.name);
  }

  @Get()
  @RequirePermissions('media.read')
  @ApiOperation({
    summary: 'List media folders (media.read)',
    description: 'Most recently created or renamed first.',
  })
  @ApiOkResponse({
    description: 'Items and pagination metadata.',
    content: response('Media folders retrieved successfully', {
      items: [folderExample],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasPrevious: false,
        hasNext: false,
      },
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Media folders retrieved successfully')
  listFolders(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListMediaFoldersQueryDto,
  ) {
    return this.media.listFolders(scope(identity), query);
  }

  @Get(':folderId')
  @RequirePermissions('media.read')
  @ApiOperation({ summary: 'Get a media folder (media.read)' })
  @ApiOkResponse({
    description: 'Folder details.',
    content: response('Media folder retrieved successfully', folderExample),
  })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ResponseMessage('Media folder retrieved successfully')
  findFolder(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
  ) {
    return this.media.findFolder(scope(identity), folderId);
  }

  @Patch(':folderId')
  @RequirePermissions('media.folder.update')
  @ApiOperation({
    summary: 'Rename a media folder (media.folder.update)',
    description: 'Links to its images do not change.',
  })
  @ApiOkResponse({
    description: 'Renamed folder.',
    content: response('Media folder updated successfully', folderExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ApiConflictResponse({ description: 'Name is already used in the tenant.' })
  @ResponseMessage('Media folder updated successfully')
  renameFolder(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
    @Body() dto: SaveMediaFolderDto,
  ) {
    return this.media.renameFolder(scope(identity), folderId, dto.name);
  }

  @Delete(':folderId')
  @RequirePermissions('media.folder.purge')
  @ApiOperation({
    summary: 'Permanently delete an empty media folder (media.folder.purge)',
    description: 'Delete its images first: a folder with images answers 409.',
  })
  @ApiOkResponse({
    description: 'Folder removed.',
    content: response('Media folder permanently deleted successfully', null),
  })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ApiConflictResponse({ description: 'Folder still has images.' })
  @ResponseMessage('Media folder permanently deleted successfully')
  deleteFolder(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
  ) {
    return this.media.deleteFolder(scope(identity), folderId);
  }

  @Post(':folderId/images')
  @RequirePermissions('media.upload')
  @UseInterceptors(
    FileInterceptor('file', {
      // +1 byte so a file just over 1MB reaches the service and gets a coded error.
      // fields: 0 rejects anything sent beside the file.
      limits: { fileSize: IMAGE_MAX_BYTES + 1, files: 1, fields: 0 },
      // Browsers send file names as UTF-8; multer reads latin1 by default.
      defParamCharset: 'utf8',
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'One JPG, JPEG or PNG image of at most 1MB.',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Upload one image to a folder (media.upload)',
    description:
      'The file name becomes the image name. Anyone with the returned url can open the image.',
  })
  @ApiCreatedResponse({
    description: 'New image.',
    content: response('Media image uploaded successfully', imageExample),
  })
  @ApiBadRequestResponse({
    description:
      'No file, more than one file, invalid name, or not a JPG, JPEG or PNG image.',
  })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ApiConflictResponse({ description: 'Name is already used in the folder.' })
  @ApiPayloadTooLargeResponse({ description: 'Image is larger than 1MB.' })
  @ResponseMessage('Media image uploaded successfully')
  uploadImage(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
    @UploadedFile() file: UploadedImage | undefined,
  ) {
    return this.media.uploadImage(scope(identity), folderId, file);
  }

  @Get(':folderId/images')
  @RequirePermissions('media.read')
  @ApiOperation({
    summary: 'List images of a folder with a cursor (media.read)',
    description:
      'Send nextCursor back as cursor, with the same sort, to get the next page. Name sorting ignores case and accents.',
  })
  @ApiOkResponse({
    description: 'Items and the cursor of the next page.',
    content: response('Media images retrieved successfully', {
      items: [imageExample],
      hasMore: false,
      nextCursor: null,
    }),
  })
  @ApiBadRequestResponse({
    description:
      'Invalid query, or a cursor from another folder or another sort.',
  })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ResponseMessage('Media images retrieved successfully')
  listImages(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
    @Query() query: ListMediaImagesQueryDto,
  ) {
    return this.media.listImages(scope(identity), folderId, query);
  }

  @Patch(':folderId/images/:imageId')
  @RequirePermissions('media.update')
  @ApiOperation({
    summary: 'Rename an image (media.update)',
    description: 'The extension must stay the same. The url does not change.',
  })
  @ApiOkResponse({
    description: 'Renamed image.',
    content: response('Media image updated successfully', imageExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid name or extension.' })
  @ApiNotFoundResponse({ description: 'Image not found in this folder.' })
  @ApiConflictResponse({ description: 'Name is already used in the folder.' })
  @ResponseMessage('Media image updated successfully')
  renameImage(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Body() dto: RenameMediaImageDto,
  ) {
    return this.media.renameImage(scope(identity), folderId, imageId, dto.name);
  }

  @Delete(':folderId/images/bulk')
  @HttpCode(200)
  @RequirePermissions('media.delete')
  @ApiOperation({
    summary: 'Permanently delete 1 to 100 images (media.delete)',
    description:
      'IDs that are not in this folder are skipped. WARNING: content that shows these images loses them; this is not checked. When storage fails the answer is 503 and nothing is removed from the list, so send the request again.',
  })
  @ApiOkResponse({
    description: 'Number of images removed.',
    content: response('Media images permanently deleted successfully', {
      count: 2,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ApiNotFoundResponse({ description: 'Folder not found.' })
  @ResponseMessage('Media images permanently deleted successfully')
  deleteImages(
    @CurrentIdentity() identity: Identity,
    @Param('folderId', ParseUUIDPipe) folderId: string,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.media.deleteImages(scope(identity), folderId, dto.selectedIds);
  }
}
