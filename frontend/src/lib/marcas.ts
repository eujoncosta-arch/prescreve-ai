/**
 * Marca, apresentação e embalagem para o fluxo de prescrição. Só devolve o que está no catálogo: sem embalagem cadastrada,
 * a embalagem fica ausente; sem forma inequívoca, a forma fica vazia. Nada aqui escolhe molécula nem dose.
 */
import { getProductById } from './lab-catalog';
import { drugRepository } from './pharma-core';
import { formaParaConcentracao, getAllDrugs, isConcLiquida, type QuickBrand, type QuickDrug } from './pharma-database';
import { calcularQuantidade, diasDaDuracao, frequenciaLegivel } from './receita';
import type { DoseEstruturada } from './types';
import { parseFrequencia } from './dose-calculator';

export interface ApresentacaoOpcao { concentracao: string; forma: string; embalagem?: string }
export interface MarcaOpcao { nome: string; laboratorio: string; lab_id?: string; produto_id?: string; apresentacoes: ApresentacaoOpcao[] }

/** Sem acento, sem ® e sem pontuação: "Sinot Clav®", "sinot-clav" e "SinotClav" viram a mesma chave. */
const semCache = (s: string | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

const CHAVES = new Map<string, string>();
/** O catálogo é fixo e a tela consulta a cada tecla: guarda as chaves já calculadas. */
export const chave = (s: string | undefined): string => {
  const t = s ?? '';
  let k = CHAVES.get(t);
  if (k === undefined) { if (CHAVES.size > 20000) CHAVES.clear(); CHAVES.set(t, k = semCache(t)); }
  return k;
};

/** "Eurofarma Laboratórios S.A." corresponde à preferência "eurofarma"; "Aché", a "ache". Compara a primeira palavra do nome, nunca um trecho. */
export function labCorresponde(m: { laboratorio?: string; lab_id?: string }, preferencia: string | undefined): boolean {
  if (!preferencia || preferencia === 'sem_preferencia') return false;
  const alvo = chave(preferencia);
  return chave(m.lab_id) === alvo || chave((m.laboratorio ?? '').trim().split(/[\s/(]+/)[0]) === alvo;
}

const FORMAS: Record<string, string> = {
  comprimido: 'Comprimido', capsula: 'Cápsula', solucao_oral: 'Solução oral', suspensao_oral: 'Suspensão oral',
};
export const formaLegivel = (f: string) => FORMAS[f] ?? FORMAS[f.trim().toLowerCase().replace(/\s+/g, '_')] ?? (f ? f.charAt(0).toUpperCase() + f.slice(1).replace(/_/g, ' ') : '');

export function apresentacoesDaMarca(b: QuickBrand): ApresentacaoOpcao[] {
  const produto = b.produto_id ? getProductById(b.produto_id) : undefined;
  const lista = produto
    ? produto.apresentacoes.map((a) => ({ concentracao: a.concentracao, forma: formaLegivel(a.forma_farmaceutica), ...(a.embalagem ? { embalagem: a.embalagem } : {}) }))
    : b.concentracoes.map((c) => ({ concentracao: c, forma: formaLegivel(formaParaConcentracao(b, c)) }));
  return lista.filter((a, i) => lista.findIndex((x) => x.concentracao === a.concentracao && x.forma === a.forma) === i);
}

export function fichasDaMolecula(molecula: string): QuickDrug[] {
  if (!molecula.trim()) return [];
  const ids = new Set(drugRepository.getByActiveIngredient(molecula.trim()).map((d) => d.id));
  return getAllDrugs().filter((d) => ids.has(d.id));
}

/** Marcas de cada molécula, montadas uma vez: o catálogo não muda com a tela aberta. */
const MARCAS = new Map<string, MarcaOpcao[]>();
function todasAsMarcas(molecula: string): MarcaOpcao[] {
  const pronta = MARCAS.get(molecula);
  if (pronta) return pronta;
  const vistas = new Map<string, MarcaOpcao>();
  for (const b of fichasDaMolecula(molecula).flatMap((d) => d.marcas)) {
    const k = chave(b.nome);
    if (!vistas.has(k) || (b.produto_id && !vistas.get(k)!.produto_id)) {
      vistas.set(k, { nome: b.nome, laboratorio: b.laboratorio, lab_id: b.lab_id, produto_id: b.produto_id, apresentacoes: apresentacoesDaMarca(b) });
    }
  }
  const todas = [...vistas.values()];
  if (MARCAS.size > 2000) MARCAS.clear();
  MARCAS.set(molecula, todas);
  return todas;
}

/** Marcas da molécula, com as do laboratório preferido primeiro. */
export function marcasDaMolecula(molecula: string, preferencia?: string): MarcaOpcao[] {
  const todas = todasAsMarcas(molecula);
  return [...todas.filter((m) => labCorresponde(m, preferencia)), ...todas.filter((m) => !labCorresponde(m, preferencia))];
}

/**
 * Marca do laboratório preferido; o nome de fantasia vem antes do genérico com nome da própria molécula.
 * Com a dose do plano, em adulto, vem antes a marca que tem essa dose em 1 comprimido ou cápsula (Sinot só tem 875 mg; a dose de 500 mg pede outra).
 */
export function marcaPreferida(molecula: string, preferencia: string | undefined, alvo?: { idade?: number; dose: string }): MarcaOpcao | null {
  const doLab = marcasDaMolecula(molecula).filter((m) => labCorresponde(m, preferencia));
  const raiz = chave(molecula.trim().split(/[\s+]+/)[0]);
  const fantasia = (l: MarcaOpcao[]) => l.find((m) => !chave(m.nome).startsWith(raiz)) ?? l[0] ?? null;
  const naDose = alvo && (alvo.idade ?? 0) >= 18
    ? doLab.filter((m) => m.apresentacoes.some((a) => /^1 /.test(calcularQuantidade({ dose: alvo.dose, concentracao: a.concentracao, forma: a.forma, frequencia: '1x/dia', duracao: '1 dia' }) ?? '')))
    : [];
  return fantasia(naDose) ?? fantasia(doLab);
}

const LIQUIDA = /solu|suspens|gota|xarope|elixir|l[íi]quid/i;
const SOLIDA = /comprimid|c[áa]psula|dr[áa]gea/i;
export const ehLiquidaOral = (a: ApresentacaoOpcao) => LIQUIDA.test(a.forma) || (!a.forma && isConcLiquida(a.concentracao));

/**
 * Apresentação que pode vir preenchida: a única possível para a marca e a idade. Adulto ⇒ sólida oral quando existe; menor de 12 ⇒ líquida quando existe.
 * Mais de uma candidata, ou idade não informada com mais de uma forma ⇒ `null`, e o médico escolhe.
 */
export function apresentacaoSugerida(lista: ApresentacaoOpcao[], idade: number | undefined): ApresentacaoOpcao | null {
  if (lista.length === 1) return lista[0];
  if (idade === undefined) return null;
  const grupo = idade >= 18 ? lista.filter((a) => SOLIDA.test(a.forma)) : idade < 12 ? lista.filter(ehLiquidaOral) : [];
  return grupo.length === 1 ? grupo[0] : null;
}

/** Unidades por tomada para esta dose e apresentação sólida, como texto ("1 comprimido"); `null` quando não fecha. */
const porTomada = (a: ApresentacaoOpcao, d: DoseEstruturada) =>
  calcularQuantidade({ dose: `${String(d.valor).replace('.', ',')} ${d.unidade === 'capsula' ? 'cápsula' : d.unidade}`, concentracao: a.concentracao, forma: a.forma, frequencia: '1x/dia', duracao: '1 dia' });

const semEspaco = (s: string) => s.toLowerCase().replace(/\s/g, '').replace(/mg(?=[+/])/g, '').replace(/\+/g, '/');

/**
 * Apresentação que pode vir preenchida para um item que talvez já tenha dose. Nunca escolhe um comprimido que não fecha com a dose escrita:
 * dose de 500/125 mg não recebe comprimido de 875/125 mg.
 */
export function apresentacaoParaItem(lista: ApresentacaoOpcao[], idade: number | undefined, i: { posologia: string; dose_estruturada?: DoseEstruturada }): ApresentacaoOpcao | null {
  const combinadas = semEspaco(i.posologia).match(/\d+(?:,\d+)?\/\d+(?:,\d+)?mg/g);
  const d = i.dose_estruturada;
  const serve = lista.filter((a) => {
    if (!SOLIDA.test(a.forma)) return true;
    if (combinadas) return combinadas.includes(semEspaco(a.concentracao));
    return !d || porTomada(a, d) !== null;
  });
  // Adulto com comprimido no catálogo, mas nenhum na dose: o líquido não entra sozinho, o médico escolhe
  if (idade !== undefined && idade >= 18 && lista.some((a) => SOLIDA.test(a.forma)) && !serve.some((a) => SOLIDA.test(a.forma))) return null;
  const direta = apresentacaoSugerida(serve, idade);
  if (direta || !d || idade === undefined || idade < 18) return direta;
  const inteiras = serve.filter((a) => /^1 (comprimido|cápsula|drágea)$/.test(porTomada(a, d) ?? '') && /mg|mcg|^g$/.test(d.unidade));
  return inteiras.length === 1 ? inteiras[0] : null;
}

const mlDoFrasco = (embalagem: string | undefined) => {
  const v = [...(embalagem ?? '').matchAll(/(\d+(?:,\d+)?)\s*mL/gi)].map((m) => Number(m[1].replace(',', '.')));
  return v.length === 1 && v[0] > 0 ? v[0] : null;
};

/** Opções de quantidade escritas na própria embalagem ("14 ou 20 comprimidos", "Frasco 70 mL + seringa"). */
export function quantidadesDaEmbalagem(embalagem: string | undefined): string[] {
  const t = (embalagem ?? '').trim();
  const un = t.match(/^((?:\d+(?:\s*,\s*|\s+ou\s+|\s+e\s+)?)+)\s*(comprimidos?|c[áa]psulas?|dr[áa]geas?)\b/i);
  if (un) return [...new Set(un[1].match(/\d+/g) ?? [])].map((n) => `${n} ${un[2].toLowerCase()}`);
  const ml = mlDoFrasco(t);
  return ml && /frasco/i.test(t) ? [`1 frasco de ${String(ml).replace('.', ',')} mL`] : [];
}

/** Frascos necessários, só com volume por tomada, frequência diária fixa, duração em dias e volume do frasco conhecidos. */
export function frascosDoItem(i: { dose_estruturada?: DoseEstruturada; duracao: string }, embalagem: string | undefined): string | null {
  const d = i.dose_estruturada;
  return d ? frascosParaTratamento({ dose: `${d.valor} ${d.unidade}`, frequencia: frequenciaLegivel(d), duracao: i.duracao, embalagem }) : null;
}

export function frascosParaTratamento(e: { dose: string; frequencia: string; duracao: string; embalagem?: string }): string | null {
  const ml = mlDoFrasco(e.embalagem);
  const vol = (e.dose ?? '').trim().match(/^(\d+(?:,\d+)?|\d+\.\d+)\s*mL\b/i);
  const dias = diasDaDuracao(e.duracao);
  const f = parseFrequencia(e.frequencia ?? '');
  if (!ml || !vol || !dias || !f.calculavel || !f.tomadasDia || (f.tipo !== 'fixa_diaria' && f.tipo !== 'intervalo_horas')) return null;
  const n = Math.ceil(Number(((Number(vol[1].replace(',', '.')) * f.tomadasDia * dias) / ml).toFixed(6)));
  return n >= 1 ? `${n} ${n === 1 ? 'frasco' : 'frascos'} de ${String(ml).replace('.', ',')} mL` : null;
}

/** Marca digitada no campo do medicamento ("sinot clav") ⇒ princípio ativo + marca. `null` quando não é uma marca exata do catálogo. */
export function reconhecerMarca(texto: string): { molecula: string; marca: MarcaOpcao } | null {
  const k = chave(texto);
  if (k.length < 3 || fichasDaMolecula(texto).length > 0) return null;
  const fichas = getAllDrugs().filter((d) => d.marcas.some((b) => chave(b.nome) === k));
  if (new Set(fichas.map((d) => chave(d.molecula))).size !== 1) return null;
  const marca = marcasDaMolecula(fichas[0].molecula).find((m) => chave(m.nome) === k);
  return marca ? { molecula: fichas[0].molecula, marca } : null;
}

function distancia(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const at = [i];
    for (let j = 1; j <= b.length; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = at;
  }
  return ant[b.length];
}

/** Sugestões do campo de medicamento: princípios ativos e marcas que contêm o texto. */
export function sugerirMedicamentos(texto: string, limite = 8): { rotulo: string; valor: string }[] {
  const k = chave(texto);
  if (k.length < 2) return [];
  const saida = new Map<string, { rotulo: string; valor: string; ordem: number }>();
  for (const d of getAllDrugs()) {
    const km = chave(d.molecula);
    if (km.includes(k)) saida.set(km, { rotulo: d.molecula, valor: d.molecula, ordem: km.startsWith(k) ? 0 : 2 });
    for (const b of d.marcas) {
      const kb = chave(b.nome);
      if (kb.includes(k) && !saida.has(kb)) saida.set(kb, { rotulo: `${b.nome} (${d.molecula})`, valor: b.nome, ordem: kb.startsWith(k) ? 1 : 3 });
    }
  }
  // Nada encontrado: aceita até 2 letras trocadas, faltando ou sobrando no nome da marca ou da molécula ("sinoticlave" ⇒ Sinot Clav). É sugestão, nunca escolha.
  if (saida.size === 0 && k.length >= 7) {
    for (const d of getAllDrugs()) for (const [nome, rotulo] of [[d.molecula, d.molecula], ...d.marcas.map((b) => [b.nome, `${b.nome} (${d.molecula})`])]) {
      const kn = chave(nome); const dist = distancia(k, kn);
      if (dist <= 2 && !saida.has(kn)) saida.set(kn, { rotulo, valor: nome, ordem: dist });
    }
  }
  return [...saida.values()].sort((a, b) => a.ordem - b.ordem || a.rotulo.localeCompare(b.rotulo)).slice(0, limite).map(({ rotulo, valor }) => ({ rotulo, valor }));
}
