// RM-107.1.1-E2.8 → E2.8.4 — Retenção segura, propriedade e minimização das prescrições/consultas locais PENDENTES, agora em armazenamento TRANSACIONAL.
//
// MODELO DE AMEAÇA (limites — leia antes de confiar):
//  - O armazenamento é o IndexedDB do navegador. QUALQUER pessoa/script com acesso ao perfil do navegador consegue LER esses dados (DevTools);
//    isolamento por proprietário aqui impede que a APLICAÇÃO apresente, revise ou reenvie dados de outro usuário — NÃO é proteção criptográfica
//    e NÃO impede leitura direta do armazenamento. Nenhuma criptografia própria é implementada nem afirmada.
//  - A principal proteção é a MINIMIZAÇÃO: persiste-se apenas o necessário para recuperar/sincronizar (ver `minimizarConsultaParaPersistencia`).
//  - O proprietário é o `sub` do token, usado SOMENTE depois de a sessão ser verificada pelo servidor (ver AppProvider). A mera presença de um
//    `owner` no registro não autoriza nada: a restauração, a revisão e o envio comparam com a identidade verificada da sessão atual.
//  - Registros LEGADOS (formato v1, sem proprietário) ficam em QUARENTENA (store `legado`): nunca são carregados nem atribuídos ao usuário atual
//    automaticamente. Só há dois caminhos explícitos: descarte confirmado, ou verificação de propriedade pelo SERVIDOR (apenas com `backend_id`).
//  - Expiração de sessão e logout NÃO apagam pendências; o descarte é sempre uma ação explícita.
// Consistência entre abas (E2.8.4): TODA leitura-modificação-gravação é uma única transação IndexedDB (ver `pendencias-idb.ts`); a revisão `rev` é
// comparada DENTRO da transação. Web Locks são usados SOMENTE para o lock de envio por consulta (exclusão de envio/descarte), nunca como atomicidade
// de armazenamento. Este módulo não faz chamadas de rede e não toca motores, doses ou regras clínicas.

import type { Consultation, Prescription } from './types';
import { executarTransacao, classificarErro, type MotivoFalhaArmazenamento, type Stores } from './pendencias-idb';

/** Chaves do `localStorage` ANTIGO: só existem como FONTE da migração (E2.8.4). Nenhum código grava mais nelas. */
export const KEY_PENDENTES_V2 = 'prescreve_ai_pendentes_v2';
export const KEY_PENDENTES_LEGADO = 'prescreve_ai_consultas_pendentes';
export const ROTULO_IDENTIFICACAO_NAO_RETIDA = 'Identificação não retida neste dispositivo';

/** Registro persistido. `rev`: contador monotônico do banco (store `meta`), nunca reutilizado; base do compare-and-swap DENTRO da transação. */
export interface RegistroPendente { owner: string; id: string; rev: number; salvo_em: string; consulta: Consultation }
interface RegistroLegado { id: string; salvo_em: string; consulta: Consultation }

/** Resultado explícito de operações de armazenamento: NUNCA sucesso simulado. */
export interface ResultadoArmazenamento { ok: boolean; motivo?: MotivoFalhaArmazenamento; detalhe?: string }
const falha = (e: unknown): { ok: false; motivo: MotivoFalhaArmazenamento; detalhe: string } => { const f = classificarErro(e); return { ok: false, motivo: f.motivo, detalhe: f.message }; };

/** Consulta com algo ainda NÃO confirmado pelo servidor que só existe neste dispositivo. */
export function consultaTemPendenciaLocal(c: Consultation): boolean {
  const status = c.sync?.consulta?.status;
  if (status && status !== 'synced') return true;
  const p = c.sync?.prescricao;
  return !!c.prescricao?.itens?.length && !!p && p.status !== 'synced';
}

const consultaSincronizada = (c: Consultation): boolean => c.sync?.consulta?.status === 'synced' && !!c.sync.consulta.backend_id;

/**
 * Minimização (matriz campo × necessidade no relatório E2.8).
 * Sempre removidos: CPF, endereço, data de nascimento e demais dados cadastrais do paciente; apoio diagnóstico, plano terapêutico, segurança,
 * prognóstico e detalhes recuperados do backend (não são necessários para recuperar nem sincronizar).
 * Consulta já sincronizada: também saem `anamnese`, diagnóstico/risco e o nome do paciente (o servidor já os tem).
 * Consulta não sincronizada: mantém `anamnese`, `diagnostico_estruturado` e `risco_calculado` (necessários para o envio) e o nome.
 */
