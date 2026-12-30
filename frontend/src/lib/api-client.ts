// ============================================================
// PRESCREVE-AI — API Client (Phase 13)
// Camada de compatibilidade: backend NestJS com fallback localStorage
// ============================================================

'use client';

import { IS_DEMO_MODE, IS_PRODUCTION_MODE, APP_MODE } from './app-mode';
import { NonRetryableError, IdentidadeAlteradaError } from './sync-engine';
import type { AlertaJustificado, MedicamentoPrescrito } from './types';
import type { DocumentoEmitido } from './receita';
import { KEY_PENDENTES_V2, KEY_PENDENTES_LEGADO } from './pendencias-locais';

// ============================================================
// RM-43 — Formato real de `GET /api/consulta/:id`
//
// Espelha `ConsultaDetalheResponse` do backend
// (`backend/src/modules/consulta/consulta.service.ts::mapConsultaDetalhe`)
// — só os campos que o servidor de fato retorna. `medicamentos` de cada
// prescrição é o array real de `MedicamentoPrescrito` originalmente
// enviado a `POST /api/prescricao`; nunca reconstituído de outra fonte.
// ============================================================
export interface ConsultaDetalheResponse {
  id: string;
  status: string;
  paciente_nome?: string | null;
  anamnese: unknown;
  criado_em: string;
  atualizado_em: string;
  diagnosticos: {
    id: string;
    cid: string;
    descricao: string;
    confianca: number;
    selecionado: boolean;
    criado_em: string;
  }[];
  prescricoes: PrescricaoResposta[];
  /** RM-53 (RM41-023): risk scores reais persistidos para esta consulta. */
  risco_scores: {
    id: string;
    risco_global: string;
    score_global: number;
    alerta_vermelho: boolean;
    recomendacoes: string[];
    justificativa_global?: string | null;
    calculado_em?: string | null;
    criado_em: string;
  }[];
}

/** Prescrição devolvida pelo servidor. Os campos opcionais (RM-108) faltam em servidor anterior à migration. */
export interface PrescricaoResposta {
  id: string;
  status: string;
  medicamentos: MedicamentoPrescrito[];
  orientacoes: string | null;
  validade_dias: number;
  diagnostico_id: string | null;
  criado_em: string;
  versao?: number;
  documento?: DocumentoEmitido | null;
  alertas_justificados?: AlertaJustificado[];
  emitida_em?: string | null;
  cancelada_em?: string | null;
  cancelamento_motivo?: string | null;
  substitui_id?: string | null;
  substituida_por_id?: string | null;
  integridade?: 'valida' | 'invalida' | 'nao_verificavel';
}

// ══════════════════════════════════════════════════════════════
// CONFIGURAÇÃO
// ══════════════════════════════════════════════════════════════

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';
const API_URL_CONFIGURED = !!API_BASE;

// ============================================================
// PRESCREVE-AI — Auditoria de modo offline/demo (integridade de autenticação)
//
// PROBLEMA CORRIGIDO: antes, `BACKEND_AVAILABLE = !!NEXT_PUBLIC_API_URL`
// controlava SOZINHO se `authApi.login()` fabricava uma sessão falsa
// (`offline-${Date.now()}`) sem NENHUMA verificação de credenciais. Isso
// significava que qualquer build sem a env var configurada — inclusive uma
// implantação de produção mal configurada por engano — criava uma
// identidade autenticada do nada (fail-open). Não havia distinção entre
// "modo demo intencional" e "produção quebrada".
//
// CORREÇÃO: `USE_REAL_BACKEND` decide se o backend real é usado. Nunca é
// verdadeiro em modo demo (isolamento garantido — modo demo NUNCA toca o
// backend real, mesmo que a URL esteja configurada por engano nesse
// ambiente). Login simulado só existe quando `IS_DEMO_MODE` é
// explicitamente verdadeiro (nunca inferido da ausência de configuração).
// Em produção ou desenvolvimento real, backend ausente/indisponível NUNCA
// cria uma sessão — sempre lança um erro claro (`AuthConfigError`/`ApiError`).
// ============================================================

/** Verdadeiro apenas quando o backend real deve ser usado — nunca em modo demo. */
const USE_REAL_BACKEND = !IS_DEMO_MODE && API_URL_CONFIGURED;

// ── Token storage ─────────────────────────────────────────────
const KEY_ACCESS  = 'prescreve_ai_access_token';
const KEY_REFRESH = 'prescreve_ai_refresh_token';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  perfil: string;
  status_cadastro?: StatusCadastro;
  deve_trocar_senha?: boolean;
}

export type StatusCadastro = 'legado' | 'pendente' | 'aprovado' | 'recusado';

