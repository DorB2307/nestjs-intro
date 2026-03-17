import { AppModule } from './app.module';
import { NestFactory } from '@nestjs/core';
import { appCreate } from './app.create';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  appCreate(app);
  await app.listen(4000);
}
bootstrap();
