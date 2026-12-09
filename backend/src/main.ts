import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { getUploadRoot } from './common/utils/upload.util';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: false,
    }),
  );

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  });

  app.useStaticAssets(getUploadRoot(), { prefix: '/uploads' });

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`SmartColony NestJS API running on http://localhost:${port}/api`);
}

bootstrap();
