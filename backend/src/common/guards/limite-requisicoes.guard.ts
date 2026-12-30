import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { getRequiredSecret } from '../../auth/jwt-secrets.util';
import type { JwtPayload } from '../../auth/jwt.strategy';

/**
 * RM-108 (G9-42) — limite por USUÁRIO nas rotas autenticadas: médicos atrás do mesmo IP da clínica não dividem mais a cota.
 * O token precisa ter assinatura válida (senão bastaria variar um token falso para escapar do limite). Rotas de /auth continuam por IP; o login
 * tem ainda o limite por conta, no PostgreSQL (AuthService). O contador deste guard é por instância.
 */
@Injectable()
export class LimiteRequisicoesGuard extends ThrottlerGuard {
  @Inject(JwtService) private readonly jwt: JwtService;
  @Inject(ConfigService) private readonly config: ConfigService;

  protected async getTracker(req: Request): Promise<string> {
    const porIp = `ip:${req.ip}`;
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token || /\/auth\//.test(req.path)) return porIp;
    try {
      const { sub } = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: getRequiredSecret(this.config, 'JWT_SECRET'),
        algorithms: ['HS256'],
      });
      return `usuario:${sub}`;
    } catch {
      return porIp;
    }
  }
}
