import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ChangeArticleOwnerDto {
  @ApiProperty({
    format: 'uuid',
    description: 'New owner: an ACTIVE user of the tenant.',
  })
  @IsUUID()
  ownerId: string;
}
