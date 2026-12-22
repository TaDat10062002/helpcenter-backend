import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  Max,
  Min,
} from 'class-validator';

export class PurgeRevisionsDto {
  @ApiProperty({
    type: [Number],
    minItems: 1,
    maxItems: 100,
    example: [1, 2],
    description: 'Not the current version and not the published one.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  versions: number[];
}
