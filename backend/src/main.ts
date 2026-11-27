import 'reflect-metadata';
import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser = require('cookie-parser');
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/api-exception.filter';

for (const envPath of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '..', '.env')]) {
  if (!existsSync(envPath)) continue;
  const loaded = loadDotenv({ path: envPath });
  const configuredCartesiaKey = loaded.parsed?.CARTESIA_API_KEY?.trim();
  if (!process.env.CARTESIA_API_KEY?.trim() && configuredCartesiaKey) process.env.CARTESIA_API_KEY = configuredCartesiaKey;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.setGlobalPrefix('api/v1');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.use((request: import('express').Request, response: import('express').Response, next: import('express').NextFunction) => {
    const started = Date.now();
    response.on('finish', () => console.log(JSON.stringify({ method: request.method, path: request.path, status: response.statusCode, durationMs: Date.now() - started })));
    next();
  });
  const origin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000';
  app.enableCors({ origin: origin.split(',').map((item) => item.trim()), credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
  app.useGlobalFilters(new ApiExceptionFilter());
  const config = new DocumentBuilder().setTitle('EduPilot API').setDescription('Adaptive learning platform API').setVersion('1.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
  const host = process.env.API_HOST ?? '0.0.0.0';
  await app.listen(port, host);
  app.enableShutdownHooks();
}
void bootstrap();
