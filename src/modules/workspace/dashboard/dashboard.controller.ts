import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseMessage } from '../../../common/response/response-message.decorator.js';
import type { Identity } from '../../auth/auth.service.js';
import { ApiAuthorizationResponses } from '../../auth/decorators/api-authorization-responses.decorator.js';
import { CurrentIdentity } from '../../auth/decorators/current-identity.decorator.js';
import { RequirePermissions } from '../../auth/decorators/require-permissions.decorator.js';
import { DashboardService } from './dashboard.service.js';

@Controller('workspace/dashboard')
@ApiTags('Workspace - Dashboard')
@ApiCookieAuth('helpcenter.sid')
@ApiAuthorizationResponses()
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('stats')
  @RequirePermissions('dashboard.read')
  @ApiOperation({
    summary: 'Get the totals of the current tenant (dashboard.read)',
    description:
      'Every caller gets the totals of the whole tenant, whatever its .own or .all permissions. ' +
      'totalUsers counts ACTIVE, INACTIVE and RETAINED users including ADMIN, like the user limit of the package, so it is higher than the total of the user list, which leaves ADMIN out. ' +
      'totalArticles and totalFaqs leave out deleted items and items hidden by a deleted parent. ' +
      'totalRoles leaves out system roles.',
  })
  @ApiOkResponse({
    description: 'Totals of the tenant.',
    content: {
      'application/json': {
        example: {
          success: true,
          message: 'Dashboard stats retrieved successfully',
          data: {
            totalUsers: 12,
            totalArticles: 128,
            totalRoles: 4,
            totalFaqs: 36,
          },
        },
      },
    },
  })
  @ResponseMessage('Dashboard stats retrieved successfully')
  stats(@CurrentIdentity() identity: Identity) {
    // The guard only lets identities with a tenant through permission checks.
    return this.dashboard.stats(identity.tenantId!);
  }
}
