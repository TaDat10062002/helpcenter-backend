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
  ApiTags,
} from '@nestjs/swagger';
import { BulkDeleteDto } from '../../../common/dto/bulk-delete.dto.js';
import { ResponseMessage } from '../../../common/response/response-message.decorator.js';
import type { Identity } from '../../auth/auth.service.js';
import { ApiAuthorizationResponses } from '../../auth/decorators/api-authorization-responses.decorator.js';
import { CurrentIdentity } from '../../auth/decorators/current-identity.decorator.js';
import { RequireAnyPermission } from '../../auth/decorators/require-any-permission.decorator.js';
import { RequirePermissions } from '../../auth/decorators/require-permissions.decorator.js';
import { ChangeFaqOwnerDto } from './dto/change-faq-owner.dto.js';
import { CreateFaqDto } from './dto/create-faq.dto.js';
import { ListFaqsQueryDto } from './dto/list-faqs-query.dto.js';
import { ListTrashedFaqsQueryDto } from './dto/list-trashed-faqs-query.dto.js';
import { MoveFaqDto } from './dto/move-faq.dto.js';
import { UpdateFaqDto } from './dto/update-faq.dto.js';
import { FaqsService } from './faqs.service.js';
import { actionScope, tenantScope } from './utils/faq-scope.js';

