import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Consulta, Prescricao, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService, TTL } from '../cache/cache.service';
import { AuditService, AuditoriaInput } from '../audit/audit.service';
import {
  AlertaJustificadoDto,
  AtualizarConsultaDto,
  CriarConsultaDto,
  CriarDiagnosticoDto,
  CriarPrescricaoDto,
  DocumentoEmitidoDto,
  EmitirPrescricaoDto,
  RiskScorePayloadDto,
} from './dto/consulta.dto';
import { hmacIdentifier } from '../../common/crypto/identifier-hash.util';
import {
  autenticar,
  cifrarDado,
  decifrarDado,
} from '../../common/crypto/dados-cifrados.util';
import { canonicalizar } from '../../common/crypto/json-canonico.util';
import {
  fingerprintPrescricao,
  fingerprintDeRegistroPersistido,
} from './prescricao-fingerprint.util';

const logger = new Logger('ConsultaService');

/** Prefixo dos hashes verificáveis (RM-108). Sem ele, o registro é anterior e não há como conferi-lo. */
const HASH_PRESCRICAO_V2 = 'v2:';

function objetoPlano<T>(valor: T): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(valor)) as Prisma.InputJsonValue;
}

function ehViolacaoDeUnicidade(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
  );
}

/** G9-43: dado demográfico ausente ou implausível fica nulo — nunca vira "0 anos" ou "M". */
function dadosDemograficos(anamnese: Record<string, unknown> | undefined) {
  const { idade, sexo, comorbidades } = anamnese ?? {};
  return {
    ...(typeof idade === 'number' &&
      Number.isInteger(idade) &&
      idade >= 0 &&
      idade <= 130 && { idade }),
    ...((sexo === 'M' || sexo === 'F') && { sexo }),
    ...(Array.isArray(comorbidades) && {
      comorbidades: comorbidades.filter(
        (c): c is string => typeof c === 'string',
      ),
    }),
  };
}

function toJson(
  value: Record<string, unknown> | undefined,
): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

// ============================================================
// RM-43 — Detalhe completo de consulta (recuperação de prescrição real)
//
// `buscarConsulta` já existia, já exige autenticação (JwtAuthGuard no
// controller) e já filtra por `usuario_id` (nunca vaza consulta de
// terceiro — ver ownership-authorization.e2e-spec.ts). O objeto Prisma
// bruto retornado antes desta RM incluía campos puramente internos
// (`usuario_id` redundante ao contexto de auth, `idempotency_key` e
// `hash_integridade` — mecanismo de integridade/dedup do servidor, sem
// valor para o cliente) — a resposta abaixo expõe explicitamente só os
// campos que o frontend precisa para reconstruir o histórico clínico
// real (incluindo `Prescricao.medicamentos`, a fonte de verdade da
// prescrição — nunca reconstituída a partir de outro lugar).
// ============================================================

interface DiagnosticoDetalheResponse {
  id: string;
  cid: string;
  descricao: string;
  confianca: number;
  selecionado: boolean;
  criado_em: Date;
}

interface PrescricaoDetalheResponse {
  id: string;
  status: string;
  /** Array real de `ItemMedicamentoDto` (molecula/dose estruturada/duração/observações) — nunca fabricado. */
  medicamentos: Prisma.JsonValue;
  orientacoes: string | null;
  validade_dias: number;
  diagnostico_id: string | null;
  criado_em: Date;
  versao: number;
  /** Cópia fiel do impresso. Nulo em rascunho e em registros anteriores à RM-108. */
  documento: DocumentoEmitidoDto | null;
  alertas_justificados: Prisma.JsonValue;
  emitida_em: Date | null;
  cancelada_em: Date | null;
  cancelamento_motivo: string | null;
  substitui_id: string | null;
  substituida_por_id: string | null;
  integridade: 'valida' | 'invalida' | 'nao_verificavel';
}

type PrescricaoPersistida = Prescricao & {
  substituida_por?: { id: string } | null;
};

// RM-53 (RM41-023): o risco clínico calculado no frontend nunca era
// persistido nem recuperável — `salvarRiskScore` existia e já era testado
// isoladamente, mas (a) nada no fluxo real da consulta o invocava e (b)
// `buscarConsulta`/`mapConsultaDetalhe` nem sequer incluíam a relação
// `risco_scores`, então mesmo se o frontend passasse a chamar o endpoint,
// o dado nunca voltaria na recuperação do detalhe. Ambos os lados
// corrigidos juntos — persistir sem poder recuperar não fecha o risco.
interface RiscoScoreDetalheResponse {
  id: string;
  risco_global: string;
  score_global: number;
  alerta_vermelho: boolean;
  risco_cardiovascular: Prisma.JsonValue;
  risco_renal: Prisma.JsonValue;
  risco_hemorragico: Prisma.JsonValue;
  risco_farmacologico: Prisma.JsonValue;
  risco_interacao: Prisma.JsonValue;
  risco_terapeutico: Prisma.JsonValue;
  recomendacoes: string[];
  justificativa_global: string | null;
  calculado_em: Date | null;
  criado_em: Date;
}

export interface ConsultaDetalheResponse {
  id: string;
  status: string;
  paciente_nome: string | null;
  anamnese: Prisma.JsonValue;
  criado_em: Date;
  atualizado_em: Date;
  diagnosticos: DiagnosticoDetalheResponse[];
  prescricoes: PrescricaoDetalheResponse[];
  risco_scores: RiscoScoreDetalheResponse[];
}

