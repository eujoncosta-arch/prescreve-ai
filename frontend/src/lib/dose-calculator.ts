// ============================================================
// PRESCREVE-AI — Motor de Cálculo de Doses
// CG (Cockcroft-Gault), Mosteller (BSA), mg/kg, conversões
// ============================================================

import { calcularBSA as _calcularBSACore } from './dosing-engine';
import type { FrequenciaDose, UnidadeDose } from './types';
import { arredondarDose, interpretarDoseAdulto, limitesDeIdade, maximoDiarioMg, numeroBR, paraMg } from './dose-adulto';
import { derivarAvaliacaoDose, type EstadoAvaliacaoDose, type LimitacaoDose } from './dose-estados';

// ─── INTERFACES ───────────────────────────────────────────────

export interface PatientParams {
  idade: number;
  sexo: 'M' | 'F';
  peso: number;       // kg
  altura?: number;    // cm
  creatinina?: number; // mg/dL
  child_pugh?: 'A' | 'B' | 'C' | '';
}

export interface CrClResult {
  crcl: number;         // mL/min
  ckd_stage: string;
  interpretacao: string;
  formula: string;
  passo_a_passo: string[];
}

export interface BSAResult {
  bsa: number; // m²
  formula: string;
  passo_a_passo: string[];
}

export interface DoseCalcResult {
  dose_total_dia: number;
  unidade: string;
  dose_por_tomada: number;
  tomadas_dia: number;
  posologia_sugerida: string;
  passo_a_passo: string[];
  ajuste_renal?: string;
  aviso?: string;
}

export interface ConversionResult {
  resultado: number;
  unidade_resultado: string;
  passo_a_passo: string[];
}

// ─── COCKCROFT-GAULT ──────────────────────────────────────────

export function calcCrCl(params: PatientParams): CrClResult | null {
  if (!params.creatinina || !params.peso || !params.idade) return null;
  // RM-50: rejeita entradas fisiologicamente implausíveis em vez de produzir
  // um CrCl fabricado (ex.: idade negativa, creatinina negativa) — mesma
  // convenção de "não fabricar valor ausente/impossível" já usada em outros
  // motores clínicos do projeto.
  if (
    params.idade < 18 || params.idade > 120 ||   // Cockcroft-Gault foi derivada em adultos; em crianças usa-se Schwartz

    params.peso <= 0 || params.peso > 500 ||
    params.creatinina <= 0 || params.creatinina > 30 ||
    !Number.isFinite(params.idade) || !Number.isFinite(params.peso) || !Number.isFinite(params.creatinina)
  ) {
    return null;
  }

  const { idade, sexo, creatinina } = params;
  let peso = params.peso;

  // Cockcroft-Gault recomenda peso ideal (IBW) em obesos para evitar superestimativa do CrCl
  // IBW (Devine): Homem = 50 + 2,3 × (altura_cm − 152,4) / 2,54; Mulher = 45,5 + 2,3 × (altura_cm − 152,4) / 2,54
  let avisoObeso = '';
  if (params.altura) {
    const altCm = params.altura;
    const ibw = sexo === 'M'
      ? 50 + 2.3 * ((altCm - 152.4) / 2.54)
      : 45.5 + 2.3 * ((altCm - 152.4) / 2.54);
    if (params.peso > ibw * 1.2 && ibw > 0) {
      // Paciente obeso: usar peso ajustado = IBW + 0,4 × (peso real − IBW)
      const pesoAjustado = Math.round((ibw + 0.4 * (params.peso - ibw)) * 10) / 10;
      peso = pesoAjustado;
      avisoObeso = `⚠ Obesidade detectada (peso real ${params.peso} kg > IBW estimado ${Math.round(ibw)} kg). Usando peso ajustado (AdjBW = ${pesoAjustado} kg) conforme recomendação Cockcroft-Gault.`;
    }
  }

  const fatorSexo = sexo === 'F' ? 0.85 : 1.0;
  const crcl = ((140 - idade) * peso * fatorSexo) / (72 * creatinina);
  const crclRounded = Math.round(crcl * 10) / 10;

  let ckd_stage: string;
  let interpretacao: string;
  if (crcl >= 90) { ckd_stage = 'G1'; interpretacao = 'Função renal normal ou aumentada'; }
  else if (crcl >= 60) { ckd_stage = 'G2'; interpretacao = 'Leve redução da função renal'; }
  else if (crcl >= 45) { ckd_stage = 'G3a'; interpretacao = 'Leve a moderada redução'; }
  else if (crcl >= 30) { ckd_stage = 'G3b'; interpretacao = 'Moderada a grave redução'; }
  else if (crcl >= 15) { ckd_stage = 'G4'; interpretacao = 'Grave redução da função renal'; }
  else { ckd_stage = 'G5'; interpretacao = 'Insuficiência renal terminal'; }

  const passos = [
    `Fórmula: CrCl = [(140 − idade) × peso × fator_sexo] / (72 × creatinina)`,
    `Idade: ${idade} anos | Peso utilizado: ${peso} kg | Creatinina: ${creatinina} mg/dL`,
    `Fator sexo: ${fatorSexo} (${sexo === 'F' ? 'Feminino × 0,85' : 'Masculino × 1,0'})`,
    `Cálculo: [(140 − ${idade}) × ${peso} × ${fatorSexo}] / (72 × ${creatinina})`,
    `= [${140 - idade} × ${peso} × ${fatorSexo}] / ${(72 * creatinina).toFixed(1)}`,
    `= ${((140 - idade) * peso * fatorSexo).toFixed(1)} / ${(72 * creatinina).toFixed(1)}`,
    `= ${crclRounded} mL/min → Estágio ${ckd_stage} (${interpretacao})`,
  ];
  if (avisoObeso) passos.unshift(avisoObeso);

  return {
    crcl: crclRounded,
    ckd_stage,
    interpretacao,
    formula: 'Cockcroft-Gault',
    passo_a_passo: passos,
  };
}

// ─── BSA — MOSTELLER ──────────────────────────────────────────

export function calcBSA(peso: number, altura: number): BSAResult {
  const bsaRounded = Math.round(_calcularBSACore(peso, altura) * 100) / 100;
  return {
    bsa: bsaRounded,
    formula: 'Mosteller',
    passo_a_passo: [
      `Fórmula Mosteller: BSA = √(altura(cm) × peso(kg) / 3600)`,
      `= √(${altura} × ${peso} / 3600)`,
      `= √(${(altura * peso / 3600).toFixed(4)})`,
      `= ${bsaRounded} m²`,
    ],
  };
}

// ─── IMC ──────────────────────────────────────────────────────

export function calcIMC(peso: number, altura: number): { imc: number; classificacao: string } {
  const alturaM = altura / 100;
  const imc = peso / (alturaM * alturaM);
  const imcR = Math.round(imc * 10) / 10;
  let classificacao: string;
  if (imc < 18.5) classificacao = 'Abaixo do peso';
  else if (imc < 25) classificacao = 'Peso normal';
  else if (imc < 30) classificacao = 'Sobrepeso';
  else if (imc < 35) classificacao = 'Obesidade Grau I';
  else if (imc < 40) classificacao = 'Obesidade Grau II';
  else classificacao = 'Obesidade Grau III (mórbida)';
  return { imc: imcR, classificacao };
}

// ─── CÁLCULO DOSE mg/kg ───────────────────────────────────────

export function calcWeightDose(
  dosePerKg: number,
  peso: number,
  divisoes: number,
  maxDiaDose: number,
  unidade: string,
): DoseCalcResult {
  // RM-52 (RM41-006): `totalDia` já era o valor COM o teto aplicado
  // (`Math.min`), então a comparação `totalDia > doseBruta` era
  // matematicamente sempre falsa — o texto do passo a passo sempre
  // afirmava "sem ajuste necessário" mesmo quando a dose bruta excedia o
  // máximo e havia sido reduzida. A comparação agora usa a dose BRUTA
  // (antes do teto) contra o máximo, na ordem correta.
  const doseBruta = dosePerKg * peso;
  const totalDia = Math.min(doseBruta, maxDiaDose);
  const porTomada = totalDia / divisoes;
  const porTomadaR = Math.round(porTomada * 10) / 10;
  const totalR = Math.round(totalDia * 10) / 10;

  const passos = [
    `Dose prescrita: ${dosePerKg} ${unidade}/kg/dia`,
    `Peso do paciente: ${peso} kg`,
    `Dose total/dia = ${dosePerKg} × ${peso} = ${doseBruta.toFixed(1)} ${unidade}/dia`,
  ];

  if (doseBruta > maxDiaDose) {
    passos.push(`⚠ Dose calculada (${doseBruta.toFixed(1)}) > dose máxima (${maxDiaDose} ${unidade}) → usar ${maxDiaDose} ${unidade}/dia`);
  } else {
    passos.push(`Dose máxima: ${maxDiaDose} ${unidade}/dia → sem ajuste necessário`);
  }

  passos.push(`Divisão em ${divisoes} tomadas: ${totalR} / ${divisoes} = ${porTomadaR} ${unidade}/dose`);

  const freq = divisoes === 1 ? '1x/dia' : divisoes === 2 ? '12/12h' : divisoes === 3 ? '8/8h' : divisoes === 4 ? '6/6h' : `${divisoes}x/dia`;
  const posologia = `${porTomadaR} ${unidade} ${freq} (total ${totalR} ${unidade}/dia)`;

  return {
    dose_total_dia: totalR,
    unidade,
    dose_por_tomada: porTomadaR,
    tomadas_dia: divisoes,
    posologia_sugerida: posologia,
    passo_a_passo: passos,
    aviso: totalR >= maxDiaDose ? `Dose limitada ao máximo de ${maxDiaDose} ${unidade}/dia` : undefined,
  };
}