/** Resposta de `GET /auth/me`. */
export interface MeuCadastro {
  id: string;
  email: string;
  perfil: string;
  status_cadastro: StatusCadastro;
  pode_emitir: boolean;
  mfa_ativo: boolean;
  deve_trocar_senha: boolean;
  medico: { nome: string | null; crm: string | null; uf: string; especialidade: string } | null;
}

export interface CurrentUser {
  id: string;
  email: string;
  perfil: string;
  /** Verdadeiro apenas para a sessão simulada do modo demo — nunca para uma sessão autenticada de verdade. */
  demo?: boolean;
}

function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(KEY_ACCESS);
}

function setTokens(tokens: AuthTokens): void {
  if (typeof window === 'undefined') return;
  const anterior = subDoToken(getAccessToken());
  const novo = subDoToken(tokens.access_token);
  if (anterior && anterior !== novo) guardarPreferencias(anterior);
  localStorage.setItem(KEY_ACCESS, tokens.access_token);
  localStorage.setItem(KEY_REFRESH, tokens.refresh_token);
  if (novo && novo !== anterior) restaurarPreferencias(novo);
}

/**
 * G9-33: trabalho do médico que não é dado de paciente. Ao sair, vai para uma área própria da conta e volta no próximo login dela:
 * não se perde e não aparece para outra pessoa que use o mesmo navegador.
 */
const PREFERENCIAS_DO_MEDICO = ['prescreve-ai-favoritos', 'prescreve_ai_protocols_v1', 'prescreve_ai_physician_profile_v1'];
const chaveGuardada = (dono: string, chave: string): string => `prescreve_guardado:${dono}:${chave}`;

function guardarPreferencias(dono: string): void {
  for (const chave of PREFERENCIAS_DO_MEDICO) {
    const valor = localStorage.getItem(chave);
    if (valor === null) continue;
    try {
      localStorage.setItem(chaveGuardada(dono, chave), valor);
    } catch { /* sem espaço: a saída da conta não pode falhar por isso */ }
    localStorage.removeItem(chave);
  }
}

function restaurarPreferencias(dono: string): void {
  for (const chave of PREFERENCIAS_DO_MEDICO) {
    const guardada = chaveGuardada(dono, chave);
    const valor = localStorage.getItem(guardada);
    if (valor === null) continue;
    // Restos de uso sem login não são da conta: prevalece o que ela guardou.
    try {
      localStorage.setItem(chave, valor);
      localStorage.removeItem(guardada);
    } catch { /* sem espaço: continua guardada */ }
  }
}

/**
 * Encerra a sessão local: remove os tokens e os dados clínicos do navegador (FE-03). Ficam:
 *  - as PENDÊNCIAS ainda não confirmadas pelo servidor, isoladas por proprietário, que só saem por ação explícita (RM-107.1.1-E2.8);
 *  - as configurações por conta (`prescreve-ai-config:<id>`), que já têm dono na chave;
 *  - favoritos, protocolos e perfil do médico, guardados na área da conta.
 */
function clearTokens(): void {
  if (typeof window === 'undefined') return;
  const dono = subDoToken(getAccessToken());
  if (dono) guardarPreferencias(dono);
  const prefixos = ['prescreve_ai_', 'prescreve-ai-'];
  const RETIDAS = new Set<string>([KEY_PENDENTES_V2, KEY_PENDENTES_LEGADO]);
  const chaves: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (chave && prefixos.some((p) => chave.startsWith(p)) && !RETIDAS.has(chave) && !chave.startsWith('prescreve-ai-config:')) {
      chaves.push(chave);
    }
  }
  chaves.forEach((k) => localStorage.removeItem(k));
}

// ══════════════════════════════════════════════════════════════
// HTTP BASE
// ══════════════════════════════════════════════════════════════

/**
 * RM-107.1.1-E2.8.3 — requisições AMARRADAS à identidade da aba. As credenciais vivem no localStorage COMPARTILHADO entre abas: se outra aba trocar de
 * usuário, uma aba defasada leria o token NOVO na hora do POST e enviaria dado clínico do usuário anterior sob a conta errada. Com uma identidade esperada
 * definida (pelo AppProvider), toda requisição fora de /auth/ confere o `sub` do token LIDO (no mesmo trecho síncrono em que o cabeçalho é montado) e,
 * se divergir, NÃO é enviada (IdentidadeAlteradaError). O mesmo vale depois de um refresh; e uma aba defasada nunca usa o refresh token de outro usuário
 * nem apaga as credenciais dele.
 */
