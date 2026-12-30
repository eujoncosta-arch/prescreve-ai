import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import {
  LoginDto,
  RefreshDto,
  RegisterDto,
  AvaliarCadastroDto,
  CriarUsuarioPrivilegiadoDto,
  ListarCadastrosQueryDto,
  RedefinirSenhaDto,
  TrocarSenhaDto,
} from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { ContaLiberadaGuard } from './guards/conta-liberada.guard';
import { ParseSafeIdPipe } from '../common/pipes/parse-safe-id.pipe';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { Perfil } from '@prisma/client';
import type { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  /**
   * Cadastro público — SEMPRE cria perfil MEDICO. `RegisterDto` não possui
   * campo `perfil`; com `forbidNonWhitelisted: true` (main.ts), enviar
   * `perfil` no corpo da requisição é REJEITADO com 400 antes de chegar aqui.
   */
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  /**
   * Fluxo administrativo seguro para criação de usuários com perfil
   * privilegiado (ADMIN, AUDITOR, HOSPITAL, LABORATORIO ou MEDICO).
   * Acessível SOMENTE por um usuário já autenticado com perfil ADMIN —
   * nunca pelo cadastro público. O primeiro ADMIN do sistema deve ser
   * provisionado fora da API pública (seed/console administrativo do banco).
   */
  @Post('admin/usuarios')
  @UseGuards(JwtAuthGuard, RolesGuard, ContaLiberadaGuard)
  @Roles(Perfil.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  criarUsuarioPrivilegiado(
    @Body() dto: CriarUsuarioPrivilegiadoDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.auth.criarUsuarioPrivilegiado(dto, user.id);
  }

  /** Cadastros por situação (padrão: os que aguardam conferência do CRM). */
  @Get('admin/usuarios')
  @UseGuards(JwtAuthGuard, RolesGuard, ContaLiberadaGuard)
  @Roles(Perfil.ADMIN)
  listarCadastros(@Query() q: ListarCadastrosQueryDto) {
    return this.auth.listarCadastros(
      q.status ?? 'pendente',
      q.pagina,
      q.limite,
    );
  }

  @Post('admin/usuarios/:id/avaliar')
  @UseGuards(JwtAuthGuard, RolesGuard, ContaLiberadaGuard)
  @Roles(Perfil.ADMIN)
  @HttpCode(HttpStatus.OK)
  avaliarCadastro(
    @Param('id', ParseSafeIdPipe) id: string,
    @Body() dto: AvaliarCadastroDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.auth.avaliarCadastro(id, dto.decisao, dto.motivo, user.id);
  }

  @Post('admin/usuarios/:id/redefinir-senha')
  @UseGuards(JwtAuthGuard, RolesGuard, ContaLiberadaGuard)
  @Roles(Perfil.ADMIN)
  @HttpCode(HttpStatus.OK)
  redefinirSenha(
    @Param('id', ParseSafeIdPipe) id: string,
    @Body() dto: RedefinirSenhaDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.auth.redefinirSenha(
      id,
      dto.desativar_mfa ?? false,
      dto.motivo,
      user.id,
    );
  }

  @Post('trocar-senha')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  trocarSenha(
    @Body() dto: TrocarSenhaDto,
    @CurrentUser() user: { id: string },
    @Req() req: Request,
  ) {
    return this.auth.trocarSenha(
      user.id,
      dto.senha_atual,
      dto.nova_senha,
      req.ip,
    );
  }

  // Rate limit próprio (mais restritivo que os 60/min globais) — mitiga
  // força bruta de senha e/ou código MFA diretamente no endpoint de login.
  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto, @Req() req: Request) {
    const ip = req.ip ?? req.headers['x-forwarded-for']?.toString();
    return this.auth.login(dto, ip);
  }

  // Rate limit próprio — refresh token é um alvo de força bruta/replay tão
  // sensível quanto login (compromete a sessão inteira em caso de sucesso).
  @Post('refresh')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshDto, @Req() req: Request) {
    const ip = req.ip ?? req.headers['x-forwarded-for']?.toString();
    return this.auth.refresh(dto.refresh_token, ip);
  }

  /**
   * RM-107.1.1-E2.8.1 — identidade da sessão CONFIRMADA PELO SERVIDOR (somente leitura, aditivo).
   * O frontend usa o `id` devolvido (não o `sub` decodificado no navegador) como proprietário das pendências locais. `JwtAuthGuard`/`JwtStrategy`
   * já validam a assinatura, a expiração e que o usuário existe e está ativo; devolve dados só do próprio usuário autenticado
   * (RM-108: + situação do cadastro, MFA e dados profissionais; `id`/`email`/`perfil` inalterados).
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: { id: string }) {
    return this.auth.me(user.id);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  logout(@CurrentUser() user: { id: string }) {
    return this.auth.logout(user.id);
  }
}