const user = { id: '33333333-3333-4333-8333-333333333333', name: 'Nguyễn An' };
const faqExample = {
  id: '66666666-6666-4666-8666-666666666666',
  question: 'Làm sao đổi mật khẩu?',
  status: 'PRIVATE',
  faqCategory: {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Tài khoản',
    status: 'PUBLIC',
  },
  owner: user,
  createdAt: '2026-12-30T00:00:00.000Z',
  updatedAt: '2026-12-30T00:00:00.000Z',
  createdBy: user,
  updatedBy: user,
  deletedBy: null,
};
const detailExample = {
  ...faqExample,
  answer: 'Vào **Cài đặt**, chọn **Đổi mật khẩu**.',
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
  'With only the .own permission, FAQs of other owners are treated as missing.';

@Controller('workspace/faqs')
@ApiTags('Workspace - FAQs')
@ApiCookieAuth('helpcenter.sid')
@ApiAuthorizationResponses()
export class FaqsController {
  constructor(private readonly faqs: FaqsService) {}

  @Post()
  @RequirePermissions('faq.create')
  @ApiOperation({
    summary: 'Create a PRIVATE FAQ owned by the caller (faq.create)',
  })
  @ApiCreatedResponse({
    description: 'New FAQ.',
    content: response('FAQ created successfully', detailExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiNotFoundResponse({ description: 'FAQ category not found.' })
  @ApiConflictResponse({
    description:
      'FAQ category is deleted, or already has this question (case is ignored).',
  })
  @ResponseMessage('FAQ created successfully')
  create(@CurrentIdentity() identity: Identity, @Body() dto: CreateFaqDto) {
    return this.faqs.create(tenantScope(identity), dto);
  }

  @Get()
  @RequireAnyPermission('faq.read.own', 'faq.read.all')
  @ApiOperation({
    summary: 'List PUBLIC and PRIVATE FAQs (faq.read.own or faq.read.all)',
    description: `Most recently changed first. FAQs of a deleted category are left out. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without answer, and pagination metadata.',
    content: response('FAQs retrieved successfully', {
      items: [faqExample],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('FAQs retrieved successfully')
  list(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListFaqsQueryDto,
  ) {
    return this.faqs.list(actionScope(identity, 'faq.read'), query);
  }

  @Get('trash')
  @RequireAnyPermission('faq.trash.read.own', 'faq.trash.read.all')
  @ApiOperation({
    summary: 'List deleted FAQs (faq.trash.read.own or faq.trash.read.all)',
    description: `Most recently deleted first. FAQs hidden only because their category is deleted are not here. A FAQ cannot be restored while \`faqCategory.status\` is DELETED. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without answer, and pagination metadata.',
    content: response('Deleted FAQs retrieved successfully', {
      items: [{ ...faqExample, status: 'DELETED', deletedBy: user }],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Deleted FAQs retrieved successfully')
  listTrash(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListTrashedFaqsQueryDto,
  ) {
    return this.faqs.listTrash(actionScope(identity, 'faq.trash.read'), query);
  }

  @Get('hidden')
  @RequireAnyPermission('faq.trash.read.own', 'faq.trash.read.all')
  @ApiOperation({
    summary:
      'List FAQs hidden by a deleted category (faq.trash.read.own or faq.trash.read.all)',
    description: `These FAQs are not deleted: they come back with their old status when the category is restored. Most recently updated first. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Items without answer, and pagination metadata.',
    content: response('Hidden FAQs retrieved successfully', {
      items: [
        {
          ...faqExample,
          faqCategory: { ...faqExample.faqCategory, status: 'DELETED' },
        },
      ],
      pagination,
    }),
  })
  @ApiBadRequestResponse({ description: 'Invalid query.' })
  @ResponseMessage('Hidden FAQs retrieved successfully')
  listHidden(
    @CurrentIdentity() identity: Identity,
    @Query() query: ListTrashedFaqsQueryDto,
  ) {
    return this.faqs.listHidden(actionScope(identity, 'faq.trash.read'), query);
  }

  @Delete('bulk')
  @HttpCode(200)
  @RequireAnyPermission('faq.delete.own', 'faq.delete.all')
  @ApiOperation({
    summary: 'Move FAQs to the trash (faq.delete.own or faq.delete.all)',
    description:
      'At most 100 IDs. IDs that are missing, out of scope, already deleted or in a deleted category are skipped.',
  })
  @ApiOkResponse({
    description: 'Number of FAQs deleted.',
    content: response('FAQs deleted successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('FAQs deleted successfully')
  deleteMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.faqs.deleteMany(
      actionScope(identity, 'faq.delete'),
      dto.selectedIds,
    );
  }

  @Post('bulk-restore')
  @HttpCode(200)
  @RequireAnyPermission('faq.restore.own', 'faq.restore.all')
  @ApiOperation({
    summary:
      'Restore deleted FAQs as PRIVATE (faq.restore.own or faq.restore.all)',
    description:
      'At most 100 IDs. IDs that are out of scope or not in the trash are skipped. A deleted category, or one duplicate question, restores nothing.',
  })
  @ApiOkResponse({
    description: 'Number of FAQs restored.',
    content: response('FAQs restored successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ApiConflictResponse({
    description: 'A category is deleted or already has the question.',
  })
  @ResponseMessage('FAQs restored successfully')
  restoreMany(
    @CurrentIdentity() identity: Identity,
    @Body() dto: BulkDeleteDto,
  ) {
    return this.faqs.restoreMany(
      actionScope(identity, 'faq.restore'),
      dto.selectedIds,
    );
  }

  @Delete('bulk-purge')
  @HttpCode(200)
  @RequireAnyPermission('faq.purge.own', 'faq.purge.all')
  @ApiOperation({
    summary:
      'Permanently delete deleted or hidden FAQs (faq.purge.own or faq.purge.all)',
    description:
      'At most 100 IDs. Takes FAQs in the trash and FAQs hidden by a deleted category. IDs that are out of scope, or of FAQs still in use, are skipped.',
  })
  @ApiOkResponse({
    description: 'Number of FAQs removed.',
    content: response('FAQs permanently deleted successfully', { count: 2 }),
  })
  @ApiBadRequestResponse({ description: 'Invalid selectedIds.' })
  @ResponseMessage('FAQs permanently deleted successfully')
  purgeMany(@CurrentIdentity() identity: Identity, @Body() dto: BulkDeleteDto) {
    return this.faqs.purgeMany(
      actionScope(identity, 'faq.purge'),
      dto.selectedIds,
    );
  }

  @Get(':id')
  @RequireAnyPermission('faq.read.own', 'faq.read.all')
  @ApiOperation({
    summary: 'Get a FAQ with its answer (faq.read.own or faq.read.all)',
    description: OWN_OR_ALL,
  })
  @ApiOkResponse({
    description: 'FAQ details.',
    content: response('FAQ retrieved successfully', detailExample),
  })
  @ApiNotFoundResponse({
    description: 'FAQ not found, deleted or in a deleted category.',
  })
  @ResponseMessage('FAQ retrieved successfully')
  findOne(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.faqs.findOne(actionScope(identity, 'faq.read'), id);
  }

  @Patch(':id')
  @RequireAnyPermission('faq.update.own', 'faq.update.all')
  @ApiOperation({
    summary: 'Update question or answer (faq.update.own or faq.update.all)',
    description: `Status is changed only by publish and unpublish. FAQs have no draft: the new text of a PUBLIC FAQ is public at once. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Updated FAQ.',
    content: response('FAQ updated successfully', detailExample),
  })
  @ApiBadRequestResponse({ description: 'Invalid body.' })
  @ApiNotFoundResponse({ description: 'FAQ not found.' })
  @ApiConflictResponse({
    description:
      'The FAQ or its category is deleted, or the category already has this question.',
  })
  @ResponseMessage('FAQ updated successfully')
  update(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFaqDto,
  ) {
    return this.faqs.update(actionScope(identity, 'faq.update'), id, dto);
  }

  @Post(':id/move')
  @HttpCode(200)
  @RequireAnyPermission('faq.move.own', 'faq.move.all')
  @ApiOperation({
    summary:
      'Move a FAQ to another FAQ category (faq.move.own or faq.move.all)',
    description: `Status is kept. ${OWN_OR_ALL}`,
  })
  @ApiOkResponse({
    description: 'Moved FAQ, without its answer.',
    content: response('FAQ moved successfully', faqExample),
  })
  @ApiBadRequestResponse({
    description: 'Invalid body, or the FAQ is already in this category.',
  })
  @ApiNotFoundResponse({ description: 'FAQ or FAQ category not found.' })
  @ApiConflictResponse({
    description:
      'The FAQ, or its current or destination category, is deleted, or the destination already has this question.',
  })
  @ResponseMessage('FAQ moved successfully')
  move(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveFaqDto,
  ) {
    return this.faqs.move(
      actionScope(identity, 'faq.move'),
      id,
      dto.faqCategoryId,
    );
  }

  @Patch(':id/owner')
  @RequirePermissions('faq.change_owner')
  @ApiOperation({
    summary: 'Give a FAQ to another user (faq.change_owner)',
    description: 'Applies to every FAQ of the tenant.',
  })
  @ApiOkResponse({
    description: 'FAQ with its new owner, without its answer.',
    content: response('FAQ owner changed successfully', faqExample),
  })
  @ApiBadRequestResponse({
    description: 'Invalid body, or the user already owns the FAQ.',
  })
  @ApiNotFoundResponse({ description: 'FAQ or user not found.' })
  @ApiConflictResponse({
    description:
      'The new owner is not ACTIVE, or the FAQ or its category is deleted.',
  })
  @ResponseMessage('FAQ owner changed successfully')
  changeOwner(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeFaqOwnerDto,
  ) {
    return this.faqs.changeOwner(tenantScope(identity), id, dto.ownerId);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermissions('faq.publish')
  @ApiOperation({
    summary: 'Make a FAQ PUBLIC (faq.publish)',
    description:
      'Applies to every FAQ of the tenant. Publishing a PUBLIC FAQ changes nothing.',
  })
  @ApiOkResponse({
    description: 'Published FAQ, without its answer.',
    content: response('FAQ published successfully', {
      ...faqExample,
      status: 'PUBLIC',
    }),
  })
  @ApiNotFoundResponse({ description: 'FAQ not found.' })
  @ApiConflictResponse({ description: 'The FAQ or its category is deleted.' })
  @ResponseMessage('FAQ published successfully')
  publish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.faqs.publish(tenantScope(identity), id);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @RequirePermissions('faq.publish')
  @ApiOperation({
    summary: 'Make a PUBLIC FAQ PRIVATE again (faq.publish)',
    description: 'Applies to every FAQ of the tenant.',
  })
  @ApiOkResponse({
    description: 'Unpublished FAQ, without its answer.',
    content: response('FAQ unpublished successfully', faqExample),
  })
  @ApiNotFoundResponse({ description: 'FAQ not found.' })
  @ApiConflictResponse({
    description:
      'The FAQ is already PRIVATE, or it or its category is deleted.',
  })
  @ResponseMessage('FAQ unpublished successfully')
  unpublish(
    @CurrentIdentity() identity: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.faqs.unpublish(tenantScope(identity), id);
  }
}
