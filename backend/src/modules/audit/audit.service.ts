import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { Auditoria, Prisma, TipoAuditoria } from '@prisma/client';
import {
  hmacIdentifier,
  validarChaveHmacConfigurada,
} from '../../common/crypto/identifier-hash.util';
import { autenticar } from '../../common/crypto/dados-cifrados.util';
import { canonicalizar } from '../../common/crypto/json-canonico.util';

export interface AuditoriaInput {
  usuario_id?: string;
  crm_hash?: string;
  tipo: TipoAuditoria;
  acao: string;
  recurso?: string;
  dados_entrada?: Record<string, unknown>;
  dados_saida?: Record<string, unknown>;
  ip?: string;
  guideline_ref?: string;
  evidencia_ref?: string;
}

export interface VerificacaoCadeia {
  cadeia: string;
  integra: boolean;
  verificados: number;
  /** Registros anteriores à versão 2 do hash: não há como verificá-los. */
  nao_verificaveis: number;
  falha: { id: string; cadeia_seq: number | null; motivo: string } | null;
}

export interface FiltrosAuditoria {
  usuario_id?: string;
  tipo?: TipoAuditoria;
  recurso?: string;
  de?: Date;
  ate?: Date;
  pagina?: number;
  limite?: number;
}

const HASH_VERSAO = 2;
const CADEIA_SISTEMA = 'sistema';

/** Campos cobertos pelo hash: alterar qualquer um deles no banco invalida o registro. */
type RegistroAssinado = Pick<
  Auditoria,
  | 'cadeia'
  | 'cadeia_seq'
  | 'hash_anterior'
  | 'usuario_id'
  | 'crm_hash'
  | 'tipo'
  | 'acao'
  | 'recurso'
  | 'ip_hash'
  | 'guideline_ref'
  | 'evidencia_ref'
  | 'timestamp'
> & { dados_entrada: unknown; dados_saida: unknown };

