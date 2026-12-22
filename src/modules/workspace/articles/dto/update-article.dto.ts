import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { toName, toSlug } from '../../../../common/utils/text.js';
import {
  CONTENT_DESCRIPTION,
  IsArticleContent,
  toContent,
} from '../utils/article-content.js';

// Skips absent fields only, so an explicit null is still rejected.
const present = (_object: object, value: unknown) => value !== undefined;

export const SAVE_MODES = ['NEW_VERSION', 'CURRENT_VERSION'] as const;
export type SaveMode = (typeof SAVE_MODES)[number];

export class UpdateArticleDto {
  @ApiProperty({
    minimum: 1,
    description: 'The currentVersion these changes were made from.',
  })
  @IsInt()
  @Min(1)
  baseVersion: number;

  @ApiPropertyOptional({
    enum: SAVE_MODES,
    default: 'NEW_VERSION',
    description:
      'CURRENT_VERSION replaces the title and content of the current version instead of adding one. Not allowed while that version is public.',
  })
  @ValidateIf(present)
  @IsIn(SAVE_MODES)
  saveMode?: SaveMode;

  // Saving into the current version keeps its number, so baseVersion alone cannot show that it changed.
  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'The currentVersionSavedAt these changes were made from. Required with CURRENT_VERSION.',
  })
  @ValidateIf(
    (dto: UpdateArticleDto) =>
      dto.baseSavedAt !== undefined || dto.saveMode === 'CURRENT_VERSION',
  )
  @IsISO8601({ strict: true })
  baseSavedAt?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @ValidateIf(present)
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({
    maxLength: 255,
    description: 'Cannot change while the article is PUBLISHED.',
  })
  @ValidateIf(present)
  @Transform(toSlug)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional({ description: CONTENT_DESCRIPTION })
  @ValidateIf(present)
  @Transform(toContent)
  @IsArticleContent()
  content?: string;
}
