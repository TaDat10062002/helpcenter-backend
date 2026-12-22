import { ValidateBy } from 'class-validator';

export const MAX_CONTENT_BYTES = 1024 * 1024;

export const CONTENT_DESCRIPTION =
  'Markdown, at most 1 MB of UTF-8. Stored as sent, except that line breaks become LF. It is not sanitized: render it without raw HTML and check link protocols.';

// Not trimmed: spaces have a meaning in Markdown.
export const toContent = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n') : value;

// PostgreSQL text cannot hold NUL.
export const isArticleContent = (value: unknown) =>
  typeof value === 'string' &&
  !value.includes('\0') &&
  Buffer.byteLength(value, 'utf8') <= MAX_CONTENT_BYTES;

export const IsArticleContent = () =>
  ValidateBy({
    name: 'isArticleContent',
    validator: {
      validate: isArticleContent,
      defaultMessage: () =>
        'content must be a Markdown string of at most 1 MB without NUL characters',
    },
  });
