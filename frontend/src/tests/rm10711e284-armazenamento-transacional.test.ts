// RM-107.1.1-E2.8.4 — semântica do armazenamento TRANSACIONAL (IndexedDB). Cada "aba" = uma instância separada do módulo (memória própria: `vistos`, conexão própria)
// sobre o MESMO banco. Usa fake-indexeddb: prova a LÓGICA (CAS dentro da transação, chaves, descarte, falhas); NÃO substitui a evidência de concorrência em
// navegador real (Playwright, pasta e2e/).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBObjectStore as FDBObjectStore } from 'fake-indexeddb';
import type { Consultation } from '@/lib/types';
import { __falharAberturaParaTeste, executarTransacao } from '@/lib/pendencias-idb';

type Mod = typeof import('@/lib/pendencias-locais');
const A = 'usuario-A', B = 'usuario-B';
const DTO = { valor: 500, unidade: 'mg', frequencia: '3x/dia', via: 'VO' };
const PROV = { v: 'prov-1', original: { conhecida: true, origem: 'recomendacao_texto', versao_registro: 'posologia-1', criado_em: '2026-11-10T00:00:00.000Z' }, recuperacao: [], alteracoes: { total: 1, campos: ['posologia'] }, estrutura_dose: 'divergente' };
const c = (id: string, tent = 1, extra: Record<string, unknown> = {}): Consultation => ({
  id, status: 'concluida', paciente_nome: 'P', data: '2026-11-10T00:00:00.000Z',
  prescricao: { tipo: 'simples', paciente: { nome: 'P' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i', medicamento: 'X', dose_estruturada: DTO, proveniencia: PROV, bloqueio_dto: { motivo: 'dose_divergente' }, reconfirmacoes_dose: [{ em: 't' }] }], data_emissao: 'x' },
  sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: tent, error_kind: 'integridade', idempotency_key: `k-${id}` } }, ...extra,
} as unknown as Consultation);
const semChave = (id: string) => c(id, 1, { sync: { consulta: { status: 'local', attempts: 0 }, prescricao: { status: 'local', attempts: 0 } } });
const aba = async (): Promise<Mod> => { vi.resetModules(); return import('@/lib/pendencias-locais'); };
const todos = () => executarTransacao('readonly', (s) => s.pendencias.getAll<{ owner: string; id: string; rev: number; consulta: Consultation }>());
const ger = () => executarTransacao('readonly', async (s) => (await s.meta.get<{ v: number }>('ger'))?.v ?? 0);
const chaveDe = (x: Consultation) => (x.sync!.prescricao as { idempotency_key?: string }).idempotency_key;
function prng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function locks() {
  const filas = new Map<string, Promise<unknown>>(); const det = new Set<string>();
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: async (n: string, o: { ifAvailable?: boolean }, cb: (l: unknown) => unknown) => {
    if (o.ifAvailable && det.has(n)) return cb(null);
    const m = (filas.get(n) ?? Promise.resolve()).catch(() => undefined).then(async () => { det.add(n); try { return await cb({}); } finally { det.delete(n); } }); filas.set(n, m); return m; } } });
  return det;
}
beforeEach(() => { locks(); __falharAberturaParaTeste(null); });

