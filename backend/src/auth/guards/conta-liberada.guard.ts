import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import type { UsuarioAutenticado } from '../jwt.strategy';

/** Com senha temporária (definida por administrador), só /auth/* funciona até o titular criar a própria senha. */
@Injectable()
export class ContaLiberadaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: Partial<UsuarioAutenticado> }>();
    if (user?.senha_temporaria_ate) {
      throw new ForbiddenException({
        message: 'Troque a senha temporária antes de continuar.',
        codigo: 'TROCA_SENHA_OBRIGATORIA',
      });
    }
    return true;
  }
}