export function minimizarConsultaParaPersistencia(c: Consultation): Consultation {
  const sync = consultaSincronizada(c);
  const p = c.prescricao;
  const prescricao: Prescription | undefined = p ? {
    ...(p.id ? { id: p.id } : {}), tipo: p.tipo,
    paciente: { nome: sync ? ROTULO_IDENTIFICACAO_NAO_RETIDA : (p.paciente?.nome ?? '') },
    medico: { nome: p.medico?.nome ?? '', crm: p.medico?.crm ?? '', ...(p.medico?.uf ? { uf: p.medico.uf } : {}) },
    itens: p.itens, ...(p.orientacoes_gerais ? { orientacoes_gerais: p.orientacoes_gerais } : {}), ...(p.retorno ? { retorno: p.retorno } : {}),
    data_emissao: p.data_emissao,
    // RM-108: a emissão e as justificativas ficam registradas; o documento completo não (contém CPF/endereço).
    ...(p.emitida ? { emitida: true, documento_nao_retido: true } : {}),
    ...(p.alertas_justificados?.length ? { alertas_justificados: p.alertas_justificados } : {}),
  } : undefined;
  return {
    id: c.id, status: c.status, data: c.data,
    paciente_nome: sync ? ROTULO_IDENTIFICACAO_NAO_RETIDA : c.paciente_nome,
    ...(sync ? {} : {
      ...(c.anamnese ? { anamnese: c.anamnese } : {}),
      ...(c.diagnostico_estruturado ? { diagnostico_estruturado: c.diagnostico_estruturado } : {}),
      ...(c.risco_calculado ? { risco_calculado: c.risco_calculado } : {}),
    }),
    ...(prescricao ? { prescricao } : {}),
    ...(c.sync ? { sync: c.sync } : {}),
    ...(c.temPrescricaoNoBackend !== undefined ? { temPrescricaoNoBackend: c.temPrescricaoNoBackend } : {}),
  } as Consultation;
}

/** Um `syncing` persistido seria uma mentira após o reload (não há requisição em voo). */
export function normalizarConsultaRestaurada(c: Consultation): Consultation {
  let r = c;
  if (r.sync?.consulta?.status === 'syncing') {
    r = { ...r, sync: { ...r.sync, consulta: { ...r.sync.consulta, status: 'failed', error: 'Sincronização interrompida (recarregamento da página) — tentando novamente' } } };
  }
  if (r.sync?.prescricao?.status === 'syncing') {
    r = { ...r, sync: { ...r.sync, prescricao: { ...r.sync.prescricao, status: 'failed', error_kind: 'interrompida', error: 'Envio da prescrição interrompido (recarregamento da página) — não confirmado pelo servidor' } } };
  }
  return r;
}

/** O usuário atual pode agir (ver/revisar/reenviar) sobre esta consulta? Consulta criada na sessão (sem marcador) é do usuário atual; com marcador, só o proprietário. */
export function consultaPertenceAoUsuario(c: Pick<Consultation, 'proprietario_id'>, usuarioId: string | null | undefined): boolean {
  if (!usuarioId) return false;
  return !c.proprietario_id || c.proprietario_id === usuarioId;
}

// ── revisões vistas por ESTA aba (memória; a comparação acontece DENTRO da transação) ─────────────────────────────────────────────────────────
// `vistos[owner::id]` = revisão que esta aba leu/gravou por último. Se, dentro da transação, o registro tem outra revisão, outra aba o alterou depois do que
// esta aba viu ⇒ a escrita é RECUSADA (conflito). Registro ausente que a aba já viu ⇒ removido/concluído em outra aba (não ressuscita).
const vistos = new Map<string, number>();
let fabricaDosVistos: unknown = null;
/** As revisões vistas só valem para o banco (fábrica `indexedDB`) com que foram lidas; em produção a fábrica é constante (no-op). */
const alinharVistos = (): void => { if (typeof indexedDB !== 'undefined' && fabricaDosVistos !== indexedDB) { vistos.clear(); fabricaDosVistos = indexedDB; } };
const chaveVisto = (owner: string, id: string) => `${owner}::${id}`;
/** Apenas testes: simula uma aba nova (sem memória do que leu). */
export function __resetarVistosParaTeste(): void { vistos.clear(); }

