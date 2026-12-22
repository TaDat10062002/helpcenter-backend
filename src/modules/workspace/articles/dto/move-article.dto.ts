import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class MoveArticleDto {
  @ApiProperty({ format: 'uuid', description: 'Destination section.' })
  @IsUUID()
  sectionId: string;
}
