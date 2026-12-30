import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListTrashedFaqsQueryDto } from './list-trashed-faqs-query.dto.js';

export class ListFaqsQueryDto extends ListTrashedFaqsQueryDto {
  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'] })
  @IsOptional()
  @IsIn(['PUBLIC', 'PRIVATE'])
  status?: 'PUBLIC' | 'PRIVATE';
}