// ─── CONVERSOR FARMACÊUTICO ───────────────────────────────────

export type ConversionType =
  | 'mg_to_mL'       // mg → mL (ex: sol 250 mg/5 mL)
  | 'mL_to_drops'    // mL → gotas (requer fator gotas/mL explícito da apresentação — nunca 20 assumido)
  | 'mg_to_tabs'     // mg → comprimidos
  | 'mcg_to_mg'      // mcg → mg
  | 'g_to_mg'        // g → mg
  | 'UI_to_mL';      // UI → mL

export function convertDose(
  value: number,
  type: ConversionType,
  concentration?: number, // mg/mL ou mg/tab ou UI/mL
): ConversionResult {
  switch (type) {
    case 'mg_to_mL': {
      if (!concentration) return { resultado: 0, unidade_resultado: 'mL', passo_a_passo: ['Concentração não informada'] };
      const mL = value / concentration;
      return {
        resultado: Math.round(mL * 100) / 100,
        unidade_resultado: 'mL',
        passo_a_passo: [
          `Dose necessária: ${value} mg`,
          `Concentração da solução: ${concentration} mg/mL`,
          `Volume = ${value} ÷ ${concentration} = ${(value / concentration).toFixed(2)} mL`,
        ],
      };
    }
    case 'mL_to_drops': {
      // Correção UNIT-AUDIT-03 (auditoria RM-36 — médio): esta conversão
      // assumia 20 gotas/mL (macrogotas padrão) para QUALQUER líquido —
      // não universal, contra-gotas calibrados variam por apresentação.
      // `concentration` agora é reaproveitado como o fator gotas/mL
      // EXPLICITAMENTE validado da apresentação (nunca um padrão
      // assumido); sem ele, a conversão fica bloqueada.
      if (!concentration) {
        return {
          resultado: 0,
          unidade_resultado: 'gotas',
          passo_a_passo: [
            'Fator gotas/mL não informado para esta apresentação — conversão bloqueada.',
            'Nunca assumir 20 gotas/mL como padrão: contra-gotas calibrados variam por produto.',
          ],
        };
      }
      const drops = value * concentration;
      return {
        resultado: Math.round(drops * 10) / 10,
        unidade_resultado: 'gotas',
        passo_a_passo: [
          `Volume: ${value} mL`,
          `Fator declarado nesta apresentação: 1 mL = ${concentration} gotas`,
          `Gotas = ${value} × ${concentration} = ${Math.round(drops * 10) / 10} gotas`,
        ],
      };
    }
    case 'mg_to_tabs': {
      if (!concentration) return { resultado: 0, unidade_resultado: 'comprimidos', passo_a_passo: ['Concentração do comprimido não informada'] };
      const tabs = value / concentration;
      return {
        resultado: Math.round(tabs * 100) / 100,
        unidade_resultado: 'comprimidos',
        passo_a_passo: [
          `Dose necessária: ${value} mg`,
          `Concentração do comprimido: ${concentration} mg`,
          `Comprimidos = ${value} ÷ ${concentration} = ${tabs.toFixed(2)} comprimidos`,
          tabs % 1 !== 0 ? `⚠ Resultado fracionado — verificar se comprimido pode ser partido ou ajustar dose` : `✓ Número inteiro de comprimidos`,
        ],
      };
    }
    case 'mcg_to_mg': {
      return {
        resultado: value / 1000,
        unidade_resultado: 'mg',
        passo_a_passo: [`${value} mcg ÷ 1000 = ${value / 1000} mg`],
      };
    }
    case 'g_to_mg': {
      return {
        resultado: value * 1000,
        unidade_resultado: 'mg',
        passo_a_passo: [`${value} g × 1000 = ${value * 1000} mg`],
      };
    }
    case 'UI_to_mL': {
      if (!concentration) return { resultado: 0, unidade_resultado: 'mL', passo_a_passo: ['Concentração UI/mL não informada'] };
      const vol = value / concentration;
      return {
        resultado: Math.round(vol * 100) / 100,
        unidade_resultado: 'mL',
        passo_a_passo: [
          `Dose: ${value} UI`,
          `Concentração: ${concentration} UI/mL`,
          `Volume = ${value} ÷ ${concentration} = ${vol.toFixed(2)} mL`,
        ],
      };
    }
    default:
      return { resultado: 0, unidade_resultado: '', passo_a_passo: [] };
  }
}

// ─── AJUSTE RENAL RÁPIDO ─────────────────────────────────────

export function getStageLabel(crcl: number): string {
  if (crcl >= 90) return 'Normal (≥ 90)';
  if (crcl >= 60) return 'G2 (60-89)';
  if (crcl >= 45) return 'G3a (45-59)';
  if (crcl >= 30) return 'G3b (30-44)';
  if (crcl >= 15) return 'G4 (15-29)';
  return 'G5 — Falência Renal (< 15)';
}

export function getAdjustmentForCrCl(
  ajuste: { normal: string; tfg_60_30: string; tfg_30_15: string; tfg_lt_15: string } | undefined,
  crcl: number,
): string {
  if (!ajuste) return 'Sem dados de ajuste renal';
  if (crcl >= 60) return `Normal: ${ajuste.normal}`;
  if (crcl >= 30) return `TFG 30-60: ${ajuste.tfg_60_30}`;
  if (crcl >= 15) return `TFG 15-30: ${ajuste.tfg_30_15}`;
  return `TFG < 15: ${ajuste.tfg_lt_15}`;
}

// ─── FAIXA ETÁRIA PEDIÁTRICA ─────────────────────────────────

export function getPediatricAgeGroup(idadeMeses: number): string {
  // RM-52 (RM41-009): a versão anterior tinha `if (idadeMeses < 1) return
  // 'Neonato prematuro...'` — conflacionava idade CRONOLÓGICA (< 1 mês de
  // vida) com PREMATURIDADE (conceito GESTACIONAL: nascido antes de 37
  // semanas), que esta função não recebe como parâmetro. Um recém-nascido
  // a termo de 3 semanas de vida seria incorretamente rotulado
  // "prematuro". O branch seguinte (`<= 1`) também era código morto: como
  // `< 1` já consumia todo o intervalo [0, 1), `<= 1` só era alcançável
  // para o valor exato 1.0. Sem chamadores hoje — corrigido o texto para
  // não fazer essa afirmação clínica indevida.
  if (idadeMeses <= 1) return 'Neonato (0-28 dias)';
  if (idadeMeses <= 24) return 'Lactente (1-24 meses)';
  if (idadeMeses <= 72) return 'Pré-escolar (2-6 anos)';
  if (idadeMeses <= 144) return 'Escolar (6-12 anos)';
  return 'Adolescente (12-18 anos)';
}

export function idadeEmMeses(anos: number, meses?: number): number {
  return anos * 12 + (meses ?? 0);
}

// ─── ALERTAS GERIÁTRICOS (CRITÉRIOS BEERS) ───────────────────

const BEERS_DRUGS: Record<string, string> = {
  'Glibenclamida': '⚠ Beers: Alto risco de hipoglicemia prolongada em idosos. Preferir glicazida ou sitagliptina.',
  'Alprazolam': '⚠ Beers: Benzodiazepínicos aumentam risco de sedação, quedas e fraturas em idosos.',
  'Clonazepam': '⚠ Beers: Benzodiazepínico — risco de sedação, quedas e fraturas em idosos.',
  'Diazepam': '⚠ Beers: Benzodiazepínico de longa duração — evitar em idosos (meia-vida prolongada).',
  'Amitriptilina': '⚠ Beers: Anticolinérgico — confusão, retenção urinária, constipação, hipotensão em idosos.',
  'Nortriptilina': '⚠ Beers: Tricíclico anticolinérgico — risco aumentado em idosos.',
  'Dipirona': '⚠ Cautela em idosos: risco de agranulocitose aumentado com comorbidades.',
  'Hidroxizina': '⚠ Beers: Anti-histamínico de 1ª geração — sedação excessiva, anticolinérgico, risco de quedas em idosos.',
  'Tramadol': '⚠ Beers: Risco de hipoglicemia, convulsão e síndrome serotoninérgica maior em idosos.',
  'Metoclopramida': '⚠ Beers: Risco de efeitos extrapiramidais e tardive dyskinesia em idosos.',
  'Domperidona': '⚠ Beers: Risco cardíaco (QT) aumentado em idosos — usar com cautela.',
};

export function checkBeersCriteria(molecula: string): string | null {
  const mol = molecula.toLowerCase();
  const match = Object.keys(BEERS_DRUGS).find(d => mol.includes(d.toLowerCase()));
  return match ? BEERS_DRUGS[match] : null;
}

// ─── CLASSIFICAÇÃO POPULACIONAL ───────────────────────────────

export type PatientPopulation = 'neonato' | 'lactente' | 'pre_escolar' | 'escolar' | 'adolescente' | 'adulto' | 'geriatrico';

export interface PopulationProfile {
  population: PatientPopulation;
  label: string;
  usar_dose_pediatrica: boolean;
  usar_dose_por_kg: boolean;
  alerta_beers: boolean;
}