const lerGer = async (s: Stores): Promise<number> => (await s.meta.get<{ k: string; v: number }>('ger'))?.v ?? 0;
const gravarGer = (s: Stores, v: number) => s.meta.put({ k: 'ger', v });
/** Serialização CANÔNICA (chaves ordenadas): a igualdade de conteúdo não pode depender da ordem das propriedades (migração/estruturas antigas). */
const json = (c: unknown): string => JSON.stringify(c, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))) : v));

// ── salvar / carregar / contar ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface ResultadoSalvar extends ResultadoArmazenamento { conflitos: string[] }

/**
 * Salva as pendências do PROPRIETÁRIO numa ÚNICA transação (leitura + compare-and-swap + gravação). Registros de OUTROS proprietários nunca são tocados;
 * registros do proprietário ausentes da memória são MANTIDOS. Por consulta em memória:
 *  - sem registro armazenado: cria (se pendente) — a menos que esta aba já o tenha visto (removido em outra aba ⇒ conflito, não ressuscita);
 *  - conteúdo idêntico: nada a gravar (adota a revisão armazenada);
 *  - revisão armazenada ≠ revisão vista por esta aba: CONFLITO (não sobrescreve);
 *  - caso contrário grava com `rev = ++ger`, ou remove se deixou de ser pendente.
 */
export async function salvarPendenciasAtomico(owner: string, consultas: Consultation[], agora: () => string = () => new Date().toISOString()): Promise<ResultadoSalvar> {
  if (!owner) return { ok: false, motivo: 'erro', conflitos: [] };
  alinharVistos();
  try {
    const r = await executarTransacao('readwrite', async (s) => {
      let ger = await lerGer(s); const conflitos: string[] = [];
      const aplicar: (() => void)[] = [];
      for (const c of consultas) {
        const pend = consultaTemPendenciaLocal(c); const k = chaveVisto(owner, c.id);
        const atual = await s.pendencias.get<RegistroPendente>([owner, c.id]);
        if (!atual) {
          if (!pend) { aplicar.push(() => vistos.delete(k)); continue; }
          if (vistos.has(k)) { conflitos.push(c.id); continue; }                       // removido/concluído em outra aba: não ressuscita
          const rev = ++ger; await s.pendencias.put({ owner, id: c.id, rev, salvo_em: agora(), consulta: minimizarConsultaParaPersistencia(c) } satisfies RegistroPendente);
          aplicar.push(() => vistos.set(k, rev)); continue;
        }
        const min = minimizarConsultaParaPersistencia(c);
        if (pend && json(min) === json(atual.consulta)) { aplicar.push(() => vistos.set(k, atual.rev)); continue; }   // idêntico: sem escrita, sem falso conflito
        if (vistos.get(k) !== atual.rev) { conflitos.push(c.id); continue; }              // outra aba alterou depois do que esta aba viu
        if (!pend) { await s.pendencias.delete([owner, c.id]); aplicar.push(() => vistos.delete(k)); continue; }
        const rev = ++ger; await s.pendencias.put({ owner, id: c.id, rev, salvo_em: agora(), consulta: min } satisfies RegistroPendente);
        aplicar.push(() => vistos.set(k, rev));
      }
      await gravarGer(s, ger);
      return { conflitos, aplicar };
    });
    r.aplicar.forEach((f) => f());                                                          // memória desta aba só muda DEPOIS do commit
    return { ok: true, conflitos: r.conflitos };
  } catch (e) { return { ...falha(e), conflitos: [] }; }
}

/** Pendências do proprietário VERIFICADO (nunca de outro). Cada consulta recebe `proprietario_id` em memória. */
export async function carregarPendencias(owner: string): Promise<ResultadoArmazenamento & { consultas: Consultation[] }> {
  if (!owner) return { ok: true, consultas: [] };
  alinharVistos();
  try {
    const regs = await executarTransacao('readonly', (s) => s.pendencias.getAllPorIndice<RegistroPendente>('por_owner', owner));
    for (const r of regs) vistos.set(chaveVisto(owner, r.id), r.rev);
    return { ok: true, consultas: regs.map((r) => ({ ...normalizarConsultaRestaurada(r.consulta), proprietario_id: owner })) };
  } catch (e) { return { ...falha(e), consultas: [] }; }
}

/** Somente contagem (sem PHI). `-1` = armazenamento indisponível (nunca confundir com "zero pendências"). */
export async function contarPendenciasDoProprietario(owner: string): Promise<number> {
  if (!owner) return 0;
  try { return (await executarTransacao('readonly', (s) => s.pendencias.getAllPorIndice<RegistroPendente>('por_owner', owner))).length; } catch { return -1; }
}