type ConsultaComRelacoes = {
  id: string;
  status: string;
  anamnese?: Prisma.JsonValue;
  criado_em?: Date;
  atualizado_em?: Date;
  diagnosticos?: {
    id: string;
    cid: string;
    descricao: string;
    confianca: number;
    selecionado: boolean;
    criado_em: Date;
  }[];
  prescricoes?: PrescricaoPersistida[];
  risco_scores?: {
    id: string;
    risco_global: string;
    score_global: number;
    alerta_vermelho: boolean;
    risco_cardiovascular: Prisma.JsonValue;
    risco_renal: Prisma.JsonValue;
    risco_hemorragico: Prisma.JsonValue;
    risco_farmacologico: Prisma.JsonValue;
    risco_interacao: Prisma.JsonValue;
    risco_terapeutico: Prisma.JsonValue;
    recomendacoes: string[];
    justificativa_global?: string | null;
    calculado_em?: Date | null;
    criado_em: Date;
  }[];
};

function mapConsultaDetalhe(
  consulta: ConsultaComRelacoes,
  paciente_nome: string | null,
  prescricoes: PrescricaoDetalheResponse[],
): ConsultaDetalheResponse {
  return {
    id: consulta.id,
    status: consulta.status,
    paciente_nome,
    anamnese: consulta.anamnese ?? null,
    criado_em: consulta.criado_em as Date,
    atualizado_em: consulta.atualizado_em as Date,
    diagnosticos: (consulta.diagnosticos ?? []).map((d) => ({
      id: d.id,
      cid: d.cid,
      descricao: d.descricao,
      confianca: d.confianca,
      selecionado: d.selecionado,
      criado_em: d.criado_em,
    })),
    prescricoes,
    risco_scores: (consulta.risco_scores ?? []).map((r) => ({
      id: r.id,
      risco_global: r.risco_global,
      score_global: r.score_global,
      alerta_vermelho: r.alerta_vermelho,
      risco_cardiovascular: r.risco_cardiovascular,
      risco_renal: r.risco_renal,
      risco_hemorragico: r.risco_hemorragico,
      risco_farmacologico: r.risco_farmacologico,
      risco_interacao: r.risco_interacao,
      risco_terapeutico: r.risco_terapeutico,
      recomendacoes: r.recomendacoes,
      justificativa_global: r.justificativa_global ?? null,
      calculado_em: r.calculado_em ?? null,
      criado_em: r.criado_em,
    })),
  };
}

@Injectable()
export class ConsultaService {
  constructor(
    private prisma: PrismaService,
    private cache: CacheService,
    private audit: AuditService,
    private config: ConfigService,
  ) {}

  // ── DADOS CIFRADOS E INTEGRIDADE (RM-108) ─────────────────

  private cifrarNome(nome: string, usuarioId: string): string {
    return cifrarDado(this.config, `consulta:${usuarioId}`, nome.trim());
  }

  /** Um nome ilegível (chave trocada, registro adulterado) não pode derrubar o histórico: vira nulo e fica no log do servidor. */
  private lerNome(
    c: Pick<Consulta, 'id' | 'usuario_id' | 'paciente_nome_cifrado'>,
  ): string | null {
    if (!c.paciente_nome_cifrado) return null;
    try {
      return decifrarDado(
        this.config,
        `consulta:${c.usuario_id}`,
        c.paciente_nome_cifrado,
      );
    } catch {
      logger.error(`Nome do paciente ilegível na consulta ${c.id}`);
      return null;
    }
  }

  private respostaConsulta<
    T extends Pick<Consulta, 'id' | 'usuario_id' | 'paciente_nome_cifrado'>,
  >(consulta: T) {
    const { paciente_nome_cifrado: _cifrado, ...resto } = consulta;
    return { ...resto, paciente_nome: this.lerNome(consulta) };
  }

  /** HMAC do conteúdo persistido (sem status/cancelamento, que mudam e ficam na auditoria encadeada). */
  private hashPrescricao(
    p: {
      consulta_id: string;
      diagnostico_id?: string | null;
      medicamentos: unknown;
      orientacoes?: string | null;
      validade_dias: number;
      documento_hash?: string | null;
      alertas_justificados?: unknown;
      substitui_id?: string | null;
      emitida_em?: Date | null;
    },
    usuarioId: string,
  ): string {
    return (
      HASH_PRESCRICAO_V2 +
      autenticar(
        this.config,
        'prescricao',
        canonicalizar({
          usuario_id: usuarioId,
          consulta_id: p.consulta_id,
          diagnostico_id: p.diagnostico_id ?? null,
          medicamentos: p.medicamentos,
          orientacoes: p.orientacoes ?? null,
          validade_dias: p.validade_dias,
          documento_hash: p.documento_hash ?? null,
          alertas_justificados: p.alertas_justificados ?? null,
          substitui_id: p.substitui_id ?? null,
          emitida_em: p.emitida_em?.toISOString() ?? null,
        }),
      )
    );
  }

  private hashDocumento(documento: unknown): string {
    return autenticar(this.config, 'documento', canonicalizar(documento));
  }

