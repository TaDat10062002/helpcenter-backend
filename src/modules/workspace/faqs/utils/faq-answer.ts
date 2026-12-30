import { ValidateBy } from 'class-validator';

export const MAX_ANSWER_BYTES = 100 * 1024;

export const ANSWER_DESCRIPTION =
  'Markdown, not blank, at most 100 KB of UTF-8. Stored as sent, except that line breaks become LF. It is not sanitized: render it without raw HTML and check link protocols.';

// Not trimmed: spaces have a meaning in Markdown.
export const toAnswer = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n') : value;

// PostgreSQL text cannot hold NUL.
export const isFaqAnswer = (value: unknown) =>
  typeof value === 'string' &&
  value.trim() !== '' &&
  !value.includes('\0') &&
  Buffer.byteLength(value, 'utf8') <= MAX_ANSWER_BYTES;

export const IsFaqAnswer = () =>
  ValidateBy({
    name: 'isFaqAnswer',
    validator: {
      validate: isFaqAnswer,
      defaultMessage: () =>
        'answer must be a non-blank Markdown string of at most 100 KB without NUL characters',
    },
  });
