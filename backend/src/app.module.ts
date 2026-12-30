import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { LimiteRequisicoesGuard } from './common/guards/limite-requisicoes.guard';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CacheModule } from './modules/cache/cache.module';
import { AuditModule } from './modules/audit/audit.module';
import { ConsultaModule } from './modules/consulta/consulta.module';
import { MigrationModule } from './modules/migration/migration.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    PrismaModule,
    CacheModule,
    AuditModule,
    AuthModule,
    ConsultaModule,
    MigrationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // ThrottlerModule estava configurado mas o guard nunca era aplicado —
    // rate limiting era inteiramente inerte. Registrado globalmente (60
    // req/min por padrão); endpoints sensíveis (login, MFA) sobrescrevem
    // com limites mais restritivos via @Throttle().
    { provide: APP_GUARD, useClass: LimiteRequisicoesGuard },
  ],
})
export class AppModule {}
