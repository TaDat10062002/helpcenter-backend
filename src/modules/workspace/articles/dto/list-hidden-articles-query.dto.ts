import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ListTrashedArticlesQueryDto } from './list-trashed-articles-query.dto.js';

export class ListHiddenArticlesQueryDto extends ListTrashedArticlesQueryDto {
  @ApiProperty({
    enum: ['CATEGORY', 'SECTION'],
    description: 'The deleted parent that hides the articles.',
  })
  @IsIn(['CATEGORY', 'SECTION'])
  hiddenBy: 'CATEGORY' | 'SECTION';
}
