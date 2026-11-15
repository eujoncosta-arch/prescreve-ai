import { defineConfig } from '@playwright/test';

// RM-107.1.1-E2.8.3 — e2e multi-aba em NAVEGADOR REAL (Chrome do sistema, sem baixar navegadores). Duas páginas do MESMO contexto = mesma origem,
// localStorage compartilhado e Web Locks reais. O backend é um servidor de teste controlado (e2e/servidor-simulado.mjs), não o backend real.
// Uso: `npm run test:e2e` (sobe o servidor simulado em :4010 e o app em :3100; Windows/Linux com Chrome instalado; E2E_CHROME_CHANNEL para trocar o canal).
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    channel: process.env.E2E_CHROME_CHANNEL ?? 'chrome',
    headless: true,
    launchOptions: { args: process.env.E2E_PROCESSO_COMPARTILHADO ? [] : ['--process-per-tab'] },   // por padrão força 1 processo por aba (pior caso para coerência do localStorage)
    actionTimeout: 20_000,
  },
  webServer: [
    { command: 'node e2e/servidor-simulado.mjs', port: 4010, reuseExistingServer: true, timeout: 60_000 },
    { command: 'npx next dev -p 3100', port: 3100, reuseExistingServer: true, timeout: 180_000, env: { NEXT_PUBLIC_API_URL: 'http://localhost:4010', NEXT_PUBLIC_APP_ENV: 'development' } },
  ],
});
