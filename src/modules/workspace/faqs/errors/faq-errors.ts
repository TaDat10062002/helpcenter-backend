import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

export const FaqErrorCode = {
  INVALID_PAGINATION: 'FAQ_INVALID_PAGINATION',
  SAME_CATEGORY: 'FAQ_SAME_CATEGORY',
  SAME_OWNER: 'FAQ_SAME_OWNER',
  NOT_FOUND: 'FAQ_NOT_FOUND',
  CATEGORY_NOT_FOUND: 'FAQ_CATEGORY_NOT_FOUND',
  OWNER_NOT_FOUND: 'FAQ_OWNER_NOT_FOUND',
  CATEGORY_DELETED: 'FAQ_CATEGORY_DELETED',
  STATUS_NOT_ALLOWED: 'FAQ_STATUS_NOT_ALLOWED',
  OWNER_NOT_ACTIVE: 'FAQ_OWNER_NOT_ACTIVE',
  QUESTION_ALREADY_EXISTS: 'FAQ_QUESTION_ALREADY_EXISTS',
} as const;

export function faqError(
  code: (typeof FaqErrorCode)[keyof typeof FaqErrorCode],
  message: string,
  status: 400 | 404 | 409,
) {
  const response = { code, message };
  if (status === 400) return new BadRequestException(response);
  if (status === 404) return new NotFoundException(response);
  return new ConflictException(response);
}

export const questionTaken = () =>
  faqError(
    FaqErrorCode.QUESTION_ALREADY_EXISTS,
    'Question already exists in this FAQ category.',
    409,
  );