/** Registros do proprietário que esta aba tem em memória mas que OUTRA aba alterou/removeu depois do que esta aba viu (para avisar o usuário). */
export async function registrosDefasados(owner: string, ids: string[]): Promise<string[]> {
  if (!owner) return [];
  alinharVistos();
  try {
    const regs = await executarTransacao('readonly', (s) => s.pendencias.getAllPorIndice<RegistroPendente>('por_owner', owner));
    const porId = new Map(regs.map((r) => [r.id, r] as const));
    return ids.filter((id) => { const v = vistos.get(chaveVisto(owner, id)); const r = porId.get(id); return v !== undefined && (!r || r.rev !== v); });
  } catch { return []; }
}

// ── lock de envio (Web Locks): exclusão de ENVIO/DESCARTE por consulta — não é mecanismo de atomicidade de armazenamento ──────────────────────
export const lockEnvio = (owner: string, id: string) => `prescreve-ai:envio:${owner}:${id}`;
type LockManagerLike = { request: <T>(nome: string, opts: { ifAvailable?: boolean; mode?: 'exclusive' }, cb: (lock: unknown) => T | Promise<T>) => Promise<T> };
const gerenciador = (): LockManagerLike | null => {
  if (typeof navigator === 'undefined') return null;
  const l = (navigator as unknown as { locks?: LockManagerLike }).locks;
  return l && typeof l.request === 'function' ? l : null;
};
export const exclusaoMutuaDisponivel = (): boolean => gerenciador() !== null;

/**
 * Executa `fn` com exclusão mútua entre abas. `ifAvailable`: se outra aba já detém o lock, NÃO espera e devolve `{executou:false}`.
 * Sem Web Locks (API ausente — navegador antigo ou contexto NÃO seguro) OU se a AQUISIÇÃO do lock falha (ex.: SecurityError), executa `fn` SEM exclusão e
 * devolve `semExclusao:true` — modo DEGRADADO declarado. Como a chave de idempotência é gravada ATOMICAMENTE antes do POST (transação), o pior caso sem
 * lock é um POST redundante com a MESMA chave (o servidor deduplica). Erros lançados por `fn` propagam e o lock é liberado.
 */
export async function comExclusao<T>(nome: string, fn: () => T | Promise<T>, opts: { ifAvailable?: boolean } = {}): Promise<{ executou: true; valor: T; semExclusao: boolean } | { executou: false }> {
  const g = gerenciador();
  if (!g) return { executou: true, valor: await fn(), semExclusao: true };
  let iniciou = false;
  try {
    const r = await g.request<{ valor: T } | null>(nome, { mode: 'exclusive', ...(opts.ifAvailable ? { ifAvailable: true } : {}) }, async (lock) => { if (!lock) return null; iniciou = true; return { valor: await fn() }; });
    return r ? { executou: true, valor: r.valor, semExclusao: false } : { executou: false };
  } catch (e) {
    if (iniciou) throw e;
    return { executou: true, valor: await fn(), semExclusao: true };
  }
}

// ── descarte ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface ResultadoDescarte extends ResultadoArmazenamento { descartadas: number; bloqueadasPorEnvio: string[]; semWebLocks?: boolean }

/**
 * Descarte explícito das pendências do PRÓPRIO proprietário. NÃO descarta enquanto OUTRA aba está enviando alguma delas (um envio em voo não pode ser
 * cancelado). Sem Web Locks não há como saber se outra aba envia ⇒ o descarte é RECUSADO (`semWebLocks`), nunca feito às cegas. Ordem: locks de envio
 * (só "tenta") → transação que RELÊ os ids e só apaga se não surgiu pendência nova (cujo lock não foi tomado); repete até 3×.
 */
