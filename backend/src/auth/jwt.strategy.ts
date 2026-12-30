import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Perfil, StatusCadastro } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { getRequiredSecret } from './jwt-secrets.util';

export interface JwtPayload {
  sub: string;
  email: string;
  perfil: string;
  iat?: number;
  exp?: number;
}

/** O que `@CurrentUser()` entrega — sempre lido do banco, nunca do token. */
export interface UsuarioAutenticado {
  id: string;
  email: string;
  perfil: Perfil;
  ativo: boolean;
  status_cadastro: StatusCadastro;
  senha_temporaria_ate: Date | null;
  sessoes_validas_desde: Date | null;
}

/** Quem pode EMITIR prescrição: médico (ou administrador) cujo cadastro não está pendente nem recusado. */
export function podeEmitir(
  u: Pick<UsuarioAutenticado, 'perfil' | 'status_cadastro'>,
): boolean {
  return (
    (u.perfil === 'MEDICO' || u.perfil === 'ADMIN') &&
    u.status_cadastro !== 'pendente' &&
    u.status_cadastro !== 'recusado'
  );
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getRequiredSecret(config, 'JWT_SECRET'),
      // Defesa em profundidade (auditoria de segurança final, JWT-01):
      // fixa explicitamente o algoritmo de verificação em HS256. Sem isso,
      // a biblioteca já rejeita 'alg: none' e confusão RS/HS por padrão
      // quando secretOrKey é uma string — mas fixar aqui remove qualquer
      // dependência implícita desse comportamento padrão da lib.
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<UsuarioAutenticado> {
    const user = await this.prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        perfil: true,
        ativo: true,
        status_cadastro: true,
        senha_temporaria_ate: true,
        sessoes_validas_desde: true,
      },
    });
    if (!user || !user.ativo)
      throw new UnauthorizedException('Usuário inativo ou não encontrado');
    // `iat` tem precisão de segundos: compara com o início do segundo da troca de senha.
    if (
      user.sessoes_validas_desde &&
      (payload.iat ?? 0) <
        Math.floor(user.sessoes_validas_desde.getTime() / 1000)
    )
      throw new UnauthorizedException('Sessão encerrada pela troca de senha');
    return user;
  }
}
