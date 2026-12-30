import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListTrashedFaqCategoriesQueryDto } from './list-trashed-faq-categories-query.dto.js';

export class ListFaqCategoriesQueryDto extends ListTrashedFaqCategoriesQueryDto {
  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'] })
  @IsOptional()
  @IsIn(['PUBLIC', 'PRIVATE'])
  status?: 'PUBLIC' | 'PRIVATE';
}
