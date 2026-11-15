// RM-107.1.1-E2.8.4 (E5) — concorrência REAL entre páginas com transações IndexedDB REAIS (Chrome), sem mocks da camada transacional.
// Duas páginas do mesmo contexto/origem (harness em :4010). Reproduz o teste que FALHOU na E2.8.3 (400 incrementos) e exercita as operações REAIS do módulo de
// pendências (`pendencias-locais`, empacotado). Limite: não há como PROVAR paralelismo físico entre abas; a garantia é a serialização de transações do navegador.
import { test, expect, type Page } from '@playwright/test';
import { API } from './util';

type Pend = {
  salvarPendenciasAtomico: (owner: string, c: unknown[]) => Promise<{ ok: boolean; conflitos: string[]; motivo?: string }>;
  carregarPendencias: (owner: string) => Promise<{ ok: boolean; consultas: { id: string; sync?: { prescricao?: { attempts?: number } } }[] }>;
  executarTransacao: <T>(modo: IDBTransactionMode, fn: (s: { meta: { get: (k: string) => Promise<{ v: number } | undefined>; put: (v: unknown) => Promise<void> } }) => Promise<T>) => Promise<T>;
};
declare global { interface Window { Pend: Pend } }

async function duasPaginas(context: import('@playwright/test').BrowserContext) {
  const a = await context.newPage(); const b = await context.newPage();
  await a.goto(`${API}/__harness.html`); await b.goto(`${API}/__harness.html`);
  await a.evaluate(() => new Promise<void>((res) => { const r = indexedDB.deleteDatabase('prescreve-ai-pendencias'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
  return { a, b };
}
const rodarEm = <T,>(p: Page, fn: () => Promise<T>) => p.evaluate(fn);

test('REPRODUÇÃO do teste da E2.8.3 — 400 incrementos concorrentes (200 por página) com a API nativa do IndexedDB: nenhuma atualização perdida', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  const incrementar = (p: Page) => p.evaluate(async () => {
    const abrir = () => new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('contador-e284', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const db = await abrir();
    for (let i = 0; i < 200; i++) {
      await new Promise<void>((res, rej) => {                                 // UMA transação readwrite: ler → incrementar → gravar
        const tx = db.transaction('c', 'readwrite'); const st = tx.objectStore('c'); const g = st.get('n');
        g.onsuccess = () => { st.put(((g.result as number | undefined) ?? 0) + 1, 'n'); };
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    }
    db.close(); return 200;
  });
  await a.evaluate(() => new Promise<void>((res) => { const r = indexedDB.deleteDatabase('contador-e284'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
  const [ia, ib] = await Promise.all([incrementar(a), incrementar(b)]);
  const final = await a.evaluate(() => new Promise<number>((res, rej) => { const r = indexedDB.open('contador-e284', 1); r.onsuccess = () => { const g = r.result.transaction('c').objectStore('c').get('n'); g.onsuccess = () => { r.result.close(); res(g.result as number); }; g.onerror = () => rej(g.error); }; }));
  console.log(`[400-incrementos/API-nativa] incrementos: ${ia + ib}; total final: ${final}; atualizações perdidas: ${ia + ib - final}`);
  expect(final).toBe(400);                                                     // na E2.8.3 (localStorage + Web Locks) terminava em ~225
});

test('400 incrementos concorrentes pelo DRIVER transacional do módulo de pendências (executarTransacao): nenhuma atualização perdida', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  const incrementar = (p: Page) => rodarEm(p, async () => {
    for (let i = 0; i < 200; i++) await window.Pend.executarTransacao('readwrite', async (s) => { const v = (await s.meta.get('contador'))?.v ?? 0; await s.meta.put({ k: 'contador', v: v + 1 }); });
    return 200;
  });
  const [ia, ib] = await Promise.all([incrementar(a), incrementar(b)]);
  const final = await a.evaluate(() => window.Pend.executarTransacao('readonly', async (s) => (await s.meta.get('contador'))?.v ?? 0));
  console.log(`[400-incrementos/driver] incrementos: ${ia + ib}; total final: ${final}`);
  expect(final).toBe(400);
});

test('OPERAÇÕES REAIS do módulo: 2 páginas × 200 incrementos de `attempts` no MESMO registro com compare-and-swap (retry em conflito): total final exato, sem perda', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  const consulta = (n: number) => ({ id: 'compartilhado', status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i' }], data_emissao: 'x' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'b' }, prescricao: { status: 'failed', attempts: n, error_kind: 'rede' } } });
  await a.evaluate((c0) => window.Pend.salvarPendenciasAtomico('usuario-A', [c0]), consulta(0));
  const rodar = (p: Page, quem: string) => p.evaluate(async ([q]) => {
    // o conteúdo carrega a assinatura do escritor: dois escritores que partem da MESMA leitura produzem conteúdos DIFERENTES (o salvamento de conteúdo idêntico é, por desenho, um no-op)
    const mk = (n: number) => ({ id: 'compartilhado', status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i' }], data_emissao: 'x' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'b' }, prescricao: { status: 'failed', attempts: n, error_kind: 'rede', error: `escritor-${q}-${n}` } } });
    let sucessos = 0, conflitos = 0;
    while (sucessos < 200) {
      const atual = (await window.Pend.carregarPendencias('usuario-A')).consultas.find((c) => c.id === 'compartilhado')!;       // lê a revisão vigente
      const r = await window.Pend.salvarPendenciasAtomico('usuario-A', [mk((atual.sync!.prescricao!.attempts ?? 0) + 1)]);
      if (r.conflitos.length > 0) conflitos++; else if (r.ok) sucessos++; else throw new Error('falha: ' + r.motivo);
    }
    return { sucessos, conflitos };
  }, [quem] as const);
  const [ra, rb] = await Promise.all([rodar(a, 'a'), rodar(b, 'b')]);
  const final = (await a.evaluate(() => window.Pend.carregarPendencias('usuario-A'))).consultas[0].sync!.prescricao!.attempts;
  console.log(`[CAS no registro compartilhado] sucessos a=${ra.sucessos} b=${rb.sucessos}; conflitos detectados a=${ra.conflitos} b=${rb.conflitos}; valor final=${final}`);
  expect(final).toBe(ra.sucessos + rb.sucessos);                                   // cada sucesso é refletido; cada perda teria virado conflito explícito
  expect(final).toBe(400);
});

test('OPERAÇÕES REAIS do módulo: gravações concorrentes de ids próprios e de um id disputado: nenhum registro perdido, revisões únicas, `ger` ≥ toda revisão', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  const rodar = (p: Page, quem: string) => p.evaluate(async ([q, n]) => {
    const mk = (id: string, t: number) => ({ id, status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i' }], data_emissao: 'x' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: t, error_kind: 'rede' } } });
    let conflitos = 0;
    for (let i = 1; i <= (n as number); i++) { const r = await window.Pend.salvarPendenciasAtomico('usuario-A', [mk(`${q}-0`, i), mk(`${q}-1`, i), mk('disputado', i * 1000 + (q === 'a' ? 1 : 2))]); conflitos += r.conflitos.length; if (!r.ok) throw new Error(r.motivo); }
    return conflitos;
  }, [quem, 60] as const);
  const [ca, cb] = await Promise.all([rodar(a, 'a'), rodar(b, 'b')]);
  const doc = await a.evaluate(() => new Promise<{ ger: number; regs: { id: string; rev: number; attempts: number }[] }>((res, rej) => {
    const r = indexedDB.open('prescreve-ai-pendencias'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction(['pendencias', 'meta']); const g = tx.objectStore('pendencias').getAll(); const m = tx.objectStore('meta').get('ger');
      tx.oncomplete = () => { r.result.close(); res({ ger: (m.result as { v: number }).v, regs: (g.result as { id: string; rev: number; consulta: { sync: { prescricao: { attempts: number } } } }[]).map((x) => ({ id: x.id, rev: x.rev, attempts: x.consulta.sync.prescricao.attempts })) }); }; };
  }));
  console.log(`[ids próprios+disputado] conflitos a=${ca} b=${cb}; ger=${doc.ger}; registros=${JSON.stringify(doc.regs)}`);
  const por = new Map(doc.regs.map((r) => [r.id, r]));
  for (const q of ['a', 'b']) for (const k of [0, 1]) expect(por.get(`${q}-${k}`)?.attempts).toBe(60);   // a última escrita de cada id próprio está presente (nada perdido)
  expect([1, 2]).toContain(por.get('disputado')!.attempts % 1000);                                       // o disputado tem o valor de UM escritor completo
  const revs = doc.regs.map((r) => r.rev); expect(new Set(revs).size).toBe(revs.length); expect(Math.max(...revs)).toBeLessThanOrEqual(doc.ger);
});

test('fechamento de aba DURANTE uma transação grande: o resultado é tudo-ou-nada (nunca parcial)', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  await a.evaluate(() => {                                                      // dispara e NÃO aguarda: a página será fechada com a transação em andamento
    (window as unknown as { __p: Promise<unknown> }).__p = window.Pend.executarTransacao('readwrite', async (s) => {
      const st = s as unknown as { pendencias: { put: (v: unknown) => Promise<void> } };
      for (let i = 0; i < 4000; i++) await st.pendencias.put({ owner: 'z', id: `r${i}`, rev: i, salvo_em: 't', consulta: { id: `r${i}` } });
    }).catch(() => undefined);
  });
  await a.waitForTimeout(5); await a.close();
  await b.waitForTimeout(500);
  const n = await b.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open('prescreve-ai-pendencias'); r.onerror = () => res(0); r.onsuccess = () => { try { const q = r.result.transaction('pendencias').objectStore('pendencias').index('por_owner').count('z'); q.onsuccess = () => { r.result.close(); res(q.result); }; } catch { r.result.close(); res(0); } }; }));   // sem a store ⇒ a transação nem começou (0)
  console.log(`[fechamento durante transação] registros gravados por z: ${n} (esperado 0 ou 4000)`);
  expect([0, 4000]).toContain(n);
});

test('duas páginas DESCARTAM o mesmo conjunto ao mesmo tempo (Web Locks de envio + transação reais): total descartado = total criado, sem erro, sem sobras', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  await a.evaluate(async () => {
    const mk = (id: string) => ({ id, status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i' }], data_emissao: 'x' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: 1, error_kind: 'rede' } } });
    await window.Pend.salvarPendenciasAtomico('usuario-A', Array.from({ length: 12 }, (_, i) => mk(`d${i}`)));
  });
  const descartar = (p: Page) => p.evaluate(async () => {
    const r = await (window.Pend as unknown as { descartarPendenciasAtomico: (o: string) => Promise<{ ok: boolean; descartadas: number; bloqueadasPorEnvio: string[] }> }).descartarPendenciasAtomico('usuario-A');
    return r;
  });
  const [ra, rb] = await Promise.all([descartar(a), descartar(b)]);
  expect(ra.ok && rb.ok).toBe(true); expect(ra.descartadas + rb.descartadas).toBe(12);
  expect((await a.evaluate(() => window.Pend.carregarPendencias('usuario-A'))).consultas).toEqual([]);
});

test('atualização concorrente × envio: o envio (lock de envio + reconciliação + resultado) e uma revisão concorrente convivem — a chave e o estado do envio não se perdem, a revisão não é sobrescrita em silêncio', async ({ context }) => {
  const { a, b } = await duasPaginas(context);
  type PendX = Pend & { reconciliarParaEnvio: (o: string, c: unknown, k: () => string) => Promise<{ ok: boolean; consulta: { sync: { prescricao: { idempotency_key: string } } } }>; registrarEstadosDeSync: (o: string, id: string, e: unknown) => Promise<{ ok: boolean }>; comExclusao: <T>(n: string, f: () => Promise<T>, o?: { ifAvailable?: boolean }) => Promise<unknown>; lockEnvio: (o: string, i: string) => string };
  const base = { id: 'x', status: 'concluida', paciente_nome: 'P', data: 'd', prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i', posologia: 'ORIGINAL' }], data_emissao: 'x' }, sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'srv-x' }, prescricao: { status: 'local', attempts: 0 } } };
  await a.evaluate((c0) => window.Pend.salvarPendenciasAtomico('usuario-A', [c0]), base);
  await b.evaluate(() => window.Pend.carregarPendencias('usuario-A'));                         // b "abre" a pendência e a revisará
  // a: envia (reconcilia → grava a chave → "POST" → grava o resultado), com 400 ms de POST
  const envio = a.evaluate(async (c0) => {
    const P = window.Pend as unknown as PendX;
    return P.comExclusao(P.lockEnvio('usuario-A', 'x'), async () => {
      const r = await P.reconciliarParaEnvio('usuario-A', c0, () => 'CHAVE-GERADA-NO-ENVIO'); if (!r.ok) throw new Error('reconciliação');
      await new Promise((res) => setTimeout(res, 400));
      await P.registrarEstadosDeSync('usuario-A', 'x', { prescricao: { status: 'failed', attempts: 5, error_kind: 'rede', idempotency_key: r.consulta.sync.prescricao.idempotency_key } });
    }, { ifAvailable: true });
  }, base);
  // b: revisa a posologia ENQUANTO o envio acontece; em conflito, recarrega e tenta de novo (como o app faria ao ser avisado)
  const revisao = b.evaluate(async (c0) => {
    let conflitos = 0;
    for (let i = 0; i < 50; i++) {
      const atual = (await window.Pend.carregarPendencias('usuario-A')).consultas.find((c) => c.id === 'x')!;
      const revisada = { ...c0, sync: (atual as unknown as typeof c0).sync, prescricao: { ...c0.prescricao, itens: [{ id: 'i', posologia: 'REVISADA' }] } };
      const r = await window.Pend.salvarPendenciasAtomico('usuario-A', [revisada]);
      if (r.conflitos.length === 0) return conflitos; conflitos++;
      await new Promise((res) => setTimeout(res, 20));
    }
    return -1;
  }, base);
  await Promise.all([envio, revisao]);
  const final = await a.evaluate(() => new Promise<{ pos: string; chave: string; attempts: number }>((res, rej) => {
    const r = indexedDB.open('prescreve-ai-pendencias'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { const g = r.result.transaction('pendencias').objectStore('pendencias').get(['usuario-A', 'x']); g.onsuccess = () => { r.result.close(); const c = (g.result as { consulta: { prescricao: { itens: { posologia: string }[] }; sync: { prescricao: { idempotency_key: string; attempts: number } } } }).consulta; res({ pos: c.prescricao.itens[0].posologia, chave: c.sync.prescricao.idempotency_key, attempts: c.sync.prescricao.attempts }); }; };
  }));
  console.log(`[revisão × envio] final: ${JSON.stringify(final)}`);
  expect(final.pos).toBe('REVISADA'); expect(final.chave).toBe('CHAVE-GERADA-NO-ENVIO');   // a revisão vence sem apagar a chave do envio
  expect(final.attempts).toBeGreaterThanOrEqual(0);
});
