import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListTrashedArticlesQueryDto } from './list-trashed-articles-query.dto.js';

export class ListArticlesQueryDto extends ListTrashedArticlesQueryDto {
  @ApiPropertyOptional({ enum: ['PRIVATE', 'PUBLISHED'] })
  @IsOptional()
  @IsIn(['PRIVATE', 'PUBLISHED'])
  status?: 'PRIVATE' | 'PUBLISHED';
}