@Injectable()
export class AuditService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    // Correção SECRET-01 (auditoria de segurança final): IDENTIFIER_HMAC_KEY
    // antes só era lida lazily — a aplicação subia em produção sem ela.
    validarChaveHmacConfigurada(this.config);
  }

  private hashDoRegistro(r: RegistroAssinado): string {
    return autenticar(
      this.config,
      'auditoria',
      canonicalizar({
        v: HASH_VERSAO,
        cadeia: r.cadeia,
        cadeia_seq: r.cadeia_seq,
        hash_anterior: r.hash_anterior,
        usuario_id: r.usuario_id,
        crm_hash: r.crm_hash,
        tipo: r.tipo,
        acao: r.acao,
        recurso: r.recurso,
        dados_entrada: r.dados_entrada,
        dados_saida: r.dados_saida,
        ip_hash: r.ip_hash,
        guideline_ref: r.guideline_ref,
        evidencia_ref: r.evidencia_ref,
        timestamp: r.timestamp.toISOString(),
      }),
    );
  }

  /**
   * RM41-017/RM-49: `tx` faz o registro participar da MESMA transação da escrita clínica que ele documenta.
   *
   * RM-108 (G9-34): cada registro é um HMAC que inclui o hash do anterior na mesma cadeia (uma cadeia por usuário). O instante assinado é o gravado,
   * portanto o hash pode ser recalculado: alterar, inserir ou remover um registro do meio é detectável por `verificarCadeia`. Limite conhecido:
   * apagar os ÚLTIMOS registros de uma cadeia só é percebido comparando com uma cópia externa (exportação periódica).
   *
   * O advisory lock dura até o fim da transação: chame isto como ÚLTIMA escrita dela.
   */
  async registrarAuditoria(
    input: AuditoriaInput,
    tx?: Prisma.TransactionClient,
  ): Promise<Auditoria> {
    if (!tx) {
      return this.prisma.$transaction((nova) =>
        this.registrarAuditoria(input, nova),
      );
    }
    const cadeia = input.usuario_id ?? CADEIA_SISTEMA;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`auditoria:${cadeia}`}, 0))`;
    const anterior = await tx.auditoria.findFirst({
      where: { cadeia },
      orderBy: { cadeia_seq: 'desc' },
      select: { cadeia_seq: true, hash_integridade: true },
    });
    const registro = {
      usuario_id: input.usuario_id ?? null,
      crm_hash: input.crm_hash ?? null,
      tipo: input.tipo,
      acao: input.acao,
      recurso: input.recurso ?? null,
      // Mesmo round-trip JSON que o banco aplica, para o hash ser reproduzível.
      dados_entrada: jsonPlano(input.dados_entrada),
      dados_saida: jsonPlano(input.dados_saida),
      ip_hash: input.ip ? hmacIdentifier(this.config, 'ip', input.ip) : null,
      guideline_ref: input.guideline_ref ?? null,
      evidencia_ref: input.evidencia_ref ?? null,
      timestamp: new Date(),
      cadeia,
      cadeia_seq: (anterior?.cadeia_seq ?? 0) + 1,
      hash_anterior: anterior?.hash_integridade ?? null,
    };
    return tx.auditoria.create({
      data: {
        ...registro,
        dados_entrada: registro.dados_entrada ?? undefined,
        dados_saida: registro.dados_saida ?? undefined,
        hash_versao: HASH_VERSAO,
        hash_integridade: this.hashDoRegistro(registro),
      },
    });
  }

  /** Recalcula a cadeia inteira de um usuário (ou a de eventos sem usuário). */
  async verificarCadeia(usuarioId?: string): Promise<VerificacaoCadeia> {
    const cadeia = usuarioId ?? CADEIA_SISTEMA;
    const nao_verificaveis = await this.prisma.auditoria.count({
      where: { usuario_id: usuarioId ?? null, cadeia: null },
    });
    let seq = 0;
    let hashAnterior: string | null = null;
    for (;;) {
      const lote: Auditoria[] = await this.prisma.auditoria.findMany({
        where: { cadeia, cadeia_seq: { gt: seq } },
        orderBy: { cadeia_seq: 'asc' },
        take: 500,
      });
      for (const r of lote) {
        const motivo =
          r.cadeia_seq !== seq + 1
            ? 'há registro removido antes deste'
            : r.hash_anterior !== hashAnterior
              ? 'encadeamento com o registro anterior não confere'
              : r.hash_integridade !== this.hashDoRegistro(r)
                ? 'conteúdo alterado depois de gravado'
                : null;
        if (motivo) {
          return {
            cadeia,
            integra: false,
            verificados: seq,
            nao_verificaveis,
            falha: { id: r.id, cadeia_seq: r.cadeia_seq, motivo },
          };
        }
        seq += 1;
        hashAnterior = r.hash_integridade;
      }
      if (lote.length < 500) break;
    }
    return {
      cadeia,
      integra: true,
      verificados: seq,
      nao_verificaveis,
      falha: null,
    };
  }

  async buscarAuditoria(filtros: FiltrosAuditoria) {
    const { pagina = 1, limite = 50, usuario_id, tipo, recurso } = filtros;
    const where: Prisma.AuditoriaWhereInput = {
      usuario_id,
      tipo,
      recurso,
      timestamp: { gte: filtros.de, lte: filtros.ate },
    };
    const [total, registros] = await Promise.all([
      this.prisma.auditoria.count({ where }),
      this.prisma.auditoria.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip: (pagina - 1) * limite,
        take: limite,
        select: {
          id: true,
          usuario_id: true,
          tipo: true,
          acao: true,
          recurso: true,
          dados_entrada: true,
          dados_saida: true,
          ip_hash: true,
          hash_integridade: true,
          hash_versao: true,
          cadeia_seq: true,
          timestamp: true,
        },
      }),
    ]);
    return { total, pagina, limite, registros };
  }

  async exportarAuditoria(
    usuario_id: string,
    formato: 'json' | 'csv' = 'json',
  ): Promise<string> {
    const registros = await this.prisma.auditoria.findMany({
      where: { usuario_id },
      orderBy: { timestamp: 'desc' },
      take: 10000,
    });
    if (formato === 'json') return JSON.stringify(registros, null, 2);

    const colunas = [
      'id',
      'cadeia_seq',
      'tipo',
      'acao',
      'recurso',
      'hash_integridade',
    ] as const;
    return [
      [...colunas, 'timestamp'].join(','),
      ...registros.map((r) =>
        [...colunas.map((c) => r[c]), r.timestamp.toISOString()]
          .map(celulaCsv)
          .join(','),
      ),
    ].join('\n');
  }
}

function jsonPlano(
  v: Record<string, unknown> | undefined,
): Prisma.InputJsonObject | null {
  return v ? (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject) : null;
}

/** Aspas sempre; prefixo ' neutraliza células que uma planilha interpretaria como fórmula. */
function celulaCsv(valor: string | number | null): string {
  const texto = String(valor ?? '');
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}