let identidadeEsperada: string | null = null;
function subDoToken(token: string | null): string | null {
  if (!token) return null;
  if (token.startsWith('demo-')) return 'demo-user';
  try { return (JSON.parse(atob(token.split('.')[1])) as { sub?: string }).sub ?? null; } catch { return null; }
}
const exigeIdentidade = (path: string): boolean => identidadeEsperada !== null && !path.startsWith('/auth/');
const tokenEhDaIdentidadeEsperada = (): boolean => subDoToken(getAccessToken()) === identidadeEsperada;

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();
  if (exigeIdentidade(path) && subDoToken(token) !== identidadeEsperada) throw new IdentidadeAlteradaError();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.ok) return res.json();

  const erro = await lerErro(res);
  // Só o 401 SEM `codigo` significa token vencido; com `codigo` (MFA, etc.) é resposta final.
  if (res.status !== 401 || path === '/auth/login' || erro.codigo) {
    if (erro.codigo === 'TROCA_SENHA_OBRIGATORIA' && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login/conta';
    }
    throw erro;
  }

  if (exigeIdentidade(path) && !tokenEhDaIdentidadeEsperada()) throw new IdentidadeAlteradaError();   // credenciais agora são de OUTRO usuário: não renova nem apaga
  const resultado = await renovarSessao(token);
  if (resultado === 'renovada') {
    if (exigeIdentidade(path) && !tokenEhDaIdentidadeEsperada()) throw new IdentidadeAlteradaError();   // o refresh devolveu a conta errada: não retenta
    const retryHeaders = { ...headers, Authorization: `Bearer ${getAccessToken()}` };
    const retry = await fetch(`${API_BASE}${path}`, { ...options, headers: retryHeaders });
    if (!retry.ok) throw await lerErro(retry);
    return retry.json();
  }
  // Falha de rede ou do servidor não prova que a sessão acabou: nada é apagado e a operação pode ser repetida.
  if (resultado === 'indisponivel') throw new ApiError(503, 'Não foi possível renovar a sessão agora. Verifique a conexão e tente de novo.');
  if (exigeIdentidade(path) && getAccessToken() !== null && !tokenEhDaIdentidadeEsperada()) throw new IdentidadeAlteradaError();   // outra conta entrou durante a renovação
  clearTokens();
  if (typeof window !== 'undefined') window.location.href = '/login';
  throw new ApiError(401, 'Sessão expirada. Entre novamente.');
}

type ResultadoRenovacao = 'renovada' | 'encerrada' | 'indisponivel';
let renovacaoEmCurso: Promise<ResultadoRenovacao> | null = null;

/**
 * G9-19: uma renovação por vez. O refresh token é de uso único: dentro da aba, todas as requisições esperam a mesma promessa; entre
 * abas, o Web Lock serializa e quem chega depois encontra no armazenamento o token já renovado e não chama o servidor.
 */
function renovarSessao(tokenRecusado: string | null): Promise<ResultadoRenovacao> {
  renovacaoEmCurso ??= comLockDeRenovacao(() => tryRefresh(tokenRecusado)).finally(() => { renovacaoEmCurso = null; });
  return renovacaoEmCurso;
}

async function comLockDeRenovacao(f: () => Promise<ResultadoRenovacao>): Promise<ResultadoRenovacao> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks?.request ? await locks.request('prescreve-ai-renovacao-sessao', { mode: 'exclusive' }, f) : f();
}

const tokenMudou = (recusado: string | null): boolean => {
  const atual = getAccessToken();
  return atual !== null && atual !== recusado;
};

