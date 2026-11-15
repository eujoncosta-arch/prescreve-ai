// RM-107.1.1-E2.8.4 — ida e volta de persistência para testes de ciclo (substitui os antigos helpers v1 que gravavam no localStorage).
import type { Consultation } from '@/lib/types';
import { salvarPendenciasAtomico, carregarPendencias, __resetarVistosParaTeste } from '@/lib/pendencias-locais';

export const DONO_TESTE = 'u-test';
/** Persiste (transação IndexedDB) as consultas pendentes do proprietário de teste. */
export async function persistirConsultasPendentes(consultas: Consultation[], dono = DONO_TESTE): Promise<void> {
  const r = await salvarPendenciasAtomico(dono, consultas); if (!r.ok) throw new Error(`persistência falhou: ${r.motivo} ${r.detalhe ?? ''}`);
}
/** "Reabre a aplicação": esquece o que esta aba viu e restaura do IndexedDB. */
export async function restaurarConsultasPendentes(dono = DONO_TESTE): Promise<Consultation[]> {
  __resetarVistosParaTeste(); const r = await carregarPendencias(dono); if (!r.ok) throw new Error(`restauração falhou: ${r.motivo} ${r.detalhe ?? ''}`); return r.consultas;
}

import { executarTransacao } from '@/lib/pendencias-idb';
/** Semeia um registro CRU (qualquer forma de `consulta`, p.ex. marcador desconhecido) diretamente no store, como se já estivesse persistido. */
export async function semearNoArmazenamento(consulta: unknown, dono = DONO_TESTE, rev = 1): Promise<void> {
  await executarTransacao('readwrite', async (s) => {
    const c = consulta as { id: string };
    await s.pendencias.put({ owner: dono, id: c.id, rev, salvo_em: 't0', consulta });
    const ger = (await s.meta.get<{ v: number }>('ger'))?.v ?? 0; if (ger < rev) await s.meta.put({ k: 'ger', v: rev });
  });
}

/** Texto bruto (JSON) dos registros persistidos do proprietário — para provar o que NÃO é persistido. */
export async function lerRegistrosBrutos(dono = DONO_TESTE): Promise<string> {
  return JSON.stringify(await executarTransacao('readonly', (s) => s.pendencias.getAllPorIndice('por_owner', dono)));
}
