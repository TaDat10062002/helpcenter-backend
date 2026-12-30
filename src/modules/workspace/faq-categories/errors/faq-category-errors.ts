import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

export const FaqCategoryErrorCode = {
  INVALID_PAGINATION: 'FAQ_CATEGORY_INVALID_PAGINATION',
  NOT_FOUND: 'FAQ_CATEGORY_NOT_FOUND',
  STATUS_NOT_ALLOWED: 'FAQ_CATEGORY_STATUS_NOT_ALLOWED',
  NAME_ALREADY_EXISTS: 'FAQ_CATEGORY_NAME_ALREADY_EXISTS',
  SLUG_ALREADY_EXISTS: 'FAQ_CATEGORY_SLUG_ALREADY_EXISTS',
  NAME_OR_SLUG_ALREADY_EXISTS: 'FAQ_CATEGORY_NAME_OR_SLUG_ALREADY_EXISTS',
} as const;

export function faqCategoryError(
  code: (typeof FaqCategoryErrorCode)[keyof typeof FaqCategoryErrorCode],
  message: string,
  status: 400 | 404 | 409,
) {
  const response = { code, message };
  if (status === 400) return new BadRequestException(response);
  if (status === 404) return new NotFoundException(response);
  return new ConflictException(response);
}
