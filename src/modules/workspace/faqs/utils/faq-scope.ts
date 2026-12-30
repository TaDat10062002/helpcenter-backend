import type { Identity } from '../../../auth/auth.service.js';

// The tenant every operation is limited to, and the user it is recorded as.
// With ownerId, only FAQs of that owner exist for the operation.
export interface FaqScope {
  tenantId: string;
  actorId: string;
  ownerId?: string;
}

// For permissions that cover every FAQ of the tenant.
// The guard only lets identities with a tenant through permission checks.
export const tenantScope = (
  identity: Pick<Identity, 'id' | 'tenantId'>,
): FaqScope => ({
  tenantId: identity.tenantId!,
  actorId: identity.id,
});

// For permissions split into `<action>.own` and `<action>.all`.
export const actionScope = (
  identity: Pick<Identity, 'id' | 'tenantId' | 'permissions'>,
  action: string,
): FaqScope => ({
  ...tenantScope(identity),
  ...(identity.permissions[`${action}.all`] === true
    ? {}
    : { ownerId: identity.id }),
});
