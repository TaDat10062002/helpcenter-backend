import { actionScope, tenantScope } from '../utils/article-scope.js';

const identity = (...codes: string[]) => ({
  id: 'user-1',
  tenantId: 't',
  permissions: Object.fromEntries(codes.map((code) => [code, true])),
});
const all = { tenantId: 't', actorId: 'user-1' };
const own = { ...all, ownerId: 'user-1' };

describe('article scope', () => {
  it('limits to the owner unless the same action has .all', () => {
    const update = (...codes: string[]) =>
      actionScope(identity(...codes), 'article.update');
    expect(update('article.update.own')).toEqual(own);
    expect(update('article.update.all')).toEqual(all);
    expect(update('article.update.own', 'article.update.all')).toEqual(all);
    expect(update('article.update.own', 'article.read.all')).toEqual(own);
  });

  it('does not confuse revision and article permissions', () => {
    expect(
      actionScope(
        identity('article.read.all', 'article.revision.read.own'),
        'article.revision.read',
      ),
    ).toEqual(own);
  });

  it('covers the tenant for permissions without own and all', () => {
    expect(tenantScope(identity('article.publish'))).toEqual(all);
  });
});