async function tryRefresh(tokenRecusado: string | null): Promise<ResultadoRenovacao> {
  if (typeof window === 'undefined') return 'encerrada';
  if (tokenMudou(tokenRecusado)) return 'renovada';   // outra requisição ou aba já renovou
  const rt = localStorage.getItem(KEY_REFRESH);
  if (!rt) return 'encerrada';
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: rt }),
    });
    if (res.ok) {
      const tokens = await res.json() as AuthTokens;
      // Saída ou troca de conta durante a chamada: não ressuscita a sessão antiga.
      if (localStorage.getItem(KEY_REFRESH) !== rt) return tokenMudou(tokenRecusado) ? 'renovada' : 'encerrada';
      setTokens(tokens);
      return 'renovada';
    }
    const erro = await lerErro(res);
    if (erro.codigo === 'REFRESH_JA_RENOVADO') {
      // Sem Web Locks: outra aba venceu a corrida e está gravando o par novo.
      for (let i = 0; i < 10; i++) {
        if (tokenMudou(tokenRecusado)) return 'renovada';
        await new Promise((r) => setTimeout(r, 200));
      }
      return 'indisponivel';
    }
    return erro.status === 429 || erro.status >= 500 ? 'indisponivel' : 'encerrada';
  } catch {
    return 'indisponivel';
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public codigo?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

const MENSAGEM_POR_STATUS: Record<number, string> = {
  401: 'Sessão expirada. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Registro não encontrado.',
  409: 'Os dados foram alterados ou já existem. Atualize a página e confira.',
  413: 'O conteúdo enviado é grande demais.',
  429: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.',
};

/** G9-48: extrai `message`/`codigo` do corpo. Textos internos ou em inglês (validação, throttler, 500) viram frase em português. */
async function lerErro(res: Response): Promise<ApiError> {
  const texto = await Promise.resolve().then(() => res.text()).catch(() => '');
  let corpo: { message?: unknown; codigo?: unknown } = {};
  try {
    const lido: unknown = JSON.parse(texto);
    if (lido && typeof lido === 'object') corpo = lido;
  } catch { /* corpo que não é JSON (proxy, HTML) não é mostrado */ }
  const mensagens = (Array.isArray(corpo.message) ? corpo.message : [corpo.message]).filter((m): m is string => typeof m === 'string' && m !== '');
  const emIngles = (m: string): boolean => /\b(must|should|property|invalid|unauthorized|forbidden|not found|internal|exception|too many|cannot|bad request)\b/i.test(m);
  const legiveis = mensagens.filter((m) => !emIngles(m));
  const campos = [...new Set(mensagens.filter(emIngles).map((m) => /^(?:property )?([a-z_][\w.]*) (?:must|should)/.exec(m)?.[1]).filter(Boolean))];
  const padrao = res.status === 400
    ? `Dados inválidos${campos.length ? `. Confira: ${campos.join(', ')}` : ''}.`
    : MENSAGEM_POR_STATUS[res.status] ?? (res.status >= 500 ? 'O servidor não conseguiu concluir a operação. Tente de novo em instantes.' : `Não foi possível concluir a operação (erro ${res.status}).`);
  return new ApiError(res.status, res.status < 500 && legiveis.length ? legiveis.join(' ') : padrao, typeof corpo.codigo === 'string' ? corpo.codigo : undefined);
}

/**
 * Lançado quando o backend é obrigatório (produção/desenvolvimento real)
 * mas não está configurado/disponível — NUNCA silenciado em uma sessão
 * falsa nem em um retorno de sucesso fabricado (RM-38). Estende
 * `NonRetryableError`: reenviar a mesma chamada sem mudar a configuração
 * nunca vai ter sucesso — não faz sentido o motor de sincronização
 * retentar 3× algo que só uma mudança de configuração resolve.
 */
export class AuthConfigError extends NonRetryableError {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

/**
 * Mensagem padrão de bloqueio quando o backend real é obrigatório mas
 * não está configurado — usada por TODOS os métodos de `consultaApi`/
 * `migracaoApi` que antes retornavam dados fictícios (`demo-${Date.now()}`,
 * arrays vazios) silenciosamente nesse cenário (RM-38). Nunca dispara em
 * modo demo (ver `requireRealBackend` abaixo) — só quando a implantação
 * deveria estar usando um backend real e ele está ausente/mal configurado.
 */
function backendObrigatorioMsg(acao: string): string {
  return IS_PRODUCTION_MODE
    ? `Backend não configurado nesta implantação de produção. ${acao} bloqueado(a) por segurança — nenhum dado é simulado.`
    : `Backend não configurado (NEXT_PUBLIC_API_URL ausente). ${acao} bloqueado(a). Configure um backend real ou ative NEXT_PUBLIC_DEMO_MODE=true explicitamente para usar o modo demonstração.`;
}

/**
 * Checagem usada por todo método de `consultaApi`/`migracaoApi` que tem
 * um caminho de demonstração. Resolução do risco RM-38: a versão
 * anterior usava um único flag (`USE_REAL_BACKEND = !IS_DEMO_MODE &&
 * API_URL_CONFIGURED`) para decidir "usar backend real vs. retornar dado
 * fictício" — isso significava que "produção mal configurada" (não é
 * demo, mas API_URL ausente) caía no MESMO ramo que "modo demo
 * intencional", retornando silenciosamente `{ id: 'demo-...' }` como se
 * uma consulta/prescrição real tivesse sido persistida. Um médico
 * autenticado com uma sessão válida antiga (JWT decodificado por
 * `getCurrentUser()`, que não verifica configuração de backend) nunca
 * saberia que nada foi salvo de verdade.
 *
 * Cada método agora distingue explicitamente os dois casos: `IS_DEMO_MODE`
 * (explícito, nunca em produção — ver app-mode.ts) retorna o valor de
 * demonstração rotulado; qualquer outra ausência de configuração de
 * backend lança `AuthConfigError` via esta função — nunca um sucesso
 * fabricado.
 */
function throwBackendObrigatorio(acao: string): never {
  throw new AuthConfigError(backendObrigatorioMsg(acao));
}

// ══════════════════════════════════════════════════════════════
// AUTH API
// ══════════════════════════════════════════════════════════════

let codigoMfaPreparado: string | undefined;

export const authApi = {
  /** Código MFA (6 dígitos ou recuperação) usado pelo PRÓXIMO `login`, uma única vez: `store.login` só repassa e-mail e senha. */
  prepararCodigoMfa(codigo: string | undefined): void { codigoMfaPreparado = codigo?.trim() || undefined; },

  async login(email: string, senha: string, mfa_code?: string): Promise<AuthTokens> {
    const codigo = mfa_code ?? codigoMfaPreparado;
    codigoMfaPreparado = undefined;
    if (IS_DEMO_MODE) {
      // Login simulado — SÓ existe quando o modo demo foi ligado
      // explicitamente (NEXT_PUBLIC_DEMO_MODE=true) e o ambiente resolvido
      // não é produção (app-mode.ts nunca honra a flag em produção). Nunca
      // acontece por ausência de configuração.
      const tokens: AuthTokens = {
        access_token: `demo-${Date.now()}`,
        refresh_token: `demo-refresh-${Date.now()}`,
        perfil: 'MEDICO',
      };
      setTokens(tokens);
      return tokens;
    }
    if (!API_URL_CONFIGURED) {
      // Produção ou desenvolvimento real sem backend configurado: NUNCA
      // cria uma sessão. Erro explícito, capturado pela UI (login/page.tsx)
      // e mostrado ao usuário — nunca um catch silencioso.
      throw new AuthConfigError(
        IS_PRODUCTION_MODE
          ? 'Backend não configurado nesta implantação de produção. Login bloqueado por segurança — contate o suporte técnico.'
          : 'Backend não configurado (NEXT_PUBLIC_API_URL ausente). Configure um backend real ou ative NEXT_PUBLIC_DEMO_MODE=true explicitamente para usar o modo demonstração.',
      );
    }
    const tokens = await apiFetch<AuthTokens>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha, mfa_code: codigo }),
    });
    setTokens(tokens);
    return tokens;
  },

  async register(dados: {
    email: string; senha: string; nome?: string; crm?: string; uf?: string; especialidade?: string; perfil?: string;
  }): Promise<AuthTokens> {
    if (IS_DEMO_MODE) {
      throw new AuthConfigError('Cadastro de novo usuário não está disponível em modo demonstração.');
    }
    if (!API_URL_CONFIGURED) {
      throw new AuthConfigError(
        IS_PRODUCTION_MODE
          ? 'Backend não configurado nesta implantação de produção. Cadastro bloqueado por segurança.'
          : 'Backend não configurado (NEXT_PUBLIC_API_URL ausente).',
      );
    }
    const tokens = await apiFetch<AuthTokens>('/auth/register', {
      method: 'POST',
      // `perfil` nunca é enviado: o servidor cria sempre MEDICO e recusa o campo.
      body: JSON.stringify({ nome: dados.nome, email: dados.email, senha: dados.senha, crm: dados.crm, uf: dados.uf, especialidade: dados.especialidade || undefined }),
    });
    setTokens(tokens);
    return tokens;
  },

  async logout(): Promise<void> {
    if (USE_REAL_BACKEND) {
      await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    }
    clearTokens();
  },

  /** Situação da conta no servidor. `null` em modo demonstração. */
  async me(): Promise<MeuCadastro | null> {
    if (IS_DEMO_MODE) return null;
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Consulta da conta');
    return apiFetch<MeuCadastro>('/auth/me');
  },

  /** Troca a senha e recebe tokens novos; as outras sessões são encerradas pelo servidor. */
  async trocarSenha(senha_atual: string, nova_senha: string): Promise<void> {
    if (!USE_REAL_BACKEND) throwBackendObrigatorio('Troca de senha');
    setTokens(await apiFetch<AuthTokens>('/auth/trocar-senha', { method: 'POST', body: JSON.stringify({ senha_atual, nova_senha }) }));
  },

  isAuthenticated(): boolean {
    return !!getAccessToken();
  },

  /**
   * RM-107.1.1-E2.8: verifica a sessão NO SERVIDOR (chamada autenticada barata). Só uma resposta bem-sucedida comprova a identidade; um token
   * apenas "presente"/decodificável no navegador NÃO comprova nada. `sessao_invalida` (401 sem refresh) já encerra a sessão local (sem apagar pendências).
   * Demo/sem backend ⇒ não verificável (nunca "ok").
   */
  /** E2.8.3: amarra as requisições desta aba à identidade que ela exibe (null = sem amarração: demo, sem sessão). */
  definirIdentidadeEsperada(id: string | null): void { identidadeEsperada = id; },

  async verificarSessao(): Promise<{ ok: true; id: string } | { ok: false; motivo: 'demo' | 'sem_backend' | 'sessao_invalida' | 'rede' | 'indisponivel' }> {
    if (IS_DEMO_MODE) return { ok: false, motivo: 'demo' };
    if (!API_URL_CONFIGURED) return { ok: false, motivo: 'sem_backend' };
    try {
      // E2.8.1: identidade CONFIRMADA PELO SERVIDOR (GET /auth/me). Resposta sem `id` textual = não confiável.
      const me = await apiFetch<{ id?: unknown }>('/auth/me');
      if (!me || typeof me.id !== 'string' || !me.id) return { ok: false, motivo: 'indisponivel' };
      return { ok: true, id: me.id };
    } catch (e) {
      if (e instanceof ApiError) return { ok: false, motivo: e.status === 401 || e.status === 403 ? 'sessao_invalida' : 'indisponivel' };
      return { ok: false, motivo: 'rede' };
    }
  },

  getToken(): string | null {
    return getAccessToken();
  },

  currentUser(): CurrentUser | null {
    return getCurrentUser();
  },
};

