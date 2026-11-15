// RM-107.1.1-E2.8.3 (E5) — fluxos multi-aba em NAVEGADOR REAL (duas páginas, mesma origem, localStorage e Web Locks reais; aplicação real; servidor de teste controlado).
// Nada aqui mocka Web Locks. O que NÃO é determinístico está registrado no relatório (não afirmado como comprovado).
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { APP, tokenDe, semear, abrirPrescricoes, cartao, reenviar, toast, logServidor, configurar, zerarServidor, recebidos, armazenado } from './util';

async function duasAbas(context: BrowserContext, sub = 'usuario-A', ids = ['cA', 'cB']) {
  await zerarServidor(context);
  const a = await context.newPage(); const b = await context.newPage();
  for (const p of [a, b]) p.on('dialog', (d) => void d.accept());
  await semear(a, sub, ids);
  await abrirPrescricoes(a); await abrirPrescricoes(b);
  for (const p of [a, b]) for (const id of ids) await expect(cartao(p, id)).toBeVisible();
  return { a, b };
}
const aguardarEventos = async (context: BrowserContext, evento: string, n: number) => expect.poll(async () => (await logServidor(context)).log.filter((e) => e.evento === evento).length, { timeout: 40_000 }).toBeGreaterThanOrEqual(n);
const aguardarRespondidos = async (context: BrowserContext, n: number) => expect.poll(async () => (await logServidor(context)).log.filter((e) => e.evento === 'respondido' || e.evento === 'persistido-resposta-perdida' || e.evento === 'erro500').length, { timeout: 15_000 }).toBeGreaterThanOrEqual(n);

