import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { toName } from '../../../../common/utils/text.js';
import {
  ANSWER_DESCRIPTION,
  IsFaqAnswer,
  toAnswer,
} from '../utils/faq-answer.js';

// Skips absent fields only, so an explicit null is still rejected.
const present = (_object: object, value: unknown) => value !== undefined;

export class UpdateFaqDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @ValidateIf(present)
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  question?: string;

  @ApiPropertyOptional({ description: ANSWER_DESCRIPTION })
  @ValidateIf(present)
  @Transform(toAnswer)
  @IsFaqAnswer()
  answer?: string;
}
