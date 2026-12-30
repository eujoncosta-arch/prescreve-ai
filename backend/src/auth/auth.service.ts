import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  LoginDto,
  RegisterDto,
  CriarUsuarioPrivilegiadoDto,
} from './dto/login.dto';
import { Medico, Perfil, Prisma, StatusCadastro } from '@prisma/client';
import { getRequiredSecret } from './jwt-secrets.util';
import { hmacIdentifier } from '../common/crypto/identifier-hash.util';
import {
  autenticar,
  cifrarDado,
  decifrarDado,
} from '../common/crypto/dados-cifrados.util';
import { normalizarCrm } from '../common/validators/documentos-br.util';
import { AuditService } from '../modules/audit/audit.service';
import { podeEmitir } from './jwt.strategy';
import { MfaService } from './mfa.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

// ── Hash utilities ─────────────────────────────────────────────
//
// Auditoria de privacidade — CRM: hash NÃO CRIPTOGRÁFICO (`djb2Hash`,
// removido) foi substituído por HMAC-SHA256 com segredo server-side
// (`hmacIdentifier`, ver common/crypto/identifier-hash.util.ts). IP: idem,
// SHA-256 sem segredo trocado por HMAC (IPv4 tem só 2^32 valores — um
// rainbow table completo é trivial sem uma chave). Refresh token: continua
// SHA-256 simples DE PROPÓSITO — é o hash de um segredo aleatório de alta
// entropia (~256 bits) gerado pelo próprio servidor, não um identificador
// pessoal de baixa entropia; HMAC não traria proteção adicional aqui.
function hashSHA256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

const CUSTO_BCRYPT = 12;
/** Falhas toleradas antes de bloquear a conta; depois a espera dobra (1, 2, 4… min) até o teto. */
const LOGIN_MAX_FALHAS = 5;
const LOGIN_BLOQUEIO_MAX_MIN = 15;
/** Sem novas falhas neste período, a contagem recomeça. */
const LOGIN_JANELA_MS = 60 * 60_000;
/** Duas requisições/abas usando o mesmo refresh token quase juntas são corrida, não roubo. */
const REFRESH_TOLERANCIA_MS = 10_000;
const SENHA_TEMPORARIA_HORAS = 72;

const CONTEXTO_CRM = 'medico:crm';

