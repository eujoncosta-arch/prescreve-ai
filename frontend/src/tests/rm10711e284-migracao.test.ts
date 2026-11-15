// RM-107.1.1-E2.8.4 (E3) — migração localStorage → IndexedDB: idempotente, recuperável, sem reatribuir dono, sem gerar chave, sem transmitir, sem remover a origem
// antes da validação. fake-indexeddb (unidade); a migração concorrente entre abas reais está em e2e/migracao.spec.ts.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBObjectStore as FDBObjectStore } from 'fake-indexeddb';
import type { Consultation } from '@/lib/types';
import { executarTransacao } from '@/lib/pendencias-idb';
import { KEY_PENDENTES_V2, KEY_PENDENTES_LEGADO, migrarLocalStorageParaIdb, carregarPendencias, contarRegistrosLegadosSemProprietario, salvarPendenciasAtomico } from '@/lib/pendencias-locais';

const DTO = { valor: 500, unidade: 'mg', frequencia: '3x/dia', via: 'VO' };
const PROV = { v: 'prov-1', original: { conhecida: true, origem: 'recomendacao_texto', versao_registro: 'posologia-1', criado_em: '2026-11-10T00:00:00.000Z' }, recuperacao: [], alteracoes: { total: 1, campos: ['posologia'] }, estrutura_dose: 'divergente' };
const c = (id: string, extra: Record<string, unknown> = {}): Consultation => ({
  id, status: 'concluida', paciente_nome: 'Paciente', data: '2026-11-10T00:00:00.000Z',
  prescricao: { tipo: 'simples', paciente: { nome: 'Paciente' }, medico: { nome: 'M', crm: 'C' }, itens: [{ id: 'i', medicamento: 'X', dose_estruturada: DTO, proveniencia: PROV, bloqueio_dto: { motivo: 'dose_divergente', estado: 'divergente' }, reconfirmacoes_dose: [{ em: 't' }] }], data_emissao: 'x' },
  sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: 2, error_kind: 'integridade', idempotency_key: `chave-original-${id}` } }, ...extra,
} as unknown as Consultation);
const semBackend = (id: string) => c(id, { sync: { consulta: { status: 'local', attempts: 0, idempotency_key: `k-${id}` } } });
const reg = (owner: string, consulta: Consultation, rev?: number) => ({ owner, salvo_em: 't0', ...(rev === undefined ? {} : { rev }), consulta });
const origem = (registros: unknown[], ger?: number) => localStorage.setItem(KEY_PENDENTES_V2, JSON.stringify({ v: 2, ...(ger === undefined ? {} : { ger }), registros }));
const pend = () => executarTransacao('readonly', (s) => s.pendencias.getAll<{ owner: string; id: string; rev: number; salvo_em: string; consulta: Consultation }>());
const leg = () => executarTransacao('readonly', (s) => s.legado.getAll<{ id: string; consulta: Consultation }>());
const meta = () => executarTransacao('readonly', async (s) => ({ ger: (await s.meta.get<{ v: number }>('ger'))?.v ?? 0, mig: await s.meta.get<{ estado: string }>('migracao') }));

beforeEach(() => { localStorage.clear(); });