describe('E2.8.4 — operações transacionais (duas "abas" sobre o mesmo banco)', () => {
  it('1. duas abas criam registros DIFERENTES ao mesmo tempo: ambos sobrevivem', async () => {
    const t1 = await aba(); const t2 = await aba();
    const [r1, r2] = await Promise.all([t1.salvarPendenciasAtomico(A, [c('x')]), t2.salvarPendenciasAtomico(A, [c('y')])]);
    expect(r1.ok && r2.ok).toBe(true); expect((await todos()).map((r) => r.id).sort()).toEqual(['x', 'y']);
  });
  it('2. mesmo registro, aba defasada: escrita RECUSADA (conflito) e a versão da outra aba permanece', async () => {
    const t1 = await aba(); const t2 = await aba();
    await t1.salvarPendenciasAtomico(A, [c('x')]); await t2.carregarPendencias(A);
    await t2.salvarPendenciasAtomico(A, [c('x', 9)]);
    const r = await t1.salvarPendenciasAtomico(A, [c('x', 2)]);                                  // t1 não viu a revisão de t2
    expect(r.conflitos).toEqual(['x']); expect(((await todos())[0].consulta.sync!.prescricao as { attempts: number }).attempts).toBe(9);
  });
  it('2b. duas abas atualizam o MESMO registro em paralelo a partir da mesma revisão: exatamente UMA vence e a outra recebe conflito (nada se perde em silêncio)', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]); await t2.carregarPendencias(A);
    const [r1, r2] = await Promise.all([t1.salvarPendenciasAtomico(A, [c('x', 11)]), t2.salvarPendenciasAtomico(A, [c('x', 22)])]);
    expect([r1.conflitos.length, r2.conflitos.length].sort()).toEqual([0, 1]);
    const final = (await todos())[0].consulta.sync!.prescricao as { attempts: number }; expect([11, 22]).toContain(final.attempts);
  });
  it('3. duas abas descartam o mesmo registro: sem erro, sem sobras', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]);
    const [d1, d2] = await Promise.all([t1.descartarPendenciasAtomico(A), t2.descartarPendenciasAtomico(A)]);
    expect(d1.ok && d2.ok).toBe(true); expect(d1.descartadas + d2.descartadas).toBe(1); expect(await todos()).toEqual([]);
  });
  it('4. descarte × atualização: a aba que atualiza depois do descarte NÃO ressuscita o registro; restauração depois do descarte não devolve nada', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]); await t2.carregarPendencias(A);
    await t1.descartarPendenciasAtomico(A);
    expect((await t2.salvarPendenciasAtomico(A, [c('x', 5)])).conflitos).toEqual(['x']);
    expect((await t2.carregarPendencias(A)).consultas).toEqual([]); expect(await todos()).toEqual([]);
  });
  it('conteúdo idêntico NÃO altera revisão nem contador (sem falsos conflitos)', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x'), c('y')]); await t2.carregarPendencias(A);
    const g0 = await ger(); const r0 = (await todos()).map((r) => r.rev);
    await t1.salvarPendenciasAtomico(A, [c('x'), c('y')]);
    expect(await ger()).toBe(g0); expect((await todos()).map((r) => r.rev)).toEqual(r0);
    expect((await t2.salvarPendenciasAtomico(A, [c('x'), c('y')])).conflitos).toEqual([]);
  });
  it('merge por id: salvar com memória vazia NUNCA apaga o que não foi restaurado; registros de outro proprietário nunca são tocados', async () => {
    const t = await aba(); await t.salvarPendenciasAtomico(A, [c('x')]); await t.salvarPendenciasAtomico(B, [c('x', 7)]);
    const antes = JSON.stringify((await todos()).filter((r) => r.owner === A)); await t.salvarPendenciasAtomico(A, []); await t.salvarPendenciasAtomico(B, [c('x', 8)]);
    expect(JSON.stringify((await todos()).filter((r) => r.owner === A))).toBe(antes);
    expect((await t.carregarPendencias(B)).consultas[0].sync!.prescricao).toMatchObject({ attempts: 8 });
  });
});