/** Decodifica o usuário atual a partir do JWT armazenado (sem chamada de rede). */
export function getCurrentUser(): CurrentUser | null {
  const token = getAccessToken();
  if (!token) return null;
  if (token.startsWith('demo-')) {
    // Um token demo NUNCA é aceito fora do modo demo — proteção contra uma
    // sessão demo antiga sobrevivendo em localStorage após uma troca de
    // build/ambiente (ex.: mesmo navegador usado antes em modo demo e agora
    // apontando para produção). Tratado como não autenticado.
    if (!IS_DEMO_MODE) return null;
    return { id: 'demo-user', email: 'demo@prescreve-ai.local', perfil: 'MEDICO', demo: true };
  }
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as { sub: string; email: string; perfil: string };
    return { id: payload.sub, email: payload.email, perfil: payload.perfil };
  } catch {
    return null;
  }
}

// ══════════════════════════════════════════════════════════════
// CONSULTA API
// ══════════════════════════════════════════════════════════════

/** G9-16: o servidor recusa campos desconhecidos; o motor de risco pode ganhar campos internos sem quebrar a gravação. */
const CAMPOS_DO_RISCO = [
  'risco_global', 'score_global', 'alerta_vermelho', 'risco_cardiovascular', 'risco_renal', 'risco_hemorragico', 'risco_farmacologico',
  'risco_interacao', 'risco_terapeutico', 'recomendacoes_prioritarias', 'justificativa_global', 'timestamp',
];
const camposDoRisco = (score: object): object => Object.fromEntries(Object.entries(score).filter(([k, v]) => CAMPOS_DO_RISCO.includes(k) && v !== null));

