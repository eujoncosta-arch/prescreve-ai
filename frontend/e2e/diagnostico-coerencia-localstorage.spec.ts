// (HISTÓRICO — E2.8.3; mantido como linha de base) DIAGNÓSTICO: sob um lock exclusivo REAL, uma leitura de `localStorage` enxerga a última gravação feita por OUTRA aba?
// Cada aba, DENTRO do lock `diag-lock`, lê um contador, grava contador+1 e solta o lock. Com exclusão mútua E armazenamento coerente, o contador final seria
// exatamente o total de gravações. Qualquer diferença é ATUALIZAÇÃO PERDIDA mesmo sob lock exclusivo ⇒ o lock não garante coerência do `localStorage` entre abas.
// O teste REGISTRA a medição (não afirma coerência); veja o relatório RM-107.1.1-E2.8.3. `DIAG_ESPERA_MS` cede o laço de eventos antes da leitura (hipótese de mitigação).
import { test, expect } from '@playwright/test';
import { API } from './util';

test('diagnóstico: contador em localStorage incrementado sob Web Lock exclusivo por duas abas', async ({ context }) => {
  const a = await context.newPage(); const b = await context.newPage();
  await a.goto(`${API}/__harness.html`); await b.goto(`${API}/__harness.html`); await a.evaluate(() => localStorage.clear());
  const N = 200; const espera = Number(process.env.DIAG_ESPERA_MS ?? 0);
  const rodar = (p: typeof a) => p.evaluate(async ([n, esp]) => {
    let gravacoes = 0;
    for (let i = 0; i < n; i++) {
      await navigator.locks.request('diag-lock', async () => {
        if (esp > 0) await new Promise((r) => setTimeout(r, esp));
        const atual = Number(localStorage.getItem('diag') ?? '0');
        localStorage.setItem('diag', String(atual + 1)); gravacoes++;
      });
    }
    return gravacoes;
  }, [N, espera] as const);
  const [ga, gb] = await Promise.all([rodar(a), rodar(b)]);
  const final = Number(await a.evaluate(() => localStorage.getItem('diag')));
  console.log(`[diagnostico] espera_antes_de_ler=${espera}ms; gravações sob lock: ${ga + gb}; contador final: ${final}; atualizações perdidas: ${ga + gb - final}`);
  expect(final).toBeLessThanOrEqual(ga + gb);   // invariante trivial: a medição fica no relatório; nada é afirmado sobre coerência
});