export async function descartarPendenciasAtomico(owner: string): Promise<ResultadoDescarte> {
  if (!owner) return { ok: true, descartadas: 0, bloqueadasPorEnvio: [] };
  if (!exclusaoMutuaDisponivel()) return { ok: false, motivo: 'indisponivel', descartadas: 0, bloqueadasPorEnvio: [], semWebLocks: true };
  const idsDe = async (): Promise<string[]> => (await executarTransacao('readonly', (s) => s.pendencias.getAllPorIndice<RegistroPendente>('por_owner', owner))).map((r) => r.id);
  try {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const snap = await idsDe(); const bloqueadas: string[] = [];
      type Res = { n: number } | 'retry' | 'bloqueado';
      const executar = async (i: number): Promise<Res> => {
        if (i >= snap.length) {
          return executarTransacao('readwrite', async (s) => {
            const regs = await s.pendencias.getAllPorIndice<RegistroPendente>('por_owner', owner);
            if (regs.some((r) => !snap.includes(r.id))) return 'retry' as Res;
            for (const r of regs) await s.pendencias.delete([owner, r.id]);
            return { n: regs.length } as Res;
          }).then((r) => { if (r !== 'retry') for (const k of [...vistos.keys()]) if (k.startsWith(`${owner}::`)) vistos.delete(k); return r; });
        }
        const r = await comExclusao<Res>(lockEnvio(owner, snap[i]), () => executar(i + 1), { ifAvailable: true });
        if (!r.executou) { bloqueadas.push(snap[i]); return 'bloqueado'; }
        return r.valor;
      };
      const res = await executar(0);
      if (res === 'bloqueado') return { ok: true, descartadas: 0, bloqueadasPorEnvio: bloqueadas };
      if (res !== 'retry') return { ok: true, descartadas: res.n, bloqueadasPorEnvio: [] };
    }
    return { ok: true, descartadas: 0, bloqueadasPorEnvio: [] };                          // pendências continuam surgindo: nada é descartado às cegas
  } catch (e) { return { ...falha(e), descartadas: 0, bloqueadasPorEnvio: [] }; }
}

// ── quarentena do legado (sem proprietário) ──────────────────────────────────────────────────────────────────────────────────────────────────
export async function contarRegistrosLegadosSemProprietario(): Promise<number> {
  try { return (await executarTransacao('readonly', (s) => s.legado.count())); } catch { return -1; }
}

export async function descartarLegadosAtomico(): Promise<number> {
  try {
    return await executarTransacao('readwrite', async (s) => { const todos = await s.legado.getAll<RegistroLegado>(); for (const r of todos) await s.legado.delete(r.id); return todos.length; });
  } catch { return 0; }
}

/**
 * Reivindicação de legado: SOMENTE registros com `backend_id` que o SERVIDOR confirma como do proprietário (a verificação de rede ocorre FORA de qualquer
 * transação). Cada confirmado é MOVIDO — `legado` → `pendencias` — na MESMA transação (nunca duplica, nunca perde). Os demais permanecem em quarentena.
 */
export async function reivindicarLegadoVerificado(owner: string, verificar: (backendId: string) => Promise<boolean>): Promise<{ reivindicados: number; mantidosEmQuarentena: number; ok: boolean }> {
  let legado: RegistroLegado[];
  try { legado = await executarTransacao('readonly', (s) => s.legado.getAll<RegistroLegado>()); } catch { return { reivindicados: 0, mantidosEmQuarentena: 0, ok: false }; }
  const aceitos: string[] = [];
  for (const r of legado) {
    const backendId = r.consulta.sync?.consulta?.backend_id;
    let ok = false;
    if (owner && backendId) { try { ok = await verificar(backendId); } catch { ok = false; } }
    if (ok) aceitos.push(r.id);
  }
  if (aceitos.length === 0) return { reivindicados: 0, mantidosEmQuarentena: legado.length, ok: true };
  try {
    const n = await executarTransacao('readwrite', async (s) => {
      let ger = await lerGer(s); let movidos = 0;
      for (const id of aceitos) {
        const l = await s.legado.get<RegistroLegado>(id); if (!l) continue;              // outra aba já moveu/descartou
        if (!(await s.pendencias.get([owner, id]))) { await s.pendencias.put({ owner, id, rev: ++ger, salvo_em: new Date().toISOString(), consulta: minimizarConsultaParaPersistencia(l.consulta) } satisfies RegistroPendente); movidos++; }
        await s.legado.delete(id);
      }
      await gravarGer(s, ger); return movidos;
    });
    return { reivindicados: n, mantidosEmQuarentena: legado.length - n, ok: true };
  } catch { return { reivindicados: 0, mantidosEmQuarentena: legado.length, ok: false }; }
}

