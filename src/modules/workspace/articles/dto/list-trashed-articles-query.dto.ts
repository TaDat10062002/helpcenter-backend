import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ListRevisionsQueryDto } from './list-revisions-query.dto.js';

export class ListTrashedArticlesQueryDto extends ListRevisionsQueryDto {
  @ApiPropertyOptional({
    description: 'Search title, ignoring case and accents.',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only articles of this category.',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only articles of this section.',
  })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only articles of this owner.',
  })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}
