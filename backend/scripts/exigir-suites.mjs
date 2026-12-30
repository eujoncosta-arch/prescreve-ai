#!/usr/bin/env node
// G9-28: uma suíte pulada (describe.skip por falta de banco) deixa o jest verde. Este script lê o relatório `--json` e falha se algum teste
// não foi executado ou se nada rodou. Uso: node scripts/exigir-suites.mjs <relatorio.json>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export function exigirSuites(arquivo) {
  const r = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const pulados = r.testResults.flatMap((f) => f.assertionResults.filter((t) => t.status !== 'passed').map((t) => `${t.status}: ${t.fullName}`));
  if (!r.success || r.numPassedTests === 0 || pulados.length) {
    throw new Error(`Suíte obrigatória não executada por completo (${r.numPassedTests} aprovados, ${pulados.length} não aprovados):\n${pulados.slice(0, 30).join('\n')}`);
  }
  console.log(`[exigir-suites] ${r.numPassedTests} testes executados, nenhum pulado.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { exigirSuites(process.argv[2]); } catch (e) { console.error(e.message); process.exit(1); }
}