describe('E2.8.4 — migração do localStorage para o IndexedDB', () => {
  it('1. copia v2 e v1 PRESERVANDO dono, id, revisão, DTO, proveniência, bloqueio, reconfirmações, estado de sync e chave de idempotência; valida; marca concluída; só então remove a origem', async () => {
    const fetchEspiao = vi.fn(); vi.stubGlobal('fetch', fetchEspiao);
    const a = c('a'); const b = semBackend('b');
    origem([reg('usuario-A', a, 7), reg('usuario-B', b, 9)], 12);
    localStorage.setItem(KEY_PENDENTES_LEGADO, JSON.stringify([c('L1'), semBackend('L2')]));
    const r = await migrarLocalStorageParaIdb();
    expect(r).toMatchObject({ estado: 'concluida', copiados: 2, quarentena: 2, ignorados: 0 });
    const p = await pend();
    expect(p.map((x) => `${x.owner}/${x.id}/${x.rev}`).sort()).toEqual(['usuario-A/a/7', 'usuario-B/b/9']);                // dono e revisão preservados
    expect(p.find((x) => x.id === 'a')!.consulta).toEqual(a); expect(p.find((x) => x.id === 'b')!.consulta).toEqual(b);   // conteúdo IDÊNTICO (nada reescrito)
    expect((p.find((x) => x.id === 'a')!.consulta.sync!.prescricao as { idempotency_key: string }).idempotency_key).toBe('chave-original-a');   // chave NÃO regenerada
    expect(await contarRegistrosLegadosSemProprietario()).toBe(2); expect((await leg()).map((x) => x.id).sort()).toEqual(['L1', 'L2']);   // registros sem backend_id NÃO descartados
    const m = await meta(); expect(m.mig!.estado).toBe('concluida'); expect(m.ger).toBeGreaterThanOrEqual(12);                // contador ≥ origem
    expect(localStorage.getItem(KEY_PENDENTES_V2)).toBeNull(); expect(localStorage.getItem(KEY_PENDENTES_LEGADO)).toBeNull();   // origem removida SÓ depois
    expect(fetchEspiao).not.toHaveBeenCalled();                                                                            // nada é transmitido
    expect((await carregarPendencias('usuario-A')).consultas.map((x) => x.id)).toEqual(['a']);                            // dono respeitado na restauração
    expect((await carregarPendencias('usuario-C')).consultas).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('2. idempotente: executar de novo não duplica nem altera nada ("já concluída")', async () => {
    origem([reg('usuario-A', c('a'), 3)]); await migrarLocalStorageParaIdb();
    const antes = JSON.stringify(await pend()); const r = await migrarLocalStorageParaIdb();
    expect(r.estado).toBe('ja_concluida'); expect(JSON.stringify(await pend())).toBe(antes);
  });

  it('3. interrupção NO MEIO da cópia (falha de gravação): NADA é aplicado, a origem permanece intacta e a retomada conclui sem duplicar', async () => {
    origem([reg('usuario-A', c('a'), 1), reg('usuario-A', c('b'), 2), reg('usuario-A', c('c'), 3)]); const bruto = localStorage.getItem(KEY_PENDENTES_V2);
    const original = FDBObjectStore.prototype.put; let n = 0;
    const espiao = vi.spyOn(FDBObjectStore.prototype, 'put').mockImplementation(function (this: unknown, ...a: Parameters<typeof original>) { if (++n === 3) throw new DOMException('cheio', 'QuotaExceededError'); return original.apply(this as never, a); });
    let r1; try { r1 = await migrarLocalStorageParaIdb(); } finally { espiao.mockRestore(); }
    expect(r1.estado).toBe('falhou');
    expect(await pend()).toEqual([]);                                                                                         // atômico: nenhum registro parcial
    expect(localStorage.getItem(KEY_PENDENTES_V2)).toBe(bruto);                                                               // origem intacta
    const r2 = await migrarLocalStorageParaIdb(); expect(r2).toMatchObject({ estado: 'concluida', copiados: 3 });
    expect((await pend()).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('4. interrupção ENTRE a cópia e a marca "concluída" (origem ainda presente): a retomada não duplica, não regride o que mudou depois e conclui', async () => {
    origem([reg('usuario-A', c('a'), 1), reg('usuario-A', c('b'), 2)]); const bruto = localStorage.getItem(KEY_PENDENTES_V2)!;
    await migrarLocalStorageParaIdb();
    // simula a queda: origem de volta, marca removida, e o registro 'a' já foi ATUALIZADO no destino depois da cópia (rev maior)
    localStorage.setItem(KEY_PENDENTES_V2, bruto); await executarTransacao('readwrite', async (s) => { await s.meta.delete('migracao'); const a = (await s.pendencias.get<{ consulta: Consultation }>(['usuario-A', 'a']))!; await s.pendencias.put({ ...a, rev: 50, consulta: { ...a.consulta, status: 'em_edicao' } }); });
    const r = await migrarLocalStorageParaIdb();
    expect(r).toMatchObject({ estado: 'concluida', copiados: 0, jaExistiam: 2 });
    const p = await pend(); expect(p).toHaveLength(2); expect(p.find((x) => x.id === 'a')!.rev).toBe(50);                         // a versão mais nova do destino NÃO foi sobrescrita pela origem
    expect(localStorage.getItem(KEY_PENDENTES_V2)).toBeNull();
  });

  it('5. depois de "concluída", chaves antigas que reapareçam (aba de versão anterior) são IGNORADAS: nunca ressuscitam registros descartados', async () => {
    origem([reg('usuario-A', c('a'), 1)]); await migrarLocalStorageParaIdb();
    await executarTransacao('readwrite', async (s) => { await s.pendencias.delete(['usuario-A', 'a']); });                      // descartado depois
    origem([reg('usuario-A', c('a'), 1)]); localStorage.setItem(KEY_PENDENTES_LEGADO, '{ilegivel');
    expect((await migrarLocalStorageParaIdb()).estado).toBe('ja_concluida'); expect(await pend()).toEqual([]);
  });

  it('6. dono nunca é reatribuído e legado sem dono nunca vira de um usuário: v1 vai para a quarentena; v2 sem dono válido é IGNORADO e a origem é MANTIDA (nada perdido)', async () => {
    origem([reg('usuario-A', c('a'), 1), { owner: '', salvo_em: 't', consulta: c('sem-dono') }, { owner: 'usuario-B' }]);
    localStorage.setItem(KEY_PENDENTES_LEGADO, JSON.stringify([c('L1')]));
    const r = await migrarLocalStorageParaIdb();
    expect(r).toMatchObject({ estado: 'concluida', copiados: 1, quarentena: 1, ignorados: 2 });
    expect((await pend()).map((x) => `${x.owner}/${x.id}`)).toEqual(['usuario-A/a']);
    expect((await carregarPendencias('usuario-B')).consultas).toEqual([]);
    expect(localStorage.getItem(KEY_PENDENTES_V2)).not.toBeNull();                                                            // há entradas não migráveis: a origem NÃO é apagada
  });

  it('7. documento ilegível: nada é feito e nada é removido; estado "bloqueada_ilegivel" (o app avisa)', async () => {
    localStorage.setItem(KEY_PENDENTES_V2, '{lixo'); const r = await migrarLocalStorageParaIdb();
    expect(r.estado).toBe('bloqueada_ilegivel'); expect(localStorage.getItem(KEY_PENDENTES_V2)).toBe('{lixo'); expect(await pend()).toEqual([]);
  });

  it('8. sem dados antigos: conclui sem nada a copiar; contador de revisões não regride quando o banco já tem registros', async () => {
    await salvarPendenciasAtomico('usuario-A', [c('x')]); const g0 = (await meta()).ger;
    origem([reg('usuario-B', c('y'), 1)], 1);
    await migrarLocalStorageParaIdb(); expect((await meta()).ger).toBeGreaterThanOrEqual(g0);
    expect((await pend()).map((x) => x.id).sort()).toEqual(['x', 'y']);
  });

  it('9. registros v2 SEM `rev` (E2.8.1 e anteriores) migram com rev 0 e continuam atualizáveis', async () => {
    origem([reg('usuario-A', c('a'))]); await migrarLocalStorageParaIdb();
    expect((await pend())[0].rev).toBe(0);
    const aba = await carregarPendencias('usuario-A');
    const r = await salvarPendenciasAtomico('usuario-A', [{ ...aba.consultas[0], status: "em_edicao" } as unknown as Consultation]);
    expect(r.ok).toBe(true); expect(r.conflitos).toEqual([]); expect((await pend())[0].rev).toBeGreaterThan(0);
  });
});