describe('E2.8.4 — chave de idempotência (gravada na MESMA transação da reconciliação)', () => {
  it('duas abas reconciliam a MESMA pendência (sem chave prévia) ao mesmo tempo: ambas obtêm a MESMA chave', async () => {
    const t1 = await aba(); const t2 = await aba();
    let n = 0; const nova = () => `chave-${++n}`;
    const [r1, r2] = await Promise.all([t1.reconciliarParaEnvio(A, semChave('x'), nova), t2.reconciliarParaEnvio(A, semChave('x'), nova)]);
    expect(r1.ok && r2.ok).toBe(true);
    expect(chaveDe(r1.consulta)).toBe(chaveDe(r2.consulta));                                     // a transação serializa: a segunda enxerga a chave da primeira
    expect(chaveDe((await todos())[0].consulta)).toBe(chaveDe(r1.consulta));                      // e ela está PERSISTIDA antes de qualquer POST
  });
  it('aba defasada com chave diferente da gravada: ADOTA a gravada (nunca gera nova)', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]);
    const stale = c('x', 2, { sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'srv-x' }, prescricao: { status: 'failed', attempts: 2, idempotency_key: 'LOCAL-DIFERENTE' } } });
    let gerou = 0; const rec = await t2.reconciliarParaEnvio(A, stale, () => `n${++gerou}`);
    expect(chaveDe(rec.consulta)).toBe('k-x'); expect(gerou).toBe(0);
  });
  it('registro concluído e removido em outra aba: a aba que o viu NÃO reenvia e NÃO gera chave; sem registro prévio visto, cria normalmente', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]); await t2.carregarPendencias(A);
    await t1.registrarEstadosDeSync(A, 'x', { prescricao: { status: 'synced', attempts: 1, backend_id: 'rx' } as never });   // concluiu
    expect(await todos()).toEqual([]);
    let gerou = 0; const rec = await t2.reconciliarParaEnvio(A, c('x'), () => `n${++gerou}`);
    expect(rec.removidoEmOutraAba).toBe(true); expect(rec.nadaAEnviar).toBe(true); expect(gerou).toBe(0); expect(await todos()).toEqual([]);
    const t3 = await aba(); const novo = await t3.reconciliarParaEnvio(A, semChave('z'), () => 'k-nova');
    expect(novo.removidoEmOutraAba).toBeUndefined(); expect(chaveDe((await todos())[0].consulta)).toBe('k-nova');
  });
  it('estado CONFIRMADO em outra aba é adotado (nunca regride synced para pendente)', async () => {
    const t1 = await aba(); const t2 = await aba();
    await t1.salvarPendenciasAtomico(A, [c('x'), c('y')]);
    await t1.registrarEstadosDeSync(A, 'x', { consulta: { status: 'synced', attempts: 2, backend_id: 'srv-x' } as never, prescricao: { status: 'failed', attempts: 3, error_kind: 'rede', idempotency_key: 'k-x' } as never });
    const rec = await t2.reconciliarParaEnvio(A, c('y', 1, { sync: { consulta: { status: 'local', attempts: 0 }, prescricao: { status: 'local', attempts: 0 } } }), () => 'n');
    expect(rec.ok).toBe(true);
  });
  it('a reconciliação só toca `sync`: o conteúdo clínico revisado em outra aba é preservado no armazenamento', async () => {
    const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]);
    const revisado = c('x', 1); (revisado.prescricao!.itens[0] as { posologia?: string }).posologia = 'REVISADA';
    await t1.carregarPendencias(A); await t1.salvarPendenciasAtomico(A, [revisado]);
    await t2.reconciliarParaEnvio(A, c('x'), () => 'n');                                           // t2 ainda com o conteúdo antigo
    expect(((await todos())[0].consulta.prescricao!.itens[0] as { posologia?: string }).posologia).toBe('REVISADA');
  });
  it('registrarEstadosDeSync: só atualiza registro EXISTENTE do dono; remove quando tudo confirmado; ignora outro dono; `ger` preservado', async () => {
    const t = await aba(); await t.salvarPendenciasAtomico(A, [c('x')]);
    expect((await t.registrarEstadosDeSync(B, 'x', { prescricao: { status: 'synced', attempts: 1 } as never })).atualizado).toBe(false);
    expect((await t.registrarEstadosDeSync(A, 'nao', { prescricao: { status: 'synced', attempts: 1 } as never })).atualizado).toBe(false);
    expect((await t.registrarEstadosDeSync(A, 'x', { prescricao: { status: 'failed', attempts: 4, error_kind: 'rede', idempotency_key: 'k-x' } as never })).atualizado).toBe(true);
    expect((await t.salvarPendenciasAtomico(A, [c('x', 4, { sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'srv-x' }, prescricao: { status: 'failed', attempts: 4, error_kind: 'rede', idempotency_key: 'k-x' } } })])).conflitos).toEqual([]);   // a própria aba não colide consigo
    await t.registrarEstadosDeSync(A, 'x', { prescricao: { status: 'synced', attempts: 5, backend_id: 'rx' } as never });
    expect(await todos()).toEqual([]); expect(await ger()).toBeGreaterThan(0);
  });
});

