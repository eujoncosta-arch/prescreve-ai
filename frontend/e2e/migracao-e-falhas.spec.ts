// RM-107.1.1-E2.8.4 (E5) — migração localStorage → IndexedDB e falhas de armazenamento no NAVEGADOR REAL (Chrome), com o app real.
// O banco usado é o do app (origem :3100); nada da camada transacional é mockado. Falhas são injetadas SOBRE a API nativa do navegador (como uma cota cheia
// ou um banco bloqueado seriam vistos pelo app), nunca dentro do código do app.
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { APP, tokenDe, registro, abrirPrescricoes, cartao, reenviar, toast, logServidor, configurar, zerarServidor, recebidos, armazenado, semear } from './util';

const KEY_V2 = 'prescreve_ai_pendentes_v2'; const KEY_V1 = 'prescreve_ai_consultas_pendentes';
const contarLegado = (p: Page) => p.evaluate(() => new Promise<number>((res) => {
  const r = indexedDB.open('prescreve-ai-pendencias'); r.onerror = () => res(-1);
  r.onsuccess = () => { try { const q = r.result.transaction('legado').objectStore('legado').count(); q.onsuccess = () => { r.result.close(); res(q.result); }; } catch { r.result.close(); res(-1); } };
}));
const migracao = (p: Page) => p.evaluate(() => new Promise<string | null>((res) => {
  const r = indexedDB.open('prescreve-ai-pendencias'); r.onerror = () => res(null);
  r.onsuccess = () => { try { const q = r.result.transaction('meta').objectStore('meta').get('migracao'); q.onsuccess = () => { r.result.close(); res((q.result as { estado?: string } | undefined)?.estado ?? null); }; } catch { r.result.close(); res(null); } };
}));
async function semearOrigem(page: Page, sub: string, ids: string[], legado: string[] = []) {
  await page.goto(`${APP}/login/`);
  await page.evaluate(([tok, regs, leg, k2, k1]) => {
    localStorage.clear(); localStorage.setItem('prescreve_ai_access_token', tok as string); localStorage.setItem('prescreve_ai_refresh_token', 'r');
    localStorage.setItem(k2 as string, JSON.stringify({ v: 2, ger: (regs as unknown[]).length, registros: regs }));
    if ((leg as unknown[]).length) localStorage.setItem(k1 as string, JSON.stringify(leg));
  }, [tokenDe(sub), ids.map((id, i) => registro(sub, id, i + 1)), legado.map((id) => ({ ...registro(sub, id, 0).consulta })), KEY_V2, KEY_V1] as const);
}
const ocioso = async (ctx: BrowserContext) => { await zerarServidor(ctx); };