// ── reconciliação de envio e registro do resultado ───────────────────────────────────────────────────────────────────────────────────────────
type Recurso = 'consulta' | 'diagnostico' | 'risco' | 'prescricao';
const RECURSOS: Recurso[] = ['consulta', 'diagnostico', 'risco', 'prescricao'];
type EstadoSync = NonNullable<NonNullable<Consultation['sync']>[Recurso]>;
export interface ReconciliacaoEnvio extends ResultadoArmazenamento {
  /** Consulta a enviar: mesmo conteúdo da memória; `sync` com as chaves de idempotência JÁ GRAVADAS (a do armazenamento prevalece) e estados confirmados adotados. */
  consulta: Consultation;
  /** Recursos que o armazenamento já mostra como CONFIRMADOS pelo servidor (outra aba concluiu). */
  confirmadosEmOutraAba: Partial<Record<Recurso, EstadoSync>>;
  /** Nada mais a enviar: consulta e (se houver) prescrição já confirmadas. */
  nadaAEnviar: boolean;
  /** O registro existia para esta aba e DESAPARECEU (concluído/descartado em outra aba): NUNCA reenviar. */
  removidoEmOutraAba?: boolean;
}

/**
 * Reconciliação ANTES do envio, numa ÚNICA transação: adota a chave de idempotência já gravada (aba defasada nunca gera chave nova — duas abas que disputam
 * veem a MESMA chave porque a transação serializa), adota estados já CONFIRMADOS (nunca reverte synced), gera as chaves que faltam e as GRAVA no próprio
 * commit (write-ahead). O envio só pode prosseguir se `ok` — chave não persistida de forma confirmada ⇒ NÃO transmitir. Só toca `sync`; o conteúdo clínico
 * armazenado (possivelmente revisado em outra aba) é preservado.
 */
export async function reconciliarParaEnvio(owner: string, c: Consultation, novaChave: () => string): Promise<ReconciliacaoEnvio> {
  const k = chaveVisto(owner, c.id); alinharVistos();
  try {
    const r = await executarTransacao('readwrite', async (s) => {
      const arm = await s.pendencias.get<RegistroPendente>([owner, c.id]);
      if (!arm && vistos.has(k)) return { removido: true as const };
      const sync: NonNullable<Consultation['sync']> = { ...(c.sync ?? {}) };
      const confirmados: ReconciliacaoEnvio['confirmadosEmOutraAba'] = {};
      for (const rec of RECURSOS) {
        const doDisco = arm?.consulta.sync?.[rec]; const daMemoria = sync[rec];
        if (doDisco?.status === 'synced' && daMemoria?.status !== 'synced') { sync[rec] = { ...doDisco } as never; confirmados[rec] = doDisco as EstadoSync; continue; }
        if (daMemoria?.status === 'synced') continue;
        const chave = doDisco?.idempotency_key ?? daMemoria?.idempotency_key;           // a chave JÁ GRAVADA prevalece
        const obrigatoria = rec === 'consulta' || (rec === 'prescricao' && !!c.prescricao);
        if (obrigatoria || chave) sync[rec] = { ...(daMemoria ?? { status: 'local', attempts: 0 }), idempotency_key: chave ?? novaChave() } as never;
      }
      const consulta = { ...c, sync } as Consultation;
      const consultaOk = sync.consulta?.status === 'synced' && !!sync.consulta.backend_id;
      const prescOk = !c.prescricao || sync.prescricao?.status === 'synced';
      let novaRev: number | null = null;
      if (!(consultaOk && prescOk)) {
        let ger = await lerGer(s); novaRev = ++ger;
        const base = arm ? { ...arm.consulta, sync } as Consultation : minimizarConsultaParaPersistencia(consulta);   // existente: só `sync` muda (conteúdo da outra aba preservado)
        await s.pendencias.put({ owner, id: c.id, rev: novaRev, salvo_em: new Date().toISOString(), consulta: base } satisfies RegistroPendente);
        await gravarGer(s, ger);
      }
      return { removido: false as const, consulta, confirmados, nadaAEnviar: consultaOk && prescOk, novaRev, revAnterior: arm?.rev };
    });
    if (r.removido) return { ok: true, consulta: c, confirmadosEmOutraAba: {}, nadaAEnviar: true, removidoEmOutraAba: true };
    // adota a nova revisão SÓ se esta aba estava em dia; senão a próxima gravação da aba revelará o conflito (sem sobrescrever em silêncio)
    if (r.novaRev !== null && (r.revAnterior === undefined || vistos.get(k) === r.revAnterior)) vistos.set(k, r.novaRev);
    return { ok: true, consulta: r.consulta, confirmadosEmOutraAba: r.confirmados, nadaAEnviar: r.nadaAEnviar };
  } catch (e) { return { ...falha(e), consulta: c, confirmadosEmOutraAba: {}, nadaAEnviar: false }; }
}

