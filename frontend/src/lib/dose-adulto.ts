// ============================================================
// RM-108 — Interpretação ESTRITA da dose de adulto cadastrada (`QuickDrug.dose_adulto.habitual`, texto livre).
//
// PROBLEMA CORRIGIDO: o motor da tela de prescrição lia o texto com `parseFloat(habitual)` e colava a unidade do cadastro. Medido no catálogo:
// "0,125 mg" virava 0; "400–800 mcg/dia" com unidade "mg" virava 400 mg; "10 UI" com unidade "UI/kg" virava 10 UI/kg; "30 mcg EE + 150 mcg LNG"
// virava 30 mg; "10 mg/mL — 1 mg" virava 10 mg; "900 mg/dia" em 2 tomadas virava 1800 mg/dia; uma faixa "75–150" virava silenciosamente o mínimo.
//
// REGRA: só existe dose calculável quando o texto tem UM valor (ou UMA faixa) com unidade coerente com a do cadastro. Qualquer outra coisa ⇒ não
// calculável, com motivo, e o texto original é mostrado ao médico. Nunca adivinha, nunca escolhe um lado de um texto com vários esquemas.
// ============================================================

export type BaseDose = 'absoluta' | 'por_kg' | 'por_m2';

export interface DoseAdultoInterpretada {
  calculavel: true;
  /** Presente quando o cadastro traz valor único. */
  valor?: number;
  /** Presente quando o cadastro traz faixa: o médico escolhe; o motor nunca assume o mínimo. */
  faixa?: [number, number];
  /** Unidade de massa/atividade/volume por administração (mg, mcg, g, UI, mL, mEq…), sem "/kg", "/m²" nem "/dia". */
  unidade: string;
  base: BaseDose;
  /** true = o valor é o TOTAL DO DIA e precisa ser dividido pelas tomadas. */
  total_do_dia: boolean;
}
export interface DoseAdultoNaoCalculavel { calculavel: false; motivo: string }

const UNIDADES = ['mg', 'mcg', 'g', 'ml', 'ui', 'meq', 'gotas'] as const;
const EXIBICAO: Record<string, string> = { mg: 'mg', mcg: 'mcg', g: 'g', ml: 'mL', ui: 'UI', meq: 'mEq', gotas: 'gotas' };

/** Número no padrão brasileiro ou com ponto decimal. "1.500" e "10.000" são milhares; "0.5", "12.5" e "0.125" são decimais. */
export function numeroBR(s: string): number {
  const t = s.trim();
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(t.replace(',', '.'));
}

interface UnidadeDecomposta { massa: string; base: BaseDose; dia: boolean; infusao: boolean }
function decompor(u: string): UnidadeDecomposta | null {
  const partes = u.toLowerCase().replace(/µg|ug/g, 'mcg').replace(/m2/g, 'm²').split('/').map((p) => p.trim());
  const massa = partes[0];
  if (!(UNIDADES as readonly string[]).includes(massa)) return null;
  let base: BaseDose = 'absoluta'; let dia = false; let infusao = false;
  for (const p of partes.slice(1)) {
    if (p === 'kg') base = 'por_kg'; else if (p === 'm²') base = 'por_m2'; else if (p === 'dia') dia = true;
    else if (p === 'min' || p === 'h' || p === '24h') infusao = true; else if (p === 'dose' || p === 'tomada') continue; else return null;
  }
  return { massa, base, dia, infusao };
}

const NUM = String.raw`\d+(?:[.,]\d+)*`;
const RE_DOSE = new RegExp(String.raw`^(${NUM})(?:\s*(?:[-–—]|a)\s*(${NUM}))?((?:\s*[/+]\s*${NUM})*)\s*([a-zµ²]+(?:\/[a-z²0-9]+)*)?(.*)$`, 'i');

const nao = (motivo: string): DoseAdultoNaoCalculavel => ({ calculavel: false, motivo });

