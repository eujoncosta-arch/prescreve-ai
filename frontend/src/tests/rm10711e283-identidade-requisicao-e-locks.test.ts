// RM-107.1.1-E2.8.3 — (A) requisição amarrada à identidade da aba (api-client real); (B) locks: aquisição que falha, ordem, descarte com pendência nova.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Consultation } from '@/lib/types';

const tok = (sub: string) => { const b = (o: unknown) => btoa(JSON.stringify(o)).replace(/=/g, ''); return `${b({ alg: 'none' })}.${b({ sub, email: `${sub}@x.com`, perfil: 'MEDICO' })}.x`; };
async function api() {
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'development'); vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.exemplo.com'); vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'false');
  vi.resetModules(); return import('@/lib/api-client');
}
const resp = (status: number, corpo: unknown = {}) => ({ ok: status < 400, status, text: async () => JSON.stringify(corpo), json: async () => corpo });
beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('E2.8.3 — requisição amarrada à identidade da aba', () => {
  it('token de OUTRO usuário no armazenamento compartilhado ⇒ a requisição NÃO é enviada (IdentidadeAlteradaError)', async () => {
    const { authApi, consultaApi } = await api(); const f = vi.fn(); vi.stubGlobal('fetch', f);
    localStorage.setItem('prescreve_ai_access_token', tok('B')); authApi.definirIdentidadeEsperada('A');
    await expect(consultaApi.criarPrescricao({ consulta_id: 'c', medicamentos: [], idempotency_key: 'k' })).rejects.toMatchObject({ name: 'IdentidadeAlteradaError' });
    expect(f).not.toHaveBeenCalled();
  });
  it('mesma identidade ⇒ envia com o token lido; sem identidade esperada ⇒ comportamento anterior', async () => {
    const { authApi, consultaApi } = await api(); const f = vi.fn().mockResolvedValue(resp(200, { id: 'x' })); vi.stubGlobal('fetch', f);
    localStorage.setItem('prescreve_ai_access_token', tok('A')); authApi.definirIdentidadeEsperada('A');
    await consultaApi.criarPrescricao({ consulta_id: 'c', medicamentos: [], idempotency_key: 'k' });
    expect(f).toHaveBeenCalledTimes(1);
    authApi.definirIdentidadeEsperada(null); localStorage.setItem('prescreve_ai_access_token', tok('B'));
    await consultaApi.criarPrescricao({ consulta_id: 'c', medicamentos: [], idempotency_key: 'k2' }); expect(f).toHaveBeenCalledTimes(2);
  });
  it('/auth/me continua permitido com a identidade esperada divergente (é a própria verificação)', async () => {
    const { authApi } = await api(); const f = vi.fn().mockResolvedValue(resp(200, { id: 'B' })); vi.stubGlobal('fetch', f);
    localStorage.setItem('prescreve_ai_access_token', tok('B')); authApi.definirIdentidadeEsperada('A');
    expect(await authApi.verificarSessao()).toEqual({ ok: true, id: 'B' });
  });
  it('401 e as credenciais já são de outro usuário: NÃO renova com o refresh token alheio e NÃO apaga as credenciais dele', async () => {
    const { authApi, consultaApi } = await api();
    localStorage.setItem('prescreve_ai_access_token', tok('A')); localStorage.setItem('prescreve_ai_refresh_token', 'refresh-de-A'); authApi.definirIdentidadeEsperada('A');
    const f = vi.fn().mockImplementationOnce(async () => { localStorage.setItem('prescreve_ai_access_token', tok('B')); localStorage.setItem('prescreve_ai_refresh_token', 'refresh-de-B'); return resp(401, 'expirado'); });
    vi.stubGlobal('fetch', f);
    await expect(consultaApi.criarPrescricao({ consulta_id: 'c', medicamentos: [], idempotency_key: 'k' })).rejects.toMatchObject({ name: 'IdentidadeAlteradaError' });
    expect(f).toHaveBeenCalledTimes(1);                                                      // sem chamada de refresh nem retry
    expect(localStorage.getItem('prescreve_ai_access_token')).toBe(tok('B')); expect(localStorage.getItem('prescreve_ai_refresh_token')).toBe('refresh-de-B');   // credenciais de B intactas
  });
  it('o refresh devolve a conta ERRADA ⇒ o retry NÃO é enviado', async () => {
    const { authApi, consultaApi } = await api();
    localStorage.setItem('prescreve_ai_access_token', tok('A')); localStorage.setItem('prescreve_ai_refresh_token', 'r'); authApi.definirIdentidadeEsperada('A');
    const f = vi.fn().mockResolvedValueOnce(resp(401)).mockResolvedValueOnce(resp(200, { access_token: tok('B'), refresh_token: 'rB' }));
    vi.stubGlobal('fetch', f);
    await expect(consultaApi.criarPrescricao({ consulta_id: 'c', medicamentos: [], idempotency_key: 'k' })).rejects.toMatchObject({ name: 'IdentidadeAlteradaError' });
    expect(f).toHaveBeenCalledTimes(2);                                                      // POST original + refresh; nenhum retry sob B
  });
  it('a falha é classificada como "interrompida" (não enviada, nunca confirmada) e NÃO é retentada automaticamente', async () => {
    const { IdentidadeAlteradaError, classificarErroDeSincronizacao, isRetryable } = await import('@/lib/sync-engine');
    const e = new IdentidadeAlteradaError(); expect(classificarErroDeSincronizacao(e)).toBe('interrompida'); expect(isRetryable(e)).toBe(false);
  });
});