/**
 * Persiste o RESULTADO do envio (estados terminais por recurso) numa transação, ANTES de o lock de envio ser liberado. Só atualiza `sync` de um registro
 * EXISTENTE do proprietário; se a consulta deixou de ser pendente (tudo confirmado) o registro é removido.
 */
export async function registrarEstadosDeSync(owner: string, consultaId: string, estados: Partial<Record<Recurso, EstadoSync>>): Promise<ResultadoArmazenamento & { atualizado: boolean }> {
  if (Object.keys(estados).length === 0) return { ok: true, atualizado: false };
  const k = chaveVisto(owner, consultaId); alinharVistos();
  try {
    const r = await executarTransacao('readwrite', async (s) => {
      const atual = await s.pendencias.get<RegistroPendente>([owner, consultaId]);
      if (!atual) return { atualizado: false, rev: null as number | null, antes: undefined as number | undefined, removido: false };
      const consulta = { ...atual.consulta, sync: { ...(atual.consulta.sync ?? {}), ...estados } } as Consultation;
      if (!consultaTemPendenciaLocal(consulta)) { await s.pendencias.delete([owner, consultaId]); return { atualizado: true, rev: null, antes: atual.rev, removido: true }; }
      let ger = await lerGer(s); const rev = ++ger;
      await s.pendencias.put({ owner, id: consultaId, rev, salvo_em: new Date().toISOString(), consulta } satisfies RegistroPendente); await gravarGer(s, ger);
      return { atualizado: true, rev, antes: atual.rev, removido: false };
    });
    if (r.removido) vistos.delete(k);
    else if (r.rev !== null && vistos.get(k) === r.antes) vistos.set(k, r.rev);
    return { ok: true, atualizado: r.atualizado };
  } catch (e) { return { ...falha(e), atualizado: false }; }
}

// ── migração do localStorage (E2.8.4 · E3) ───────────────────────────────────────────────────────────────────────────────────────────────────
export type EstadoMigracao = 'concluida' | 'ja_concluida' | 'bloqueada_ilegivel' | 'falhou';
export interface ResultadoMigracao { estado: EstadoMigracao; copiados: number; quarentena: number; jaExistiam: number; ignorados: number; motivo?: string }

const registroV2Valido = (r: unknown): r is { owner: string; salvo_em?: string; rev?: number; consulta: Consultation } =>
  !!r && typeof r === 'object' && typeof (r as { owner?: unknown }).owner === 'string' && (r as { owner: string }).owner.length > 0
  && !!(r as { consulta?: unknown }).consulta && typeof (r as { consulta: Consultation }).consulta === 'object' && typeof (r as { consulta: Consultation }).consulta.id === 'string';
const temId = (c: unknown): c is Consultation => !!c && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string';

/**
 * Migração IDEMPOTENTE e RECUPERÁVEL do `localStorage` (v2 + v1) para o IndexedDB. Regras: não reatribui dono; legado sem dono vai para a quarentena;
 * não descarta registro sem `backend_id`; não gera chaves; não altera conteúdo; não transmite; copia numa ÚNICA transação (atômica: interrupção = nada
 * aplicado), só registros AUSENTES no destino (reexecução/duas abas não duplicam); valida integralmente; só então marca `concluida` e remove as chaves de
 * origem. Depois de `concluida` o IndexedDB é a ÚNICA fonte de verdade (ninguém mais lê/escreve as chaves antigas). Se não termina, o `localStorage`
 * permanece intacto e a migração é retomada no próximo início. Documento ilegível ⇒ nada é feito nem removido.
 */