// RM-52 (RM41-007): corte de "neonato" definido aqui (`idadeAnos < 0.083`,
// equivalente a ~30,3 dias) divergia do corte usado em `dosing-engine.ts`
// (`idade_dias < 28`) — um paciente de 29 dias era classificado como
// "neonato" neste motor e "lactente" no outro, com potencial divergência
// de regra de dose/contraindicação para o MESMO paciente dependendo de
// qual motor a tela consultasse. Unificado para exatamente 28/365 anos.
const CORTE_NEONATO_ANOS = 28 / 365;

export function classifyPopulation(idadeAnos: number): PopulationProfile {
  if (idadeAnos < CORTE_NEONATO_ANOS) return { population: 'neonato', label: 'Neonato (< 28 dias)', usar_dose_pediatrica: true, usar_dose_por_kg: true, alerta_beers: false };
  if (idadeAnos < 2)     return { population: 'lactente', label: `Lactente (${Math.round(idadeAnos * 12)} meses)`, usar_dose_pediatrica: true, usar_dose_por_kg: true, alerta_beers: false };
  if (idadeAnos < 6)     return { population: 'pre_escolar', label: `Pré-escolar (${idadeAnos} anos)`, usar_dose_pediatrica: true, usar_dose_por_kg: true, alerta_beers: false };
  if (idadeAnos < 12)    return { population: 'escolar', label: `Escolar (${idadeAnos} anos)`, usar_dose_pediatrica: true, usar_dose_por_kg: true, alerta_beers: false };
  if (idadeAnos < 18)    return { population: 'adolescente', label: `Adolescente (${idadeAnos} anos)`, usar_dose_pediatrica: false, usar_dose_por_kg: false, alerta_beers: false };
  if (idadeAnos >= 65)   return { population: 'geriatrico', label: `Adulto idoso (${idadeAnos} anos)`, usar_dose_pediatrica: false, usar_dose_por_kg: false, alerta_beers: true };
  return { population: 'adulto', label: `Adulto (${idadeAnos} anos)`, usar_dose_pediatrica: false, usar_dose_por_kg: false, alerta_beers: false };
}

// ─── PARSER DE CONCENTRAÇÃO ───────────────────────────────────

export interface ParsedConcentration {
  tipo: 'solido' | 'liquido' | 'inalatorio' | 'desconhecido';
  mg_por_unidade: number;   // mg por comprimido/cápsula OU mg/mL se líquido
  mg_por_mL?: number;       // somente líquidos
  /**
   * Correção UNIT-AUDIT-03 (auditoria RM-36 — médio): fator mg/gota, só
   * preenchido quando a PRÓPRIA STRING de concentração declara
   * explicitamente esse fator (ex.: "1 mg/gota"). NUNCA inferido a partir
   * de mg/mL — diferentes apresentações usam contra-gotas calibrados
   * diferentes (20 gotas/mL não é universal); sem o fator declarado, a
   * conversão para gotas fica indisponível, nunca assumida.
   */
  mg_por_gota?: number;
  unidade_texto: string;    // "comprimido", "mL", "jato", etc.
  texto_original: string;
}

export function parseConcentration(texto: string): ParsedConcentration {
  const t = texto.toLowerCase().trim();
  // RM-108: "0,5 mg + 0,25 mg/mL": cada componente tem concentração própria; dividir pela de um só erraria o volume.
  if (/\+/.test(t) && /\/\s*(?:\d+(?:[.,]\d+)*\s*)?ml/.test(t)) return { tipo: 'desconhecido', mg_por_unidade: 0, unidade_texto: '', texto_original: texto };

  // Fator gotas EXPLÍCITO na própria apresentação — único caso em que a
  // conversão para gotas é permitida (ver mg_por_gota acima).
  const gotaDireta = t.match(/(\d+(?:[.,]\d+)*)\s*mg\s*\/\s*gota/i);
  const gotaIgual = t.match(/1\s*gota\s*=\s*(\d+(?:[.,]\d+)*)\s*mg/i);
  const mgPorGota = gotaDireta
    ? numeroBR(gotaDireta[1])
    : gotaIgual
    ? numeroBR(gotaIgual[1])
    : undefined;
  if (mgPorGota !== undefined) {
    return {
      tipo: 'liquido',
      mg_por_unidade: mgPorGota,
      mg_por_gota: mgPorGota,
      unidade_texto: 'gota',
      texto_original: texto,
    };
  }

  // Combinação "400/57 mg/5 mL" — usa o PRIMEIRO número (componente principal)
  const liquidoCombinacao = t.match(/^(\d+(?:[.,]\d+)*)\/(\d+(?:[.,]\d+)*)\s*mg\s*\/\s*(\d+(?:[.,]\d+)*)\s*mL/i);
  if (liquidoCombinacao) {
    const mgPrincipal = numeroBR(liquidoCombinacao[1]);
    const mlTotal = numeroBR(liquidoCombinacao[3]);
    const mgPorMl = mgPrincipal / mlTotal;
    return { tipo: 'liquido', mg_por_unidade: mgPorMl, mg_por_mL: mgPorMl, unidade_texto: 'mL', texto_original: texto };
  }

  // RM-108: "50 mcg/mL", "100 mcg/2 mL" são líquidos — antes caíam em "comprimido".
  const liquidoMcg = t.match(/(\d+(?:[.,]\d+)*)\s*mcg\s*\/\s*(\d+(?:[.,]\d+)*)?\s*ml/i);
  if (liquidoMcg) {
    const mgPorMl = numeroBR(liquidoMcg[1]) / 1000 / (liquidoMcg[2] ? numeroBR(liquidoMcg[2]) : 1);
    return { tipo: 'liquido', mg_por_unidade: mgPorMl, mg_por_mL: mgPorMl, unidade_texto: 'mL', texto_original: texto };
  }

  // Suspensão/solução simples: "250 mg/5 mL"
  const liquidoSlash = t.match(/(\d+(?:[.,]\d+)*)\s*mg\s*\/\s*(\d+(?:[.,]\d+)*)\s*mL/i);
  if (liquidoSlash) {
    const mgTotal = numeroBR(liquidoSlash[1]);
    const mlTotal = numeroBR(liquidoSlash[2]);
    const mgPorMl = mgTotal / mlTotal;
    return { tipo: 'liquido', mg_por_unidade: mgPorMl, mg_por_mL: mgPorMl, unidade_texto: 'mL', texto_original: texto };
  }

  // Solução direta: "20 mg/mL"
  const liquidoDireto = t.match(/(\d+(?:[.,]\d+)*)\s*mg\s*\/\s*mL/i);
  if (liquidoDireto) {
    const mgPorMl = numeroBR(liquidoDireto[1]);
    return { tipo: 'liquido', mg_por_unidade: mgPorMl, mg_por_mL: mgPorMl, unidade_texto: 'mL', texto_original: texto };
  }

  // mcg/jato (inalatório nasal/pulmonar) — exige 'jato' ou 'spray'; mcg sozinho é insuficiente
  // BUG CORRIGIDO: t.includes('mcg') era sempre true após o match, classificando tablets mcg como inalatório
  const inalatorio = t.match(/(\d+(?:[.,]\d+)*)\s*mcg/i);
  if (inalatorio && (t.includes('jato') || t.includes('spray') || t.includes('/dose') || t.includes('inalacao'))) {
    const mcg = numeroBR(inalatorio[1]);
    return { tipo: 'inalatorio', mg_por_unidade: mcg / 1000, unidade_texto: 'jato', texto_original: texto };
  }

  // mcg sólido (ex: levotiroxina 50 mcg, vitamina D 1000 UI etc.) — não é inalatório
  const solidoMcg = t.match(/(\d+(?:[.,]\d+)*)\s*mcg/i);
  if (solidoMcg && !t.includes('mg')) {
    const mcg = numeroBR(solidoMcg[1]);
    return { tipo: 'solido', mg_por_unidade: mcg / 1000, unidade_texto: 'comprimido', texto_original: texto };
  }

  // Sólido simples: "50 mg", "500 mg"
  const solido = t.match(/(\d+(?:[.,]\d+)*)\s*mg/i);
  if (solido) {
    const mg = numeroBR(solido[1]);
    return { tipo: 'solido', mg_por_unidade: mg, unidade_texto: 'comprimido', texto_original: texto };
  }

  return { tipo: 'desconhecido', mg_por_unidade: 0, unidade_texto: '', texto_original: texto };
}

// ─── PARSER ESTRUTURADO DE FREQUÊNCIA ─────────────────────────

/**
 * Resolução do risco de fallback silencioso de frequência (auditoria
 * RM-36): `calcFullDose` inferia o número de tomadas/dia checando
 * substrings soltas (`freqStr.includes('2x')`, `.includes('12/12h')` etc.)
 * contra o texto livre de `dose_adulto.frequencias[0]`. Qualquer string que
 * não batesse em NENHUM desses `.includes()` caía silenciosamente no
 * `else` final → `tomadas = 1` — inclusive para textos genuinamente
 * multi-tomada (ex.: variantes de acentuação corrompida como "1Ã—/dia",
 * presentes de fato na base) ou frequências não-diárias/PRN/contínuas, que
 * NUNCA deveriam ser tratadas como "1 vez ao dia" para fins de multiplicar
 * a dose total diária. Levantamento contra toda a base farmacológica
 * (`grep -oP "frequencias:\s*\[[^\]]*\]"` em todos os `pharma-database-*.ts`)
 * encontrou o texto livre real dessa string cobrindo, entre outras formas:
 * "Nx/dia", "N–Mx/dia" (faixa), "N/Nh" (ex. "8/8h"), "qNh"/"a cada Nh",
 * "qN–Mh" (faixa), "dose única", periodicidade não diária (semanal/
 * mensal/"a cada N dias"), uso contínuo/infusão contínua, PRN/SOS/
 * "conforme necessidade", e um número relevante de esquemas com múltiplas
 * vias/regimes combinados no mesmo campo (separados por "|" ou "ou").
 *
 * `parseFrequencia()` substitui o fallback por um classificador
 * estruturado: toda saída declara explicitamente se `tomadasDia` é
 * seguro para multiplicar a dose diária (`calculavel`). Quando não é —
 * PRN, uso contínuo, esquema variável/ambíguo, ou texto não reconhecido —
 * `tomadasDia` é `null`, NUNCA um número assumido; `calcFullDose` (abaixo)
 * bloqueia o cálculo da dose total diária nesses casos e emite um alerta
 * crítico exigindo confirmação explícita, em vez de calcular silenciosamente
 * com uma frequência adivinhada.
 */
