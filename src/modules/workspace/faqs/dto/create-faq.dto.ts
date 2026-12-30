import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { toName } from '../../../../common/utils/text.js';
import {
  ANSWER_DESCRIPTION,
  IsFaqAnswer,
  toAnswer,
} from '../utils/faq-answer.js';

export class CreateFaqDto {
  @ApiProperty({
    format: 'uuid',
    description: 'FAQ category that holds the FAQ.',
  })
  @IsUUID()
  faqCategoryId: string;

  @ApiProperty({ example: 'Làm sao đổi mật khẩu?', maxLength: 500 })
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  question: string;

  @ApiProperty({
    example: 'Vào **Cài đặt**, chọn **Đổi mật khẩu**.',
    description: ANSWER_DESCRIPTION,
  })
  @Transform(toAnswer)
  @IsFaqAnswer()
  answer: string;
}
