import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.setGlobalPrefix('api');

  const frontendUrl = configService.get<string>('FRONTEND_URL') || '*';
  app.enableCors({
    origin:
      frontendUrl === '*'
        ? true
        : frontendUrl.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Perpustakaan Digital API')
    .setDescription(
      'Dokumentasi RESTful API Perpustakaan Digital (NestJS + Prisma + Neon PostgreSQL + Neon Object Storage + AI)',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(configService.get<string>('PORT')) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`Server backend berjalan di http://0.0.0.0:${port}/api`);
  console.log(`Swagger docs tersedia di http://localhost:${port}/api/docs`);
}
bootstrap();