export type FrequenciaTipo =
  | 'fixa_diaria'      // "Nx/dia" determinístico
  | 'intervalo_horas'  // "N/Nh" / "qNh" / "a cada Nh" — determinístico, tomadasDia = round(24/N)
  | 'unica'            // dose única / administração isolada
  | 'nao_diaria'       // periodicidade semanal/mensal/"a cada N dias" — 1 administração por evento, não um múltiplo diário
  | 'continua'         // uso/infusão contínua — sem tomadas discretas
  | 'prn'              // PRN/SOS/"conforme necessidade"/resgate — sem frequência fixa
  | 'variavel'         // faixa ("3–4x/dia", "qN–Mh") ou múltiplos regimes combinados ("|", " ou ") — requer confirmação explícita
  | 'nao_reconhecida'; // texto não estruturado, não mapeado a nenhum padrão conhecido

export interface FrequenciaParseada {
  tipo: FrequenciaTipo;
  /**
   * Número de administrações por dia — SOMENTE quando determinável com
   * segurança (`calculavel === true`). `null` em todos os outros casos;
   * nunca um valor assumido/adivinhado.
   */
  tomadasDia: number | null;
  intervaloHoras?: number;
  tomadasFaixa?: [number, number]; // presente só quando tipo === 'variavel' e a faixa é conhecida
  calculavel: boolean;      // true SOMENTE quando tomadasDia pode ser usado com segurança para multiplicar a dose diária
  requerConfirmacao: boolean; // true quando um humano precisa decidir explicitamente antes de calcular a dose total
  motivo?: string;           // explicação legível quando não calculável
  texto_original: string;
}

