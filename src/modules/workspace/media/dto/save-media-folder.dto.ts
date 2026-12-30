import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { toName } from '../../../../common/utils/text.js';

// Used to create and to rename a folder: its name is the only editable field.
export class SaveMediaFolderDto {
  @ApiProperty({ example: 'Ảnh bài viết', maxLength: 150 })
  @Transform(toName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;
}
