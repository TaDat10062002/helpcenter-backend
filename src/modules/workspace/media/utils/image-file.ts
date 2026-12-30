import {
  detectImageExtension,
  type ImageExtension,
} from '../../../../common/utils/image-type.js';
import { cleanName } from '../../../../common/utils/text.js';
import { MediaErrorCode, mediaError } from '../errors/media-errors.js';

export const IMAGE_MAX_BYTES = 1024 * 1024;
const NAME_MAX_LENGTH = 255;

export interface UploadedImage {
  originalname: string;
  buffer: Buffer;
  size: number;
}

const invalidName = (message: string) =>
  mediaError(MediaErrorCode.IMAGE_INVALID_NAME, message, 400);

// The extension is the part users cannot change; a name also needs something before it.
const extensionOf = (name: string) =>
  /^.+\.(jpe?g|png)$/i.exec(name)?.[1].toLowerCase();

// PostgreSQL text cannot hold NUL, and other control characters are never part of a real name.
const assertPrintable = (name: string) => {
  if (/\p{Cc}/u.test(name))
    throw invalidName('Image name must not contain control characters.');
};

/** Checks an uploaded file and returns its cleaned name and real type. */
export function readImageFile(file: UploadedImage | undefined): {
  name: string;
  extension: ImageExtension;
  mimeType: string;
} {
  if (!file)
    throw mediaError(
      MediaErrorCode.IMAGE_REQUIRED,
      'An image file is required.',
      400,
    );
  if (file.size > IMAGE_MAX_BYTES)
    throw mediaError(
      MediaErrorCode.IMAGE_TOO_LARGE,
      'Image must be 1MB or smaller.',
      413,
    );
  const name = cleanName(file.originalname);
  assertPrintable(name);
  if (name.length > NAME_MAX_LENGTH)
    throw invalidName('Image name must be at most 255 characters.');
  const extension = detectImageExtension(file.buffer);
  const named = extensionOf(name)?.replace('jpeg', 'jpg');
  if (!extension || extension !== named)
    throw mediaError(
      MediaErrorCode.IMAGE_INVALID_TYPE,
      'Image must be a JPG, JPEG or PNG file whose content matches its extension.',
      400,
    );
  return {
    name,
    extension,
    mimeType: extension === 'png' ? 'image/png' : 'image/jpeg',
  };
}

export function assertRenamable(current: string, next: string) {
  assertPrintable(next);
  const extension = extensionOf(next);
  if (!extension || extension !== extensionOf(current))
    throw invalidName('Image name must keep its current extension.');
}
