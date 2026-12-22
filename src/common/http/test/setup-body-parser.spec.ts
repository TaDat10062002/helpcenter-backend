import { Body, Controller, Post } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../../filters/indext.js';
import { setupBodyParser } from '../setup-body-parser.js';

@Controller('echo')
class EchoController {
  @Post()
  length(@Body() body: { text: string }) {
    return { length: body.text.length };
  }
}

describe('setupBodyParser', () => {
  let app: NestExpressApplication;
  const send = (size: number) =>
    request(app.getHttpServer())
      .post('/echo')
      .send({ text: 'a'.repeat(size) });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [EchoController],
      providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    setupBodyParser(app);
    await app.init();
  });
  afterAll(async () => app.close());

  it('accepts a 900 KB request', async () => {
    const response = await send(900 * 1024).expect(201);
    expect(response.body).toEqual({ length: 900 * 1024 });
  });

  it('answers 413 above 2 MB', async () => {
    const response = await send(2 * 1024 * 1024).expect(413);
    expect(response.body).toMatchObject({ success: false, data: null });
  });
});