test.describe('multi-aba em navegador real', () => {
  test('Web Locks existe de verdade no navegador do teste (pré-condição, sem mock)', async ({ context }) => {
    const p = await context.newPage(); await p.goto(`${APP}/login/`);
    expect(await p.evaluate(() => typeof navigator.locks?.request)).toBe('function');
  });

  test('envio simultâneo da MESMA pendência: o servidor recebe 1 POST e a outra aba é informada', async ({ context }) => {
    const { a, b } = await duasAbas(context); await configurar(context, { atrasoMs: 2000 });
    await Promise.all([reenviar(a, 'cA').click(), reenviar(b, 'cA').click()]);
    await aguardarRespondidos(context, 1);
    const { log, criacoes } = await logServidor(context);
    expect(recebidos(log)).toHaveLength(1); expect(criacoes).toBe(1);
    await expect.poll(async () => (await toast(a, /já está sendo enviada em outra aba/).count()) + (await toast(b, /já está sendo enviada em outra aba/).count())).toBeGreaterThanOrEqual(1);
  });

  test('descarte × envio em voo: nada é descartado enquanto outra aba envia; depois do envio o descarte funciona', async ({ context }) => {
    const { a, b } = await duasAbas(context); await configurar(context, { atrasoMs: 3000 });
    await reenviar(a, 'cA').click();
    await expect.poll(async () => recebidos((await logServidor(context)).log).length).toBe(1);   // o POST está em voo
    await b.getByTestId('descartar-minhas').click();
    await expect(toast(b, /Nada foi descartado/)).toBeVisible();
    expect((await armazenado(b))!.registros.map((r) => r.consulta.id).sort()).toEqual(['cA', 'cB']);
    await aguardarRespondidos(context, 1);
    await expect.poll(async () => (await armazenado(b))!.registros.map((r) => r.consulta.id)).toEqual(['cB']);   // concluído saiu das pendências
    await b.reload(); await expect(cartao(b, 'cB')).toBeVisible();
    await b.getByTestId('descartar-minhas').click();
    await expect.poll(async () => (await armazenado(b))!.registros.length).toBe(0);
  });

  test('aba defasada depois da conclusão: não reenvia e não ressuscita o registro', async ({ context }) => {
    const { a, b } = await duasAbas(context); await configurar(context, { atrasoMs: 300 });
    await reenviar(a, 'cA').click(); await aguardarRespondidos(context, 1);
    await expect.poll(async () => (await armazenado(a))!.registros.map((r) => r.consulta.id)).toEqual(['cB']);
    await reenviar(b, 'cA').click();                                    // b ainda mostra o cartão antigo
    await expect(toast(b, /concluída ou descartada em outra aba/)).toBeVisible();
    const { log, criacoes } = await logServidor(context);
    expect(recebidos(log)).toHaveLength(1); expect(criacoes).toBe(1);
    expect((await armazenado(b))!.registros.map((r) => r.consulta.id)).toEqual(['cB']);   // sem ressurreição
  });

  test('descarte em uma aba × aba defasada tenta enviar: nada é enviado nem ressuscitado', async ({ context }) => {
    const { a, b } = await duasAbas(context);
    await a.getByTestId('descartar-minhas').click();
    await expect.poll(async () => (await armazenado(a))?.registros.length ?? 0).toBe(0);
    await reenviar(b, 'cA').click();
    await expect(toast(b, /concluída ou descartada em outra aba/)).toBeVisible();
    expect(recebidos((await logServidor(context)).log)).toHaveLength(0);
    expect((await armazenado(b))?.registros.length ?? 0).toBe(0);
  });

  test('troca de usuário ANTES do POST (mesmo tick do clique): a requisição NÃO é enviada e a pendência permanece de A com a chave', async ({ context }) => {
    const { a } = await duasAbas(context);
    await a.evaluate((tokB) => {
      const btn = [...document.querySelectorAll('[data-testid="pendente-cA"] button')].find((x) => /Reenviar/.test((x as HTMLElement).innerText)) as HTMLElement;
      btn.click(); localStorage.setItem('prescreve_ai_access_token', tokB);          // a aba ainda não leu o token para o POST
    }, tokenDe('usuario-B'));
    await expect(cartao(a, 'cA')).toContainText(/Envio interrompido|não confirmado/);   // (o evento storage não dispara na própria aba que alterou o token)
    expect(recebidos((await logServidor(context)).log)).toHaveLength(0);              // nenhum POST saiu sob B
    const reg = (await armazenado(a))!.registros.filter((r) => r.consulta.id === 'cA');
    expect(reg).toHaveLength(1); expect(reg[0].consulta.sync.prescricao?.idempotency_key).toBeTruthy();
  });

  test('troca de usuário DURANTE o POST: o POST já saiu autenticado como A; a resposta não contamina B; depois A reenvia com a MESMA chave sem duplicar', async ({ context }) => {
    const { a, b } = await duasAbas(context); await configurar(context, { atrasoMs: 2500 });
    await reenviar(a, 'cA').click();
    await expect.poll(async () => recebidos((await logServidor(context)).log).length).toBe(1);
    await b.evaluate((tokB) => localStorage.setItem('prescreve_ai_access_token', tokB), tokenDe('usuario-B'));   // outra aba entra como B
    await expect(toast(a, /A conta foi trocada em outra aba/)).toBeVisible();
    await aguardarRespondidos(context, 1);
    const l1 = (await logServidor(context)).log;
    expect(recebidos(l1)[0].sub).toBe('usuario-A');                                    // enviado com a identidade de A
    await expect(cartao(a, 'cA')).toHaveCount(0);                                       // a aba (agora B) não exibe nada de A
    expect((await armazenado(a))!.registros.every((r) => r.owner === 'usuario-A')).toBe(true);   // dono preservado; nada gravado sob B
    const chave = recebidos(l1)[0].chave!;
    // A volta, reabre e reenvia: o servidor já tem a prescrição (a resposta fora descartada pela aba) ⇒ mesma chave, 0 novas criações
    await a.evaluate((tokA) => localStorage.setItem('prescreve_ai_access_token', tokA), tokenDe('usuario-A'));
    await a.reload(); await expect(cartao(a, 'cA')).toBeVisible();
    await configurar(context, { atrasoMs: 200 }); await reenviar(a, 'cA').click(); await aguardarRespondidos(context, 2);
    const l2 = await logServidor(context);
    expect(recebidos(l2.log).map((e) => e.chave)).toEqual([chave, chave]); expect(l2.criacoes).toBe(1);
  });

  test('logout em outra aba: a aba encerra a sessão em memória e mantém as pendências guardadas', async ({ context }) => {
    const { a, b } = await duasAbas(context);
    await b.evaluate(() => localStorage.removeItem('prescreve_ai_access_token'));
    await expect(toast(a, /sessão foi encerrada em outra aba/)).toBeVisible();
    await expect(cartao(a, 'cA')).toHaveCount(0);
    expect((await armazenado(a))!.registros).toHaveLength(2);
  });

  test('fechamento da aba durante o POST: o lock é liberado, a outra aba reenvia com a MESMA chave e o servidor não duplica', async ({ context }) => {
    const { a, b } = await duasAbas(context); await configurar(context, { atrasoMs: 2500 });
    await reenviar(a, 'cA').click();
    await expect.poll(async () => recebidos((await logServidor(context)).log).length).toBe(1);
    const chave = recebidos((await logServidor(context)).log)[0].chave!;
    await a.close();                                                                    // aba morre com o envio em voo
    await aguardarRespondidos(context, 1);                                              // o servidor persistiu mesmo assim
    await configurar(context, { atrasoMs: 200 }); await reenviar(b, 'cA').click(); await aguardarRespondidos(context, 2);
    const l = await logServidor(context);
    expect(recebidos(l.log).map((e) => e.chave)).toEqual([chave, chave]); expect(l.criacoes).toBe(1);
  });

  test('resposta perdida (servidor persistiu): a nova tentativa interna reutiliza a MESMA chave e o servidor devolve a mesma prescrição (sem duplicar)', async ({ context }) => {
    const { a } = await duasAbas(context); await configurar(context, { atrasoMs: 200, perderResposta: 1 });
    await reenviar(a, 'cA').click();
    await aguardarEventos(context, 'respondido', 1);
    const l = await logServidor(context);
    expect(recebidos(l.log).length).toBeGreaterThanOrEqual(2);                                  // 1ª tentativa (resposta perdida) + nova tentativa
    expect(new Set(recebidos(l.log).map((e) => e.chave)).size).toBe(1); expect(l.criacoes).toBe(1);
    expect(l.log.find((e) => e.evento === 'respondido')!.novo).toBe(false);                      // o servidor reconheceu a chave (não criou outra)
    await expect.poll(async () => (await armazenado(a))!.registros.map((r) => r.consulta.id)).toEqual(['cB']);
  });

  test('resposta perdida em TODAS as tentativas: a pendência fica "não confirmada"; o reenvio manual reutiliza a MESMA chave e não duplica', async ({ context }) => {
    const { a } = await duasAbas(context); await configurar(context, { atrasoMs: 100, perderResposta: 20 });
    await reenviar(a, 'cA').click();
    await aguardarEventos(context, 'persistido-resposta-perdida', 3);                         // todas as tentativas internas tiveram a resposta perdida
    await expect.poll(async () => (await armazenado(a))!.registros.find((r) => r.consulta.id === 'cA')?.consulta.sync.prescricao?.idempotency_key, { timeout: 30_000 }).toBeTruthy();
    await expect.poll(async () => (await armazenado(a))!.registros.find((r) => r.consulta.id === 'cA')?.consulta.sync.prescricao?.status, { timeout: 30_000 }).toBe('failed');
    const chave1 = (await armazenado(a))!.registros.find((r) => r.consulta.id === 'cA')!.consulta.sync.prescricao!.idempotency_key;
    await configurar(context, { atrasoMs: 100, perderResposta: 0 });
    await a.evaluate(() => { const b = [...document.querySelectorAll('[data-testid="pendente-cA"] button')].find((x) => /Reenviar/.test((x as HTMLElement).innerText)) as HTMLElement | undefined; b?.click(); });   // clique direto: o cartão re-renderiza durante reenvios automáticos                 // (o reenvio automático do app também pode concluir antes do clique)
    await aguardarEventos(context, 'respondido', 1);
    const l = await logServidor(context);
    expect(new Set(recebidos(l.log).map((e) => e.chave))).toEqual(new Set([chave1])); expect(l.criacoes).toBe(1);
  });

  test('reinício do frontend durante o envio: após recarregar, o envio interrompido aparece como não confirmado e o reenvio reutiliza a chave', async ({ context }) => {
    const { a } = await duasAbas(context, 'usuario-A', ['cA']); await configurar(context, { atrasoMs: 2500 });
    await reenviar(a, 'cA').click();
    await expect.poll(async () => recebidos((await logServidor(context)).log).length).toBe(1);
    const chave = recebidos((await logServidor(context)).log)[0].chave!;
    await a.reload();                                                                   // "reinício": a página é descartada com o POST em voo
    await expect(cartao(a, 'cA')).toBeVisible();
    await aguardarRespondidos(context, 1);
    await configurar(context, { atrasoMs: 200 }); await reenviar(a, 'cA').click(); await aguardarRespondidos(context, 2);
    const l = await logServidor(context);
    expect(recebidos(l.log).map((e) => e.chave)).toEqual([chave, chave]); expect(l.criacoes).toBe(1);
  });

  test('falha 500 em todas as tentativas e recuperação: a chave não muda entre a falha e o sucesso', async ({ context }) => {
    const { a } = await duasAbas(context, 'usuario-A', ['cA']); await configurar(context, { atrasoMs: 100, falha500: 20 });
    await reenviar(a, 'cA').click();
    await aguardarEventos(context, 'erro500', 3);                                              // as tentativas internas falharam com 500
    await expect.poll(async () => (await armazenado(a))!.registros.find((r) => r.consulta.id === 'cA')?.consulta.sync.prescricao?.idempotency_key, { timeout: 30_000 }).toBeTruthy();
    await expect.poll(async () => (await armazenado(a))!.registros.find((r) => r.consulta.id === 'cA')?.consulta.sync.prescricao?.error_kind, { timeout: 30_000 }).toBe('servidor');
    await configurar(context, { atrasoMs: 100, falha500: 0 });
    await a.evaluate(() => { const b = [...document.querySelectorAll('[data-testid="pendente-cA"] button')].find((x) => /Reenviar/.test((x as HTMLElement).innerText)) as HTMLElement | undefined; b?.click(); });   // clique direto: o cartão re-renderiza durante reenvios automáticos
    await aguardarEventos(context, 'respondido', 1);
    const l = await logServidor(context);
    expect(new Set(recebidos(l.log).map((e) => e.chave)).size).toBe(1); expect(l.criacoes).toBe(1);
  });

  test('SEM Web Locks (navigator.locks ausente): o modo degradado é DECLARADO; o envio funciona; o DESCARTE é recusado', async ({ context }) => {
    await context.addInitScript(() => { Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }); });
    await zerarServidor(context);
    const a = await context.newPage(); a.on('dialog', (d) => void d.accept()); await semear(a, 'usuario-A', ['cA', 'cB']); await abrirPrescricoes(a);
    await expect(cartao(a, 'cA')).toBeVisible();
    await expect(toast(a, /não oferece Web Locks/)).toBeVisible();
    await configurar(context, { atrasoMs: 200 }); await reenviar(a, 'cA').click(); await aguardarRespondidos(context, 1);
    expect((await logServidor(context)).criacoes).toBe(1);
    await a.getByTestId('descartar-minhas').click();                                          // sem Web Locks não há como saber se outra aba envia: descarte RECUSADO
    await expect(toast(a, /Descarte indisponível/)).toBeVisible();
    expect((await armazenado(a))!.registros.map((r) => r.id)).toEqual(['cB']);
  });
});

export type { Page };
