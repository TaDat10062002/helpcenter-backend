import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';

export const MediaErrorCode = {
  INVALID_PAGINATION: 'MEDIA_INVALID_PAGINATION',
  INVALID_CURSOR: 'MEDIA_INVALID_CURSOR',
  FOLDER_NOT_FOUND: 'MEDIA_FOLDER_NOT_FOUND',
  FOLDER_NAME_ALREADY_EXISTS: 'MEDIA_FOLDER_NAME_ALREADY_EXISTS',
  FOLDER_NOT_EMPTY: 'MEDIA_FOLDER_NOT_EMPTY',
  IMAGE_REQUIRED: 'MEDIA_IMAGE_REQUIRED',
  IMAGE_INVALID_TYPE: 'MEDIA_IMAGE_INVALID_TYPE',
  IMAGE_INVALID_NAME: 'MEDIA_IMAGE_INVALID_NAME',
  IMAGE_TOO_LARGE: 'MEDIA_IMAGE_TOO_LARGE',
  IMAGE_NOT_FOUND: 'MEDIA_IMAGE_NOT_FOUND',
  IMAGE_NAME_ALREADY_EXISTS: 'MEDIA_IMAGE_NAME_ALREADY_EXISTS',
} as const;

export function mediaError(
  code: (typeof MediaErrorCode)[keyof typeof MediaErrorCode],
  message: string,
  status: 400 | 404 | 409 | 413,
) {
  const response = { code, message };
  if (status === 400) return new BadRequestException(response);
  if (status === 404) return new NotFoundException(response);
  if (status === 409) return new ConflictException(response);
  return new PayloadTooLargeException(response);
}

export const folderNotFound = () =>
  mediaError(MediaErrorCode.FOLDER_NOT_FOUND, 'Media folder not found.', 404);

export const folderNameTaken = () =>
  mediaError(
    MediaErrorCode.FOLDER_NAME_ALREADY_EXISTS,
    'Media folder name already exists.',
    409,
  );

export const imageNotFound = () =>
  mediaError(MediaErrorCode.IMAGE_NOT_FOUND, 'Media image not found.', 404);

export const imageNameTaken = () =>
  mediaError(
    MediaErrorCode.IMAGE_NAME_ALREADY_EXISTS,
    'An image with this name already exists in the folder.',
    409,
  );
