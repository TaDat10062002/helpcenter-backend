import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { IMAGE_SORTS, type ImageSort } from '../utils/image-cursor.js';

export class ListMediaImagesQueryDto {
  @ApiPropertyOptional({
    default: 20,
    minimum: 1,
    maximum: 100,
    description: 'Items per page (1–100).',
  })
  @IsOptional()
  @Matches(/^(?:[1-9]|[1-9][0-9]|100)$/)
  items_per_page?: string;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'nextCursor of the previous page, used with the same sort.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({ enum: IMAGE_SORTS, default: 'date-desc' })
  @IsOptional()
  @IsIn(IMAGE_SORTS)
  sort?: ImageSort;
}
