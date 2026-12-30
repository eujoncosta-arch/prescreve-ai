import { Controller, Get, Ip, Query, UseGuards } from '@nestjs/common';
import { Perfil } from '@prisma/client';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { ContaLiberadaGuard } from '../../auth/guards/conta-liberada.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AuditService } from './audit.service';
import {
  CadeiaQueryDto,
  ExportarAuditoriaQueryDto,
  FiltrosAuditoriaQueryDto,
} from './audit.dto';

/** RM-108 (G9-35): trilha de auditoria — só ADMIN e AUDITOR, e o próprio acesso fica registrado. */
@Controller('api/auditoria')
@UseGuards(JwtAuthGuard, RolesGuard, ContaLiberadaGuard)
@Roles(Perfil.ADMIN, Perfil.AUDITOR)
export class AuditController {
  constructor(private audit: AuditService) {}

  @Get()
  async listar(
    @Query() filtros: FiltrosAuditoriaQueryDto,
    @CurrentUser() user: { id: string },
    @Ip() ip: string,
  ) {
    await this.audit.registrarAuditoria({
      usuario_id: user.id,
      tipo: 'auditoria_consultada',
      acao: 'Trilha de auditoria consultada',
      dados_entrada: { ...filtros },
      ip,
    });
    return this.audit.buscarAuditoria(filtros);
  }

  @Get('verificar')
  verificar(@Query() { usuario_id }: CadeiaQueryDto) {
    return this.audit.verificarCadeia(usuario_id);
  }

  @Get('exportar')
  async exportar(
    @Query() { usuario_id, formato = 'json' }: ExportarAuditoriaQueryDto,
    @CurrentUser() user: { id: string },
    @Ip() ip: string,
  ) {
    await this.audit.registrarAuditoria({
      usuario_id: user.id,
      tipo: 'dados_exportados',
      acao: `Auditoria exportada em ${formato}`,
      dados_entrada: { usuario_id },
      ip,
    });
    return {
      formato,
      conteudo: await this.audit.exportarAuditoria(usuario_id, formato),
    };
  }
}
