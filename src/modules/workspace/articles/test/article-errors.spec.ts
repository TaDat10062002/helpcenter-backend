import { readFileSync } from 'node:fs';
import { ArticleErrorCode } from '../errors/article-errors.js';

it('documents every error code', () => {
  const docs = readFileSync(
    new URL('../docs/ERROR_CODES.md', import.meta.url),
    'utf8',
  );
  const documented = [...docs.matchAll(/^\| `(ARTICLE_\w+)`/gm)].map(
    (match) => match[1],
  );
  expect(documented.sort()).toEqual(Object.values(ArticleErrorCode).sort());
});