export const consultaApi = {
  // Auditoria de privacidade: o CPF NUNCA deve ser hasheado no cliente — um
  // segredo HMAC não pode viver em código de navegador. `paciente_cpf` (se
  // usado) é enviado em texto puro por HTTPS e transformado em
  // HMAC-SHA256 server-side (ver backend/src/common/crypto/identifier-hash.util.ts).
  async criar(dados: { paciente_nome?: string; paciente_cpf?: string; anamnese?: object; idempotency_key?: string }) {
    if (IS_DEMO_MODE) return { id: `demo-${Date.now()}`, status: 'em_andamento' };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Criação de consulta');
    return apiFetch('/api/consulta', { method: 'POST', body: JSON.stringify(dados) });
  },

  async atualizar(id: string, dados: { paciente_nome?: string; anamnese?: object; status?: 'concluida' }) {
    if (IS_DEMO_MODE) return { id };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Atualização de consulta');
    return apiFetch(`/api/consulta/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(dados) });
  },

  async listar(pagina = 1, limite = 20) {
    if (IS_DEMO_MODE) return { total: 0, consultas: [], pagina, limite };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Listagem de consultas');
    return apiFetch(`/api/consultas?pagina=${pagina}&limite=${limite}`);
  },

  /**
   * Busca o detalhe completo de UMA consulta (RM-43) — usada para
   * carregamento SOB DEMANDA (nunca em lote para toda a lista
   * hidratada), quando a UI precisa efetivamente da prescrição real de
   * uma consulta histórica. `null` em modo demo (nunca uma consulta real
   * fictícia) — fora dele, qualquer falha (rede, 404 de ownership)
   * propaga como exceção, nunca um objeto vazio fabricado.
   */
  async buscar(id: string): Promise<ConsultaDetalheResponse | null> {
    if (IS_DEMO_MODE) return null;
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Busca de consulta');
    return apiFetch<ConsultaDetalheResponse>(`/api/consulta/${id}`);
  },

  async timeline() {
    if (IS_DEMO_MODE) return [];
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Busca de timeline');
    return apiFetch('/api/timeline');
  },

  async criarDiagnostico(dados: { consulta_id: string; cid: string; descricao: string; confianca?: number; selecionado?: boolean; idempotency_key?: string }) {
    if (IS_DEMO_MODE) return { id: `demo-diag-${Date.now()}`, ...dados };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Criação de diagnóstico');
    return apiFetch('/api/diagnostico', { method: 'POST', body: JSON.stringify(dados) });
  },

  async criarPrescricao(dados: { consulta_id: string; diagnostico_id?: string; medicamentos: MedicamentoPrescrito[]; orientacoes?: string; validade_dias?: number; status?: 'rascunho' | 'finalizada'; documento?: DocumentoEmitido; alertas_justificados?: AlertaJustificado[]; substitui_id?: string; motivo_substituicao?: string; idempotency_key?: string }) {
    if (IS_DEMO_MODE) return { id: `demo-rx-${Date.now()}`, ...dados };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Criação de prescrição');
    return apiFetch('/api/prescricao', { method: 'POST', body: JSON.stringify(dados) });
  },

  async buscarPrescricao(id: string): Promise<PrescricaoResposta | null> {
    if (IS_DEMO_MODE) return null;
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Busca de prescrição');
    return apiFetch<PrescricaoResposta>(`/api/prescricao/${encodeURIComponent(id)}`);
  },

  async emitirPrescricao(id: string, dados: { documento: DocumentoEmitido; alertas_justificados?: AlertaJustificado[] }): Promise<PrescricaoResposta> {
    if (!USE_REAL_BACKEND) throwBackendObrigatorio('Emissão de prescrição');
    return apiFetch<PrescricaoResposta>(`/api/prescricao/${encodeURIComponent(id)}/emitir`, { method: 'POST', body: JSON.stringify(dados) });
  },

  async cancelarPrescricao(id: string, motivo: string): Promise<PrescricaoResposta> {
    if (!USE_REAL_BACKEND) throwBackendObrigatorio('Cancelamento de prescrição');
    return apiFetch<PrescricaoResposta>(`/api/prescricao/${encodeURIComponent(id)}/cancelar`, { method: 'POST', body: JSON.stringify({ motivo }) });
  },

  async salvarRisco(consulta_id: string, score: object, idempotency_key?: string) {
    if (IS_DEMO_MODE) return { id: `demo-risk-${Date.now()}` };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Cálculo/gravação de risco');
    return apiFetch('/api/risco', { method: 'POST', body: JSON.stringify({ consulta_id, score: camposDoRisco(score), idempotency_key }) });
  },

  async buscarEvidencias(cid: string) {
    if (IS_DEMO_MODE) return [];
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Busca de evidências');
    return apiFetch(`/api/evidence/${cid}`);
  },

  async buscarRWE(cid: string) {
    if (IS_DEMO_MODE) return [];
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Busca de RWE');
    return apiFetch(`/api/rwe/${cid}`);
  },
};

// ══════════════════════════════════════════════════════════════
// CONTA (MFA) E ADMINISTRAÇÃO
// ══════════════════════════════════════════════════════════════

const postAuth = <T>(rota: string, corpo: object): Promise<T> => {
  if (!USE_REAL_BACKEND) throwBackendObrigatorio('Operação de conta');
  return apiFetch<T>(rota, { method: 'POST', body: JSON.stringify(corpo) });
};

export const mfaApi = {
  iniciar: async (senha: string) => postAuth<{ otpauth_url: string; secret_base32: string }>('/auth/mfa/setup', { senha }),
  ativar: async (code: string) => postAuth<{ recovery_codes: string[] }>('/auth/mfa/ativar', { code }),
  desativar: async (senha: string, code: string) => postAuth<{ message: string }>('/auth/mfa/desativar', { senha, code }),
};

export interface UsuarioAdmin {
  id: string;
  email: string;
  perfil: string;
  status_cadastro: StatusCadastro;
  mfa_ativo?: boolean;
  criado_em: string;
  medico: { nome: string | null; crm: string | null; uf: string; especialidade: string } | null;
}

export const adminApi = {
  async listarUsuarios(filtro: { status?: StatusCadastro; pagina?: number; limite?: number } = {}) {
    if (!USE_REAL_BACKEND) throwBackendObrigatorio('Administração de contas');
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(filtro)) if (v !== undefined) q.set(k, String(v));
    return apiFetch<{ total: number; usuarios: UsuarioAdmin[] }>(`/auth/admin/usuarios?${q}`);
  },
  avaliar: async (id: string, decisao: 'aprovado' | 'recusado', motivo: string) =>
    postAuth<unknown>(`/auth/admin/usuarios/${encodeURIComponent(id)}/avaliar`, { decisao, motivo }),
  redefinirSenha: async (id: string, motivo: string, desativar_mfa = false) =>
    postAuth<{ senha_temporaria: string; expira_em: string }>(`/auth/admin/usuarios/${encodeURIComponent(id)}/redefinir-senha`, { motivo, ...(desativar_mfa ? { desativar_mfa } : {}) }),
};

// ══════════════════════════════════════════════════════════════
// MIGRAÇÃO API
// ══════════════════════════════════════════════════════════════

export const migracaoApi = {
  async verificarStatus() {
    if (IS_DEMO_MODE) return { migrado: false, prescricoes: 0, validacoes: 0 };
    if (!API_URL_CONFIGURED) throwBackendObrigatorio('Verificação de status de migração');
    return apiFetch<{ migrado: boolean; prescricoes: number; validacoes: number }>('/api/migration/status');
  },

  async migrarLocalStorage(): Promise<{
    prescricoes_migradas: number;
    validacoes_migradas: number;
    erros: string[];
    duracao_ms: number;
  }> {
    // Diferente dos demais métodos: aqui um retorno "soft" (contagem 0 +
    // motivo explícito em `erros`) é apropriado mesmo fora do modo demo,
    // porque a operação em si é informativa por natureza — nenhuma
    // consulta/prescrição/dado clínico é fabricado ou marcado como
    // migrado com sucesso; o não-migrado permanece visivelmente
    // não-migrado, nunca mascarado como concluído.
    if (IS_DEMO_MODE) {
      return {
        prescricoes_migradas: 0,
        validacoes_migradas: 0,
        erros: ['Migração desabilitada em modo demonstração — dados demo nunca são enviados a um backend real.'],
        duracao_ms: 0,
      };
    }
    if (!API_URL_CONFIGURED) {
      return {
        prescricoes_migradas: 0,
        validacoes_migradas: 0,
        erros: [backendObrigatorioMsg('Migração de dados locais')],
        duracao_ms: 0,
      };
    }

    // Coleta dados do localStorage
    const prescricoes = coletarPrescricoesLocalStorage();
    const validacoes  = coletarValidacoesLocalStorage();
    const consultas   = coletarConsultasLocalStorage();

    return apiFetch('/api/migration', {
      method: 'POST',
      body: JSON.stringify({ prescricoes, validacoes, consultas }),
    });
  },
};

// ── Helpers de coleta localStorage ────────────────────────────

function coletarPrescricoesLocalStorage(): object[] {
  if (typeof window === 'undefined') return [];
  const keys = ['prescreve_ai_recommendation_registry_v1', 'prescreve_ai_prescricoes'];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {}
  }
  return [];
}

function coletarValidacoesLocalStorage(): object[] {
  if (typeof window === 'undefined') return [];
  const keys = ['prescreve_ai_physician_reviews_v1', 'prescreve_ai_validation_board_v1'];
  const result: object[] = [];
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) result.push(...(JSON.parse(raw) as object[]));
    } catch {}
  }
  return result;
}

function coletarConsultasLocalStorage(): object[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('prescreve_ai_historico');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

// ══════════════════════════════════════════════════════════════
// EXPORTS
// ══════════════════════════════════════════════════════════════

/** Verdadeiro quando NEXT_PUBLIC_API_URL está configurado (sinal bruto — não considera modo demo). */
export const isApiUrlConfigured = API_URL_CONFIGURED;
/** Verdadeiro apenas quando chamadas ao backend real de fato acontecem (nunca em modo demo). */
export const useRealBackend = USE_REAL_BACKEND;
/** @deprecated use `useRealBackend` — mantido para compatibilidade de import; mesmo valor. */
export const isBackendAvailable = USE_REAL_BACKEND;
export const appMode = APP_MODE;
export const isDemoMode = IS_DEMO_MODE;
export const isProductionMode = IS_PRODUCTION_MODE;