export async function migrarLocalStorageParaIdb(): Promise<ResultadoMigracao> {
  const vazio = { copiados: 0, quarentena: 0, jaExistiam: 0, ignorados: 0 };
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return { estado: 'ja_concluida', ...vazio };
  // já concluída: o IndexedDB é a ÚNICA fonte de verdade; as chaves antigas nem são lidas
  try { const m = await executarTransacao('readonly', (st) => st.meta.get<{ estado?: string }>('migracao')); if (m?.estado === 'concluida') return { estado: 'ja_concluida', ...vazio }; } catch (e) { return { estado: 'falhou', ...vazio, motivo: classificarErro(e).message }; }
  let rawV2: string | null; let rawV1: string | null;
  try { rawV2 = localStorage.getItem(KEY_PENDENTES_V2); rawV1 = localStorage.getItem(KEY_PENDENTES_LEGADO); } catch { return { estado: 'falhou', ...vazio, motivo: 'localStorage inacessível' }; }
  type DocV2 = { ger?: number; registros?: unknown[]; v?: number };
  let docV2: DocV2 | null = null; let listaV1: unknown[] | null = null;
  try {
    if (rawV2 !== null) { docV2 = JSON.parse(rawV2) as DocV2; if (!docV2 || docV2.v !== 2 || !Array.isArray(docV2.registros)) throw new Error('v2 inválido'); }
    if (rawV1 !== null) { const p = JSON.parse(rawV1) as unknown; if (!Array.isArray(p)) throw new Error('v1 inválido'); listaV1 = p; }
  } catch { return { estado: 'bloqueada_ilegivel', ...vazio, motivo: 'documento do localStorage ilegível (nada foi alterado nem removido)' }; }

  const v2 = (docV2?.registros ?? []).filter(registroV2Valido);
  const v1 = (listaV1 ?? []).filter(temId);
  const ignorados = ((docV2?.registros ?? []).length - v2.length) + ((listaV1 ?? []).length - v1.length);
  try {
    // 1) cópia atômica (ou "já concluída")
    const copia = await executarTransacao('readwrite', async (s) => {
      const m = await s.meta.get<{ k: string; estado?: string }>('migracao');
      if (m?.estado === 'concluida') return { pulou: true as const };
      const ger = Math.max(await lerGer(s), Number.isFinite(docV2?.ger) ? (docV2!.ger as number) : 0, ...v2.map((r) => r.rev ?? 0));
      let copiados = 0, jaExistiam = 0, quarentena = 0;
      for (const r of v2) {
        if (await s.pendencias.get([r.owner, r.consulta.id])) { jaExistiam++; continue; }
        await s.pendencias.put({ owner: r.owner, id: r.consulta.id, rev: r.rev ?? 0, salvo_em: r.salvo_em ?? new Date(0).toISOString(), consulta: r.consulta } satisfies RegistroPendente); copiados++;
      }
      for (const c of v1) {
        if (await s.legado.get(c.id)) { jaExistiam++; continue; }
        await s.legado.put({ id: c.id, salvo_em: new Date(0).toISOString(), consulta: c } satisfies RegistroLegado); quarentena++;
      }
      await gravarGer(s, ger);
      return { pulou: false as const, copiados, jaExistiam, quarentena };
    });
    if (copia.pulou) return { estado: 'ja_concluida', ...vazio };

    // 2) validação integral (leitura): cada registro de origem existe no destino íntegro (ou foi legitimamente revisado depois: rev maior)
    const invalido = await executarTransacao('readonly', async (s) => {
      for (const r of v2) {
        const d = await s.pendencias.get<RegistroPendente>([r.owner, r.consulta.id]);
        if (!d) return `ausente ${r.owner}/${r.consulta.id}`;
        if (!(d.rev > (r.rev ?? 0) || json(d.consulta) === json(r.consulta))) return `divergente ${r.owner}/${r.consulta.id}`;
      }
      for (const c of v1) {
        if (!(await s.legado.get(c.id)) && (await s.pendencias.getAllPorIndice('por_id', c.id)).length === 0) return `legado ausente ${c.id}`;
      }
      return null;
    });
    if (invalido) return { estado: 'falhou', copiados: copia.copiados, quarentena: copia.quarentena, jaExistiam: copia.jaExistiam, ignorados, motivo: `validação: ${invalido}` };

    // 3) marca concluída e só então remove a origem (idempotente; se interrompido aqui, o próximo início repete 2–3 sem duplicar)
    await executarTransacao('readwrite', (s) => s.meta.put({ k: 'migracao', estado: 'concluida', em: new Date().toISOString(), copiados: copia.copiados, quarentena: copia.quarentena, ignorados }));
    if (ignorados === 0) { try { localStorage.removeItem(KEY_PENDENTES_V2); localStorage.removeItem(KEY_PENDENTES_LEGADO); } catch { /* a origem pode ficar; nunca é lida de novo */ } }
    return { estado: 'concluida', copiados: copia.copiados, quarentena: copia.quarentena, jaExistiam: copia.jaExistiam, ignorados };
  } catch (e) { return { estado: 'falhou', ...vazio, ignorados, motivo: classificarErro(e).message }; }
}