  private mapPrescricao(
    p: PrescricaoPersistida,
    usuarioId: string,
  ): PrescricaoDetalheResponse {
    let documento: DocumentoEmitidoDto | null = null;
    let integridade: PrescricaoDetalheResponse['integridade'] =
      'nao_verificavel';
    if (p.hash_integridade?.startsWith(HASH_PRESCRICAO_V2)) {
      integridade =
        this.hashPrescricao(p, usuarioId) === p.hash_integridade
          ? 'valida'
          : 'invalida';
    }
    if (p.documento_cifrado) {
      try {
        documento = JSON.parse(
          decifrarDado(
            this.config,
            `prescricao:${p.consulta_id}`,
            p.documento_cifrado,
          ),
        ) as DocumentoEmitidoDto;
        if (this.hashDocumento(documento) !== p.documento_hash)
          integridade = 'invalida';
      } catch {
        logger.error(`Documento ilegível na prescrição ${p.id}`);
        integridade = 'invalida';
      }
    }
    return {
      id: p.id,
      status: p.status,
      medicamentos: p.medicamentos,
      orientacoes: p.orientacoes,
      validade_dias: p.validade_dias,
      diagnostico_id: p.diagnostico_id,
      criado_em: p.criado_em,
      versao: p.versao,
      documento,
      alertas_justificados: p.alertas_justificados ?? [],
      emitida_em: p.emitida_em ?? null,
      cancelada_em: p.cancelada_em ?? null,
      cancelamento_motivo: p.cancelamento_motivo ?? null,
      substitui_id: p.substitui_id ?? null,
      substituida_por_id: p.substituida_por?.id ?? null,
      integridade,
    };
  }

  /** Resposta das rotas de escrita: registro como antes (sem os campos cifrados) + campos da RM-108. */
  private respostaPrescricao(p: PrescricaoPersistida, usuarioId: string) {
    const {
      documento_cifrado: _cifrado,
      documento_hash: _hash,
      substituida_por: _rel,
      ...resto
    } = p;
    return { ...resto, ...this.mapPrescricao(p, usuarioId) };
  }

  // ── CONSULTA ──────────────────────────────────────────────

  /**
   * Integridade de persistência — idempotência: se `idempotency_key` já
   * existir para este usuário/escopo, retorna o registro já criado em vez
   * de criar um duplicado. Cobre retry de rede, timeout, duplo clique e
   * reenvio pela fila de sincronização do frontend. `existente` pertencer a
   * outro dono é tratado como erro (chave nunca deveria colidir entre
   * usuários — UUID gerado no cliente — mas nunca se confia nisso).
   */
  private async buscarPorIdempotencyKey<
    T extends { usuario_id?: string; consulta_id?: string },
  >(
    finder: (key: string) => Promise<T | null>,
    idempotencyKey: string | undefined,
    ownerCheck: (registro: T) => boolean,
  ): Promise<T | null> {
    if (!idempotencyKey) return null;
    const existente = await finder(idempotencyKey);
    if (!existente) return null;
    if (!ownerCheck(existente)) {
      throw new ForbiddenException(
        'Chave de idempotência já utilizada em outro escopo',
      );
    }
    return existente;
  }