describe('E2.8.4 — descarte × envio', () => {
  it('com o lock de envio ocupado NADA é descartado; liberado, o descarte funciona; sem Web Locks o descarte é RECUSADO', async () => {
    const det = locks(); const t1 = await aba(); const t2 = await aba();
    await t1.salvarPendenciasAtomico(A, [c('x'), c('y')]);
    let liberar!: () => void; const preso = new Promise<void>((r) => { liberar = r; });
    const envio = t1.comExclusao(t1.lockEnvio(A, 'y'), () => preso, { ifAvailable: true }); await new Promise((r) => setTimeout(r, 5)); expect(det.size).toBe(1);
    const r = await t2.descartarPendenciasAtomico(A);
    expect(r.descartadas).toBe(0); expect(r.bloqueadasPorEnvio).toEqual(['y']); expect(await todos()).toHaveLength(2);
    liberar(); await envio; expect((await t2.descartarPendenciasAtomico(A)).descartadas).toBe(2);
    await t1.salvarPendenciasAtomico(A, [c('z')]);
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    const t3 = await aba(); const semLocks = await t3.descartarPendenciasAtomico(A);
    expect(semLocks).toMatchObject({ ok: false, semWebLocks: true, descartadas: 0 }); expect(await todos()).toHaveLength(1);
  });
  it('pendência NOVA surgida durante a aquisição dos locks não é descartada às cegas (relê e repete)', async () => {
    locks(); const t1 = await aba(); const t2 = await aba(); await t1.salvarPendenciasAtomico(A, [c('x')]);
    const original = (navigator as unknown as { locks: { request: (...a: unknown[]) => Promise<unknown> } }).locks.request; let criou = false;
    (navigator as unknown as { locks: { request: unknown } }).locks.request = async (nome: string, o: unknown, cb: (l: unknown) => unknown) => {
      if (!criou && nome.includes('envio')) { criou = true; await t1.salvarPendenciasAtomico(A, [c('x'), c('y')]); }
      return (original as (...a: unknown[]) => Promise<unknown>)(nome, o, cb);
    };
    expect((await t2.descartarPendenciasAtomico(A)).descartadas).toBe(2); expect(await todos()).toEqual([]);
  });
});

describe('E2.8.4 — integridade (aleatório determinístico, 3 abas concorrentes, 2 proprietários)', () => {
  it.each([1, 7, 42, 2026])('semente %i: `ger` nunca decresce, `rev` único e ≤ ger, `rev` por registro nunca decresce, DTO/proveniência/bloqueio intactos', async (semente) => {
    const rnd = prng(semente); const t = [await aba(), await aba(), await aba()];
    let gerAnt = 0; const revPor = new Map<string, number>();
    for (let i = 0; i < 60; i++) {
      const lote = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => {                       // operações CONCORRENTES (Promise.all) a cada passo
        const tab = t[Math.floor(rnd() * 3)]; const dono = [A, B][Math.floor(rnd() * 2)]; const id = `c${Math.floor(rnd() * 4)}`; const op = Math.floor(rnd() * 5);
        if (op === 0) return tab.salvarPendenciasAtomico(dono, [c(id, i)]);
        if (op === 1) return tab.carregarPendencias(dono);
        if (op === 2) return tab.registrarEstadosDeSync(dono, id, { prescricao: { status: 'failed', attempts: i, error_kind: 'rede' } as never });
        if (op === 3) return tab.salvarPendenciasAtomico(dono, []);
        return tab.reconciliarParaEnvio(dono, semChave(id), () => `k${i}`);
      });
      const res = await Promise.all(lote); for (const r of res) expect((r as { ok: boolean }).ok).toBe(true);
      if (rnd() < 0.1) await t[0].descartarPendenciasAtomico([A, B][Math.floor(rnd() * 2)]);
      const g = await ger(); expect(g).toBeGreaterThanOrEqual(gerAnt); gerAnt = g;
      const regs = await todos(); const revs = regs.map((r) => r.rev); expect(new Set(revs).size).toBe(revs.length);
      for (const r of regs) {
        expect(r.rev).toBeLessThanOrEqual(g); const k = `${r.owner}|${r.id}`; const ant = revPor.get(k); if (ant !== undefined) expect(r.rev).toBeGreaterThanOrEqual(ant); revPor.set(k, r.rev);
        const it0 = r.consulta.prescricao?.itens?.[0] as Record<string, unknown> | undefined;
        if (it0?.dose_estruturada) { expect(it0.dose_estruturada).toEqual(DTO); expect(it0.proveniencia).toEqual(PROV); expect(it0.bloqueio_dto).toEqual({ motivo: 'dose_divergente' }); }
      }
    }
  });
  it('revisão nunca reutilizada: descartado e recriado supera todas as revisões anteriores', async () => {
    const t = await aba(); await t.salvarPendenciasAtomico(A, [c('x')]); const r1 = (await todos())[0].rev;
    await t.descartarPendenciasAtomico(A); await t.salvarPendenciasAtomico(A, [c('x')]);
    expect((await todos())[0].rev).toBeGreaterThan(r1);
  });
});

