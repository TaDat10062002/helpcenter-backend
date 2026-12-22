import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { toName, toSlug } from '../../../../common/utils/text.js';
import {
  CONTENT_DESCRIPTION,
  IsArticleContent,
  toContent,
} from '../utils/article-content.js';

export class CreateArticleDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Section that holds the article.',
  })
  @IsUUID()
  sectionId: string;

  @ApiProperty({ example: 'Cài đặt ứng dụng', maxLength: 255 })
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiProperty({ example: 'cai-dat-ung-dung', maxLength: 255 })
  @Transform(toSlug)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  slug: string;

  @ApiProperty({
    example: '# Cài đặt\n\n1. Tải ứng dụng',
    description: CONTENT_DESCRIPTION,
  })
  @Transform(toContent)
  @IsArticleContent()
  content: string;
}
