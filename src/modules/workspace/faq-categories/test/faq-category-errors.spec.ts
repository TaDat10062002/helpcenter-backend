import { readFileSync } from 'node:fs';
import { FaqCategoryErrorCode } from '../errors/faq-category-errors.js';

it('documents every error code', () => {
  const docs = readFileSync(
    new URL('../docs/ERROR_CODES.md', import.meta.url),
    'utf8',
  );
  const documented = [...docs.matchAll(/^\| `(FAQ_CATEGORY_\w+)`/gm)].map(
    (match) => match[1],
  );
  expect(documented.sort()).toEqual(Object.values(FaqCategoryErrorCode).sort());
});
