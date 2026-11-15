// RM-107.1.1-E2.8.3 — servidor de teste CONTROLADO para os e2e multi-aba. Não é o backend real: modela apenas o que os testes precisam
// (identidade pelo `sub` do token, idempotência por chave + 409 para conteúdo divergente, latência/perda de resposta configuráveis, log de requisições).
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const PORTA = Number(process.env.E2E_API_PORT ?? 4010);
const aqui = path.dirname(fileURLToPath(import.meta.url));
const log = []; const porChave = new Map(); let seq = 0;
const cfg = { atrasoMs: 1500, perderResposta: 0, falha500: 0 };
const reiniciar = () => { log.length = 0; porChave.clear(); seq = 0; Object.assign(cfg, { atrasoMs: 1500, perderResposta: 0, falha500: 0 }); };

// o módulo REAL de pendências, empacotado para o navegador (página de harness de estresse)
const empacotado = await build({ entryPoints: [path.join(aqui, 'harness-entry.ts')], bundle: true, write: false, format: 'iife', globalName: 'Pend', platform: 'browser', target: 'es2020', absWorkingDir: path.join(aqui, '..'), tsconfig: path.join(aqui, '..', 'tsconfig.json') });
const harnessJs = empacotado.outputFiles[0].text;

const subDe = (auth) => { try { return JSON.parse(Buffer.from(String(auth ?? '').replace('Bearer ', '').split('.')[1], 'base64url').toString()).sub ?? null; } catch { return null; } };
const json = (r, status, corpo) => { r.statusCode = status; r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(corpo)); };

http.createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*'); r.setHeader('Access-Control-Allow-Methods', '*');
  if (q.method === 'OPTIONS') { r.statusCode = 204; return r.end(); }
  const url = q.url ?? '';
  if (url.startsWith('/__harness.html')) { r.setHeader('Content-Type', 'text/html'); return r.end('<!doctype html><meta charset="utf-8"><title>harness</title><script src="/__harness.js"></script>'); }
  if (url.startsWith('/__harness.js')) { r.setHeader('Content-Type', 'application/javascript'); return r.end(harnessJs); }
  if (url.startsWith('/__log')) return json(r, 200, { log, criacoes: porChave.size });
  if (url.startsWith('/__reset')) { reiniciar(); return json(r, 200, {}); }
  if (url.startsWith('/__config')) { let b = ''; q.on('data', (d) => (b += d)); return q.on('end', () => { Object.assign(cfg, JSON.parse(b || '{}')); json(r, 200, cfg); }); }
  const sub = subDe(q.headers.authorization);
  if (url.startsWith('/auth/me')) return sub ? json(r, 200, { id: sub, email: `${sub}@x.com`, perfil: 'MEDICO' }) : json(r, 401, {});
  if (url.startsWith('/api/consultas')) return json(r, 200, { total: 0, consultas: [], pagina: 1, limite: 20 });
  if (url.startsWith('/api/prescricao') && q.method === 'POST') {
    let b = ''; q.on('data', (d) => (b += d));
    return q.on('end', () => {
      const j = JSON.parse(b || '{}'); const chave = j.idempotency_key; const fp = JSON.stringify(j.medicamentos ?? []);
      log.push({ evento: 'recebido', chave, sub, t: Date.now() });
      setTimeout(() => {
        if (cfg.falha500 > 0) { cfg.falha500--; log.push({ evento: 'erro500', chave }); return json(r, 500, {}); }
        const existente = porChave.get(chave);
        if (existente && existente.fp !== fp) { log.push({ evento: '409', chave }); return json(r, 409, { message: 'Conflict' }); }
        const reg = existente ?? { id: `rx-${++seq}`, fp, dono: sub }; porChave.set(chave, reg);
        if (cfg.perderResposta > 0) { cfg.perderResposta--; log.push({ evento: 'persistido-resposta-perdida', chave, id: reg.id, novo: !existente }); return q.socket.destroy(); }
        log.push({ evento: 'respondido', chave, id: reg.id, novo: !existente }); json(r, 200, { id: reg.id });
      }, cfg.atrasoMs);
    });
  }
  json(r, 404, {});
}).listen(PORTA, () => console.log(`[e2e] servidor simulado em :${PORTA}`));
