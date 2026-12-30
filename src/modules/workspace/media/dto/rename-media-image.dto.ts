import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { toName } from '../../../../common/utils/text.js';

export class RenameMediaImageDto {
  @ApiProperty({
    example: 'anh-bia.png',
    maxLength: 255,
    description: 'Full name. It must keep the current extension.',
  })
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}
