import { isUUID } from 'class-validator';
import { MediaErrorCode, mediaError } from '../errors/media-errors.js';

export const IMAGE_SORTS = [
  'date-desc',
  'date-asc',
  'name-asc',
  'name-desc',
] as const;
export type ImageSort = (typeof IMAGE_SORTS)[number];

// Points after one image: `value` is its created_at (ISO) or its name_search, depending on the sort.
export interface ImageCursor {
  v: 1;
  folderId: string;
  sort: ImageSort;
  value: string;
  id: string;
}

export const encodeImageCursor = (cursor: ImageCursor) =>
  Buffer.from(JSON.stringify(cursor)).toString('base64url');

const isIsoDate = (value: string) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
};

// A cursor only continues the list it came from: same folder and same sort.
export function decodeImageCursor(
  token: string,
  folderId: string,
  sort: ImageSort,
): ImageCursor {
  try {
    const cursor = JSON.parse(
      Buffer.from(token, 'base64url').toString('utf8'),
    ) as ImageCursor;
    if (
      encodeImageCursor(cursor) !== token ||
      cursor.v !== 1 ||
      cursor.folderId !== folderId ||
      cursor.sort !== sort ||
      !isUUID(cursor.id) ||
      typeof cursor.value !== 'string' ||
      cursor.value.includes('\0') ||
      (sort.startsWith('date') && !isIsoDate(cursor.value))
    )
      throw new Error();
    return cursor;
  } catch {
    throw mediaError(
      MediaErrorCode.INVALID_CURSOR,
      'Invalid image cursor.',
      400,
    );
  }
}
