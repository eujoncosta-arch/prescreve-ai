import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { MigrarHistoricoDto } from './dto/migration.dto';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { Prisma } from '@prisma/client';
import { ItemMedicamentoDto } from '../consulta/dto/consulta.dto';
import * as crypto from 'crypto';

export interface MigracaoResult {
  prescricoes_migradas: number;
  validacoes_migradas: number;
  erros: string[];
  duracao_ms: number;
}

function sha256(valor: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(valor))
    .digest('hex');
}

function mensagens(erros: ValidationError[]): string[] {
  return erros.flatMap((e) => [
    ...Object.values(e.constraints ?? {}),
    ...mensagens(e.children ?? []),
  ]);
}

@Injectable()
export class MigrationService {
  private readonly logger = new Logger(MigrationService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async migrarHistorico(
    usuarioId: string,
    dados: MigrarHistoricoDto,
  ): Promise<MigracaoResult> {
    const inicio = Date.now();
    const erros: string[] = [];
    let prescricoes_migradas = 0;
    let validacoes_migradas = 0;

    // ── Cria uma consulta de migração agrupadora ─────────────
    // Reenviar o mesmo lote reaproveita a consulta (G9-36: antes cada chamada criava outra).
    const chaveConsulta = `migracao:${usuarioId}:lote:${sha256(dados)}`;
    const consulta = await this.prisma.consulta.upsert({
      where: { idempotency_key: chaveConsulta },
      update: {},
      create: {
        usuario_id: usuarioId,
        status: 'concluida',
        idempotency_key: chaveConsulta,
        anamnese: {
          origem: 'migracao_localStorage',
          dados: (dados.consultas ?? []) as object[],
        },
      },
    });

    // ── Migrar prescrições ────────────────────────────────────
    //
    // Integridade de persistência — a migração é reexecutável (o frontend
    // pode reenviar o mesmo lote de localStorage após uma falha parcial ou
    // timeout). Correção de bug: o hash anterior incluía `ts: Date.now()`,
    // então o MESMO item de localStorage produzia um hash DIFERENTE a cada
    // chamada — nunca detectava re-migração, criando uma prescrição
    // duplicada por reenvio. O hash agora é estável (determinístico pelo
    // conteúdo) e uma `idempotency_key` (escopada por usuário + id local do
    // item, com fallback no próprio hash quando o item não tem id) é
    // checada antes de criar — reenviar o mesmo lote nunca duplica.
    for (const rx of dados.prescricoes ?? []) {
      try {
        const problemas = await this.validarMedicamentos(rx.medicamentos);
        if (problemas.length > 0) {
          erros.push(
            `Prescrição ${rx.id ?? '?'}: não migrada — ${problemas.join('; ')}`,
          );
          continue;
        }
        const hash = sha256(rx);
        const idempotencyKey = `migracao:${usuarioId}:${rx.id ?? hash}`;

        const existente = await this.prisma.prescricao.findUnique({
          where: { idempotency_key: idempotencyKey },
        });
        if (existente) {
          continue; // já migrada em uma tentativa anterior — não duplica
        }

        await this.prisma.prescricao.create({
          data: {
            consulta_id: consulta.id,
            medicamentos: rx.medicamentos as Prisma.InputJsonValue,
            orientacoes: rx.orientacoes,
            hash_integridade: hash,
            idempotency_key: idempotencyKey,
            // Dado local sem documento emitido: entra como rascunho, nunca como prescrição emitida.
            status: 'rascunho',
          },
        });
        prescricoes_migradas++;
      } catch (e) {
        erros.push(`Prescrição ${rx.id ?? '?'}: ${(e as Error).message}`);
      }
    }

    // ── Migrar validações ────────────────────────────────────
    // A identidade do validador vem da CONTA, nunca do corpo da requisição, e nada entra como "aprovado".
    const medico = dados.validacoes?.length
      ? await this.prisma.medico.findUnique({
          where: { usuario_id: usuarioId },
          select: { crm_hash: true, especialidade: true },
        })
      : null;
    for (const val of dados.validacoes ?? []) {
      try {
        if (!medico) throw new Error('a conta não tem CRM cadastrado');
        const idempotency_key = `migracao:${usuarioId}:val:${val.id ?? sha256(val)}`;
        const existente = await this.prisma.medicalValidation.findUnique({
          where: { idempotency_key },
        });
        if (existente) continue;
        await this.prisma.medicalValidation.create({
          data: {
            validador_id: usuarioId,
            crm_hash: medico.crm_hash,
            especialidade: medico.especialidade,
            veredicto: val.veredicto,
            justificativa: val.justificativa,
            status: 'pendente',
            idempotency_key,
          },
        });
        validacoes_migradas++;
      } catch (e) {
        erros.push(`Validação ${val.id ?? '?'}: ${(e as Error).message}`);
      }
    }

    const duracao_ms = Date.now() - inicio;

    await this.audit.registrarAuditoria({
      usuario_id: usuarioId,
      tipo: 'migracao',
      acao: `Migração localStorage: ${prescricoes_migradas} prescrições, ${validacoes_migradas} validações`,
      dados_saida: { prescricoes_migradas, validacoes_migradas, erros },
    });

    this.logger.log(
      `Migração concluída: ${prescricoes_migradas}rx, ${validacoes_migradas}val, ${erros.length} erros — ${duracao_ms}ms`,
    );

    return { prescricoes_migradas, validacoes_migradas, erros, duracao_ms };
  }

  /** Mesmas regras de dose de POST /api/prescricao: item inválido é recusado com o motivo, sem derrubar o lote. */
  private async validarMedicamentos(itens?: unknown[]): Promise<string[]> {
    if (!itens?.length) return ['sem medicamentos'];
    const problemas = await Promise.all(
      itens.map(async (item) =>
        item !== null && typeof item === 'object' && !Array.isArray(item)
          ? mensagens(
              await validate(
                plainToInstance(ItemMedicamentoDto, item) as object,
                { whitelist: true, forbidNonWhitelisted: true },
              ),
            )
          : ['item em formato desconhecido'],
      ),
    );
    return problemas.flat();
  }

  async verificarStatusMigracao(usuarioId: string): Promise<{
    migrado: boolean;
    prescricoes: number;
    validacoes: number;
  }> {
    const [prescricoes, validacoes] = await Promise.all([
      this.prisma.prescricao.count({
        where: { consulta: { usuario_id: usuarioId } },
      }),
      this.prisma.medicalValidation.count({
        where: { validador_id: usuarioId },
      }),
    ]);
    return {
      migrado: prescricoes > 0 || validacoes > 0,
      prescricoes,
      validacoes,
    };
  }
}