export function interpretarDoseAdulto(habitual: string, unidadeCadastro: string): DoseAdultoInterpretada | DoseAdultoNaoCalculavel {
  const texto = (habitual ?? '').trim();
  const cad = decompor(unidadeCadastro ?? '');
  if (!texto) return nao('Dose habitual não cadastrada.');
  if (!cad) return nao(`A unidade cadastrada ("${unidadeCadastro}") não permite cálculo por administração.`);
  if (cad.infusao) return nao('Dose de infusão contínua: calcule a taxa (mL/h) com a diluição usada; não existe dose por tomada.');
  if (/[|;→]|\bou\b|\be depois\b|manuten[çc][ãa]o\s*:/i.test(texto)) return nao('O cadastro reúne mais de um esquema (indicação, via ou fase do tratamento); escolha o esquema.');

  const m = texto.match(RE_DOSE);
  if (!m) return nao('A dose cadastrada não é um valor numérico; requer individualização.');
  const [, a, b, associados, unTexto, resto] = m;
  const v1 = numeroBR(a); const v2 = b !== undefined ? numeroBR(b) : undefined;
  if (!Number.isFinite(v1) || v1 <= 0 || (v2 !== undefined && !(v2 > v1))) return nao('Valor de dose não interpretável com segurança.');
  if (/\+/.test(resto)) return nao('Associação com mais de um componente em unidades próprias; prescreva pela apresentação.');

  let efetiva = cad;
  if (unTexto) {
    const t = decompor(unTexto);
    if (!t) return nao(`A dose está cadastrada em "${unTexto}", que não é uma unidade de dose calculável.`);
    if (t.infusao) return nao('Dose de infusão contínua: calcule a taxa (mL/h) com a diluição usada; não existe dose por tomada.');
    if (t.massa !== cad.massa || t.base !== cad.base) return nao(`Unidade incoerente no cadastro: o texto diz "${unTexto}" e o campo diz "${unidadeCadastro}". Cálculo bloqueado até a correção do cadastro.`);
    efetiva = { ...t, dia: t.dia || cad.dia };
  } else if (resto.trim() !== '') {
    return nao('A dose cadastrada não declara a unidade ao lado do valor.');
  }
  // "… /dia" separado ("250 mg por dia", "300 mg ao dia, dividido em …")
  const totalDoDia = efetiva.dia || /^\s*(?:por|ao)\s+dia\b/i.test(resto);
  void associados; // "875/125" e "200+500": o valor é o do 1º componente; a posologia exibe a associação pela apresentação.
  return {
    calculavel: true, ...(v2 !== undefined ? { faixa: [v1, v2] as [number, number] } : { valor: v1 }),
    unidade: EXIBICAO[efetiva.massa], base: efetiva.base, total_do_dia: totalDoDia,
  };
}

const EM_MG: Record<string, number> = { mg: 1, mcg: 0.001, g: 1000 };
/** Converte para mg; `undefined` quando a unidade não é de massa (UI, mL, mEq…) — nunca converte por suposição. */
export function paraMg(valor: number, unidade: string): number | undefined {
  const f = EM_MG[unidade]; return f === undefined ? undefined : valor * f;
}

/**
 * Máximo DIÁRIO absoluto, só quando o texto o declara explicitamente ("4 g/dia", "3000 mg/dia"). Qualquer outra forma ("875", "1–2 mg/kg/dia (agudo)",
 * "2 inalações 3x/dia") ⇒ `undefined`: não há comparação automática, e isso não significa que a dose esteja dentro do limite.
 */
export function maximoDiarioMg(max: string): number | undefined {
  if (/[|;→]|\bou\b/i.test(max ?? '')) return undefined;
  const m = (max ?? '').trim().match(new RegExp(String.raw`^(${NUM})\s*(mg|mcg|g)\s*\/\s*dia\b`, 'i'));
  return m ? paraMg(numeroBR(m[1]), m[2].toLowerCase()) : undefined;
}

/** Arredonda sem destruir doses pequenas (0,125 mg não vira 0,1 mg). */
export function arredondarDose(x: number): number {
  const casas = Math.abs(x) < 1 ? 3 : Math.abs(x) < 10 ? 2 : 1;
  const f = 10 ** casas; return Math.round(x * f + Number.EPSILON) / f;
}

/**
 * Idade mínima e máxima (em anos) declaradas no início de `faixa_etaria` ("> 6 anos", "≥ 6 meses VO", "2 meses a 12 anos: …"). Só o PRIMEIRO trecho
 * é lido. "Todas as idades" não autoriza neonato (a posologia neonatal é própria). Sem declaração ⇒ `null`.
 */
export function limitesDeIdade(faixa: string): { minAnos: number; maxAnos?: number } | null {
  const t = (faixa ?? '').trim().toLowerCase();
  const anos = (n: string, u: string) => (u.startsWith('m') ? Number(n) / 12 : u.startsWith('d') ? Number(n) / 365 : Number(n));
  const intervalo = t.match(/^(\d+)\s*(dias?|meses|m[eê]s|anos?)?\s*(?:a|-|–)\s*(\d+)\s*(dias?|meses|anos?)/);
  if (intervalo) return { minAnos: anos(intervalo[1], intervalo[2] ?? intervalo[4]), maxAnos: anos(intervalo[3], intervalo[4]) };
  const min = t.match(/^(?:≥|>=|>)\s*(\d+)\s*(dias?|meses|m[eê]s|anos?)/);
  if (min) return { minAnos: anos(min[1], min[2]) };
  if (/^todas as idades/.test(t)) return { minAnos: 28 / 365 };
  if (/^neonatos?\b/.test(t)) return { minAnos: 0, maxAnos: 28 / 365 };
  return null;
}
