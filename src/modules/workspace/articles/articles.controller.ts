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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BulkDeleteDto } from '../../../common/dto/bulk-delete.dto.js';
import { ResponseMessage } from '../../../common/response/response-message.decorator.js';
import type { Identity } from '../../auth/auth.service.js';
import { ApiAuthorizationResponses } from '../../auth/decorators/api-authorization-responses.decorator.js';
import { CurrentIdentity } from '../../auth/decorators/current-identity.decorator.js';
import { RequireAnyPermission } from '../../auth/decorators/require-any-permission.decorator.js';
import { RequirePermissions } from '../../auth/decorators/require-permissions.decorator.js';
import { ArticlesService } from './articles.service.js';
import { ChangeArticleOwnerDto } from './dto/change-article-owner.dto.js';
import { CreateArticleDto } from './dto/create-article.dto.js';
import { ListArticlesQueryDto } from './dto/list-articles-query.dto.js';
import { ListRevisionsQueryDto } from './dto/list-revisions-query.dto.js';
import { ListHiddenArticlesQueryDto } from './dto/list-hidden-articles-query.dto.js';
import { ListTrashedArticlesQueryDto } from './dto/list-trashed-articles-query.dto.js';
import { MoveArticleDto } from './dto/move-article.dto.js';
import { PublishArticleDto } from './dto/publish-article.dto.js';
import { PurgeRevisionsDto } from './dto/purge-revisions.dto.js';
import { UpdateArticleDto } from './dto/update-article.dto.js';
import { actionScope, tenantScope } from './utils/article-scope.js';
import { ParseVersionPipe } from './utils/parse-version.pipe.js';

const user = { id: '33333333-3333-4333-8333-333333333333', name: 'Nguyễn An' };
const sectionId = '44444444-4444-4444-8444-444444444444';
const categoryId = '22222222-2222-4222-8222-222222222222';
const content = '# Cài đặt\n\n1. Tải ứng dụng';
const articleExample = {
  id: '55555555-5555-4555-8555-555555555555',
  title: 'Cài đặt ứng dụng',
  slug: 'cai-dat-ung-dung',
  status: 'PRIVATE',
  currentVersion: 1,
  currentVersionSavedAt: '2026-12-22T00:00:00.000Z',
  publishedVersion: null,
  hasUnpublishedChanges: false,
  section: { id: sectionId, name: 'Bắt đầu nhanh', status: 'PUBLIC' },
  category: { id: categoryId, name: 'Thông tin tổng quan', status: 'PUBLIC' },
  owner: user,
  createdAt: '2026-12-22T00:00:00.000Z',
  updatedAt: '2026-12-22T00:00:00.000Z',
  createdBy: user,
  updatedBy: user,
  deletedBy: null,
};
const publishedExample = {
  ...articleExample,
  status: 'PUBLISHED',
  publishedVersion: 1,
};
const revisionExample = {
  version: 1,
  title: 'Cài đặt ứng dụng',
  restoredFrom: null,
  isCurrent: true,
  isPublished: false,
  createdAt: '2026-12-22T00:00:00.000Z',
  createdBy: user,
};
const pagination = {
  page: 1,
  limit: 10,
  total: 1,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
};
const response = (message: string, data: unknown) => ({
  'application/json': { example: { success: true, message, data } },
});
const OWN_OR_ALL =
  'With only the .own permission, articles of other owners are treated as missing.';

