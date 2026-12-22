import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

export const ArticleErrorCode = {
  INVALID_PAGINATION: 'ARTICLE_INVALID_PAGINATION',
  SAME_SECTION: 'ARTICLE_SAME_SECTION',
  SAME_OWNER: 'ARTICLE_SAME_OWNER',
  NOT_FOUND: 'ARTICLE_NOT_FOUND',
  SECTION_NOT_FOUND: 'ARTICLE_SECTION_NOT_FOUND',
  OWNER_NOT_FOUND: 'ARTICLE_OWNER_NOT_FOUND',
  REVISION_NOT_FOUND: 'ARTICLE_REVISION_NOT_FOUND',
  REVISION_IN_USE: 'ARTICLE_REVISION_IN_USE',
  SECTION_DELETED: 'ARTICLE_SECTION_DELETED',
  CATEGORY_DELETED: 'ARTICLE_CATEGORY_DELETED',
  STATUS_NOT_ALLOWED: 'ARTICLE_STATUS_NOT_ALLOWED',
  SLUG_LOCKED: 'ARTICLE_SLUG_LOCKED',
  VERSION_CONFLICT: 'ARTICLE_VERSION_CONFLICT',
  OWNER_NOT_ACTIVE: 'ARTICLE_OWNER_NOT_ACTIVE',
  TITLE_ALREADY_EXISTS: 'ARTICLE_TITLE_ALREADY_EXISTS',
  SLUG_ALREADY_EXISTS: 'ARTICLE_SLUG_ALREADY_EXISTS',
  TITLE_OR_SLUG_ALREADY_EXISTS: 'ARTICLE_TITLE_OR_SLUG_ALREADY_EXISTS',
} as const;

export function articleError(
  code: (typeof ArticleErrorCode)[keyof typeof ArticleErrorCode],
  message: string,
  status: 400 | 404 | 409,
) {
  const response = { code, message };
  if (status === 400) return new BadRequestException(response);
  if (status === 404) return new NotFoundException(response);
  return new ConflictException(response);
}