function stripAccentsFreq(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function parseFrequencia(texto: string): FrequenciaParseada {
  const original = texto ?? '';
  const t = stripAccentsFreq(original.toLowerCase().trim());

  if (!t) {
    return {
      tipo: 'nao_reconhecida', tomadasDia: null, calculavel: false, requerConfirmacao: true,
      motivo: 'Frequência não informada — confirme manualmente o número de tomadas/dia.',
      texto_original: original,
    };
  }

  // PRN / SOS / "conforme necessidade" / resgate / titulação
  if (/\bsos\b|\bprn\b|conforme necessidade|conforme resposta|conforme demanda|se necessari|a criterio|ate efeito|titula(cao|do)|repetir conforme/.test(t)) {
    return {
      tipo: 'prn', tomadasDia: null, calculavel: false, requerConfirmacao: true,
      motivo: 'Frequência sob demanda (PRN/SOS) — não há um número fixo de tomadas/dia para calcular a dose total diária automaticamente.',
      texto_original: original,
    };
  }

  // Uso contínuo / infusão contínua
  if (/continu/.test(t)) {
    return {
      tipo: 'continua', tomadasDia: null, calculavel: false, requerConfirmacao: true,
      motivo: 'Uso/infusão contínua — não há "tomadas discretas por dia" a multiplicar; a taxa de infusão deve ser calculada separadamente.',
      texto_original: original,
    };
  }

  // Múltiplos regimes/vias combinados no mesmo campo ("|" ou " ou " como
  // separador) — ambíguo por construção; nunca escolher um lado
  // silenciosamente.
  if (/[|→;]/.test(t) || / ou /.test(t)) {
    return {
      tipo: 'variavel', tomadasDia: null, calculavel: false, requerConfirmacao: true,
      motivo: 'Campo combina múltiplos regimes/vias possíveis — requer confirmação explícita de qual se aplica; nunca escolhido automaticamente.',
      texto_original: original,
    };
  }

  // Dose única / administração isolada
  if (/dose unica|bolus unico|administra[cç]?[aã]o unica/.test(t)) {
    return { tipo: 'unica', tomadasDia: 1, calculavel: true, requerConfirmacao: false, texto_original: original };
  }

  // Periodicidade NÃO diária: semanal, mensal, "a cada N dias/semanas/meses"
  if (/\/semana|\/mes\b|a cada\s*\d+\s*semanas?|a cada\s*\d+\s*meses|a cada\s*\d+\s*dias|q\s*\d+\s*semanas?/.test(t)) {
    return {
      tipo: 'nao_diaria', tomadasDia: 1, calculavel: true, requerConfirmacao: false,
      motivo: 'Periodicidade não diária (semanal/mensal/a cada N dias) — representa 1 administração por evento, não um múltiplo diário.',
      texto_original: original,
    };
  }

  // Faixa "N–Mx/dia" (ex.: "3-4x/dia") — checar ANTES do padrão fixo, para
  // não ler apenas o segundo número de uma faixa como se fosse fixo.
  const rangeXDia = t.match(/(\d+)\s*[-–—]\s*(\d+)\s*[x×]\s*\/\s*dia/);
  if (rangeXDia) {
    const min = parseInt(rangeXDia[1], 10);
    const max = parseInt(rangeXDia[2], 10);
    return {
      tipo: 'variavel', tomadasDia: null, tomadasFaixa: [min, max], calculavel: false, requerConfirmacao: true,
      motivo: `Frequência variável (${min}–${max}x/dia) — requer confirmação explícita de qual valor usar; nunca assumido automaticamente.`,
      texto_original: original,
    };
  }

  // Fixo "Nx/dia"
  const fixaXDia = t.match(/(\d+)\s*[x×]\s*\/\s*dia/);
  if (fixaXDia) {
    const n = parseInt(fixaXDia[1], 10);
    if (n >= 1 && n <= 12) {
      return { tipo: 'fixa_diaria', tomadasDia: n, calculavel: true, requerConfirmacao: false, texto_original: original };
    }
  }

  // Faixa de intervalo em horas: "a cada 4-6h", "q4-6h", "q8–12h"
  const rangeHoras = t.match(/(?:a cada\s*|q\s*)(\d+)\s*[-–—]\s*(\d+)\s*h/);
  if (rangeHoras) {
    const min = parseInt(rangeHoras[1], 10);
    const max = parseInt(rangeHoras[2], 10);
    return {
      tipo: 'variavel', tomadasDia: null, tomadasFaixa: [Math.round(24 / max), Math.round(24 / min)], calculavel: false, requerConfirmacao: true,
      motivo: `Intervalo variável (a cada ${min}–${max}h) — requer confirmação explícita de qual valor usar; nunca assumido automaticamente.`,
      texto_original: original,
    };
  }

  // Intervalo fixo "N/Nh" (ex.: "8/8h", "12/12h", "6/6h", "4/4h")
  const nnH = t.match(/(\d+)\s*\/\s*(\d+)\s*h/);
  if (nnH && nnH[1] === nnH[2]) {
    const intervalo = parseInt(nnH[1], 10);
    if (intervalo > 0 && intervalo <= 24) {
      const tomadas = Math.round(24 / intervalo);
      return { tipo: 'intervalo_horas', tomadasDia: tomadas, intervaloHoras: intervalo, calculavel: true, requerConfirmacao: false, texto_original: original };
    }
  }

  // Intervalo fixo "a cada Nh" / "qNh"
  const horaFixa = t.match(/(?:a cada\s*|q\s*)(\d+)\s*h\b/);
  if (horaFixa) {
    const intervalo = parseInt(horaFixa[1], 10);
    if (intervalo > 0 && intervalo <= 24) {
      const tomadas = Math.round(24 / intervalo);
      return { tipo: 'intervalo_horas', tomadasDia: tomadas, intervaloHoras: intervalo, calculavel: true, requerConfirmacao: false, texto_original: original };
    }
  }

  // Texto não estruturado / não mapeado — NUNCA assume 1 tomada.
  return {
    tipo: 'nao_reconhecida', tomadasDia: null, calculavel: false, requerConfirmacao: true,
    motivo: `Frequência "${original}" não corresponde a nenhum padrão estruturado reconhecido — confirme manualmente o número de tomadas/dia antes de calcular a dose total.`,
    texto_original: original,
  };
}

/**
 * Mapeia o texto livre de frequência (ex.: "8/8h", "2x/dia") — como
 * ainda armazenado em `DrugDose.frequencia` nas recomendações do motor
 * terapêutico — para o contrato de frequência ESTRUTURADO exigido pelo
 * backend (`FrequenciaDose`, espelho de `consulta.dto.ts`). Reaproveita
 * `parseFrequencia()` (mesma classificação usada em `calcFullDose`) para
 * nunca inventar uma frequência: quando o texto não mapeia
 * deterministicamente para uma das opções fixas do contrato, cai em
 * `'outro'` com o texto original preservado em `frequencia_detalhe` —
 * nunca descartado, nunca a única representação da dose.
 */
export function mapFrequenciaParaContrato(freqTexto: string): { frequencia: FrequenciaDose; frequencia_detalhe?: string } {
  const parsed = parseFrequencia(freqTexto);

  if (parsed.tipo === 'fixa_diaria' && parsed.tomadasDia !== null) {
    if (parsed.tomadasDia === 1) return { frequencia: '1x/dia' };
    if (parsed.tomadasDia === 2) return { frequencia: '2x/dia' };
    if (parsed.tomadasDia === 3) return { frequencia: '3x/dia' };
    if (parsed.tomadasDia === 4) return { frequencia: '4x/dia' };
    return { frequencia: 'outro', frequencia_detalhe: freqTexto };
  }

  if (parsed.tipo === 'intervalo_horas' && parsed.intervaloHoras !== undefined) {
    if (parsed.intervaloHoras === 4) return { frequencia: 'a_cada_4h' };
    if (parsed.intervaloHoras === 6) return { frequencia: 'a_cada_6h' };
    if (parsed.intervaloHoras === 8) return { frequencia: 'a_cada_8h' };
    if (parsed.intervaloHoras === 12) return { frequencia: 'a_cada_12h' };
    return { frequencia: 'outro', frequencia_detalhe: freqTexto };
  }

  if (parsed.tipo === 'unica') return { frequencia: 'dose_unica' };
  if (parsed.tipo === 'continua') return { frequencia: 'uso_continuo' };
  if (parsed.tipo === 'prn') return { frequencia: 'sos' };
  if (parsed.tipo === 'nao_diaria') return { frequencia: 'nao_diaria', frequencia_detalhe: freqTexto };

  // 'variavel' / 'nao_reconhecida' — nunca escolhido silenciosamente;
  // texto original preservado como complemento obrigatório.
  return { frequencia: 'outro', frequencia_detalhe: freqTexto };
}

/**
 * Mapeia o texto livre de unidade (ex.: "mg", "comprimidos") — como
 * ainda armazenado em `DrugDose.unidade` — para o contrato de unidade
 * ESTRUTURADO do backend (`UnidadeDose`). Só reconhece unidades SIMPLES
 * e inequívocas; strings compostas (ex.: "mg/kg/dia", "mcg/kg/min" — que
 * descrevem TIPO de regime de dose, não apenas a unidade) retornam
 * `null` deliberadamente. Tentar decompor essas strings automaticamente
 * arriscaria classificar errado um regime de infusão contínua por peso
 * como uma dose fixa simples — exatamente o tipo de erro silencioso que
 * este contrato estruturado existe para eliminar. Quando `null`, o
 * chamador deve exigir confirmação manual do médico antes de sincronizar
 * a dose com o backend, nunca adivinhar.
 */
export function mapUnidadeParaContrato(unidadeTexto: string): UnidadeDose | null {
  const UNIDADES_SIMPLES: Record<string, UnidadeDose> = {
    mg: 'mg',
    mcg: 'mcg',
    g: 'g',
    ml: 'mL',
    gota: 'gotas',
    gotas: 'gotas',
    ui: 'UI',
    comprimido: 'comprimido',
    comprimidos: 'comprimido',
    capsula: 'capsula',
    capsulas: 'capsula',
    sache: 'sache',
    saches: 'sache',
    ampola: 'ampola',
    ampolas: 'ampola',
    jato: 'jato',
    jatos: 'jato',
    aplicacao: 'aplicacao',
    aplicacoes: 'aplicacao',
  };
  const chave = unidadeTexto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
  return UNIDADES_SIMPLES[chave] ?? null;
}

// ─── MOTOR UNIVERSAL DE DOSE ──────────────────────────────────

export interface FullDoseInput {
  molecula: string;
  alturaM?: number;  // metros — necessário para cálculo BSA (mg/m²)
  dose_adulto: { habitual: string; min?: string; max: string; unidade: string; via: string; frequencias: string[]; instrucoes?: string; /** RM-108: faixa de ClCr (mL/min) em que este esquema é adequado: [mínimo inclusivo, máximo exclusivo ou null]. */ clcr?: [number, number | null] };
  /** RM-108: formas farmacêuticas da marca escolhida; com a concentração, revelam apresentação de via diferente da do esquema. */
  formas_apresentacao?: string[];
  dose_pediatrica?: { calculo: string; dose_por_kg: number; unidade: string; frequencia_divisoes: number; max_dose_dia: number; max_dose_dia_unidade: string; faixa_etaria: string; observacao?: string };
  /** RM-108: marcador do cadastro; quando presente, o motor NÃO calcula para menores de 18 anos. */
  uso_pediatrico?: 'nao_aplicavel';
  /** RM-108: posologia que depende da apresentação escolhida (ex.: amoxicilina-clavulanato 500/125 = 8/8h). Tem precedência sobre `dose_adulto`. */
  posologia_por_concentracao?: PosologiaPorConcentracao[];
  ajuste_renal?: { normal: string; tfg_60_30: string; tfg_30_15: string; tfg_lt_15: string; dialisavel: boolean };
  ajuste_hepatico?: { child_a: string; child_b: string; child_c: string };
  alertas_especiais: string[];
  uso_gestante: string;
  uso_lactante: string;
}

export interface PosologiaPorConcentracao { concentracoes: string[]; habitual: string; unidade?: string; frequencias: string[]; instrucoes?: string }

export interface FullDoseResult {
  population: PopulationProfile;
  /** 0 quando a dose não pôde ser calculada com segurança (ver `dose_nao_calculavel` e `alertas`). */
  dose_por_tomada: number;
  dose_unidade: string;
  volume_por_tomada?: number;      // mL, se líquido
  gotas_por_tomada?: number;       // só calculado quando a apresentação declara um fator mg/gota explícito (ver ParsedConcentration.mg_por_gota) — nunca um padrão assumido de 20 gotas/mL
  bsa_m2?: number;                 // superfície corporal, se calculada
  frequencia: string;
  /** Tomadas por DIA. 0 quando indeterminada OU quando a periodicidade não é diária (ver `periodicidade`). */
  tomadas_dia: number;
  /** RM-84: faixa candidata (ex.: [3,4] para "3–4x/dia") quando a frequência cadastrada é uma faixa reconhecida — usada pela UI para oferecer confirmação manual, nunca para adivinhar automaticamente. */
  tomadas_faixa?: [number, number];
  /** RM-108: periodicidade real. `nao_diaria` (semanal, mensal…) e `unica` NUNCA são exibidas como "1x/dia"; `frequencia` traz o texto cadastrado. */
  periodicidade: 'diaria' | 'nao_diaria' | 'unica' | 'indeterminada';
  /** RM-108: faixa de dose por administração (ou por kg/m²) cadastrada, à espera da escolha do médico. O motor nunca assume o mínimo. */
  dose_faixa?: { min: number; max: number; rotulo: string };
  /** RM-108: motivo pelo qual a dose não foi calculada (texto do cadastro com vários esquemas, unidade incoerente, sem regra pediátrica etc.). */
  dose_nao_calculavel?: string;
  /** Total diário; 0 quando não calculado ou quando não se aplica (periodicidade não diária / dose única). */
  dose_total_dia: number;
  posologia_sugerida: string;
  passo_a_passo: string[];
  alertas: string[];
  ajuste_renal_texto?: string;
  ajuste_hepatico_texto?: string;
  limitado_por_dose_max: boolean;
  // RM-78: distingue "dose_total_dia é 0 porque a frequência não pôde ser
  // determinada com segurança" (PRN/contínuo/variável/texto não reconhecido)
  // de "dose_total_dia foi limitada por exceder o máximo diário".
  frequencia_indeterminada: boolean;
  fonte: 'pediatrica_mg_kg' | 'pediatrica_mg_m2' | 'pediatrica_mcg_kg' | 'pediatrica_UI_kg' | 'pediatrica_fixa' | 'adulto_fixo' | 'adulto_mg_kg' | 'bsa';
  // ── RM-107.1.1-A (ADITIVO, informativo): descreve a situação da avaliação sem alterar nenhum valor acima. ──
  // NÃO existe estado de aprovação/segurança: calcular ≠ validar. Ver `lib/dose-estados.ts`.
  /** Estado principal da avaliação (maior precedência entre os aplicáveis). */
  estado_avaliacao: EstadoAvaliacaoDose;
  /** Demais estados aplicáveis (nada é ocultado). */
  estados_adicionais: EstadoAvaliacaoDose[];
  /** Limitações informativas da avaliação (regra não validada, apresentação, regra pediátrica não utilizada etc.). */
  limitacoes: LimitacaoDose[];
}

type FonteDoseC = FullDoseResult['fonte'];
/** Tipos de cálculo pediátrico que o motor sabe executar. Qualquer outro texto (ataque, dose por faixa, jatos…) ⇒ não calcula. */
const CALCULO_PED: Record<string, { base: 'kg' | 'm2' | 'fixa'; por: 'dia' | 'dose'; fonte: FonteDoseC }> = {
  'mg/m²': { base: 'm2', por: 'dia', fonte: 'pediatrica_mg_m2' }, 'mcg/m²': { base: 'm2', por: 'dia', fonte: 'pediatrica_mg_m2' },
  'mcg/kg': { base: 'kg', por: 'dia', fonte: 'pediatrica_mcg_kg' }, 'mcg/kg/dia': { base: 'kg', por: 'dia', fonte: 'pediatrica_mcg_kg' },
  'UI/kg': { base: 'kg', por: 'dia', fonte: 'pediatrica_UI_kg' }, 'UI/kg/dia': { base: 'kg', por: 'dia', fonte: 'pediatrica_UI_kg' },
  'mg/kg/dose': { base: 'kg', por: 'dose', fonte: 'pediatrica_mg_kg' }, 'mg/kg/dia': { base: 'kg', por: 'dia', fonte: 'pediatrica_mg_kg' },
  dose_fixa: { base: 'fixa', por: 'dia', fonte: 'pediatrica_fixa' },
};
const PESO_MINIMO_DOSE_ADULTA_ADOLESCENTE_KG = 40;
const rotuloFrequencia = (n: number): string => n === 1 ? '1x/dia' : n === 2 ? 'a cada 12 horas' : n === 3 ? 'a cada 8 horas' : n === 4 ? 'a cada 6 horas' : `${n}x/dia`;
/** Texto de ajuste renal/hepático que PROÍBE o uso (não só reduz a dose). */
const ajusteProibe = (t: string): boolean => /contra-?indicad|n[aã]o (?:usar|utilizar|administrar)|\bevitar\b(?! doses| uso prolongado)/i.test(t) && !/n[aã]o (?:é |e )?contra-?indicad|sem contra-?indica/i.test(t);

/**
 * RM-108 (fiscalização): com TFG < 30, texto que muda a dose BLOQUEIA o número. Antes só avisava, e a enoxaparina saía com o dobro da dose diária da bula.
 * Só é neutro o texto que começa sem pedir mudança e não traz redução, máximo, intervalo ou dose.
 */
const ajusteNeutro = (t: string): boolean =>
  /^\s*(?:sem (?:ajuste|necessidade)|(?:pode necessitar )?doses maiores)/i.test(t)
  || (/^\s*(?:n[aã]o se aplica|n[aã]o (?:requer|necessita)|dose (?:padr[aã]o|plena|usual|habitual|conforme)|cautela|usar com cautela|monitorar|titular|vigiar|observar|guiar|dados limitados)/i.test(t)
    && !/reduz|metade|m[aá]x|interval|menor dose|dose menor|\d\s*%|\d\s*(?:mg|mcg|g|ui)\b/i.test(t));

const RE_INJETAVEL = /inje[tc]|ampola|\bIV\b|\bIM\b|liofilizad|lipossomal|desoxicolato|carboximaltose|sacarato|seringa/i;
const RE_ORAL = /comprimido|c[aá]psula|dr[aá]gea|xarope|gotas|\boral\b|sach[eê]|\bVO\b/i;
/** Via incompatível entre a apresentação escolhida e o esquema. `null` = compatível ou indeterminável (forma mista ou não declarada). */
function viaIncompativel(via: string, concentracao: string, formas: string[] | undefined): string | null {
  const daConcentracao = RE_INJETAVEL.test(concentracao) !== RE_ORAL.test(concentracao);
  const textos = daConcentracao ? [concentracao] : (formas ?? []);
  if (textos.length === 0) return null;
  if (via === 'VO' && textos.every(t => RE_INJETAVEL.test(t) && !RE_ORAL.test(t))) return 'a apresentação escolhida é injetável e a posologia cadastrada é oral';
  if ((via === 'IV' || via === 'IM' || via === 'SC') && textos.every(t => RE_ORAL.test(t) && !RE_INJETAVEL.test(t))) return `a apresentação escolhida é oral e a posologia cadastrada é ${via}`;
  return null;
}

/**
 * RM-108 — motor da tela de prescrição. Princípio: FALHA FECHADA. Só há dose quando valor, unidade, base (kg/m²/dia), população e apresentação são
 * inequívocos; caso contrário o resultado vem com 🚨 (que desabilita "Aplicar"), sem número, com o texto do cadastro e o motivo.
 * Criança (< 12 anos) sem regra pediátrica utilizável NUNCA recebe a dose de adulto.
 */
export function calcFullDose(
  drug: FullDoseInput,
  idadeAnos: number,
  pesoKg: number,
  concentracaoSelecionada: string,
  crcl?: number,
  childPugh?: 'A' | 'B' | 'C' | '',
  gestante?: boolean,
  lactante?: boolean,
  alturaM?: number,  // opcional: habilita cálculo BSA para mg/m²
  // RM-84: frequência confirmada explicitamente pelo médico quando o cadastro traz faixa/variável — nunca adivinhada.
  frequenciaConfirmadaTomadasDia?: number,
  // RM-108: dose escolhida pelo médico DENTRO da faixa cadastrada (mesma unidade da faixa: por tomada, por dia, por kg ou por m²).
  doseEscolhidaNaFaixa?: number,
): FullDoseResult {
  const profile = classifyPopulation(idadeAnos);
  const conc = parseConcentration(concentracaoSelecionada);
  const alturaFinal = alturaM ?? drug.alturaM;
  const alertas: string[] = [];
  const passos: string[] = [];

  passos.push(`Paciente: ${profile.label} | Peso: ${pesoKg} kg`);
  passos.push(`Medicamento: ${drug.molecula} — ${concentracaoSelecionada}`);

  // Alertas gestante/lactante
  if (gestante && (drug.uso_gestante === 'contraindicado' || drug.uso_gestante === 'risco')) {
    alertas.push(`🚨 GESTAÇÃO: ${drug.uso_gestante === 'contraindicado' ? 'CONTRAINDICADO' : 'Risco potencial — avaliar'}`);
  }
  if (lactante && (drug.uso_lactante === 'contraindicado' || drug.uso_lactante === 'risco')) {
    alertas.push(`${drug.uso_lactante === 'contraindicado' ? '🚨' : '🍼'} LACTAÇÃO: ${drug.uso_lactante === 'contraindicado' ? 'CONTRAINDICADO' : 'Risco — avaliar'}`);
  }

  // Alertas especiais relevantes
  drug.alertas_especiais.filter(a => a.startsWith('⚠') || a.startsWith('🚨')).forEach(a => alertas.push(a));

  // Ajuste renal — a dose calculada abaixo NÃO é ajustada automaticamente; o texto precisa ser aplicado pelo médico.
  let ajusteRenalTexto: string | undefined;
  let bloqueioRenal: string | undefined;
  const faixaClcr = drug.dose_adulto.clcr;
  const esquemaRenalAdequado = faixaClcr !== undefined && crcl !== undefined && crcl >= faixaClcr[0] && (faixaClcr[1] === null || crcl < faixaClcr[1]);
  const rotuloFaixa = faixaClcr ? (faixaClcr[1] === null ? `ClCr de ${faixaClcr[0]} mL/min ou mais` : `ClCr de ${faixaClcr[0]} a ${Math.floor(faixaClcr[1])} mL/min`) : '';
  if (faixaClcr && crcl === undefined) alertas.push(`⚠ FUNÇÃO RENAL não informada: este esquema vale para ${rotuloFaixa}.`);
  else if (faixaClcr && !esquemaRenalAdequado) bloqueioRenal = `este esquema vale para ${rotuloFaixa}; o paciente tem ${arredondarDose(crcl!)} mL/min. Escolha outro esquema ou defina a dose pela bula.`;
  if (crcl !== undefined && drug.ajuste_renal) {
    const [rot, txt] = crcl < 15 ? ['TFG < 15', drug.ajuste_renal.tfg_lt_15] : crcl < 30 ? ['TFG 15–30', drug.ajuste_renal.tfg_30_15]
      : crcl < 60 ? ['TFG 30–60', drug.ajuste_renal.tfg_60_30] : ['TFG ≥ 60', drug.ajuste_renal.normal];
    ajusteRenalTexto = `${rot}: ${txt}`;
    if (esquemaRenalAdequado) { if (crcl < 60) alertas.push(`⚠ FUNÇÃO RENAL: esquema próprio para ${rotuloFaixa}. Cadastro: ${ajusteRenalTexto}`); }
    else if (crcl < 30 && !ajusteProibe(txt) && !ajusteNeutro(txt)) {
      bloqueioRenal ??= `a função renal exige mudar a dose (${ajusteRenalTexto}). O sistema não faz esse ajuste sozinho: escolha um esquema renal, se houver, ou defina a dose pela bula.`;
    } else if (crcl < 60) alertas.push(ajusteProibe(txt) ? `🚨 FUNÇÃO RENAL: ${ajusteRenalTexto}` : `⚠ Ajuste renal necessário (a dose calculada abaixo NÃO está ajustada): ${ajusteRenalTexto}`);
  }

  // RM-108: ausência de dado nunca passa em silêncio (ausência de dado ≠ ausência de ajuste).
  if (crcl !== undefined && crcl < 60 && !drug.ajuste_renal) alertas.push(`⚠ FUNÇÃO RENAL: ClCr ${arredondarDose(crcl)} mL/min e não há dado de ajuste renal cadastrado para ${drug.molecula}. Confira a bula.`);

  // Ajuste hepático
  let ajusteHepaticoTexto: string | undefined;
  if (childPugh && drug.ajuste_hepatico) {
    const txt = { A: drug.ajuste_hepatico.child_a, B: drug.ajuste_hepatico.child_b, C: drug.ajuste_hepatico.child_c }[childPugh];
    ajusteHepaticoTexto = `Child-Pugh ${childPugh}: ${txt}`;
    if (ajusteProibe(txt)) alertas.push(`🚨 FUNÇÃO HEPÁTICA: ${ajusteHepaticoTexto}`);
    else if (childPugh !== 'A') alertas.push(`⚠ Ajuste hepático (a dose calculada abaixo NÃO está ajustada): ${ajusteHepaticoTexto}`);
  } else if (childPugh && childPugh !== 'A') {
    alertas.push(`⚠ FUNÇÃO HEPÁTICA: Child-Pugh ${childPugh} e não há dado de ajuste hepático cadastrado para ${drug.molecula}. Confira a bula.`);
  }

  let dosePorTomada = 0;
  let doseUnidade = drug.dose_adulto.unidade;
  let tomadas = 0;
  let doseTotalDia = 0;
  let limitado = false;
  let frequenciaIndeterminada = false;
  let tomadasFaixa: [number, number] | undefined;
  let periodicidade: FullDoseResult['periodicidade'] = 'diaria';
  let freqTextoCadastro = '';
  let doseFaixa: FullDoseResult['dose_faixa'];
  let doseNaoCalculavel: string | undefined;
  let fonte: FonteDoseC = 'adulto_fixo';
  let bsaM2: number | undefined;
  let bloqueadoPorAlturaAusente = false;

  const bloquear = (motivo: string) => {
    doseNaoCalculavel = motivo; dosePorTomada = 0; doseTotalDia = 0;
    passos.push(`🚨 Dose NÃO calculada: ${motivo}`);
    alertas.push(`🚨 BLOQUEADO: ${motivo}`);
  };
  const superficie = (tipo: string): number | undefined => {
    if (!alturaFinal || alturaFinal <= 0) {
      // UNIT-AUDIT-01: sem altura nunca há dose substituta.
      bloqueadoPorAlturaAusente = true; limitado = true;
      passos.push(`🚨 Cálculo ${tipo}: altura é OBRIGATÓRIA para calcular a superfície corporal — dose não pode ser calculada sem ela.`);
      alertas.push(`🚨 BLOQUEADO: informe a altura do paciente para calcular a dose por superfície corporal (${tipo}). Nunca aplicar a dose adulta em substituição.`);
      return undefined;
    }
    const r = calcBSA(pesoKg, alturaFinal > 10 ? alturaFinal : alturaFinal * 100); // aceita m ou cm
    bsaM2 = r.bsa; r.passo_a_passo.forEach(p => passos.push(p));
    return r.bsa;
  };

  const ped = drug.dose_pediatrica;
  const regraPed = ped && ped.dose_por_kg > 0 ? CALCULO_PED[ped.calculo] : undefined;
  const usarPediatrica = profile.usar_dose_pediatrica && !!regraPed;

  if (!Number.isFinite(pesoKg) || pesoKg <= 0 || pesoKg > 500 || !Number.isFinite(idadeAnos) || idadeAnos < 0 || idadeAnos > 130) {
    bloquear('idade ou peso inválidos.');
  } else if (profile.usar_dose_pediatrica && !usarPediatrica) {
    // D1 (RM-107.1): antes caía na dose de ADULTO. Agora nunca.
    fonte = 'pediatrica_fixa';
    bloquear(drug.uso_pediatrico === 'nao_aplicavel'
      ? `${drug.molecula} não tem uso pediátrico estabelecido nesta base. A dose de adulto não é aplicada a crianças.`
      : `não há regra pediátrica calculável cadastrada para ${drug.molecula}. A dose de adulto não é aplicada a crianças: defina a dose pela bula/referência pediátrica.`);
    if (ped?.faixa_etaria) passos.push(`ℹ Texto pediátrico cadastrado: ${ped.faixa_etaria}${ped.observacao ? ` — ${ped.observacao}` : ''}`);
  } else if (usarPediatrica && ped && regraPed) {
    fonte = regraPed.fonte;
    const limites = limitesDeIdade(ped.faixa_etaria);
    const un = ped.unidade.trim().split('/')[0];
    doseUnidade = un;
    if (/\s/.test(ped.unidade.trim())) {
      bloquear(`a regra pediátrica cadastrada ("${ped.unidade}") exige esquema próprio (ataque/manutenção/via) e não é calculada automaticamente.`);
    } else if (!limites) {
      bloquear('a regra pediátrica cadastrada não declara idade mínima de forma interpretável.');
    } else if (idadeAnos < limites.minAnos || (limites.maxAnos !== undefined && idadeAnos > limites.maxAnos + 1)) {
      bloquear(`idade fora da faixa da regra pediátrica cadastrada (${ped.faixa_etaria.split(/[:.;|]/)[0].trim()}).`);
    } else {
      const sc = regraPed.base === 'm2' ? superficie(ped.calculo) : undefined;
      if (regraPed.base !== 'm2' || sc !== undefined) {
        const fator = regraPed.base === 'kg' ? pesoKg : regraPed.base === 'm2' ? sc! : 1;
        const maxDia = ped.max_dose_dia_unidade.includes('/kg') ? ped.max_dose_dia * pesoKg : ped.max_dose_dia;
        const bruta = ped.dose_por_kg * fator;
        const totalBruto = regraPed.por === 'dose' ? bruta * ped.frequencia_divisoes : bruta;
        tomadas = ped.frequencia_divisoes;
        limitado = totalBruto > maxDia;
        doseTotalDia = arredondarDose(Math.min(totalBruto, maxDia));
        dosePorTomada = arredondarDose(Math.min(totalBruto, maxDia) / tomadas);
        const sufixo = regraPed.base === 'kg' ? '/kg' : regraPed.base === 'm2' ? '/m²' : '';
        passos.push(`Dose pediátrica: ${ped.dose_por_kg} ${un}${sufixo}/${regraPed.por}`);
        if (regraPed.base !== 'fixa') passos.push(`Dose calculada: ${ped.dose_por_kg} × ${regraPed.base === 'kg' ? `${pesoKg} kg` : `${sc} m²`} = ${arredondarDose(bruta)} ${un}/${regraPed.por}`);
        if (limitado) {
          passos.push(`⚠ Excede dose máxima (${ped.max_dose_dia} ${ped.max_dose_dia_unidade}) → usando ${doseTotalDia} ${un}/dia`);
          alertas.push(`⚠ Dose máxima aplicada: ${ped.max_dose_dia} ${ped.max_dose_dia_unidade}`);
        } else {
          passos.push(`Abaixo da dose máxima cadastrada (${ped.max_dose_dia} ${ped.max_dose_dia_unidade})`);
        }
        passos.push(`Divisão: ${doseTotalDia} ÷ ${tomadas} tomadas = ${dosePorTomada} ${un}/dose (${rotuloFrequencia(tomadas)})`);
        // Um adulto nunca deve receber menos que uma criança: dose por kg acima da habitual de adulto é sinalizada.
        const adulto = interpretarDoseAdulto(drug.dose_adulto.habitual, drug.dose_adulto.unidade);
        const tetoAdulto = adulto.calculavel && adulto.base === 'absoluta' && !adulto.total_do_dia ? paraMg(adulto.faixa?.[1] ?? adulto.valor!, adulto.unidade) : undefined;
        const mg = paraMg(dosePorTomada, un);
        if (tetoAdulto !== undefined && mg !== undefined && mg > tetoAdulto) alertas.push(`⚠ A dose por tomada calculada (${dosePorTomada} ${un}) é maior que a dose habitual de adulto cadastrada (${drug.dose_adulto.habitual}). Confira antes de aplicar.`);
      }
    }
    passos.push(`ℹ ${ped.faixa_etaria}`);
  } else {
    // ── Adolescente (12–17), adulto e idoso ──
    if (idadeAnos < 18) {
      if (drug.uso_pediatrico === 'nao_aplicavel') alertas.push(`🚨 USO EM MENOR DE 18 ANOS: ${drug.molecula} não tem uso pediátrico estabelecido nesta base.`);
      else if (pesoKg < PESO_MINIMO_DOSE_ADULTA_ADOLESCENTE_KG) alertas.push(`🚨 ADOLESCENTE COM ${pesoKg} kg: a dose de adulto não é aplicada automaticamente abaixo de ${PESO_MINIMO_DOSE_ADULTA_ADOLESCENTE_KG} kg. Calcule por peso pela bula/referência pediátrica.`);
      else alertas.push('⚠ Adolescente: a dose abaixo é a de ADULTO. Confirme na bula se é aplicável a esta idade.');
    }
    const especifica = drug.posologia_por_concentracao?.find(p => p.concentracoes.includes(concentracaoSelecionada));
    const habitual = especifica?.habitual ?? drug.dose_adulto.habitual;
    freqTextoCadastro = (especifica?.frequencias ?? drug.dose_adulto.frequencias)[0] ?? '';
    if (especifica) passos.push(`Posologia específica desta apresentação: ${habitual} — ${freqTextoCadastro}${especifica.instrucoes ? ` (${especifica.instrucoes})` : ''}`);

    const interp = interpretarDoseAdulto(habitual, especifica?.unidade ?? drug.dose_adulto.unidade);
    const freq = parseFrequencia(freqTextoCadastro);
    tomadasFaixa = freq.tomadasFaixa;
    if (freq.tipo === 'nao_diaria') periodicidade = 'nao_diaria';
    else if (freq.tipo === 'unica') periodicidade = 'unica';
    else if (freq.calculavel && freq.tomadasDia !== null) tomadas = freq.tomadasDia;
    else if (frequenciaConfirmadaTomadasDia && frequenciaConfirmadaTomadasDia > 0) {
      tomadas = frequenciaConfirmadaTomadasDia;
      passos.push(`✓ Frequência confirmada manualmente: ${tomadas}x/dia (cadastro original: "${freqTextoCadastro}")`);
    } else { periodicidade = 'indeterminada'; frequenciaIndeterminada = true; }

    if (!interp.calculavel) {
      bloquear(`${interp.motivo} Cadastro: "${habitual}".`);
    } else {
      doseUnidade = interp.unidade;
      fonte = interp.base === 'por_kg' ? 'adulto_mg_kg' : interp.base === 'por_m2' ? 'bsa' : 'adulto_fixo';
      const sufixo = `${interp.base === 'por_kg' ? '/kg' : interp.base === 'por_m2' ? '/m²' : ''}${interp.total_do_dia ? '/dia' : ''}`;
      let v = interp.valor;
      if (interp.faixa) {
        const [min, max] = interp.faixa;
        doseFaixa = { min, max, rotulo: `${interp.unidade}${sufixo}` };
        if (doseEscolhidaNaFaixa !== undefined && doseEscolhidaNaFaixa >= min && doseEscolhidaNaFaixa <= max) {
          v = doseEscolhidaNaFaixa; passos.push(`✓ Dose escolhida pelo médico: ${v} ${doseFaixa.rotulo} (faixa cadastrada: ${min}–${max})`);
        }
      }
      if (v === undefined) {
        bloquear(`a dose habitual cadastrada é uma faixa (${habitual}); escolha a dose para este paciente.`);
      } else {
        const sc = interp.base === 'por_m2' ? superficie(`${interp.unidade}/m²`) : undefined;
        if (interp.base !== 'por_m2' || sc !== undefined) {
          const absoluta = v * (interp.base === 'por_kg' ? pesoKg : interp.base === 'por_m2' ? sc! : 1);
          if (interp.base !== 'absoluta') passos.push(`Dose: ${v} ${interp.unidade}${sufixo} × ${interp.base === 'por_kg' ? `${pesoKg} kg` : `${sc} m²`} = ${arredondarDose(absoluta)} ${interp.unidade}${interp.total_do_dia ? '/dia' : ''}`);
          else passos.push(`Dose habitual: ${habitual}${/[a-z]/i.test(habitual) ? '' : ` ${drug.dose_adulto.unidade}`} — ${freqTextoCadastro}`);
          if (interp.total_do_dia && tomadas === 0) {
            if (periodicidade === 'indeterminada') passos.push('O cadastro traz o total do DIA; a dose por tomada depende da frequência.');
            else bloquear(`o cadastro traz dose por dia com periodicidade "${freqTextoCadastro}".`);
          } else {
            dosePorTomada = arredondarDose(interp.total_do_dia ? absoluta / tomadas : absoluta);
            doseTotalDia = tomadas > 0 ? arredondarDose(interp.total_do_dia ? absoluta : absoluta * tomadas) : 0;
            const maxMg = maximoDiarioMg(drug.dose_adulto.max); const totalMg = paraMg(doseTotalDia, interp.unidade);
            if (maxMg !== undefined && totalMg !== undefined && totalMg > maxMg * 1.0001) alertas.push(`🚨 MÁXIMO DIÁRIO EXCEDIDO: ${doseTotalDia} ${interp.unidade}/dia > ${drug.dose_adulto.max} (máximo cadastrado).`);
          }
        }
      }
      passos.push(`Máximo cadastrado: ${drug.dose_adulto.max}${/[a-z]/i.test(drug.dose_adulto.max) ? '' : ` ${drug.dose_adulto.unidade}`}`);
    }
    if (frequenciaIndeterminada) {
      limitado = true;
      passos.push(`🚨 Frequência "${freqTextoCadastro || '(não informada)'}" não pôde ser determinada automaticamente (tipo: ${freq.tipo}) — dose TOTAL DIÁRIA NÃO calculada.`);
      if (freq.motivo) passos.push(freq.motivo);
      alertas.push(`🚨 BLOQUEADO: confirme manualmente a frequência de "${drug.molecula}" (frequência cadastrada: "${freqTextoCadastro || 'não informada'}") antes de calcular/aplicar a dose total diária. Nunca assumir 1x/dia por padrão.`);
    }
  }

  const viaErrada = viaIncompativel(drug.dose_adulto.via, concentracaoSelecionada, drug.formas_apresentacao);
  if (viaErrada && doseNaoCalculavel === undefined) bloquear(`${viaErrada}. Escolha outra apresentação ou outro esquema.`);
  if (bloqueioRenal && doseNaoCalculavel === undefined) bloquear(bloqueioRenal);

  // Conversão para volume/gotas: a dose é convertida para mg ANTES de dividir pela concentração (mg/mL). Unidade não mássica (UI, mL, mEq) ⇒ não converte.
  // UNIT-AUDIT-03: gotas só quando a PRÓPRIA apresentação declara um fator mg/gota explícito.
  let volumePorTomada: number | undefined;
  let gotasPorTomada: number | undefined;
  const doseMg = dosePorTomada > 0 ? paraMg(dosePorTomada, doseUnidade) : undefined;
  if (conc.tipo === 'liquido' && conc.mg_por_mL && doseMg !== undefined) {
    volumePorTomada = arredondarDose(doseMg / conc.mg_por_mL);
    passos.push(`Volume: ${dosePorTomada} ${doseUnidade}${doseUnidade === 'mg' ? '' : ` (= ${doseMg} mg)`} ÷ ${conc.mg_por_mL} mg/mL = ${volumePorTomada} mL por dose`);
  }
  if (conc.mg_por_gota && doseMg !== undefined) {
    gotasPorTomada = Math.round((doseMg / conc.mg_por_gota) * 10) / 10;
    passos.push(`Gotas: ${dosePorTomada} ${doseUnidade} ÷ ${conc.mg_por_gota} mg/gota = ${gotasPorTomada} gotas por dose (fator declarado nesta apresentação — não estimado)`);
  }
  // Sólido oral: a dose precisa ser alcançável com a apresentação escolhida (inteiros ou metades). Só avisa; não altera a dose.
  if (conc.tipo === 'solido' && conc.mg_por_unidade > 0 && doseMg !== undefined && drug.dose_adulto.via === 'VO') {
    const n = doseMg / conc.mg_por_unidade;
    if (Math.abs(n * 2 - Math.round(n * 2)) > 0.02) alertas.push(`⚠ A dose (${dosePorTomada} ${doseUnidade}) não corresponde a unidades inteiras ou metades da apresentação escolhida (${concentracaoSelecionada}). Escolha outra apresentação ou dose.`);
  }

  // `tomadas === 0` nunca é rotulado "0x/dia" nem "1x/dia": periodicidade não diária e dose única mostram o texto do cadastro.
  const freqText = tomadas > 0 ? rotuloFrequencia(tomadas) : periodicidade === 'nao_diaria' || periodicidade === 'unica' ? freqTextoCadastro : 'frequência a confirmar';
  const viaText = drug.dose_adulto.via;
  let posologia: string;
  if (dosePorTomada <= 0) {
    posologia = `⚠ Dose não calculada — ${doseNaoCalculavel ?? (bloqueadoPorAlturaAusente ? 'altura ausente' : 'dados insuficientes')}`;
  } else if (periodicidade === 'indeterminada') {
    posologia = `⚠ ${volumePorTomada !== undefined ? `${volumePorTomada} mL (${dosePorTomada} ${doseUnidade})` : `${dosePorTomada} ${doseUnidade}`} ${viaText} por administração — frequência não determinada automaticamente, confirme manualmente antes de aplicar`;
  } else if (volumePorTomada !== undefined) {
    posologia = `${volumePorTomada} mL ${viaText} ${freqText} (= ${dosePorTomada} ${doseUnidade}/dose)`;
  } else {
    posologia = `${dosePorTomada} ${doseUnidade} ${viaText} ${freqText}`;
  }
  passos.push(`→ POSOLOGIA: ${posologia}`);

  return {
    population: profile,
    dose_por_tomada: dosePorTomada,
    dose_unidade: doseUnidade,
    volume_por_tomada: volumePorTomada,
    gotas_por_tomada: gotasPorTomada,
    bsa_m2: bsaM2,
    frequencia: freqText,
    tomadas_dia: tomadas,
    tomadas_faixa: tomadasFaixa,
    periodicidade,
    dose_faixa: doseFaixa,
    dose_nao_calculavel: doseNaoCalculavel,
    dose_total_dia: doseTotalDia,
    posologia_sugerida: posologia,
    passo_a_passo: passos,
    alertas,
    ajuste_renal_texto: ajusteRenalTexto,
    ajuste_hepatico_texto: ajusteHepaticoTexto,
    limitado_por_dose_max: limitado,
    frequencia_indeterminada: frequenciaIndeterminada,
    fonte,
    ...derivarAvaliacaoDose({
      idadeAnos, pesoKg, alturaM: alturaFinal, concentracao: concentracaoSelecionada, concentracaoTipo: conc.tipo,
      usarDosePediatricaPorIdade: profile.usar_dose_pediatrica,
      adolescente: idadeAnos >= 12 && idadeAnos < 18,
      temRegraPediatrica: !!drug.dose_pediatrica,
      doseKgPediatricaPositiva: !!regraPed,
      regraPediatricaUsada: usarPediatrica,
      frequenciaIndeterminada, bloqueadoPorAlturaAusente, doseNaoCalculavel,
      criticosDeSeguranca: Math.max(0, alertas.filter(a => a.startsWith('🚨')).length - (frequenciaIndeterminada ? 1 : 0) - (bloqueadoPorAlturaAusente ? 1 : 0) - (doseNaoCalculavel ? 1 : 0)),
    }),
  };
}
