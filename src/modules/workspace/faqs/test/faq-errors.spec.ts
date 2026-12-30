import { readFileSync } from 'node:fs';
import { FaqErrorCode } from '../errors/faq-errors.js';

it('documents every error code', () => {
  const docs = readFileSync(
    new URL('../docs/ERROR_CODES.md', import.meta.url),
    'utf8',
  );
  const documented = [...docs.matchAll(/^\| `(FAQ_\w+)`/gm)].map(
    (match) => match[1],
  );
  expect(documented.sort()).toEqual(Object.values(FaqErrorCode).sort());
});
