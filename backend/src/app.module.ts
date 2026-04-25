import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { PrismaModule } from './infra/prisma/prisma.module';
import { IdentityModule } from './modules/identity/identity.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, IdentityModule],
  controllers: [AppController],
})
export class AppModule {}
