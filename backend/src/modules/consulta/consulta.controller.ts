import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Ip,
  ForbiddenException,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ConsultaService } from './consulta.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { ContaLiberadaGuard } from '../../auth/guards/conta-liberada.guard';
import { podeEmitir, type UsuarioAutenticado } from '../../auth/jwt.strategy';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { ParseSafeIdPipe } from '../../common/pipes/parse-safe-id.pipe';
import {
  AtualizarConsultaDto,
  CancelarPrescricaoDto,
  CriarConsultaDto,
  CriarDiagnosticoDto,
  CriarPrescricaoDto,
  EmitirPrescricaoDto,
  SalvarRiscoDto,
  PaginacaoQueryDto,
} from './dto/consulta.dto';

function exigirPodeEmitir(user: UsuarioAutenticado): void {
  if (!podeEmitir(user))
    throw new ForbiddenException({
      message:
        user.status_cadastro === 'pendente'
          ? 'Seu cadastro aguarda a conferência do CRM por um administrador. Até lá, você pode salvar rascunhos, mas não emitir prescrições.'
          : 'Esta conta não pode emitir prescrições.',
      codigo: 'CADASTRO_PENDENTE',
    });
}

@Controller('api')
@UseGuards(JwtAuthGuard, ContaLiberadaGuard)
export class ConsultaController {
  constructor(private svc: ConsultaService) {}

  // ── Consulta ──────────────────────────────────────────────

  @Post('consulta')
  criarConsulta(
    @Body() dto: CriarConsultaDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.svc.criarConsulta(dto, user.id);
  }

  @Get('consultas')
  listarConsultas(
    @CurrentUser() user: { id: string },
    @Query() paginacao: PaginacaoQueryDto,
    @Ip() ip: string,
  ) {
    return this.svc.listarConsultas(
      user.id,
      paginacao.pagina ?? 1,
      paginacao.limite ?? 20,
      ip,
    );
  }

  @Get('consulta/:id')
  buscarConsulta(
    @Param('id', ParseSafeIdPipe) id: string,
    @CurrentUser() user: { id: string },
    @Ip() ip: string,
  ) {
    return this.svc.buscarConsulta(id, user.id, ip);
  }

  @Patch('consulta/:id')
  atualizarConsulta(
    @Param('id', ParseSafeIdPipe) id: string,
    @Body() dto: AtualizarConsultaDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.svc.atualizarConsulta(id, dto, user.id);
  }

  @Get('timeline')
  timeline(@CurrentUser() user: { id: string }, @Ip() ip: string) {
    return this.svc.buscarTimeline(user.id, ip);
  }

  // ── Diagnóstico ───────────────────────────────────────────

  @Post('diagnostico')
  criarDiagnostico(
    @Body() dto: CriarDiagnosticoDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.svc.criarDiagnostico(dto, user.id);
  }

  // ── Prescrição ────────────────────────────────────────────

  @Post('prescricao')
  criarPrescricao(
    @Body() dto: CriarPrescricaoDto,
    @CurrentUser() user: UsuarioAutenticado,
  ) {
    if (dto.status === 'finalizada') exigirPodeEmitir(user);
    return this.svc.criarPrescricao(dto, user.id);
  }

  @Get('prescricao/:id')
  buscarPrescricao(
    @Param('id', ParseSafeIdPipe) id: string,
    @CurrentUser() user: { id: string },
    @Ip() ip: string,
  ) {
    return this.svc.buscarPrescricao(id, user.id, ip);
  }

  @Post('prescricao/:id/emitir')
  @HttpCode(HttpStatus.OK)
  emitirPrescricao(
    @Param('id', ParseSafeIdPipe) id: string,
    @Body() dto: EmitirPrescricaoDto,
    @CurrentUser() user: UsuarioAutenticado,
  ) {
    exigirPodeEmitir(user);
    return this.svc.emitirPrescricao(id, dto, user.id);
  }

  @Post('prescricao/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelarPrescricao(
    @Param('id', ParseSafeIdPipe) id: string,
    @Body() dto: CancelarPrescricaoDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.svc.cancelarPrescricao(id, dto.motivo, user.id);
  }

  // ── Risco ─────────────────────────────────────────────────

  @Post('risco')
  @HttpCode(HttpStatus.OK)
  salvarRisco(
    @Body() body: SalvarRiscoDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.svc.salvarRiskScore(
      body.consulta_id,
      body.score,
      user.id,
      body.idempotency_key,
    );
  }

  // ── Evidências ────────────────────────────────────────────

  @Get('evidence/:cid')
  buscarEvidencias(@Param('cid', ParseSafeIdPipe) cid: string) {
    return this.svc.buscarEvidencias(cid);
  }

  @Get('rwe/:cid')
  buscarRWE(@Param('cid', ParseSafeIdPipe) cid: string) {
    return this.svc.buscarRWE(cid);
  }
}
