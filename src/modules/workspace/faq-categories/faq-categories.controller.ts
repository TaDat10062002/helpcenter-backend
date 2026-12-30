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
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BulkDeleteDto } from '../../../common/dto/bulk-delete.dto.js';
import { ResponseMessage } from '../../../common/response/response-message.decorator.js';
import type { Identity } from '../../auth/auth.service.js';
import { ApiAuthorizationResponses } from '../../auth/decorators/api-authorization-responses.decorator.js';
import { CurrentIdentity } from '../../auth/decorators/current-identity.decorator.js';
import { RequirePermissions } from '../../auth/decorators/require-permissions.decorator.js';
import { FaqCategoriesService } from './faq-categories.service.js';
import { CreateFaqCategoryDto } from './dto/create-faq-category.dto.js';
import { ListFaqCategoriesQueryDto } from './dto/list-faq-categories-query.dto.js';
import { ListTrashedFaqCategoriesQueryDto } from './dto/list-trashed-faq-categories-query.dto.js';
import { ReorderFaqCategoriesDto } from './dto/reorder-faq-categories.dto.js';
import { UpdateFaqCategoryDto } from './dto/update-faq-category.dto.js';

const faqCategoryExample = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Thanh toán',
  slug: 'thanh-toan',
  description: null,
  icon: 'credit-card',
  status: 'PRIVATE',
  position: 1,
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-30T00:00:00.000Z',
  createdBy: { id: '33333333-3333-4333-8333-333333333333', name: 'Nguyễn An' },
  updatedBy: { id: '33333333-3333-4333-8333-333333333333', name: 'Nguyễn An' },
  deletedBy: null,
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

// The guard only lets identities with a tenant through permission checks.
const scope = (identity: Identity) => ({
  tenantId: identity.tenantId!,
  actorId: identity.id,
});

@Controller('workspace/faq-categories')
@ApiTags('Workspace - FAQ categories')
@ApiCookieAuth('helpcenter.sid')
@ApiAuthorizationResponses()
export class FaqCategoriesController {
  constructor(private readonly categories: FaqCategoriesService) {}

