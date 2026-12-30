import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class MoveFaqDto {
  @ApiProperty({ format: 'uuid', description: 'Destination FAQ category.' })
  @IsUUID()
  faqCategoryId: string;
}
