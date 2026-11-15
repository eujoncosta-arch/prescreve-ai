// RM-107.1.1-E2.8.4 — Camada transacional IndexedDB das pendências locais (driver de baixo nível).
//
// Garante o que o `localStorage` NÃO garante (achado A-1 da E2.8.3): uma leitura-modificação-gravação é UMA transação `readwrite`; o navegador serializa
// transações de escrita de escopos sobrepostos entre abas. Aqui não há timestamps, BroadcastChannel, eventos `storage` nem Web Locks como mecanismo de
// atomicidade. Ver `docs/auditorias/RM-107.1.1/RM-107.1.1-E2.8.4-PROJETO.md`.
//
// REGRA DE USO: dentro de `executarTransacao` só se faz `await` sobre requisições deste módulo (IDB). Aguardar rede/timers/outras promessas deixaria a
// transação expirar (auto-commit) e quebraria a atomicidade.

export const NOME_BANCO = 'prescreve-ai-pendencias';
export const VERSAO_BANCO = 1;
export const STORE_PENDENCIAS = 'pendencias';   // keyPath ['owner','id']
export const STORE_LEGADO = 'legado';           // keyPath 'id' — quarentena (sem proprietário)
export const STORE_META = 'meta';               // keyPath 'k'
export const INDICE_POR_OWNER = 'por_owner';
export const INDICE_POR_ID = 'por_id';

export type MotivoFalhaArmazenamento = 'indisponivel' | 'quota' | 'erro';
export class FalhaArmazenamento extends Error {
  constructor(public motivo: MotivoFalhaArmazenamento, detalhe?: string) { super(`Armazenamento local ${motivo}${detalhe ? `: ${detalhe}` : ''}`); this.name = 'FalhaArmazenamento'; }
}

export function classificarErro(e: unknown): FalhaArmazenamento {
  if (e instanceof FalhaArmazenamento) return e;
  const nome = (e as { name?: string } | null)?.name ?? '';
  const msg = (e as { message?: string } | null)?.message;
  if (nome === 'QuotaExceededError') return new FalhaArmazenamento('quota', msg);
  if (['SecurityError', 'InvalidStateError', 'NotFoundError', 'VersionError', 'UnknownError', 'AbortError'].includes(nome)) return new FalhaArmazenamento('indisponivel', `${nome} ${msg ?? ''}`.trim());
  return new FalhaArmazenamento('erro', msg);
}

let conexao: Promise<IDBDatabase> | null = null;
let fabricaDaConexao: unknown = null;   // a conexão em cache só vale para a fábrica `indexedDB` com que foi aberta (testes trocam a fábrica)
let falhaInjetadaParaTeste: FalhaArmazenamento | null = null;

/** Apenas testes: força a próxima abertura a falhar (simula banco indisponível). */
export function __falharAberturaParaTeste(f: FalhaArmazenamento | null): void { falhaInjetadaParaTeste = f; conexao = null; }
/** Apenas testes: fecha a conexão em cache (simula uma aba nova). */
export function __fecharConexaoParaTeste(): void { conexao?.then((db) => db.close()).catch(() => undefined); conexao = null; }
/** Apenas testes: apaga o banco. */
export async function __apagarBancoParaTeste(): Promise<void> {
  __fecharConexaoParaTeste();
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((res) => { const r = indexedDB.deleteDatabase(NOME_BANCO); r.onsuccess = () => res(); r.onerror = () => res(); r.onblocked = () => res(); });
}

function abrirBanco(): Promise<IDBDatabase> {
  if (falhaInjetadaParaTeste) return Promise.reject(falhaInjetadaParaTeste);
  if (typeof indexedDB === 'undefined') return Promise.reject(new FalhaArmazenamento('indisponivel', 'IndexedDB ausente'));
  if (conexao && fabricaDaConexao !== indexedDB) conexao = null;
  if (conexao) return conexao;
  fabricaDaConexao = indexedDB;
  conexao = new Promise<IDBDatabase>((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(NOME_BANCO, VERSAO_BANCO); } catch (e) { reject(classificarErro(e)); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PENDENCIAS)) {
        const s = db.createObjectStore(STORE_PENDENCIAS, { keyPath: ['owner', 'id'] });
        s.createIndex(INDICE_POR_OWNER, 'owner', { unique: false }); s.createIndex(INDICE_POR_ID, 'id', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LEGADO)) db.createObjectStore(STORE_LEGADO, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'k' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); conexao = null; };   // outra aba atualizando o schema não fica bloqueada
      db.onclose = () => { conexao = null; };                          // fechamento inesperado: a próxima operação reabre
      resolve(db);
    };
    req.onerror = () => reject(classificarErro(req.error));
    req.onblocked = () => reject(new FalhaArmazenamento('indisponivel', 'abertura bloqueada'));
  }).catch((e) => { conexao = null; throw classificarErro(e); });
  return conexao;
}

const pedido = <T>(r: IDBRequest<T>): Promise<T> => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

/** Visão promissificada de um object store dentro de UMA transação. */
export interface StoreTx {
  get<T = unknown>(chave: IDBValidKey): Promise<T | undefined>;
  put(valor: unknown): Promise<void>;
  delete(chave: IDBValidKey): Promise<void>;
  getAll<T = unknown>(): Promise<T[]>;
  getAllPorIndice<T = unknown>(indice: string, chave: IDBValidKey): Promise<T[]>;
  count(): Promise<number>;
}
function visao(s: IDBObjectStore): StoreTx {
  return {
    get: (k) => pedido(s.get(k)) as never,
    // sem `async` extra: cada `await` do chamador deve custar o MÍNIMO de microtasks (implementações como fake-indexeddb confirmam a transação cedo)
    put: (v) => pedido(s.put(v)) as unknown as Promise<void>,
    delete: (k) => pedido(s.delete(k)) as unknown as Promise<void>,
    getAll: () => pedido(s.getAll()) as never,
    getAllPorIndice: (i, k) => pedido(s.index(i).getAll(k)) as never,
    count: () => pedido(s.count()),
  };
}
export type Stores = { pendencias: StoreTx; legado: StoreTx; meta: StoreTx };

/**
 * Executa `fn` dentro de UMA transação. Resolve SÓ depois do `oncomplete` (commit durável); se `fn` lançar ou a transação abortar (inclusive fechamento da
 * aba/quota), nada é aplicado. Erros viram `FalhaArmazenamento` com motivo explícito — nunca sucesso simulado.
 */
export async function executarTransacao<T>(modo: IDBTransactionMode, fn: (s: Stores) => Promise<T>): Promise<T> {
  const db = await abrirBanco();
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction([STORE_PENDENCIAS, STORE_LEGADO, STORE_META], modo); } catch (e) { conexao = null; reject(classificarErro(e)); return; }
    let falha: unknown = null;
    tx.onerror = () => { falha = falha ?? tx.error; };
    tx.onabort = () => reject(classificarErro(falha ?? tx.error ?? new Error('transação abortada')));
    const stores: Stores = { pendencias: visao(tx.objectStore(STORE_PENDENCIAS)), legado: visao(tx.objectStore(STORE_LEGADO)), meta: visao(tx.objectStore(STORE_META)) };
    const execucao = fn(stores);
    // 'complete' = COMMIT durável. O resultado de `fn` só é entregue depois dele (e `fn` já terminou: todas as suas requisições foram atendidas).
    execucao.catch((e) => { falha = e; try { tx.abort(); } catch { /* já finalizada */ } });
    tx.oncomplete = () => { execucao.then(resolve, (e) => reject(classificarErro(e))); };
  });
}