  @Post()
  @RequirePermissions('faq_category.create')
  @ApiOperation({
    summary: 'Create a PRIVATE FAQ category (faq_category.create)',
  })
  @ApiBody({
    type: CreateFaqCategoryDto,
    examples: {
      create: {
        value: {
          name: 'Thanh toán',
          slug: 'thanh-toan',
          icon: 'credit-card',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'New category.',
    content: response('FAQ category created successfully', faqCategoryExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiConflictResponse({ description: 'Name or slug is already used.' })
  @ResponseMessage('FAQ category created successfully')
  create(
    @CurrentIdentity() identity: Identity,
    @Body() dto: CreateFaqCategoryDto,
  ) {
    return this.categories.create(scope(identity), dto);
  }

  @Get()
  @RequirePermissions('faq_category.read')
  @ApiOperation({
    summary: 'List PUBLIC and PRIVATE FAQ categories (faq_category.read)',
    description:
      'Most recently changed first. faqCount is the number of FAQs that are not deleted, whoever owns them.',
  })
  @ApiOkResponse({
    description: 'Items and pagination metadata.',
    content: response('FAQ categories retrieved successfully', {
      items: [{ ...faqCategoryExample, faqCount: 3 }],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('FAQ categories retrieved successfully')
  list(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListFaqCategoriesQueryDto,
  ) {
    return this.categories.list(scope(identity), query);
  }

  @Get('trash')
  @RequirePermissions('faq_category.trash.read')
  @ApiOperation({
    summary: 'List deleted FAQ categories (faq_category.trash.read)',
    description: 'Most recently deleted first.',
  })
  @ApiOkResponse({
    description: 'Items and pagination metadata.',
    content: response('Deleted FAQ categories retrieved successfully', {
      items: [{ ...faqCategoryExample, status: 'DELETED' }],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Deleted FAQ categories retrieved successfully')
  listTrash(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListTrashedFaqCategoriesQueryDto,
  ) {
    return this.categories.listTrash(scope(identity), query);
  }

  @Get(':id')
  @RequirePermissions('faq_category.read')
  @ApiOperation({
    summary: 'Get a FAQ category (faq_category.read)',
    description:
      'faqCount is the number of FAQs that are not deleted, whoever owns them.',
  })
  @ApiOkResponse({
    description: 'FAQ category details.',
    content: response('FAQ category retrieved successfully', {
      ...faqCategoryExample,
      faqCount: 3,
    }),
  })
  @ApiNotFoundResponse({ description: 'FAQ category not found or deleted.' })
  @ResponseMessage('FAQ category retrieved successfully')
  findOne(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.categories.findOne(scope(identity), id);
  }

  @Patch('reorder')
  @RequirePermissions('faq_category.reorder')
  @ApiOperation({
    summary: 'Change the display order (faq_category.reorder)',
    description:
      'The given FAQ categories swap the positions they already hold to match the order sent. updatedAt does not change.',
  })
  @ApiBody({
    type: ReorderFaqCategoriesDto,
    examples: {
      reorder: { value: { orderedIds: [faqCategoryExample.id] } },
    },
  })
  @ApiOkResponse({
    description: 'Number of FAQ categories reordered.',
    content: response('FAQ categories reordered successfully', { count: 1 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid orderedIds.' })
  @ApiNotFoundResponse({ description: 'An ID is unknown or deleted.' })
  @ResponseMessage('FAQ categories reordered successfully')
  reorder(
    @CurrentIdentity() identity: Identity,
    @Body() dto: ReorderFaqCategoriesDto,
  ) {
    return this.categories.reorder(scope(identity), dto.orderedIds);
  }

  @Patch(':id')
  @RequirePermissions('faq_category.update')
  @ApiOperation({
    summary: 'Update some fields (faq_category.update)',
    description: 'Status is changed only by publish and unpublish.',
  })
  @ApiBody({
    type: UpdateFaqCategoryDto,
    examples: {
      update: { value: { name: 'Hóa đơn', slug: 'hoa-don' } },
    },
  })
  @ApiOkResponse({
    description: 'Updated category.',
    content: response('FAQ category updated successfully', faqCategoryExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiNotFoundResponse({ description: 'FAQ category not found.' })
  @ApiConflictResponse({
    description: 'FAQ category is deleted, or name or slug is already used.',
  })
  @ResponseMessage('FAQ category updated successfully')
  update(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFaqCategoryDto,
  ) {
    return this.categories.update(scope(identity), id, dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermissions('faq_category.publish')
  @ApiOperation({
    summary: 'Make a FAQ category PUBLIC (faq_category.publish)',
    description:
      'Its FAQs keep their own status. Publishing a PUBLIC category changes nothing.',
  })
  @ApiOkResponse({
    description: 'Published FAQ category.',
    content: response('FAQ category published successfully', {
      ...faqCategoryExample,
      status: 'PUBLIC',
    }),
  })
  @ApiNotFoundResponse({ description: 'FAQ category not found.' })
  @ApiConflictResponse({ description: 'FAQ category is deleted.' })
  @ResponseMessage('FAQ category published successfully')
  publish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.categories.publish(scope(identity), id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @RequirePermissions('faq_category.publish')
  @ApiOperation({
    summary: 'Make a PUBLIC FAQ category PRIVATE again (faq_category.publish)',
    description: 'Its FAQs keep their own status.',
  })
  @ApiOkResponse({
    description: 'Unpublished FAQ category.',
    content: response(
      'FAQ category unpublished successfully',
      faqCategoryExample,
    ),
  })
  @ApiNotFoundResponse({ description: 'FAQ category not found.' })
  @ApiConflictResponse({
    description: 'FAQ category is already PRIVATE, or deleted.',
  })
  @ResponseMessage('FAQ category unpublished successfully')
  unpublish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.categories.unpublish(scope(identity), id);
  }

  @Delete('bulk')
  @HttpCode(200)
  @RequirePermissions('faq_category.delete')
  @ApiOperation({
    summary: 'Move FAQ categories to the trash (faq_category.delete)',
    description:
      'IDs that are missing or already deleted are skipped. The FAQs of these categories keep their status but stay hidden until the category is restored.',
  })
  @ApiOkResponse({
    description: 'Number of FAQ categories deleted.',
    content: response('FAQ categories deleted successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('FAQ categories deleted successfully')
  deleteMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.categories.deleteMany(scope(identity), dto.selectedIds);
  }

  @Post('bulk-restore')
  @HttpCode(200)
  @RequirePermissions('faq_category.restore')
  @ApiOperation({
    summary: 'Restore deleted FAQ categories as PRIVATE (faq_category.restore)',
    description:
      'IDs that are not in the trash are skipped. One duplicate name or slug restores nothing.',
  })
  @ApiOkResponse({
    description: 'Number of FAQ categories restored.',
    content: response('FAQ categories restored successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ApiConflictResponse({ description: 'Name or slug is already used.' })
  @ResponseMessage('FAQ categories restored successfully')
  restoreMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.categories.restoreMany(scope(identity), dto.selectedIds);
  }

  @Delete('bulk-purge')
  @HttpCode(200)
  @RequirePermissions('faq_category.purge')
  @ApiOperation({
    summary:
      'Permanently delete FAQ categories in the trash (faq_category.purge)',
    description:
      'IDs that are not in the trash are skipped. WARNING: every FAQ of these categories, whatever its status or owner, is permanently deleted with them and cannot be recovered. No faq.purge permission is needed.',
  })
  @ApiOkResponse({
    description: 'Number of FAQ categories removed.',
    content: response('FAQ categories permanently deleted successfully', {
      count: 2,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('FAQ categories permanently deleted successfully')
  purgeMany(@CurrentIdentity() identity: Identity, @Body() dto: BulkDeleteDto) {
    return this.categories.purgeMany(scope(identity), dto.selectedIds);
  }
}