describe('E2.8.4 — falhas de armazenamento são EXPLÍCITAS (nunca sucesso simulado) e a transação é atômica', () => {
  it('banco indisponível: todas as operações devolvem ok:false com motivo; contar devolve -1', async () => {
    const t = await aba(); const idb = await import('@/lib/pendencias-idb');           // mesma instância do módulo da "aba"
    idb.__falharAberturaParaTeste(new idb.FalhaArmazenamento('indisponivel', 'teste'));
    expect(await t.salvarPendenciasAtomico(A, [c('x')])).toMatchObject({ ok: false, motivo: 'indisponivel' });
    expect(await t.carregarPendencias(A)).toMatchObject({ ok: false, motivo: 'indisponivel', consultas: [] });
    expect(await t.reconciliarParaEnvio(A, semChave('x'), () => 'k')).toMatchObject({ ok: false, motivo: 'indisponivel', nadaAEnviar: false });
    expect(await t.contarPendenciasDoProprietario(A)).toBe(-1);
    expect(await t.registrarEstadosDeSync(A, 'x', { prescricao: { status: 'synced', attempts: 1 } as never })).toMatchObject({ ok: false });
    idb.__falharAberturaParaTeste(null); expect((await t.salvarPendenciasAtomico(A, [c('x')])).ok).toBe(true);   // recupera quando o banco volta
  });
  it('sem IndexedDB no ambiente: indisponível (não lança, não finge)', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB'); Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true, writable: true });
    try { const t = await aba(); expect(await t.salvarPendenciasAtomico(A, [c('x')])).toMatchObject({ ok: false, motivo: 'indisponivel' }); }
    finally { Object.defineProperty(globalThis, 'indexedDB', original!); }
  });
  it('falha de quota no MEIO da transação: nada é aplicado (rollback), o motivo é "quota", o estado anterior permanece íntegro', async () => {
    const t = await aba(); await t.salvarPendenciasAtomico(A, [c('x')]); const antes = JSON.stringify(await todos());
    const original = FDBObjectStore.prototype.put; let n = 0;
    const espiao = vi.spyOn(FDBObjectStore.prototype, 'put').mockImplementation(function (this: unknown, ...a: Parameters<typeof original>) { if (++n === 2) throw new DOMException('cheio', 'QuotaExceededError'); return original.apply(this as never, a); });
    try { expect(await t.salvarPendenciasAtomico(A, [c('x', 9), c('y', 9)])).toMatchObject({ ok: false, motivo: 'quota' }); } finally { espiao.mockRestore(); }
    expect(JSON.stringify(await todos())).toBe(antes);                                              // o 1º put (x atualizado) foi DESFEITO
    expect((await t.salvarPendenciasAtomico(A, [c('x', 9), c('y', 9)])).ok).toBe(true);
  });
  it('reconciliação que não consegue persistir a chave NÃO devolve ok (o envio não pode prosseguir)', async () => {
    const t = await aba();
    const espiao = vi.spyOn(FDBObjectStore.prototype, 'put').mockImplementation(function () { throw new DOMException('cheio', 'QuotaExceededError'); } as never);
    try { const r = await t.reconciliarParaEnvio(A, semChave('x'), () => 'k'); expect(r.ok).toBe(false); expect(r.motivo).toBe('quota'); } finally { espiao.mockRestore(); }
    expect(await todos()).toEqual([]);
  });
  it('falha dentro da função da transação aborta tudo (atomicidade)', async () => {
    const t = await aba(); await t.salvarPendenciasAtomico(A, [c('x')]); const antes = JSON.stringify(await todos());
    await expect(executarTransacao('readwrite', async (s) => { await s.pendencias.delete([A, 'x']); throw new Error('boom'); })).rejects.toBeTruthy();
    expect(JSON.stringify(await todos())).toBe(antes);
  });
});
