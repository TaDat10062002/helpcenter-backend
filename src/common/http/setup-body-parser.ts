import type { NestExpressApplication } from '@nestjs/platform-express';

// Room for 1 MB of article content once it is escaped as JSON. Larger requests get 413.
export const setupBodyParser = (app: NestExpressApplication) =>
  app.useBodyParser('json', { limit: '2mb' });