test.describe('migração e falhas de armazenamento — navegador real', () => {
  test('migração: v2 + v1 migram PRESERVANDO dono, revisão, chave e conteúdo; a origem só é removida depois; a quarentena não é atribuída a ninguém', async ({ context }) => {
    await ocioso(context); const a = await context.newPage();
    await semearOrigem(a, 'usuario-A', ['cA', 'cB'], ['L1', 'L2']);
    const origemV2 = await a.evaluate((k) => localStorage.getItem(k), KEY_V2);
    await abrirPrescricoes(a); await expect(cartao(a, 'cA')).toBeVisible();
    await expect.poll(() => migracao(a)).toBe('concluida');
    const arm = (await armazenado(a))!;
    const origem = JSON.parse(origemV2!).registros as { owner: string; rev: number; consulta: unknown }[];
    expect(arm.registros.map((r) => `${r.owner}/${r.id}/${r.rev}`).sort()).toEqual(origem.map((r) => `${r.owner}/${(r.consulta as { id: string }).id}/${r.rev}`).sort());   // dono e revisão preservados
    for (const r of arm.registros) expect(JSON.stringify(r.consulta)).toBe(JSON.stringify(origem.find((o) => (o.consulta as { id: string }).id === r.id)!.consulta));   // conteúdo idêntico
    expect(await contarLegado(a)).toBe(2);
    await expect.poll(() => a.evaluate(([k2, k1]) => [localStorage.getItem(k2 as string), localStorage.getItem(k1 as string)], [KEY_V2, KEY_V1] as const)).toEqual([null, null]);   // origem removida só DEPOIS de validada e marcada
    await expect(cartao(a, 'cA')).toBeVisible();                                                    // e o app mostra a pendência do dono
  });

  test('duas abas iniciando a migração AO MESMO TEMPO: sem duplicação, sem perda', async ({ context }) => {
    await ocioso(context); const a = await context.newPage(); const b = await context.newPage();
    await semearOrigem(a, 'usuario-A', ['c1', 'c2', 'c3', 'c4', 'c5'], ['L1', 'L2', 'L3']);
    await Promise.all([abrirPrescricoes(a), abrirPrescricoes(b)]);                                  // ambas migram concorrentemente
    for (const p of [a, b]) await expect(cartao(p, 'c1')).toBeVisible();
    await expect.poll(() => migracao(a)).toBe('concluida');
    const arm = (await armazenado(a))!;
    expect(arm.registros.map((r) => r.id).sort()).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);          // cada um UMA vez
    expect(await contarLegado(a)).toBe(3);
  });

  test('reabertura após migração INCOMPLETA (parte já copiada, sem marca de conclusão, origem ainda presente): conclui sem duplicar e sem sobrescrever o que mudou depois', async ({ context }) => {
    await ocioso(context); const a = await context.newPage();
    await semearOrigem(a, 'usuario-A', ['c1', 'c2', 'c3']);
    // simula a queda: o banco do app já tem c1 copiado e ATUALIZADO depois (rev maior), mas não há marca "concluída"
    await a.evaluate(async () => {
      await new Promise<void>((res, rej) => {
        const r = indexedDB.open('prescreve-ai-pendencias', 1);
        r.onupgradeneeded = () => { const db = r.result; const s = db.createObjectStore('pendencias', { keyPath: ['owner', 'id'] }); s.createIndex('por_owner', 'owner'); s.createIndex('por_id', 'id'); db.createObjectStore('legado', { keyPath: 'id' }); db.createObjectStore('meta', { keyPath: 'k' }); };
        r.onerror = () => rej(r.error);
        r.onsuccess = () => {
          const origem = (JSON.parse(localStorage.getItem('prescreve_ai_pendentes_v2')!) as { registros: { owner: string; consulta: { id: string } }[] }).registros[0];
          const tx = r.result.transaction(['pendencias', 'meta'], 'readwrite');
          tx.objectStore('pendencias').put({ owner: origem.owner, id: origem.consulta.id, rev: 99, salvo_em: 'depois', consulta: { ...origem.consulta, sync: { ...(origem.consulta as unknown as { sync: object }).sync, prescricao: { status: 'failed', attempts: 77, error_kind: 'rede' } } } });
          tx.objectStore('meta').put({ k: 'ger', v: 99 });
          tx.oncomplete = () => { r.result.close(); res(); }; tx.onerror = () => rej(tx.error);
        };
      });
    });
    await abrirPrescricoes(a); await expect.poll(() => migracao(a)).toBe('concluida');
    const arm = (await armazenado(a))!;
    expect(arm.registros.map((r) => r.id).sort()).toEqual(['c1', 'c2', 'c3']);                      // sem duplicar
    expect(arm.registros.find((r) => r.id === 'c1')!.rev).toBe(99);                               // a versão mais nova do destino NÃO foi sobrescrita pela origem
    expect(arm.registros.find((r) => r.id === 'c1')!.consulta.sync.prescricao?.attempts).toBe(77);  // nem o conteúdo (attempts 77 da atualização posterior, não 1 da origem)
    expect(arm.ger).toBeGreaterThanOrEqual(99);
  });

  test('reinício DURANTE a migração (aba fechada logo após iniciar): a próxima abertura conclui, sem perda nem duplicação', async ({ context }) => {
    await ocioso(context); const a = await context.newPage();
    await semearOrigem(a, 'usuario-A', ['c1', 'c2', 'c3', 'c4'], ['L1']);
    const b = await context.newPage();
    void b.goto(`${APP}/prescricoes/`, { waitUntil: 'commit' }).catch(() => undefined);
    await b.waitForTimeout(400); await b.close();                                                   // fecha no meio do carregamento/migração (ponto exato não determinístico)
    const c = await context.newPage(); await abrirPrescricoes(c);
    await expect(cartao(c, 'c1')).toBeVisible(); await expect.poll(() => migracao(c)).toBe('concluida');
    expect((await armazenado(c))!.registros.map((r) => r.id).sort()).toEqual(['c1', 'c2', 'c3', 'c4']);
    expect(await contarLegado(c)).toBe(1);
  });

  test('falha de COTA durante o envio: a chave não pôde ser persistida ⇒ NADA é enviado, o usuário é avisado e o registro permanece íntegro', async ({ context }) => {
    await ocioso(context); const a = await context.newPage(); a.on('dialog', (d) => void d.accept());
    await semear(a, 'usuario-A', ['cA']); await abrirPrescricoes(a); await expect(cartao(a, 'cA')).toBeVisible();
    const antes = JSON.stringify((await armazenado(a))!.registros);
    await a.evaluate(() => { IDBObjectStore.prototype.put = function () { throw new DOMException('cheio', 'QuotaExceededError'); }; });   // a cota "enche" depois do carregamento
    await configurar(context, { atrasoMs: 100 }); await reenviar(a, 'cA').click();
    await expect(toast(a, /Envio BLOQUEADO/)).toBeVisible();
    expect(recebidos((await logServidor(context)).log)).toHaveLength(0);                          // nenhum POST sem a chave persistida
    expect(JSON.stringify((await armazenado(a))!.registros)).toBe(antes);                          // armazenamento intacto
  });

  test('falha de ABERTURA do banco: o app AVISA (não finge persistir) e o envio de pendência não é feito', async ({ context }) => {
    await ocioso(context);
    await context.addInitScript(() => { indexedDB.open = () => { throw new DOMException('bloqueado', 'SecurityError'); }; });
    const a = await context.newPage(); await semear(a, 'usuario-A', ['cA']); await abrirPrescricoes(a);
    await expect(toast(a, /Armazenamento local indisponível|Não foi possível migrar/).first()).toBeVisible();
    await expect(cartao(a, 'cA')).toHaveCount(0);                                                   // nada foi restaurado
    expect(await a.evaluate((k) => localStorage.getItem(k), KEY_V2)).not.toBeNull();               // a origem NÃO foi apagada
    expect(recebidos((await logServidor(context)).log)).toHaveLength(0);
  });

  test('chave de idempotência preservada pela MIGRAÇÃO: a chave do registro antigo é a usada no POST', async ({ context }) => {
    await ocioso(context); const a = await context.newPage(); a.on('dialog', (d) => void d.accept());
    await semearOrigem(a, 'usuario-A', ['cA']);
    await a.evaluate((k) => { const d = JSON.parse(localStorage.getItem(k)!); d.registros[0].consulta.sync.prescricao.idempotency_key = 'CHAVE-ANTIGA-DO-LOCALSTORAGE'; localStorage.setItem(k, JSON.stringify(d)); }, KEY_V2);
    await abrirPrescricoes(a); await expect(cartao(a, 'cA')).toBeVisible();
    await configurar(context, { atrasoMs: 100 }); await reenviar(a, 'cA').click();
    await expect.poll(async () => recebidos((await logServidor(context)).log).length).toBe(1);
    expect(recebidos((await logServidor(context)).log)[0].chave).toBe('CHAVE-ANTIGA-DO-LOCALSTORAGE');
  });
});
