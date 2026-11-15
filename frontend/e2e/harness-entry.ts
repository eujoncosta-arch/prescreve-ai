// Exporta o módulo REAL de pendências e o driver IndexedDB para a página de harness (empacotado por esbuild em servidor-simulado.mjs).
export * from '../src/lib/pendencias-locais';
export { executarTransacao, NOME_BANCO } from '../src/lib/pendencias-idb';