@Controller('workspace/articles')
@ApiTags('Workspace - Articles')
@ApiCookieAuth('helpcenter.sid')
@ApiAuthorizationResponses()
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Post()
  @RequirePermissions('article.create')
  @ApiOperation({
    summary: 'Create a PRIVATE article owned by the caller (article.create)',
  })
  @ApiCreatedResponse({
    description: 'New article, without its content.',
    content: response('Article created successfully', articleExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiPayloadTooLargeResponse({ description: 'Request is larger than 2 MB.' })
  @ApiNotFoundResponse({ description: 'Section not found.' })
  @ApiConflictResponse({
    description:
      'Section or its category is deleted, or title or slug is already used in the tenant.',
  })
  @ResponseMessage('Article created successfully')
  create(@CurrentIdentity() identity: Identity, @Body() dto: CreateArticleDto) {
    return this.articles.create(tenantScope(identity), dto);
  }

  @Get()
  @RequireAnyPermission('article.read.own', 'article.read.all')
  @ApiOperation({
    summary:
      'List PRIVATE and PUBLISHED articles (article.read.own or article.read.all)',
    description: `Most recently changed first. Articles of a deleted section or category are left out. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without content, and pagination metadata.',
    content: response('Articles retrieved successfully', {
      items: [articleExample],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Articles retrieved successfully')
  list(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListArticlesQueryDto,
  ) {
    return this.articles.list(actionScope(identity, 'article.read'), query);
  }

  @Get('trash')
  @RequireAnyPermission('article.trash.read.own', 'article.trash.read.all')
  @ApiOperation({
    summary:
      'List deleted articles (article.trash.read.own or article.trash.read.all)',
    description: `Most recently deleted first. Articles hidden only because their section or category is deleted are not here. An article cannot be restored while \`section.status\` or \`category.status\` is DELETED. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without content, and pagination metadata.',
    content: response('Deleted articles retrieved successfully', {
      items: [{ ...articleExample, status: 'DELETED', deletedBy: user }],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Deleted articles retrieved successfully')
  listTrash(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListTrashedArticlesQueryDto,
  ) {
    return this.articles.listTrash(
      actionScope(identity, 'article.trash.read'),
      query,
    );
  }

  @Get('hidden')
  @RequireAnyPermission('article.trash.read.own', 'article.trash.read.all')
  @ApiOperation({
    summary:
      'List articles hidden by a deleted category or section (article.trash.read.own or article.trash.read.all)',
    description: `These articles are not deleted: they come back with their old status when the parent is restored. An article whose section and category are both deleted is in both lists. Most recently updated first. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without content, and pagination metadata.',
    content: response('Hidden articles retrieved successfully', {
      items: [
        {
          ...articleExample,
          category: { ...articleExample.category, status: 'DELETED' },
        },
      ],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Hidden articles retrieved successfully')
  listHidden(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListHiddenArticlesQueryDto,
  ) {
    return this.articles.listHidden(
      actionScope(identity, 'article.trash.read'),
      query,
    );
  }

  @Delete('bulk')
  @HttpCode(200)
  @RequireAnyPermission('article.delete.own', 'article.delete.all')
  @ApiOperation({
    summary:
      'Move articles to the trash (article.delete.own or article.delete.all)',
    description:
      'At most 100 IDs. Published articles are unpublished. IDs that are missing, out of scope, already deleted or in a deleted section or category are skipped.',
  })
  @ApiOkResponse({
    description: 'Number of articles deleted.',
    content: response('Articles deleted successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('Articles deleted successfully')
  deleteMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.articles.deleteMany(
      actionScope(identity, 'article.delete'),
      dto.selectedIds,
    );
  }

  @Post('bulk-restore')
  @HttpCode(200)
  @RequireAnyPermission('article.restore.own', 'article.restore.all')
  @ApiOperation({
    summary:
      'Restore deleted articles as PRIVATE (article.restore.own or article.restore.all)',
    description:
      'At most 100 IDs. IDs that are out of scope or not in the trash are skipped. A deleted section or category, or one duplicate title or slug, restores nothing.',
  })
  @ApiOkResponse({
    description: 'Number of articles restored.',
    content: response('Articles restored successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ApiConflictResponse({
    description:
      'A section or category is deleted, or title or slug is already used in the tenant.',
  })
  @ResponseMessage('Articles restored successfully')
  restoreMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.articles.restoreMany(
      actionScope(identity, 'article.restore'),
      dto.selectedIds,
    );
  }

  @Delete('bulk-purge')
  @HttpCode(200)
  @RequireAnyPermission('article.purge.own', 'article.purge.all')
  @ApiOperation({
    summary:
      'Permanently delete deleted or hidden articles (article.purge.own or article.purge.all)',
    description:
      'At most 100 IDs. Every revision is removed too. Takes articles in the trash and articles hidden by a deleted section or category. IDs that are out of scope, or of articles still in use, are skipped.',
  })
  @ApiOkResponse({
    description: 'Number of articles removed.',
    content: response('Articles permanently deleted successfully', {
      count: 2,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('Articles permanently deleted successfully')
  purgeMany(@CurrentIdentity() identity: Identity, @Body() dto: BulkDeleteDto) {
    return this.articles.purgeMany(
      actionScope(identity, 'article.purge'),
      dto.selectedIds,
    );
  }

  @Get(':id')
  @RequireAnyPermission('article.read.own', 'article.read.all')
  @ApiOperation({
    summary:
      'Get an article with its current content (article.read.own or article.read.all)',
    description: OWN_OR_ALL,
  })
  @ApiOkResponse({
    description:
      'Current version. It differs from the public one when hasUnpublishedChanges is true.',
    content: response('Article retrieved successfully', {
      ...articleExample,
      content,
    }),
  })
  @ApiNotFoundResponse({
    description:
      'Article not found, deleted or in a deleted section or category.',
  })
  @ResponseMessage('Article retrieved successfully')
  findOne(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articles.findOne(actionScope(identity, 'article.read'), id);
  }

  @Patch(':id')
  @RequireAnyPermission('article.update.own', 'article.update.all')
  @ApiOperation({
    summary:
      'Update title, slug or content (article.update.own or article.update.all)',
    description: `A changed title or content becomes a new version, or replaces the current one with saveMode CURRENT_VERSION. The public version of a PUBLISHED article stays the same until it is published again. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Updated article, without its content.',
    content: response('Article updated successfully', {
      ...articleExample,
      currentVersion: 2,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiPayloadTooLargeResponse({ description: 'Request is larger than 2 MB.' })
  @ApiNotFoundResponse({ description: 'Article not found.' })
  @ApiConflictResponse({
    description:
      'baseVersion is not the current version, the slug of a PUBLISHED article would change, the article or its section or category is deleted, or title or slug is already used in the tenant.',
  })
  @ResponseMessage('Article updated successfully')
  update(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateArticleDto,
  ) {
    return this.articles.update(
      actionScope(identity, 'article.update'),
      id,
      dto,
    );
  }

  @Post(':id/move')
  @HttpCode(200)
  @RequireAnyPermission('article.move.own', 'article.move.all')
  @ApiOperation({
    summary:
      'Move an article to another section (article.move.own or article.move.all)',
    description: `The category follows the destination section. Status and versions are kept. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Moved article, without its content.',
    content: response('Article moved successfully', articleExample),
  })
  @ApiBadRequestResponse({
    description: 'Invalid body, or the article is already in this section.',
  })
  @ApiNotFoundResponse({ description: 'Article or section not found.' })
  @ApiConflictResponse({
    description:
      'The article, or the current or destination section or category, is deleted.',
  })
  @ResponseMessage('Article moved successfully')
  move(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveArticleDto,
  ) {
    return this.articles.move(
      actionScope(identity, 'article.move'),
      id,
      dto.sectionId,
    );
  }

  @Patch(':id/owner')
  @RequirePermissions('article.change_owner')
  @ApiOperation({
    summary: 'Give an article to another user (article.change_owner)',
    description:
      'Applies to every article of the tenant. The previous owner loses access when they only hold .own permissions.',
  })
  @ApiOkResponse({
    description: 'Article with its new owner, without its content.',
    content: response('Article owner changed successfully', articleExample),
  })
  @ApiBadRequestResponse({
    description: 'Invalid body, or the user already owns the article.',
  })
  @ApiNotFoundResponse({ description: 'Article or user not found.' })
  @ApiConflictResponse({
    description:
      'The user is not ACTIVE, or the article or its section or category is deleted.',
  })
  @ResponseMessage('Article owner changed successfully')
  changeOwner(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeArticleOwnerDto,
  ) {
    return this.articles.changeOwner(tenantScope(identity), id, dto.ownerId);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermissions('article.publish')
  @ApiOperation({
    summary: 'Publish the current version (article.publish)',
    description:
      'Applies to every article of the tenant. Publishing the version that is already public changes nothing.',
  })
  @ApiOkResponse({
    description: 'Published article, without its content.',
    content: response('Article published successfully', publishedExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiNotFoundResponse({ description: 'Article not found.' })
  @ApiConflictResponse({
    description:
      'version is not the current version, or the article or its section or category is deleted.',
  })
  @ResponseMessage('Article published successfully')
  publish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishArticleDto,
  ) {
    return this.articles.publish(tenantScope(identity), id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @RequirePermissions('article.publish')
  @ApiOperation({
    summary: 'Make a PUBLISHED article PRIVATE again (article.publish)',
    description: 'Applies to every article of the tenant.',
  })
  @ApiOkResponse({
    description: 'Unpublished article, without its content.',
    content: response('Article unpublished successfully', articleExample),
  })
  @ApiNotFoundResponse({ description: 'Article not found.' })
  @ApiConflictResponse({
    description:
      'The article is not PUBLISHED, or its section or category is deleted.',
  })
  @ResponseMessage('Article unpublished successfully')
  unpublish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.articles.unpublish(tenantScope(identity), id);
  }

  @Get(':id/revisions')
  @RequireAnyPermission(
    'article.revision.read.own',
    'article.revision.read.all',
  )
  @ApiOperation({
    summary:
      'List the versions of an article (article.revision.read.own or article.revision.read.all)',
    description: `Newest first. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Versions without content, and pagination metadata.',
    content: response('Article revisions retrieved successfully', {
      items: [revisionExample],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ApiNotFoundResponse({
    description:
      'Article not found, deleted or in a deleted section or category.',
  })
  @ResponseMessage('Article revisions retrieved successfully')
  listRevisions(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListRevisionsQueryDto,
  ) {
    return this.articles.listRevisions(
      actionScope(identity, 'article.revision.read'),
      id,
      query,
    );
  }

  @Get(':id/revisions/:version')
  @RequireAnyPermission(
    'article.revision.read.own',
    'article.revision.read.all',
  )
  @ApiOperation({
    summary:
      'Get one version with its content (article.revision.read.own or article.revision.read.all)',
    description: OWN_OR_ALL,
  })
  @ApiParam({ name: 'version', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Version details.',
    content: response('Article revision retrieved successfully', {
      ...revisionExample,
      content,
    }),
  })
  @ApiBadRequestResponse({ description: 'version is not a positive integer.' })
  @ApiNotFoundResponse({
    description:
      'Version not found, or the article is not found, deleted or in a deleted section or category.',
  })
  @ResponseMessage('Article revision retrieved successfully')
  findRevision(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseVersionPipe) version: number,
  ) {
    return this.articles.findRevision(
      actionScope(identity, 'article.revision.read'),
      id,
      version,
    );
  }

  @Delete(':id/revisions/bulk-purge')
  @HttpCode(200)
  @RequireAnyPermission('article.purge.own', 'article.purge.all')
  @ApiOperation({
    summary:
      'Permanently delete versions of an article (article.purge.own or article.purge.all)',
    description: `At most 100 versions. Versions that do not exist are skipped. When the current version is deleted, the newest one left becomes current and the article takes its title and content. The published version, or every version at once, deletes nothing. When only one version is left, it becomes version 1: use the returned currentVersion from then on. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Number of versions removed and the current version number.',
    content: response('Article revisions permanently deleted successfully', {
      count: 2,
      currentVersion: 5,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid versions.' })
  @ApiNotFoundResponse({ description: 'Article not found.' })
  @ApiConflictResponse({
    description:
      'The published version or every version was selected, the title of the new current version is taken, or the article or its section or category is deleted.',
  })
  @ResponseMessage('Article revisions permanently deleted successfully')
  purgeRevisions(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PurgeRevisionsDto,
  ) {
    return this.articles.purgeRevisions(
      actionScope(identity, 'article.purge'),
      id,
      dto.versions,
    );
  }
}