  /**
   * Correção de bug real (auditoria de segurança final, PERSIST-01): o
   * fluxo de idempotência era "findUnique → se nulo, create", sem
   * proteção contra corrida — duas requisições genuinamente concorrentes
   * com a MESMA idempotency_key (retry automático, duplo clique) podiam
   * ambas passar pelo `findUnique` antes de qualquer `create` comitar; a
   * perdedora da corrida colidia com a constraint `@unique` do banco
   * (Prisma P2002) e recebia um 500 não tratado em vez do MESMO registro
   * já criado pela vencedora — quebrando exatamente a garantia de
   * "retry-safe" que a idempotency_key existe para prover. Agora, ao
   * detectar P2002 no `create`, busca e retorna o registro que a outra
   * requisição concorrente acabou de criar.
   */
  private async criarComIdempotenciaSobColisao<T>(
    criar: () => Promise<T>,
    buscarExistente: () => Promise<T | null>,
  ): Promise<T> {
    try {
      return await criar();
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const existente = await buscarExistente();
        if (existente) return existente;
      }
      throw e;
    }
  }

  /**
   * RM41-016/RM41-017/RM-49: fecha os dois achados críticos de auditoria
   * do RM-41 numa única primitiva reutilizável.
   *
   * (016) toda escrita clínica passada aqui SEMPRE grava um registro de
   * auditoria — não é mais possível persistir uma consulta/diagnóstico/
   * prescrição/risk score sem trilha, como acontecia antes em
   * `salvarRiskScore` (nenhuma chamada a `registrarAuditoria` existia).
   *
   * (017) a escrita clínica e a escrita de auditoria acontecem dentro do
   * MESMO `prisma.$transaction(async (tx) => ...)` — uma commita com a
   * outra, ou nenhuma das duas persiste. Isso resolve o gap real: antes,
   * uma falha do processo (crash, timeout de conexão) entre o `create` da
   * consulta e a chamada separada a `registrarAuditoria` deixava a
   * consulta permanentemente sem trilha de auditoria, sem qualquer sinal.
   *
   * Nota sobre o retry de idempotência: se `criar` colidir com a unique
   * constraint (P2002) — outra requisição concorrente com a MESMA
   * `idempotency_key` venceu a corrida — a transação inteira é abortada
   * (nada fica parcialmente persistido) e o registro do vencedor é
   * buscado FORA da transação (ele já está garantidamente commitado: em
   * Postgres, um conflito de unique constraint só é observável depois que
   * a transação concorrente que o causou termina). Não se tenta reutilizar
   * `tx` após um erro de constraint — Postgres aborta a transação inteira
   * no primeiro erro; qualquer comando adicional na mesma tx falharia com
   * "current transaction is aborted".
   */
  private async escreverComAuditoriaAtomica<T>(
    criar: (tx: Prisma.TransactionClient) => Promise<T>,
    montarAuditoria: (registro: T) => AuditoriaInput,
    buscarExistenteAposColisao: () => Promise<T | null>,
    /** RM-107.1.1-E2.5: validação do registro que venceu a corrida (ex.: fingerprint do conteúdo). Lança para recusar a repetição. */
    validarExistenteAposColisao?: (existente: T) => void,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const registro = await criar(tx);
        await this.audit.registrarAuditoria(montarAuditoria(registro), tx);
        return registro;
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const existente = await buscarExistenteAposColisao();
        if (existente) {
          validarExistenteAposColisao?.(existente);
          return existente;
        }
      }
      throw e;
    }
  }

  /**
   * RM-107.1.1-E2.5 — mesma `idempotency_key` com CONTEÚDO DIFERENTE é conflito explícito (409), nunca "sucesso" com o registro antigo.
   * Registro com fingerprint gravado ⇒ compara com ele; registro legado (coluna NULL) ⇒ deriva do conteúdo persistido; sem conteúdo comparável ⇒
   * comportamento anterior (devolve o existente). A mensagem NÃO ecoa o conteúdo.
   */
  private exigirMesmoConteudoDaPrescricao(
    existente: {
      consulta_id?: string;
      diagnostico_id?: string | null;
      medicamentos?: unknown;
      orientacoes?: string | null;
      validade_dias?: number | null;
      idempotency_fingerprint?: string | null;
    },
    fingerprintDaRequisicao: string,
  ): void {
    const original =
      existente.idempotency_fingerprint ??
      fingerprintDeRegistroPersistido(existente);
    if (original !== null && original !== fingerprintDaRequisicao) {
      throw new ConflictException(
        'Chave de idempotência já utilizada com conteúdo diferente: use uma nova chave para uma prescrição diferente.',
      );
    }
  }

  async criarConsulta(dto: CriarConsultaDto, usuarioId: string) {
    const existente = await this.buscarPorIdempotencyKey(
      (key) =>
        this.prisma.consulta.findUnique({ where: { idempotency_key: key } }),
      dto.idempotency_key,
      (c) => c.usuario_id === usuarioId,
    );
    if (existente) return this.respostaConsulta(existente);

    let pacienteId: string | undefined;

    // Pseudonimização de CPF — CRÍTICO: o hash nunca é calculado pelo
    // cliente (um segredo HMAC não pode viver em código de navegador). O
    // CPF chega aqui em texto puro, só em memória, e é imediatamente
    // transformado em HMAC-SHA256 server-side. `dto.paciente_cpf` NUNCA é
    // persistido nem passado a `registrarAuditoria`/logger — só a variável
    // local `hashIdentidade` (irreversível sem a chave do servidor) toca o
    // banco.
    if (dto.paciente_cpf) {
      const hashIdentidade = hmacIdentifier(
        this.config,
        'cpf',
        dto.paciente_cpf,
      );
      const demograficos = dadosDemograficos(dto.anamnese);
      const paciente = await this.prisma.paciente.upsert({
        where: { hash_identidade: hashIdentidade },
        create: {
          hash_identidade: hashIdentidade,
          ...demograficos,
        },
        // Informado de novo ⇒ atualiza; ausente ⇒ preserva o que já existe.
        update: demograficos,
      });
      pacienteId = paciente.id;
    }

    const consulta = await this.escreverComAuditoriaAtomica(
      (tx) =>
        tx.consulta.create({
          data: {
            usuario_id: usuarioId,
            paciente_id: pacienteId,
            anamnese: dto.anamnese as object,
            paciente_nome_cifrado: dto.paciente_nome
              ? this.cifrarNome(dto.paciente_nome, usuarioId)
              : undefined,
            idempotency_key: dto.idempotency_key,
          },
        }),
      (consulta) => ({
        usuario_id: usuarioId,
        tipo: 'consulta_criada',
        acao: `Consulta ${consulta.id} criada`,
        recurso: `consulta:${consulta.id}`,
      }),
      () =>
        dto.idempotency_key
          ? this.prisma.consulta.findUnique({
              where: { idempotency_key: dto.idempotency_key },
            })
          : Promise.resolve(null),
    );
    return this.respostaConsulta(consulta);
  }

  async atualizarConsulta(
    id: string,
    dto: AtualizarConsultaDto,
    usuarioId: string,
  ) {
    if (dto.paciente_nome === undefined && dto.status === undefined)
      throw new BadRequestException('Nada para atualizar');
    const atualizada = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.consulta.updateMany({
        where: { id, usuario_id: usuarioId, deletado_em: null },
        data: {
          status: dto.status,
          paciente_nome_cifrado: dto.paciente_nome
            ? this.cifrarNome(dto.paciente_nome, usuarioId)
            : undefined,
        },
      });
      if (count !== 1) throw new NotFoundException('Consulta não encontrada');
      await this.audit.registrarAuditoria(
        {
          usuario_id: usuarioId,
          tipo: 'consulta_atualizada',
          acao: `Consulta ${id} atualizada`,
          recurso: `consulta:${id}`,
          // O nome em si nunca vai para a auditoria — só o fato de ter mudado.
          dados_entrada: {
            campos: Object.keys(dto).filter(
              (k) => dto[k as keyof AtualizarConsultaDto] !== undefined,
            ),
            ...(dto.status && { status: dto.status }),
          },
        },
        tx,
      );
      return tx.consulta.findUniqueOrThrow({ where: { id } });
    });
    return this.respostaConsulta(atualizada);
  }

  async listarConsultas(
    usuarioId: string,
    pagina = 1,
    limite = 20,
    ip?: string,
  ) {
    const skip = (pagina - 1) * limite;
    const [total, consultas] = await Promise.all([
      this.prisma.consulta.count({
        where: { usuario_id: usuarioId, deletado_em: null },
      }),
      this.prisma.consulta.findMany({
        where: { usuario_id: usuarioId, deletado_em: null },
        orderBy: { criado_em: 'desc' },
        skip,
        take: limite,
        include: {
          diagnosticos: { where: { selecionado: true }, take: 1 },
          prescricoes: {
            take: 1,
            orderBy: { criado_em: 'desc' },
            select: { id: true, status: true },
          },
        },
      }),
    ]);
    // G9-35: um vazamento por conta comprometida precisa deixar rastro do que foi visto.
    if (consultas.length > 0) {
      await this.audit.registrarAuditoria({
        usuario_id: usuarioId,
        tipo: 'historico_visualizado',
        acao: `Histórico listado (página ${pagina})`,
        dados_saida: { consultas: consultas.map((c) => c.id) },
        ip,
      });
    }
    return {
      total,
      pagina,
      limite,
      consultas: consultas.map((c) => this.respostaConsulta(c)),
    };
  }

  async buscarConsulta(
    id: string,
    usuarioId: string,
    ip?: string,
  ): Promise<ConsultaDetalheResponse> {
    const consulta = await this.prisma.consulta.findFirst({
      where: { id, usuario_id: usuarioId, deletado_em: null },
      include: {
        diagnosticos: true,
        prescricoes: {
          orderBy: { criado_em: 'asc' },
          include: { substituida_por: { select: { id: true } } },
        },
        risco_scores: true,
      },
    });
    if (!consulta) throw new NotFoundException('Consulta não encontrada');
    await this.audit.registrarAuditoria({
      usuario_id: usuarioId,
      tipo: 'consulta_visualizada',
      acao: `Consulta ${id} aberta`,
      recurso: `consulta:${id}`,
      ip,
    });
    return mapConsultaDetalhe(
      consulta,
      this.lerNome(consulta),
      (consulta.prescricoes ?? []).map((p) => this.mapPrescricao(p, usuarioId)),
    );
  }

  // ── DIAGNÓSTICO ───────────────────────────────────────────

  async criarDiagnostico(dto: CriarDiagnosticoDto, usuarioId: string) {
    const consulta = await this.prisma.consulta.findFirst({
      where: { id: dto.consulta_id, usuario_id: usuarioId },
    });
    if (!consulta)
      throw new ForbiddenException('Consulta não pertence a este usuário');

    const existente = await this.buscarPorIdempotencyKey(
      (key) =>
        this.prisma.diagnostico.findUnique({ where: { idempotency_key: key } }),
      dto.idempotency_key,
      (d) => d.consulta_id === dto.consulta_id,
    );
    if (existente) return existente;

    return this.escreverComAuditoriaAtomica(
      (tx) =>
        tx.diagnostico.create({
          data: {
            consulta_id: dto.consulta_id,
            cid: dto.cid,
            descricao: dto.descricao,
            confianca: dto.confianca ?? 1.0,
            selecionado: dto.selecionado ?? false,
            idempotency_key: dto.idempotency_key,
          },
        }),
      (diagnostico) => ({
        usuario_id: usuarioId,
        tipo: 'diagnostico_selecionado',
        acao: `Diagnóstico ${dto.cid} registrado`,
        recurso: `diagnostico:${diagnostico.id}`,
        dados_entrada: { cid: dto.cid },
      }),
      () =>
        dto.idempotency_key
          ? this.prisma.diagnostico.findUnique({
              where: { idempotency_key: dto.idempotency_key },
            })
          : Promise.resolve(null),
    );
  }

  // ── PRESCRIÇÃO ────────────────────────────────────────────

  async criarPrescricao(dto: CriarPrescricaoDto, usuarioId: string) {
    const consulta = await this.prisma.consulta.findFirst({
      where: { id: dto.consulta_id, usuario_id: usuarioId },
    });
    if (!consulta) throw new ForbiddenException();

    // Integridade de persistência — CRÍTICO: uma prescrição nunca pode ser
    // duplicada por reenvio (retry de rede, timeout, fila de sincronização
    // do frontend, duplo clique). idempotency_key é gerada uma única vez no
    // cliente no momento em que o médico finaliza a prescrição e reutilizada
    // em toda tentativa subsequente da MESMA operação.
    // RM-107.1.1-E2.5: fingerprint canônico do conteúdo desta requisição (ver prescricao-fingerprint.util.ts).
    const documento_hash = dto.documento
      ? this.hashDocumento(objetoPlano(dto.documento))
      : null;
    const alertas = dto.alertas_justificados?.length
      ? objetoPlano<AlertaJustificadoDto[]>(dto.alertas_justificados)
      : null;
    const emissao =
      documento_hash || alertas || dto.substitui_id
        ? {
            documento_hash,
            alertas_justificados: alertas,
            substitui_id: dto.substitui_id,
            motivo_substituicao: dto.motivo_substituicao,
          }
        : null;
    const fingerprint = fingerprintPrescricao({
      consulta_id: dto.consulta_id,
      diagnostico_id: dto.diagnostico_id,
      medicamentos: dto.medicamentos,
      orientacoes: dto.orientacoes,
      validade_dias: dto.validade_dias,
      emissao,
    });

    const existente = await this.buscarPorIdempotencyKey(
      (key) =>
        this.prisma.prescricao.findUnique({ where: { idempotency_key: key } }),
      dto.idempotency_key,
      (p) => p.consulta_id === dto.consulta_id,
    );
    if (existente) {
      this.exigirMesmoConteudoDaPrescricao(existente, fingerprint);
      return this.respostaPrescricao(existente, usuarioId);
    }

    const emitir = dto.status === 'finalizada';
    if (!emitir && dto.documento)
      throw new BadRequestException(
        "documento só é aceito com status 'finalizada'",
      );
    if (dto.documento)
      this.exigirMesmosItens(dto.documento, dto.medicamentos.length);

    // Correção de vulnerabilidade (auditoria de segurança final, OWN-01):
    // `dto.diagnostico_id` é opcional e vinha do cliente sem NENHUMA
    // verificação de que pertence à mesma consulta (e portanto ao mesmo
    // usuário) — só `dto.consulta_id` era checado. Como `Diagnostico.id` é
    // um cuid global (não escopado por consulta), qualquer id de
    // diagnóstico de OUTRO usuário obtido/adivinhado podia ser vinculado à
    // própria prescrição, quebrando a fronteira de tenant que o resto deste
    // método (corretamente) impõe. Mesmo padrão de ownership já usado para
    // `consulta_id` acima e para RiskScore abaixo.
    if (dto.diagnostico_id) {
      const diagnostico = await this.prisma.diagnostico.findFirst({
        where: { id: dto.diagnostico_id, consulta_id: dto.consulta_id },
      });
      if (!diagnostico) {
        throw new ForbiddenException(
          'Diagnóstico não pertence a esta consulta',
        );
      }
    }

    const anterior = dto.substitui_id
      ? await this.prescricaoSubstituivel(dto.substitui_id, dto.consulta_id)
      : null;

    // `{...m}` preservaria instâncias de DTO; o round-trip via JSON produz o objeto plano que o banco grava (e que o hash cobre).
    const medicamentos = objetoPlano(dto.medicamentos);
    const validade_dias = dto.validade_dias ?? 30;
    const emitida_em = emitir ? new Date() : null;
    const hash = this.hashPrescricao(
      {
        consulta_id: dto.consulta_id,
        diagnostico_id: dto.diagnostico_id,
        medicamentos,
        orientacoes: dto.orientacoes,
        validade_dias,
        documento_hash,
        alertas_justificados: alertas,
        substitui_id: dto.substitui_id,
        emitida_em,
      },
      usuarioId,
    );

    const gravada = this.escreverComAuditoriaAtomica<Prescricao>(
      async (tx) => {
        const nova = await tx.prescricao.create({
          data: {
            consulta_id: dto.consulta_id,
            diagnostico_id: dto.diagnostico_id,
            medicamentos,
            orientacoes: dto.orientacoes,
            validade_dias,
            ...(alertas && { alertas_justificados: alertas }),
            ...(emitir && {
              ...this.camposDaEmissao(
                dto.documento!,
                dto.consulta_id,
                usuarioId,
              ),
              emitida_em,
            }),
            ...(anterior && {
              substitui_id: anterior.id,
              versao: anterior.versao + 1,
            }),
            hash_integridade: hash,
            idempotency_key: dto.idempotency_key,
            // Só faz sentido (e só é gravado) quando há chave de idempotência.
            idempotency_fingerprint: dto.idempotency_key
              ? fingerprint
              : undefined,
          },
        });
        // Depois do create: a colisão de idempotency_key tem de ser detectada antes de mexer na prescrição anterior.
        if (anterior) {
          const { count } = await tx.prescricao.updateMany({
            where: { id: anterior.id, status: { not: 'cancelada' } },
            data: {
              status: 'cancelada',
              cancelada_em: new Date(),
              cancelamento_motivo: `Substituída por ${nova.id}: ${dto.motivo_substituicao}`,
            },
          });
          if (count !== 1)
            throw new ConflictException(
              'A prescrição anterior já foi cancelada ou substituída.',
            );
        }
        if (emitir) await this.concluirConsulta(tx, dto.consulta_id);
        return nova;
      },
      (prescricao) => ({
        usuario_id: usuarioId,
        tipo: emitir ? 'prescricao_emitida' : 'prescricao_gerada',
        acao: `Prescrição ${prescricao.id} ${emitir ? 'emitida' : 'gerada'}`,
        recurso: `prescricao:${prescricao.id}`,
        dados_entrada: {
          moleculas: dto.medicamentos.map((m) => m.molecula),
          ...(alertas && {
            alertas_justificados: dto.alertas_justificados?.length,
          }),
          ...(anterior && { substitui: anterior.id }),
        },
      }),
      () =>
        dto.idempotency_key
          ? this.prisma.prescricao.findUnique({
              where: { idempotency_key: dto.idempotency_key },
            })
          : Promise.resolve(null),
      (vencedora) =>
        this.exigirMesmoConteudoDaPrescricao(vencedora, fingerprint),
    );
    try {
      return this.respostaPrescricao(await gravada, usuarioId);
    } catch (e) {
      if (dto.substitui_id && ehViolacaoDeUnicidade(e))
        throw new ConflictException(
          'A prescrição anterior já foi substituída.',
        );
      throw e;
    }
  }

  private exigirMesmosItens(documento: DocumentoEmitidoDto, esperado: number) {
    if (documento.itens.length !== esperado)
      throw new BadRequestException(
        'O documento emitido deve ter os mesmos itens, na mesma ordem, que a lista de medicamentos.',
      );
  }

  private camposDaEmissao(
    documento: DocumentoEmitidoDto,
    consultaId: string,
    usuarioId: string,
  ) {
    const plano = objetoPlano(documento);
    return {
      status: 'finalizada' as const,
      documento_cifrado: cifrarDado(
        this.config,
        `prescricao:${consultaId}`,
        JSON.stringify(plano),
      ),
      documento_hash: this.hashDocumento(plano),
      emitida_por: usuarioId,
    };
  }

  private async concluirConsulta(
    tx: Prisma.TransactionClient,
    consultaId: string,
  ) {
    await tx.consulta.updateMany({
      where: { id: consultaId, status: 'em_andamento' },
      data: { status: 'concluida' },
    });
  }

  private async prescricaoSubstituivel(id: string, consultaId: string) {
    const anterior = await this.prisma.prescricao.findFirst({
      where: { id, consulta_id: consultaId },
      select: { id: true, versao: true, status: true },
    });
    if (!anterior)
      throw new ForbiddenException(
        'A prescrição a substituir não pertence a esta consulta',
      );
    if (anterior.status === 'cancelada')
      throw new ConflictException(
        'A prescrição anterior já foi cancelada ou substituída.',
      );
    return anterior;
  }

  private async prescricaoDoUsuario(id: string, usuarioId: string) {
    const p = await this.prisma.prescricao.findFirst({
      where: {
        id,
        deletado_em: null,
        consulta: { usuario_id: usuarioId, deletado_em: null },
      },
      include: { substituida_por: { select: { id: true } } },
    });
    if (!p) throw new NotFoundException('Prescrição não encontrada');
    return p;
  }

  async buscarPrescricao(id: string, usuarioId: string, ip?: string) {
    const p = await this.prescricaoDoUsuario(id, usuarioId);
    await this.audit.registrarAuditoria({
      usuario_id: usuarioId,
      tipo: 'prescricao_visualizada',
      acao: `Prescrição ${id} aberta`,
      recurso: `prescricao:${id}`,
      ip,
    });
    return { consulta_id: p.consulta_id, ...this.mapPrescricao(p, usuarioId) };
  }

  /** Rascunho → emitida. Repetir com o mesmo documento é inofensivo; com outro documento é conflito (o impresso é imutável). */
  async emitirPrescricao(
    id: string,
    dto: EmitirPrescricaoDto,
    usuarioId: string,
  ) {
    const p = await this.prescricaoDoUsuario(id, usuarioId);
    const jaEmitida = (atual: PrescricaoPersistida) => {
      if (
        atual.status === 'finalizada' &&
        atual.documento_hash === this.hashDocumento(objetoPlano(dto.documento))
      )
        return this.respostaPrescricao(atual, usuarioId);
      throw new ConflictException(
        'Só um rascunho pode ser emitido. Para corrigir uma prescrição emitida, faça a retificação.',
      );
    };
    if (p.status !== 'rascunho') return jaEmitida(p);
    this.exigirMesmosItens(
      dto.documento,
      Array.isArray(p.medicamentos) ? p.medicamentos.length : 0,
    );
    const emitida_em = new Date();
    const alertas = dto.alertas_justificados?.length
      ? objetoPlano(dto.alertas_justificados)
      : (p.alertas_justificados as Prisma.InputJsonValue | null);
    const emissao = this.camposDaEmissao(
      dto.documento,
      p.consulta_id,
      usuarioId,
    );
    const emitiu = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.prescricao.updateMany({
        where: { id, status: 'rascunho' },
        data: {
          ...emissao,
          emitida_em,
          ...(alertas && { alertas_justificados: alertas }),
          hash_integridade: this.hashPrescricao(
            {
              ...p,
              documento_hash: emissao.documento_hash,
              alertas_justificados: alertas,
              emitida_em,
            },
            usuarioId,
          ),
        },
      });
      if (count !== 1) return false;
      await this.concluirConsulta(tx, p.consulta_id);
      await this.audit.registrarAuditoria(
        {
          usuario_id: usuarioId,
          tipo: 'prescricao_emitida',
          acao: `Prescrição ${id} emitida`,
          recurso: `prescricao:${id}`,
        },
        tx,
      );
      return true;
    });
    const atual = await this.prescricaoDoUsuario(id, usuarioId);
    return emitiu
      ? this.respostaPrescricao(atual, usuarioId)
      : jaEmitida(atual);
  }

  /** O conteúdo nunca é apagado: a prescrição passa a "cancelada", com motivo e instante. */
  async cancelarPrescricao(id: string, motivo: string, usuarioId: string) {
    await this.prescricaoDoUsuario(id, usuarioId);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.prescricao.updateMany({
        where: { id, status: { not: 'cancelada' } },
        data: {
          status: 'cancelada',
          cancelada_em: new Date(),
          cancelamento_motivo: motivo,
        },
      });
      if (count !== 1) return; // já cancelada: repetição inofensiva
      await this.audit.registrarAuditoria(
        {
          usuario_id: usuarioId,
          tipo: 'prescricao_cancelada',
          acao: `Prescrição ${id} cancelada`,
          recurso: `prescricao:${id}`,
        },
        tx,
      );
    });
    return this.respostaPrescricao(
      await this.prescricaoDoUsuario(id, usuarioId),
      usuarioId,
    );
  }

  // ── RISK / TRUST ──────────────────────────────────────────

  /**
   * Correção de vulnerabilidade (IDOR / acesso horizontal indevido): este
   * método gravava um RiskScore em QUALQUER `consulta_id` informado pelo
   * cliente, sem verificar se a consulta pertence ao usuário autenticado —
   * diferente de `criarDiagnostico`/`criarPrescricao`, que já faziam essa
   * checagem de ownership corretamente. Um usuário autenticado conseguia
   * escrever um risk score na consulta de OUTRO usuário apenas conhecendo o
   * `consulta_id`. Corrigido para exigir a mesma checagem de propriedade.
   */
  async salvarRiskScore(
    consultaId: string,
    score: RiskScorePayloadDto,
    usuarioId: string,
    idempotencyKey?: string,
  ) {
    const consulta = await this.prisma.consulta.findFirst({
      where: { id: consultaId, usuario_id: usuarioId, deletado_em: null },
    });
    if (!consulta)
      throw new ForbiddenException('Consulta não pertence a este usuário');

    const existente = await this.buscarPorIdempotencyKey(
      (key) =>
        this.prisma.riskScore.findUnique({ where: { idempotency_key: key } }),
      idempotencyKey,
      (r) => r.consulta_id === consultaId,
    );
    if (existente) return existente;

    return this.escreverComAuditoriaAtomica(
      (tx) =>
        tx.riskScore.create({
          data: {
            consulta_id: consultaId,
            risco_global: score.risco_global,
            score_global: score.score_global,
            alerta_vermelho: score.alerta_vermelho ?? false,
            risco_cardiovascular: toJson(score.risco_cardiovascular),
            risco_renal: toJson(score.risco_renal),
            risco_hemorragico: toJson(score.risco_hemorragico),
            risco_farmacologico: toJson(score.risco_farmacologico),
            risco_interacao: toJson(score.risco_interacao),
            risco_terapeutico: toJson(score.risco_terapeutico),
            recomendacoes: score.recomendacoes_prioritarias ?? [],
            justificativa_global: score.justificativa_global,
            calculado_em: score.timestamp
              ? new Date(score.timestamp)
              : undefined,
            idempotency_key: idempotencyKey,
          },
        }),
      (risk) => ({
        usuario_id: usuarioId,
        tipo: 'risk_score_calculado',
        acao: `Risk score ${risk.id} gravado (global: ${score.risco_global})`,
        recurso: `risk_score:${risk.id}`,
        dados_entrada: { consulta_id: consultaId },
      }),
      () =>
        idempotencyKey
          ? this.prisma.riskScore.findUnique({
              where: { idempotency_key: idempotencyKey },
            })
          : Promise.resolve(null),
    );
  }

  // ── EVIDÊNCIAS ────────────────────────────────────────────

  async buscarEvidencias(cid: string) {
    const key = this.cache.key('evidence', cid);
    return this.cache.getOrSet(
      key,
      () =>
        this.prisma.evidencia.findMany({
          where: { cid },
          orderBy: [{ nivel_evidencia: 'asc' }, { ano: 'desc' }],
        }),
      TTL.EVIDENCE,
    );
  }

  async buscarRWE(cid: string) {
    const key = this.cache.key('rwe', cid);
    return this.cache.getOrSet(
      key,
      () =>
        this.prisma.rWE.findMany({
          where: { cid },
          orderBy: { criado_em: 'desc' },
        }),
      TTL.RWE,
    );
  }

  async buscarTimeline(usuarioId: string, ip?: string) {
    const consultas = await this.prisma.consulta.findMany({
      where: { usuario_id: usuarioId, deletado_em: null },
      orderBy: { criado_em: 'desc' },
      take: 50,
      select: {
        id: true,
        usuario_id: true,
        paciente_nome_cifrado: true,
        status: true,
        criado_em: true,
        diagnosticos: {
          where: { selecionado: true },
          select: { cid: true, descricao: true },
        },
      },
    });
    if (consultas.length > 0) {
      await this.audit.registrarAuditoria({
        usuario_id: usuarioId,
        tipo: 'historico_visualizado',
        acao: 'Linha do tempo aberta',
        dados_saida: { consultas: consultas.map((c) => c.id) },
        ip,
      });
    }
    return consultas.map((c) => {
      const { usuario_id: _dono, ...resto } = this.respostaConsulta(c);
      return resto;
    });
  }
}
