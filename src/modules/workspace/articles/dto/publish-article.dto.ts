import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsISO8601, Min, ValidateIf } from 'class-validator';

export class PublishArticleDto {
  @ApiProperty({
    minimum: 1,
    description: 'The version to publish; must be the currentVersion.',
  })
  @IsInt()
  @Min(1)
  version: number;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'The currentVersionSavedAt the user was looking at. Rejects a version that was saved again since.',
  })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsISO8601({ strict: true })
  savedAt?: string;
}