// ── lock de envio (Web Locks): comportamento de `comExclusao` (E2.8.4: o lock NÃO é mais mecanismo de armazenamento; só exclui envio/descarte) ──
type Mod = typeof import('@/lib/pendencias-locais');
function locksFake() {
  const filas = new Map<string, Promise<unknown>>(); const detidos = new Set<string>();
  const request = async (nome: string, opts: { ifAvailable?: boolean }, cb: (l: unknown) => unknown) => {
    if (opts.ifAvailable && detidos.has(nome)) return cb(null);
    const anterior = filas.get(nome) ?? Promise.resolve();
    const minha = anterior.catch(() => undefined).then(async () => { detidos.add(nome); try { return await cb({ nome }); } finally { detidos.delete(nome); } });
    filas.set(nome, minha); return minha;
  };
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true }); return { detidos };
}
async function aba(): Promise<Mod> { vi.resetModules(); return import('@/lib/pendencias-locais'); }

describe('E2.8.4 — lock de envio: aquisição que falha, exceções e callbacks assíncronos', () => {
  it('falha ao ADQUIRIR o lock (ex.: SecurityError) ⇒ executa em modo degradado DECLARADO (semExclusao), nunca lança nem trava', async () => {
    Object.defineProperty(navigator, 'locks', { value: { request: async () => { throw new DOMException('insecure', 'SecurityError'); } }, configurable: true });
    const t = await aba();
    expect(await t.comExclusao('n', () => 'v', { ifAvailable: true })).toMatchObject({ executou: true, valor: 'v', semExclusao: true });
  });
  it('sem Web Locks: executa e DECLARA semExclusao; exclusaoMutuaDisponivel() é falso', async () => {
    Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
    const t = await aba(); expect(t.exclusaoMutuaDisponivel()).toBe(false);
    expect(await t.comExclusao('n', () => 1)).toMatchObject({ executou: true, valor: 1, semExclusao: true });
  });
  it('exceção/rejeição DENTRO do lock é propagada e o lock é liberado', async () => {
    const { detidos } = locksFake(); const t = await aba();
    await expect(t.comExclusao('n', async () => { throw new Error('boom'); })).rejects.toThrow('boom'); expect(detidos.size).toBe(0);
    await expect(t.comExclusao('n', () => Promise.reject(new Error('rej')))).rejects.toThrow('rej');
    expect(await t.comExclusao('n', () => 'ok')).toMatchObject({ executou: true, valor: 'ok' });
  });
  it('callback assíncrono é AGUARDADO: o lock só é liberado depois que a promessa termina; ifAvailable com lock ocupado ⇒ {executou:false}', async () => {
    locksFake(); const t = await aba(); const eventos: string[] = [];
    const p1 = t.comExclusao('n', async () => { eventos.push('p1-inicio'); await new Promise((r) => setTimeout(r, 20)); eventos.push('p1-fim'); });
    await new Promise((r) => setTimeout(r, 2));
    expect(await t.comExclusao('n', () => 'nao', { ifAvailable: true })).toEqual({ executou: false });
    await p1; expect(eventos).toEqual(['p1-inicio', 'p1-fim']);
  });
  it('envio e descarte seguem a mesma ordem de aquisição (envio → transação) e terminam: sem deadlock', async () => {
    locksFake(); const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico('A', [{ id: 'x', status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { itens: [{ id: 'i' }] }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'b' }, prescricao: { status: 'failed', attempts: 1 } } } as unknown as Consultation]);
    const envio = t1.comExclusao(t1.lockEnvio('A', 'x'), async () => { await t1.registrarEstadosDeSync('A', 'x', { prescricao: { status: 'failed', attempts: 2 } as never }); await new Promise((r) => setTimeout(r, 30)); }, { ifAvailable: true });
    const descarte = t2.descartarPendenciasAtomico('A');
    const r = await Promise.race([Promise.all([envio, descarte]), new Promise<'deadlock'>((res) => setTimeout(() => res('deadlock'), 2000))]);
    expect(r).not.toBe('deadlock');
  });
});
