import type { Identity } from '../../../auth/auth.service.js';

// The tenant every operation is limited to, and the user it is recorded as.
// With ownerId, only articles of that owner exist for the operation.
export interface ArticleScope {
  tenantId: string;
  actorId: string;
  ownerId?: string;
}

// For permissions that cover every article of the tenant.
// The guard only lets identities with a tenant through permission checks.
export const tenantScope = (
  identity: Pick<Identity, 'id' | 'tenantId'>,
): ArticleScope => ({
  tenantId: identity.tenantId!,
  actorId: identity.id,
});

// For permissions split into `<action>.own` and `<action>.all`.
export const actionScope = (
  identity: Pick<Identity, 'id' | 'tenantId' | 'permissions'>,
  action: string,
): ArticleScope => ({
  ...tenantScope(identity),
  ...(identity.permissions[`${action}.all`] === true
    ? {}
    : { ownerId: identity.id }),
});
