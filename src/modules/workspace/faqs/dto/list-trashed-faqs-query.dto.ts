import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';

// Also used for the hidden list, which takes the same filters.
export class ListTrashedFaqsQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Matches(/^[1-9]\d*$/)
  page?: string;

  @ApiPropertyOptional({
    default: 10,
    minimum: 1,
    maximum: 100,
    description: 'Items per page (1–100).',
  })
  @IsOptional()
  @Matches(/^[1-9]\d*$/)
  items_per_page?: string;

  @ApiPropertyOptional({
    description: 'Search question, ignoring case and accents.',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only FAQs of this FAQ category.',
  })
  @IsOptional()
  @IsUUID()
  faqCategoryId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only FAQs of this owner.',
  })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}
