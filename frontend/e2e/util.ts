import type { BrowserContext, Page } from '@playwright/test';

export const APP = 'http://localhost:3100/prescreve-ai';
export const API = 'http://localhost:4010';
export const tokenDe = (sub: string) => {
  const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=/g, '');
  return `${b({ alg: 'none' })}.${b({ sub, email: `${sub}@x.com`, perfil: 'MEDICO', exp: Math.floor(Date.now() / 1000) + 7200 })}.x`;
};

const item = { id: 'i1', medicamento: 'Amoxicilina', concentracao: '500 mg', forma_farmaceutica: 'Comprimido', quantidade: '21', posologia: 'Amoxicilina 500 mg 8/8h', via: 'VO', duracao: '7 dias', uso_continuo: false, dose_estruturada: { valor: 500, unidade: 'mg', frequencia: '3x/dia', via: 'VO' } };
export const registro = (owner: string, id: string, rev: number) => ({
  owner, salvo_em: new Date().toISOString(), rev,
  consulta: { id, status: 'concluida', paciente_nome: 'Identificação não retida neste dispositivo', data: '2026-11-10T00:00:00.000Z', prescricao: { tipo: 'simples', paciente: { nome: 'Identificação não retida neste dispositivo' }, medico: { nome: 'M', crm: 'C' }, itens: [item], data_emissao: '2026-11-10T00:00:00.000Z' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: 1, error_kind: 'rede' } } },
});

/** Semeia o armazenamento COMPARTILHADO do contexto (login simulado + pendências) e deixa a página em /login/ (recarregue/abra depois). */
export async function semear(page: Page, sub: string, ids: string[]) {
  await page.goto(`${APP}/login/`);
  await page.evaluate(([tok, regs]) => {
    localStorage.clear();
    localStorage.setItem('prescreve_ai_access_token', tok as string); localStorage.setItem('prescreve_ai_refresh_token', 'r');
    localStorage.setItem('prescreve_ai_pendentes_v2', JSON.stringify({ v: 2, ger: (regs as unknown[]).length, registros: regs }));
  }, [tokenDe(sub), ids.map((id, i) => registro(sub, id, i + 1))] as const);
}
export const abrirPrescricoes = (page: Page) => page.goto(`${APP}/prescricoes/`);
export const cartao = (page: Page, id: string) => page.locator(`[data-testid="pendente-${id}"]`);
export const reenviar = (page: Page, id: string) => cartao(page, id).getByRole('button', { name: 'Reenviar ao servidor' });
export const toast = (page: Page, texto: RegExp | string) => page.locator('[data-sonner-toast]', { hasText: texto });

type Log = { evento: string; chave?: string; sub?: string; id?: string; novo?: boolean }[];
export const logServidor = async (ctx: BrowserContext) => (await (await ctx.request.get(`${API}/__log`)).json()) as { log: Log; criacoes: number };
export const configurar = async (ctx: BrowserContext, c: object) => { await ctx.request.post(`${API}/__config`, { data: c }); };
export const zerarServidor = async (ctx: BrowserContext) => { await ctx.request.get(`${API}/__reset`); };
export const recebidos = (l: Log) => l.filter((e) => e.evento === 'recebido');
/** Lê o IndexedDB DIRETAMENTE (API nativa, independente do código do app). Devolve null se o banco ainda não existe (não o cria). */
export const armazenado = (page: Page) => page.evaluate(async () => {
  const bancos = await indexedDB.databases();
  if (!bancos.some((b) => b.name === 'prescreve-ai-pendencias')) return null;
  const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('prescreve-ai-pendencias'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  try {
    if (!db.objectStoreNames.contains('pendencias')) return null;
    const tx = db.transaction(['pendencias', 'meta'], 'readonly');
    const pedido = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const registros = await pedido(tx.objectStore('pendencias').getAll()) as { owner: string; id: string; rev: number; consulta: { id: string; sync: { prescricao?: { idempotency_key?: string; status?: string; attempts?: number; error_kind?: string } } } }[];
    const ger = ((await pedido(tx.objectStore('meta').get('ger'))) as { v: number } | undefined)?.v ?? 0;
    return { ger, registros };
  } finally { db.close(); }
});
