import { BadRequestException, type PipeTransform } from '@nestjs/common';

const MAX_VERSION = 2_147_483_647;

export class ParseVersionPipe implements PipeTransform<string, number> {
  transform(value: string) {
    if (!/^[1-9]\d*$/.test(value))
      throw new BadRequestException('version must be a positive integer');
    // Larger numbers do not fit the column; no article gets this far either.
    return Math.min(Number(value), MAX_VERSION);
  }
}