@Injectable()
export class AuthService {
  /** Comparado quando o e-mail não existe, para o tempo de resposta não revelar isso (G9-46). */
  private readonly hashFicticio = bcrypt.hash(
    crypto.randomUUID(),
    CUSTO_BCRYPT,
  );

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private mfa: MfaService,
    private audit: AuditService,
  ) {}

  // ── REGISTER (público) ───────────────────────────────────────
  //
  // REGRA DE SEGURANÇA (auditoria de autorização): o cadastro público NUNCA
  // aceita `perfil` do cliente. `RegisterDto` nem declara esse campo — e o
  // perfil é SEMPRE 'MEDICO' aqui, fixado no servidor. Perfis privilegiados
  // (ADMIN/AUDITOR/HOSPITAL/LABORATORIO) só podem ser criados via
  // `criarUsuarioPrivilegiado()`, chamado exclusivamente pelo endpoint
  // administrativo protegido por RolesGuard (@Roles(Perfil.ADMIN)).

  async register(dto: RegisterDto) {
    const existing = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('E-mail já cadastrado');

    const medico = await this.dadosMedico(dto.crm, dto.uf, dto);
    const senha_hash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);
    const perfil: Perfil = 'MEDICO';

    const usuario = await this.criarUsuario({
      data: {
        email: dto.email,
        senha_hash,
        perfil,
        // G9-17: o CRM informado não prova nada. A conta fica limitada (sem emitir) até um administrador conferir o registro.
        status_cadastro: 'pendente',
        medico: { create: medico },
      },
      // Minimização de dados: `medico`/`senha_hash` nunca são usados após
      // a criação — não faz sentido trazê-los do banco para a memória do
      // processo só para descartá-los.
      select: { id: true, email: true, perfil: true, status_cadastro: true },
    });
    await this.audit.registrarAuditoria({
      usuario_id: usuario.id,
      tipo: 'cadastro_criado',
      acao: 'Autocadastro recebido — aguardando conferência do CRM',
    });

    return {
      ...(await this.gerarTokens(usuario.id, usuario.email, usuario.perfil)),
      status_cadastro: usuario.status_cadastro,
      deve_trocar_senha: false,
    };
  }

  /**
   * G9-37: o CRM só é único dentro da UF. Contas novas usam HMAC(UF + número); as antigas têm HMAC(número), e por isso são conferidas à parte
   * (mesmo número e mesma UF = mesmo médico).
   */
  private async dadosMedico(
    crm: string,
    uf: string,
    extra: { nome?: string; especialidade?: string },
  ): Promise<
    Pick<
      Medico,
      'crm_hash' | 'crm_cifrado' | 'uf' | 'especialidade' | 'nome_completo'
    >
  > {
    const numero = normalizarCrm(crm);
    const ufMaiuscula = uf.toUpperCase();
    const legado = await this.prisma.medico.findFirst({
      where: {
        uf: { equals: ufMaiuscula, mode: 'insensitive' },
        crm_hash: hmacIdentifier(this.config, 'crm', numero),
      },
      select: { id: true },
    });
    if (legado) throw this.crmEmUso();
    return {
      crm_hash: hmacIdentifier(this.config, 'crm', `${ufMaiuscula}${numero}`),
      crm_cifrado: cifrarDado(this.config, CONTEXTO_CRM, numero),
      uf: ufMaiuscula,
      especialidade: extra.especialidade?.trim() || 'clinica_medica',
      nome_completo: extra.nome?.trim() || null,
    };
  }

  private crmEmUso() {
    return new ConflictException(
      'Este CRM/UF já está cadastrado. Se o registro é seu, fale com o administrador.',
    );
  }

  /** Cadastros simultâneos passam pela checagem prévia: a unicidade do banco vira 409, nunca 500. */
  private async criarUsuario<T extends Prisma.UsuarioCreateArgs>(
    args: Prisma.SelectSubset<T, Prisma.UsuarioCreateArgs>,
  ) {
    try {
      return await this.prisma.usuario.create(args);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw JSON.stringify(e.meta ?? {}).includes('email')
          ? new ConflictException('E-mail já cadastrado')
          : this.crmEmUso();
      throw e;
    }
  }

  // ── CRIAÇÃO DE USUÁRIO PRIVILEGIADO (fluxo administrativo) ───
  //
  // Só é alcançável via POST /auth/admin/usuarios, protegido no controller
  // por JwtAuthGuard + RolesGuard + @Roles(Perfil.ADMIN) — um MEDICO comum
  // nunca chega a este método. `criadorId` vem do JWT do chamador
  // (@CurrentUser, nunca do payload) e é registrado na auditoria para
  // rastreabilidade de quem concedeu o privilégio.

  async criarUsuarioPrivilegiado(
    dto: CriarUsuarioPrivilegiadoDto,
    criadorId: string,
  ) {
    const existing = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('E-mail já cadastrado');

    // Sem UF o CRM não identifica ninguém: antes assumia-se "SP".
    if (dto.crm && !dto.uf)
      throw new BadRequestException('Informe a UF do CRM.');
    const medico =
      dto.perfil === 'MEDICO' && dto.crm && dto.uf
        ? await this.dadosMedico(dto.crm, dto.uf, dto)
        : null;
    const senha_hash = await bcrypt.hash(dto.senha, CUSTO_BCRYPT);

    const usuario = await this.criarUsuario({
      data: {
        email: dto.email,
        senha_hash,
        perfil: dto.perfil,
        status_cadastro: 'aprovado',
        cadastro_avaliado_em: new Date(),
        cadastro_avaliado_por: criadorId,
        ...(medico && { medico: { create: medico } }),
      },
      select: { id: true, email: true, perfil: true },
    });

    await this.audit.registrarAuditoria({
      usuario_id: criadorId,
      tipo: 'criacao_usuario_privilegiado',
      acao: `Usuário ${usuario.id} criado com perfil ${usuario.perfil} por ${criadorId}`,
      recurso: `usuario:${usuario.id}`,
    });

    return {
      id: usuario.id,
      email: usuario.email,
      perfil: usuario.perfil,
    };
  }

  // ── LOGIN ────────────────────────────────────────────────────

  async login(dto: LoginDto, ip?: string) {
    const chave = this.chaveTentativas(dto.email);
    await this.exigirContaNaoBloqueada(chave);

    const usuario = await this.prisma.usuario.findUnique({
      where: { email: dto.email },
    });
    // O bcrypt roda SEMPRE: e-mail inexistente e senha errada levam o mesmo tempo e devolvem a mesma resposta.
    const senhaValida = await bcrypt.compare(
      dto.senha,
      usuario?.senha_hash ?? (await this.hashFicticio),
    );
    if (!usuario || !usuario.ativo || !senhaValida) {
      await this.registrarFalhaDeLogin(chave, usuario?.id, ip);
      throw new UnauthorizedException('Credenciais inválidas');
    }
    if (
      usuario.senha_temporaria_ate &&
      usuario.senha_temporaria_ate < new Date()
    )
      throw new UnauthorizedException(
        'A senha temporária expirou. Peça uma nova ao administrador.',
      );

    // MFA — verificação criptográfica REAL (TOTP/RFC 6238 ou código de
    // recuperação de uso único), nunca "código presente = aceitar".
    // MfaService.verificarCodigoLogin() lança UnauthorizedException em
    // qualquer caso de falha (ausente, inválido, expirado, bloqueado).
    if (usuario.mfa_ativo) {
      // Etapa normal do login, não uma falha: a tela pede o código.
      if (!dto.mfa_code)
        throw new UnauthorizedException({
          message: 'Código MFA obrigatório',
          codigo: 'MFA_OBRIGATORIO',
        });
      try {
        await this.mfa.verificarCodigoLogin(usuario, dto.mfa_code);
      } catch (e) {
        await this.audit.registrarAuditoria({
          usuario_id: usuario.id,
          tipo: 'login',
          acao: 'FALHA — MFA inválido',
          ip,
        });
        throw e;
      }
    }

    await this.limparTentativas(chave);
    await this.audit.registrarAuditoria({
      usuario_id: usuario.id,
      tipo: 'login',
      acao: 'SUCESSO',
      ip,
    });
    return {
      ...(await this.gerarTokens(usuario.id, usuario.email, usuario.perfil)),
      status_cadastro: usuario.status_cadastro,
      deve_trocar_senha: !!usuario.senha_temporaria_ate,
    };
  }

  // ── LIMITE DE TENTATIVAS POR CONTA (G9-42) ───────────────────
  //
  // Fica no PostgreSQL: vale para todas as instâncias e contra ataques distribuídos por muitos IPs. A chave existe também para e-mails não
  // cadastrados, então o bloqueio não revela quais contas existem. O teto curto limita o abuso de bloquear a conta de outra pessoa.

  private chaveTentativas(email: string): string {
    return autenticar(this.config, 'login', email.trim().toLowerCase());
  }

  private async exigirContaNaoBloqueada(chave: string): Promise<void> {
    const t = await this.prisma.tentativaLogin.findUnique({ where: { chave } });
    if (t?.bloqueado_ate && t.bloqueado_ate > new Date())
      throw new HttpException(
        {
          message:
            'Muitas tentativas de acesso a esta conta. Aguarde alguns minutos e tente de novo.',
          codigo: 'CONTA_BLOQUEADA_TEMPORARIAMENTE',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  private async limparTentativas(chave: string): Promise<void> {
    await this.prisma.tentativaLogin.deleteMany({ where: { chave } });
  }

  private async registrarFalhaDeLogin(
    chave: string,
    usuarioId: string | undefined,
    ip?: string,
  ): Promise<void> {
    await this.prisma.tentativaLogin.deleteMany({
      where: {
        chave,
        atualizado_em: { lt: new Date(Date.now() - LOGIN_JANELA_MS) },
      },
    });
    const { falhas } = await this.prisma.tentativaLogin.upsert({
      where: { chave },
      create: { chave, falhas: 1 },
      update: { falhas: { increment: 1 } },
    });
    await this.audit.registrarAuditoria({
      usuario_id: usuarioId,
      tipo: 'login',
      acao: usuarioId
        ? 'FALHA — senha incorreta ou conta inativa'
        : 'FALHA — e-mail não cadastrado',
      dados_entrada: { conta: chave },
      ip,
    });
    if (falhas < LOGIN_MAX_FALHAS) return;
    const minutos = Math.min(
      2 ** (falhas - LOGIN_MAX_FALHAS),
      LOGIN_BLOQUEIO_MAX_MIN,
    );
    await this.prisma.tentativaLogin.update({
      where: { chave },
      data: { bloqueado_ate: new Date(Date.now() + minutos * 60_000) },
    });
    await this.audit.registrarAuditoria({
      usuario_id: usuarioId,
      tipo: 'login_bloqueado',
      acao: `Login bloqueado por ${minutos} min após ${falhas} falhas seguidas`,
      dados_entrada: { conta: chave },
      ip,
    });
  }

  // ── CONTA ────────────────────────────────────────────────────

  async me(userId: string) {
    const u = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        perfil: true,
        status_cadastro: true,
        mfa_ativo: true,
        senha_temporaria_ate: true,
        medico: true,
      },
    });
    return {
      id: u.id,
      email: u.email,
      perfil: u.perfil,
      status_cadastro: u.status_cadastro,
      pode_emitir: podeEmitir(u),
      mfa_ativo: u.mfa_ativo,
      deve_trocar_senha: !!u.senha_temporaria_ate,
      medico: u.medico && this.mapMedico(u.medico),
    };
  }

  private mapMedico(m: Medico) {
    let crm: string | null = null;
    if (m.crm_cifrado) {
      try {
        crm = decifrarDado(this.config, CONTEXTO_CRM, m.crm_cifrado);
      } catch {
        crm = null; // chave trocada: o médico informa de novo
      }
    }
    return {
      nome: m.nome_completo,
      crm,
      uf: m.uf,
      especialidade: m.especialidade,
    };
  }

  /** Troca pelo próprio titular (G9-41): encerra todas as sessões e devolve um novo par para a atual. */
  async trocarSenha(
    userId: string,
    senhaAtual: string,
    novaSenha: string,
    ip?: string,
  ) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: userId },
    });
    const chave = this.chaveTentativas(usuario.email);
    await this.exigirContaNaoBloqueada(chave);
    if (!(await bcrypt.compare(senhaAtual, usuario.senha_hash))) {
      await this.registrarFalhaDeLogin(chave, userId, ip);
      // 400, não 401: a sessão continua válida e o cliente não deve tentar renová-la.
      throw new BadRequestException('Senha atual incorreta.');
    }
    if (senhaAtual === novaSenha)
      throw new BadRequestException(
        'A nova senha deve ser diferente da atual.',
      );
    await this.gravarSenha(userId, novaSenha, null);
    await this.limparTentativas(chave);
    await this.audit.registrarAuditoria({
      usuario_id: userId,
      tipo: 'senha_alterada',
      acao: 'Senha alterada pelo titular — demais sessões encerradas',
      ip,
    });
    return {
      ...(await this.gerarTokens(usuario.id, usuario.email, usuario.perfil)),
      status_cadastro: usuario.status_cadastro,
      deve_trocar_senha: false,
    };
  }

  private async gravarSenha(
    userId: string,
    senha: string,
    temporariaAte: Date | null,
  ) {
    const senha_hash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    const agora = new Date();
    await this.prisma.$transaction([
      this.prisma.usuario.update({
        where: { id: userId },
        data: {
          senha_hash,
          senha_temporaria_ate: temporariaAte,
          sessoes_validas_desde: agora,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { usuario_id: userId, revogado: false },
        data: { revogado: true, revogado_em: agora, revogado_motivo: 'senha' },
      }),
    ]);
  }

  // ── ADMINISTRAÇÃO DE CONTAS ──────────────────────────────────

  async listarCadastros(status: StatusCadastro, pagina = 1, limite = 50) {
    const where = { status_cadastro: status };
    const [total, usuarios] = await Promise.all([
      this.prisma.usuario.count({ where }),
      this.prisma.usuario.findMany({
        where,
        orderBy: { criado_em: 'asc' },
        skip: (pagina - 1) * limite,
        take: limite,
        select: {
          id: true,
          email: true,
          perfil: true,
          ativo: true,
          status_cadastro: true,
          criado_em: true,
          cadastro_avaliado_em: true,
          medico: true,
        },
      }),
    ]);
    return {
      total,
      pagina,
      limite,
      usuarios: usuarios.map((u) => ({
        ...u,
        medico: u.medico && this.mapMedico(u.medico),
      })),
    };
  }

  /**
   * Conferência MANUAL do CRM pelo administrador. Recusar libera o CRM (o verdadeiro titular pode se cadastrar) e mantém a conta sem emissão.
   */
  async avaliarCadastro(
    id: string,
    decisao: 'aprovado' | 'recusado',
    motivo: string,
    adminId: string,
  ) {
    if (id === adminId)
      throw new ForbiddenException('Ninguém avalia o próprio cadastro.');
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      select: { id: true, medico: { select: { id: true, crm_hash: true } } },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const crmLiberado = usuario.medico?.crm_hash.startsWith('recusado:');
    if (decisao === 'aprovado' && crmLiberado)
      throw new ConflictException(
        'Este cadastro foi recusado e o CRM, liberado. Crie uma conta nova.',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.usuario.update({
        where: { id },
        data: {
          status_cadastro: decisao,
          cadastro_avaliado_em: new Date(),
          cadastro_avaliado_por: adminId,
        },
      });
      if (decisao === 'recusado' && usuario.medico && !crmLiberado)
        await tx.medico.update({
          where: { id: usuario.medico.id },
          data: { crm_hash: `recusado:${usuario.medico.id}` },
        });
      await this.audit.registrarAuditoria(
        {
          usuario_id: adminId,
          tipo:
            decisao === 'aprovado' ? 'cadastro_aprovado' : 'cadastro_recusado',
          acao: `Cadastro ${decisao} por conferência manual do CRM`,
          recurso: `usuario:${id}`,
          dados_entrada: { motivo },
        },
        tx,
      );
    });
    return { id, status_cadastro: decisao };
  }

  /**
   * Recuperação de acesso sem e-mail (não há serviço de e-mail configurado): o administrador confirma a identidade por outro meio e entrega a senha
   * temporária, mostrada uma única vez. Ela expira em SENHA_TEMPORARIA_HORAS e só serve para criar uma senha nova.
   */
  async redefinirSenha(
    id: string,
    desativarMfa: boolean,
    motivo: string,
    adminId: string,
  ) {
    if (id === adminId)
      throw new ForbiddenException(
        'Use a troca de senha para a própria conta.',
      );
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      select: { id: true, email: true, mfa_ativo: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const senha_temporaria = crypto.randomBytes(12).toString('base64url');
    const expira_em = new Date(Date.now() + SENHA_TEMPORARIA_HORAS * 3_600_000);
    await this.gravarSenha(id, senha_temporaria, expira_em);
    if (desativarMfa && usuario.mfa_ativo) await this.mfa.remover(id);
    await this.limparTentativas(this.chaveTentativas(usuario.email));
    await this.audit.registrarAuditoria({
      usuario_id: adminId,
      tipo: 'senha_redefinida',
      acao: `Senha temporária criada para outro usuário${desativarMfa ? ' e MFA removido' : ''}`,
      recurso: `usuario:${id}`,
      dados_entrada: {
        motivo,
        mfa_removido: desativarMfa && usuario.mfa_ativo,
      },
    });
    return { senha_temporaria, expira_em };
  }

  // ── REFRESH TOKEN ────────────────────────────────────────────
  //
  // Hardening de infraestrutura — detecção de REUSO: um refresh token só
  // pode ser apresentado uma vez (rotação obrigatória a cada uso). Se um
  // token JÁ REVOGADO (seja por rotação anterior ou por logout explícito)
  // for apresentado novamente, isso é tratado como sinal de possível
  // comprometimento (token roubado sendo reproduzido) — TODAS as sessões
  // ativas do usuário são revogadas imediatamente, forçando novo login em
  // todos os dispositivos, e o evento é auditado.

  async refresh(token: string, ip?: string) {
    const hash = hashSHA256(token);
    const rt = await this.prisma.refreshToken.findUnique({
      where: { token_hash: hash },
      // Minimização de dados: só id/email/perfil do usuário são usados
      // abaixo — nunca senha_hash/mfa_secret precisam sair do banco aqui.
      select: {
        id: true,
        usuario_id: true,
        revogado: true,
        revogado_em: true,
        revogado_motivo: true,
        expira_em: true,
        usuario: {
          select: { id: true, email: true, perfil: true, ativo: true },
        },
      },
    });

    if (!rt || !rt.usuario.ativo) {
      throw new UnauthorizedException('Refresh token inválido ou expirado');
    }

    if (rt.revogado) {
      // Corrida entre abas/requisições: quem perdeu relê o par já gravado pela vencedora. Nenhum token novo é emitido aqui e, passada a
      // tolerância, a mesma apresentação volta a ser tratada como roubo.
      if (
        rt.revogado_motivo === 'rotacao' &&
        rt.revogado_em &&
        Date.now() - rt.revogado_em.getTime() < REFRESH_TOLERANCIA_MS
      )
        throw this.refreshJaRenovado();
      await this.prisma.refreshToken.updateMany({
        where: { usuario_id: rt.usuario_id, revogado: false },
        data: {
          revogado: true,
          revogado_em: new Date(),
          revogado_motivo: 'reuso',
        },
      });
      await this.audit.registrarAuditoria({
        usuario_id: rt.usuario_id,
        tipo: 'acesso_negado',
        acao: 'Reuso de refresh token já revogado detectado — todas as sessões do usuário foram revogadas por precaução',
        ip,
      });
      throw new UnauthorizedException('Refresh token inválido ou expirado');
    }

    if (rt.expira_em < new Date()) {
      throw new UnauthorizedException('Refresh token inválido ou expirado');
    }

    // Consumo ATÔMICO (G9-38): só uma requisição encontra `revogado: false`. Na mesma transação da emissão: ou o token é trocado, ou continua válido.
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.refreshToken.updateMany({
        where: { id: rt.id, revogado: false },
        data: {
          revogado: true,
          revogado_em: new Date(),
          revogado_motivo: 'rotacao',
        },
      });
      if (count !== 1) throw this.refreshJaRenovado();
      return this.gerarTokens(
        rt.usuario.id,
        rt.usuario.email,
        rt.usuario.perfil,
        tx,
      );
    });
  }

  private refreshJaRenovado() {
    return new UnauthorizedException({
      message: 'Sessão renovada por outra aba. Tente de novo.',
      codigo: 'REFRESH_JA_RENOVADO',
    });
  }

  // ── LOGOUT ──────────────────────────────────────────────────

  async logout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { usuario_id: userId, revogado: false },
      data: {
        revogado: true,
        revogado_em: new Date(),
        revogado_motivo: 'logout',
      },
    });
    return { message: 'Logout realizado com sucesso' };
  }

  // ── HELPERS ─────────────────────────────────────────────────

  /**
   * Bug real encontrado ao escrever a suíte de regressão de segurança
   * (auth-flows.e2e-spec.ts): sem um `jti` (identificador único por
   * token), dois tokens emitidos para o MESMO usuário dentro do MESMO
   * segundo (`iat` do JWT tem granularidade de segundos) são
   * byte-a-byte IDÊNTICOS — mesmo header, payload e assinatura. Como
   * `RefreshToken.token_hash` é `@unique` no schema, dois logins/refreshes
   * rápidos o suficiente (ex.: duplo clique, retry automático) podiam
   * colidir e o segundo `create()` falhar com violação de unicidade em
   * produção. `jti` aleatório garante que cada token emitido é sempre
   * único, mesmo no mesmo segundo, para o mesmo usuário.
   */
  private async gerarTokens(
    userId: string,
    email: string,
    perfil: Perfil,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const jti = crypto.randomUUID();
    const payload = { sub: userId, email, perfil, jti };
    const secret = getRequiredSecret(this.config, 'JWT_SECRET');
    const refreshSecret = getRequiredSecret(this.config, 'JWT_REFRESH_SECRET');

    const [access_token, refresh_token] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret,
        expiresIn: '15m',
        algorithm: 'HS256',
      }),
      this.jwt.signAsync(payload, {
        secret: refreshSecret,
        expiresIn: '7d',
        algorithm: 'HS256',
      }),
    ]);

    // Salvar refresh token (hash)
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + 7);
    await db.refreshToken.create({
      data: {
        token_hash: hashSHA256(refresh_token),
        usuario_id: userId,
        expira_em: expiry,
      },
    });

    return { access_token, refresh_token, perfil };
  }
}
