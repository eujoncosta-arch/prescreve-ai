// ============================================================
// PRESCREVE-AI — Motor de Apoio à Decisão Clínica (CDS)
// Baseado em diretrizes brasileiras e internacionais verificadas
//
// AVISO LEGAL: Este sistema é suporte à decisão clínica.
// Não realiza diagnóstico autônomo. O diagnóstico final é de
// responsabilidade exclusiva do médico assistente.
// ============================================================

import type { Anamnesis, DiagnosticSupport, DiagnosticHypothesis, VitalSigns } from './types';

// ─── HELPERS ─────────────────────────────────────────────────

const semAcento = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Junta os campos com fim de frase entre eles: negação escrita em um campo não alcança o seguinte. */
const txt = (...fields: (string | undefined)[]) =>
  fields.filter((f): f is string => !!f && f.trim() !== '').join(' .\n').toLowerCase();

// ─── RM-108: negação no texto livre ──────────────────────────
//
// Antes `has` era um `includes` puro: "nega dor no peito, nega sudorese" pontuava SCA e
// acionava red flag. Regra deste leitor: só é NEGADO o que está claramente no alcance de uma
// negação; na dúvida o sintoma é considerado PRESENTE (perder um sinal de alarme é pior que
// pedir uma conferência a mais).

const NEGACAO = /(?<![a-z])(?:nega(?:m|va|do|ndo)?|negou|negaram|sem|ausencia de|nenhuma?|nunca(?: teve| apresentou| sentiu)?|nem(?! sempre)|negativ[oa] para|nao (?:tem|teve|ha|houve|refere|referiu|relata|relatou|apresenta|apresentou|sente|sentiu|possui|tinha))(?![a-z])/g;
/** Palavras que encerram o alcance da negação. */
const FIM_NEGACAO = /(?<![a-z])(?:mas|porem|contudo|entretanto|todavia|embora|refere|referindo|relata|relatando|apresenta(?:ndo)?|queixa|evolui(?:u|ndo)?|por|devido|apesar|que|ha|desde|associad[oa]s?|agora|hoje|iniciou|passou|tem|melhora|piora|alivio|resposta|controle|relacao|uso|tratamento|tratou|medicacao|conseguir|alteracao|mudanca|outr[oa]s?)(?![a-z])/;
/** Item de lista com qualificador próprio é um achado afirmado ("nega febre, dor no peito há 2 h"). */
const QUALIFICADOR = /(?<![a-z])(?:ha|desde|intens[oa]|subit[oa]|irradia\w*|quando|ao|aos|forte|inicio|iniciad[oa]|progressiv[oa]|hoje|ontem|em uso|controlad[oa]|tratad[oa]|\d+ ?(?:h|horas?|dias?|semanas?|meses|anos?))(?![a-z])/;
const FIM_DE_FRASE = /[;!?\n]|\.(?!\d)/;

function ocorrenciaNegada(t: string, ini: number, fim: number): boolean {
  let inicioFrase = 0;
  for (let i = ini - 1; i >= 0; i--) if (FIM_DE_FRASE.test(t.slice(i, i + 2)) && /[;!?\n.]/.test(t[i])) { inicioFrase = i + 1; break; }
  const resto = t.slice(fim);
  const corte = resto.search(FIM_DE_FRASE);
  const depois = corte < 0 ? resto : resto.slice(0, corte);

  // "tosse: não", "febre ausente"
  if (/^[a-z]*\s*[:(]\s*(?:nao|negativ[oa]|ausentes?|nega)(?![a-z])/.test(depois) || /^[a-z]*\s+(?:ausentes?|negad[oa]s?)(?![a-z])/.test(depois)) return true;

  const antes = t.slice(inicioFrase, ini);
  if (/(?<![a-z])nao\s+$/.test(antes)) return true;
  let pista: RegExpExecArray | null = null;
  NEGACAO.lastIndex = 0;
  for (let m = NEGACAO.exec(antes); m; m = NEGACAO.exec(antes)) pista = m;
  if (!pista) return false;
  if (/(?<![a-z])nao\s+$/.test(antes.slice(0, pista.index))) return false; // "não nega dor"

  const alcance = antes.slice(pista.index + pista[0].length).replace(/^\s*:?\s*(?:que(?![a-z]))?/, '').replace(/uso d[ae] musculatura/g, 'musculatura');
  if (FIM_NEGACAO.test(alcance)) return false;
  const itemDepois = depois.split(',')[0];
  if (pista[0].startsWith('nunca') && /(?<![a-z])(?:tao|tanto|assim|igual)(?![a-z])/.test(itemDepois)) return false;
  // "nega X" alcança "com Y" no mesmo item ("nega dor com irradiação"); ", com Y" e "sem X com Y" não.
  const nega = !pista[0].startsWith('sem');
  if (nega ? /,[^,]*(?<![a-z])com(?![a-z])/.test(alcance) : /(?<![a-z])com(?![a-z])/.test(alcance)) return false;
  if (!alcance.includes(',')) return true;
  // Depois da vírgula: só continua negado em enumeração clara e sem qualificador próprio.
  const itemAntes = alcance.slice(alcance.lastIndexOf(',') + 1);
  if (QUALIFICADOR.test(itemAntes) || QUALIFICADOR.test(itemDepois)) return false;
  if (nega) return true;
  return /(?<![a-z])(?:ou|nem)(?![a-z])/.test(alcance + ' ' + depois) && !/(?<![a-z])e(?![a-z])/.test(alcance + ' ' + depois);
}

/** Algum dos termos aparece no texto FORA do alcance de uma negação. */
const has = (text: string, ...keywords: string[]) => {
  const t = semAcento(text);
  return keywords.some(k => {
    const alvo = semAcento(k);
    for (let i = t.indexOf(alvo); i >= 0; i = t.indexOf(alvo, i + 1)) {
      if (!ocorrenciaNegada(t, i, i + alvo.length)) return true;
    }
    return false;
  });
};

/** Termo inteiro (siglas curtas) ou início de palavra (termos longos), fora de negação. Usado pelo motor de risco. */
export const mencionado = (text: string, ...keywords: string[]) => {
  const t = semAcento(text);
  return keywords.some(k => {
    const alvo = semAcento(k).trim();
    const re = new RegExp(`(?<![a-z0-9])${alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${alvo.length <= 4 ? '(?![a-z0-9])' : ''}`, 'g');
    return [...t.matchAll(re)].some(m => !ocorrenciaNegada(t, m.index, m.index + m[0].length));
  });
};

/**
 * GAP-01 (achado RM-64, corrigido aqui): critérios de AUSÊNCIA de sintoma
 * (`!has(...)`) não podem usar `text` vazio como evidência de "sintoma
 * negado" — `''.includes(qualquerCoisa)` é sempre `false`, então a negação
 * de um campo simplesmente não preenchido (`queixa_principal`/`hda` vazios)
 * virava `true` e pontuava como se o médico tivesse ativamente descartado o
 * sintoma. Uma anamnese totalmente vazia chegava a cruzar
 * `peso_minimo_para_incluir` só com critérios de ausência, gerando uma
 * hipótese espúria sem nenhum dado real de suporte.
 *
 * `absenceOf` exige que HAJA texto real preenchido antes de contar a
 * ausência da palavra-chave como evidência — "dado não coletado" nunca é
 * tratado como "sintoma explicitamente negado". Não muda o que conta como
 * evidência A FAVOR de uma hipótese (só os critérios de ausência, que já
 * eram uma inferência sobre o que falta no texto, nunca uma checklist
 * estruturada de negação) — nenhuma regra clínica nova foi criada.
 */
const absenceOf = (text: string, ...keywords: string[]) =>
  text.trim().length > 0 && !has(text, ...keywords);

// ─── RM-108: leitura de exames ───────────────────────────────
//
// Antes: `parseFloat` — "6,5" virava 6 (HbA1c diabética lida como normal/pré-diabetes) e "7.000"
// leucócitos virava 7000, que era comparado com 12 (mil/mm³). Agora vírgula é decimal, ponto de
// milhar é resolvido pela faixa plausível do exame, e o que não dá para interpretar com segurança
// vira `undefined` e é informado na síntese.

/** min/max são limites de PLAUSIBILIDADE de digitação (não são valores de referência). */
const EXAMES_LIDOS: Record<string, { nome: string; min: number; max: number; unidades: RegExp }> = {
  glicemia:    { nome: 'Glicemia', min: 10, max: 2000, unidades: /^mg\/?dl$/ },
  hba1c:       { nome: 'HbA1c', min: 2, max: 25, unidades: /^%$/ },
  col_total:   { nome: 'Colesterol total', min: 30, max: 1500, unidades: /^mg\/?dl$/ },
  ldl:         { nome: 'LDL-c', min: 5, max: 1000, unidades: /^mg\/?dl$/ },
  hdl:         { nome: 'HDL-c', min: 3, max: 200, unidades: /^mg\/?dl$/ },
  tg:          { nome: 'Triglicerídeos', min: 10, max: 20000, unidades: /^mg\/?dl$/ },
  tsh:         { nome: 'TSH', min: 0, max: 500, unidades: /^(?:mui\/l|m?u\/l|[uµμ]ui\/ml)$/ },
  t4l:         { nome: 'T4 livre', min: 0, max: 20, unidades: /^ng\/dl$/ },
  pcr:         { nome: 'PCR', min: 0, max: 1000, unidades: /^mg\/l$/ },
  acido_urico: { nome: 'Ácido úrico', min: 0.1, max: 40, unidades: /^mg\/?dl$/ },
  // Em mil/mm³; valor absoluto (≥ 1.000/mm³) é convertido. 200–999 é ambíguo e não é interpretado.
  leuco:       { nome: 'Leucócitos', min: 0.05, max: 1000000, unidades: /^(?:mil|mil\/mm[3³]|\/mm[3³]|\/[uµμ]l|x?10[³3]\/(?:mm[3³]|[uµμ]l))$/ },
};

/** Número no formato brasileiro; `plausivel` decide entre ponto de milhar e ponto decimal. */
function lerNumeroBR(texto: string, plausivel: (n: number) => boolean): number | undefined {
  if (!/^\d[\d.,]*$/.test(texto)) return undefined;
  const aceitar = (n: number) => (Number.isFinite(n) && plausivel(n) ? n : undefined);
  const virgulas = texto.split(',').length - 1;
  if (virgulas > 1) return undefined;
  if (virgulas === 1) {
    const [inteiro, decimal] = texto.split(',');
    if (decimal === '' || decimal.includes('.') || !/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(inteiro)) return undefined;
    return aceitar(Number(inteiro.replace(/\./g, '') + '.' + decimal));
  }
  if (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(texto)) {
    const milhar = Number(texto.replace(/\./g, ''));
    const decimal = Number(texto); // NaN quando há mais de um ponto
    const [m, d] = [plausivel(milhar), Number.isFinite(decimal) && plausivel(decimal)];
    if (m && d) return undefined; // as duas leituras são possíveis: não escolher
    return m ? milhar : d ? decimal : undefined;
  }
  return /^\d+(?:\.\d+)?$/.test(texto) ? aceitar(Number(texto)) : undefined;
}

function lerExame(key: string, bruto: unknown): number | undefined {
  const regra = EXAMES_LIDOS[key];
  const texto = String(bruto ?? '').trim().toLowerCase();
  if (!regra) return lerNumeroBR(texto, () => true);
  const m = /^([\d.,]+)\s*(.*)$/.exec(texto);
  if (!m) return undefined;
  const unidade = m[2].replace(/\s+/g, '');
  if (unidade && !regra.unidades.test(unidade)) return undefined;
  const numero = m[1];
  if (key !== 'leuco') return lerNumeroBR(numero, n => n >= regra.min && n <= regra.max);
  const emMil = /^(?:mil|x?10)/.test(unidade);
  if (/^[1-9]\d{0,2}\.\d{3}$/.test(numero)) return Number(numero); // "7.000" e "7,000 mil" dão 7 mil/mm³
  const n = lerNumeroBR(numero, v => v >= regra.min && v <= regra.max);
  if (n === undefined) return undefined;
  if (emMil) return n < 1000 ? n : undefined;
  if (n >= 1000) return n / 1000;
  return n < 200 && !unidade ? n : undefined;
}

const lab = (a: Anamnesis, key: string): number | undefined => {
  const v = a.laboratorio?.[key];
  return v !== undefined && v !== null && String(v).trim() !== '' ? lerExame(key, v) : undefined;
};

/** Exames preenchidos que os critérios usam, mas cujo valor não pôde ser lido com segurança. */
function examesNaoInterpretados(a: Anamnesis): string[] {
  return Object.keys(EXAMES_LIDOS)
    .filter(k => String(a.laboratorio?.[k] ?? '').trim() !== '' && lab(a, k) === undefined)
    .map(k => `${EXAMES_LIDOS[k].nome} "${String(a.laboratorio[k]).trim()}"`);
}

/** Sinais vitais: aceita texto com vírgula ("38,5") e descarta valor não numérico. */
const sv = (a: Anamnesis): VitalSigns => {
  const saida: Record<string, number> = {};
  for (const [k, v] of Object.entries(a.sinais_vitais ?? {})) {
    const texto = String(v ?? '').trim().replace(',', '.');
    if (/^\d+(?:\.\d+)?$/.test(texto)) saida[k] = Number(texto);
  }
  return saida as VitalSigns;
};

const temComorbidade = (a: Anamnesis, ...nomes: string[]) =>
  (a.comorbidades ?? []).some(c => has(c, ...nomes));

// ─── TIPOS INTERNOS ──────────────────────────────────────────

interface Criterio {
  descricao: string;
  check: (a: Anamnesis) => boolean;
  peso: number;
  /** Critério de ausência de sintoma: soma pontos, mas não sustenta a hipótese sozinho. */
  ausencia?: true;
}

interface RedFlagRule {
  descricao: string;
  check: (a: Anamnesis) => boolean;
  urgente?: boolean;
}

interface ConditionRule {
  id: string;
  cid10: string;
  nome: string;
  peso_minimo_para_incluir: number;
  criterios: Criterio[];
  red_flags: RedFlagRule[];
  exames_confirmatorios: string[];
  exames_para_excluir_diferenciais: string[];
  diferenciais: string[];
  guideline: {
    diretriz: string;
    sociedade: string;
    ano: number;
    nivel_evidencia: 'A' | 'B' | 'C' | 'D';
    grau_recomendacao: 'I' | 'IIa' | 'IIb' | 'III';
    link?: string;
  };
  raciocinio_base: string;
}

// ─── BASE DE CONHECIMENTO ─────────────────────────────────────

const BASE_CLINICA: ConditionRule[] = [

  // ══════════════════════════════════════════════════════════
  // 1. HIPERTENSÃO ARTERIAL SISTÊMICA — I10
  // Referência: Diretriz Brasileira de Hipertensão Arterial – 2025 (DBHA 2025)
  // ══════════════════════════════════════════════════════════
  {
    id: 'has',
    cid10: 'I10',
    nome: 'Hipertensão Arterial Sistêmica',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'PA sistólica ≥ 140 mmHg',
        check: a => { const s = sv(a).pa_sistolica; return s !== undefined && s >= 140; },
        peso: 10,
      },
      {
        descricao: 'PA diastólica ≥ 90 mmHg',
        check: a => { const d = sv(a).pa_diastolica; return d !== undefined && d >= 90; },
        peso: 10,
      },
      {
        descricao: 'Diagnóstico prévio de HAS',
        check: a => temComorbidade(a, 'Hipertensão'),
        peso: 10,
      },
      {
        descricao: 'Queixa relacionada a hipertensão ou cefaleia',
        check: a => has(txt(a.queixa_principal, a.hda), 'pressão', 'hipertensão', 'has ', 'cefaleia', 'tontura', 'palpitação'),
        peso: 4,
      },
      {
        descricao: 'IMC ≥ 30 kg/m² (obesidade)',
        check: a => (a.imc !== undefined && a.imc >= 30) || has(txt(a.hda), 'obesidade'),
        peso: 3,
      },
      {
        descricao: 'Sedentarismo',
        check: a => a.habitos_vida?.atividade_fisica === 'sedentario',
        peso: 2,
      },
      {
        descricao: 'Tabagismo ativo',
        check: a => a.habitos_vida?.tabagismo === 'sim',
        peso: 2,
      },
      {
        descricao: 'História familiar de HAS ou DCV precoce',
        check: a => has(txt(a.historia_familiar), 'hipertensão', 'infarto', 'avc', 'has', 'cardiovascular'),
        peso: 2,
      },
    ],
    red_flags: [
      {
        // RM-110: FEBRASGO 2025, ESC 2024 e ISH 2026 — em gestante a emergência começa em 160/110.
        descricao: 'Gestante com PA ≥ 160/110 mmHg — emergência obstétrica: encaminhar imediatamente',
        check: a => {
          const s = sv(a).pa_sistolica;
          const d = sv(a).pa_diastolica;
          return a.gestante === true && ((s !== undefined && s >= 160) || (d !== undefined && d >= 110));
        },
        urgente: true,
      },
      {
        descricao: 'PA ≥ 180/110 mmHg — urgência/emergência hipertensiva',
        check: a => {
          const s = sv(a).pa_sistolica;
          const d = sv(a).pa_diastolica;
          return (s !== undefined && s >= 180) || (d !== undefined && d >= 110);
        },
        urgente: true,
      },
      {
        descricao: 'Sintomas neurológicos com PA elevada — suspeitar AVC',
        check: a => { const s = sv(a).pa_sistolica; return s !== undefined && s >= 160 && has(txt(a.queixa_principal, a.hda), 'neurológico', 'hemiplegia', 'afasia', 'visão dupla', 'desvio', 'fraqueza facial'); },
        urgente: true,
      },
      {
        descricao: 'Dor precordial com PA elevada — suspeitar SCA',
        check: a => { const s = sv(a).pa_sistolica; return s !== undefined && s >= 140 && has(txt(a.queixa_principal, a.hda), 'peito', 'precordial', 'opressão', 'angina'); },
        urgente: false,
      },
    ],
    exames_confirmatorios: [
      'Eletrocardiograma de repouso (12 derivações)',
      'Ecocardiograma transtorácico',
      'Creatinina sérica + ureia',
      'Potássio sérico',
      'Sódio sérico',
      'Hemograma completo',
      'Glicemia de jejum',
      'Colesterol total e frações + TG',
      'Urina tipo I + microalbuminúria de 24h',
      'Fundo de olho bilateral',
    ],
    exames_para_excluir_diferenciais: [
      'TSH (excluir hipertireoidismo como causa secundária)',
      'Aldosterona plasmática e renina (excluir hiperaldosteronismo primário se K+ < 3,5)',
      'Metanefrinas urinárias (excluir feocromocitoma se crises paroxísticas)',
      'Cortisol livre urinário (excluir síndrome de Cushing se fácies/distribuição adiposa)',
    ],
    diferenciais: ['Hipertensão do avental branco', 'Hipertensão secundária (renal, endócrina)', 'Ansiedade com elevação pressórica episódica'],
    guideline: {
      diretriz: 'Diretriz Brasileira de Hipertensão Arterial – 2025',
      sociedade: 'Sociedade Brasileira de Cardiologia (SBC), Sociedade Brasileira de Nefrologia (SBN), Sociedade Brasileira de Hipertensão (SBH)',
      ano: 2025,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.36660/abc.20250624',
    },
    raciocinio_base:
      'O diagnóstico se confirma com PA ≥ 140/90 mmHg em duas ou mais aferições em ocasiões distintas, conforme DBHA 2025. A presença de fatores de risco cardiovascular associados (dislipidemia, DM, tabagismo, obesidade, HF) estratifica o risco; a meta pressórica é < 130/80 mmHg para todos os hipertensos, independentemente do risco cardiovascular, e orienta a escolha do esquema anti-hipertensivo (diurético tiazídico/similar, IECA/BRA, ou BCC como classes preferenciais).',
  },

  // ══════════════════════════════════════════════════════════
  // 2. DIABETES MELLITUS TIPO 2 — E11
  // Referência: Diretriz SBD Ed. 2026 (capítulo de diagnóstico revisado em 2024)
  // ══════════════════════════════════════════════════════════
  {
    id: 'dm2',
    cid10: 'E11',
    nome: 'Diabetes Mellitus Tipo 2',
    peso_minimo_para_incluir: 5,
    criterios: [
      {
        descricao: 'Glicemia de jejum ≥ 126 mg/dL (critério diagnóstico)',
        check: a => { const g = lab(a, 'glicemia'); return g !== undefined && g >= 126; },
        peso: 10,
      },
      {
        descricao: 'HbA1c ≥ 6,5% (critério diagnóstico)',
        check: a => { const h = lab(a, 'hba1c'); return h !== undefined && h >= 6.5; },
        peso: 10,
      },
      {
        descricao: 'Diagnóstico prévio de DM2',
        check: a => temComorbidade(a, 'Diabetes'),
        peso: 10,
      },
      {
        descricao: 'Glicemia de jejum 100–125 mg/dL (pré-diabetes)',
        check: a => { const g = lab(a, 'glicemia'); return g !== undefined && g >= 100 && g < 126; },
        peso: 6,
      },
      {
        descricao: 'HbA1c 5,7–6,4% (pré-diabetes)',
        check: a => { const h = lab(a, 'hba1c'); return h !== undefined && h >= 5.7 && h < 6.5; },
        peso: 6,
      },
      {
        descricao: 'IMC ≥ 30 kg/m² (obesidade — fator de risco major)',
        check: a => a.imc !== undefined && a.imc >= 30,
        peso: 4,
      },
      {
        descricao: 'História familiar de DM2 em parente de 1º grau',
        check: a => has(txt(a.historia_familiar), 'diabetes', 'dm ', 'dm2'),
        peso: 3,
      },
      {
        descricao: 'Sintomas clássicos: polidipsia, poliúria, polifagia, emagrecimento',
        check: a => has(txt(a.queixa_principal, a.hda), 'polidipsia', 'poliúria', 'sede excessiva', 'urinando muito', 'emagrecimento', 'perda de peso', 'visão turva', 'cansaço', 'fadiga'),
        peso: 4,
      },
      {
        descricao: 'Sedentarismo',
        check: a => a.habitos_vida?.atividade_fisica === 'sedentario',
        peso: 2,
      },
    ],
    red_flags: [
      {
        descricao: 'Glicemia > 300 mg/dL — risco de descompensação hiperosmolar ou cetoacidose',
        check: a => { const g = lab(a, 'glicemia'); return g !== undefined && g > 300; },
        urgente: true,
      },
      {
        descricao: 'Sintomas de cetoacidose (náusea, vômito, dor abdominal, hálito cetônico)',
        check: a => { const g = lab(a, 'glicemia'); return has(txt(a.queixa_principal, a.hda), 'cetoacidose', 'náusea', 'vômito', 'dor abdominal') && g !== undefined && g > 250; },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Glicemia de jejum (repetir em dia diferente para confirmar)',
      'HbA1c',
      'TOTG 75g (se glicemia limítrofe ou suspeita de pré-diabetes)',
      'Creatinina + ureia (avaliar função renal basal)',
      'Relação albumina/creatinina em amostra isolada de urina (rastreio de doença renal) e TFGe',
      'Perfil lipídico completo',
      'ECG de repouso',
      'Fundo de olho (rastreio retinopatia)',
      'Exame dos pés (neuropatia periférica)',
    ],
    exames_para_excluir_diferenciais: [
      'Peptídeo C e autoanticorpos anti-ilhota (GAD65) — excluir DM tipo 1 LADA',
      'Insulina de jejum (avaliar resistência insulínica)',
    ],
    diferenciais: ['Diabetes Mellitus Tipo 1 (LADA em adulto)', 'Pré-diabetes', 'Hiperglicemia de estresse', 'Diabetes secundário (corticoides, pancreatite)'],
    guideline: {
      diretriz: 'Diretriz da Sociedade Brasileira de Diabetes, Ed. 2026',
      sociedade: 'Sociedade Brasileira de Diabetes (SBD)',
      ano: 2026,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://diretriz.diabetes.org.br',
    },
    raciocinio_base:
      'Critérios (SBD): glicemia de jejum ≥ 126 mg/dL, HbA1c ≥ 6,5%, TOTG 75 g com 1 h ≥ 209 ou 2 h ≥ 200 mg/dL. Sem sintomas, são necessários dois resultados alterados, que podem ser glicemia de jejum e HbA1c da mesma coleta. Com sintomas clássicos, glicemia ao acaso ≥ 200 mg/dL basta. Rastrear a partir dos 35 anos, ou antes se houver sobrepeso/obesidade com fator de risco.',
  },

  // ══════════════════════════════════════════════════════════
  // 3. DISLIPIDEMIA — E78
  // Referência: Diretriz Brasileira de Dislipidemias — SBC 2025
  // ══════════════════════════════════════════════════════════
  {
    id: 'dislipidemia',
    cid10: 'E78',
    nome: 'Dislipidemia',
    peso_minimo_para_incluir: 5,
    criterios: [
      {
        descricao: 'LDL-c ≥ 130 mg/dL',
        check: a => { const v = lab(a, 'ldl'); return v !== undefined && v >= 130; },
        peso: 8,
      },
      {
        descricao: 'Colesterol total ≥ 200 mg/dL',
        check: a => { const v = lab(a, 'col_total'); return v !== undefined && v >= 200; },
        peso: 7,
      },
      {
        descricao: 'Triglicerídeos ≥ 150 mg/dL',
        check: a => { const v = lab(a, 'tg'); return v !== undefined && v >= 150; },
        peso: 6,
      },
      {
        descricao: 'HDL-c baixo (< 40 mg/dL H / < 50 mg/dL M)',
        // Sem sexo informado vale só o corte comum aos dois (< 40).
        check: a => { const v = lab(a, 'hdl'); return v !== undefined && v < (a.sexo === 'F' ? 50 : 40); },
        peso: 6,
      },
      {
        descricao: 'Diagnóstico prévio de Dislipidemia',
        check: a => temComorbidade(a, 'Dislipidemia', 'colesterol', 'triglicérides'),
        peso: 10,
      },
      {
        descricao: 'Obesidade (IMC ≥ 30)',
        check: a => a.imc !== undefined && a.imc >= 30,
        peso: 3,
      },
      {
        descricao: 'Tabagismo ativo',
        check: a => a.habitos_vida?.tabagismo === 'sim',
        peso: 2,
      },
      {
        descricao: 'História familiar de doença cardiovascular precoce ou dislipidemia familiar',
        check: a => has(txt(a.historia_familiar), 'colesterol', 'infarto', 'dislipidemia', 'coronária', 'cardiovascular'),
        peso: 3,
      },
    ],
    red_flags: [
      {
        descricao: 'TG > 500 mg/dL — risco de pancreatite aguda',
        check: a => { const v = lab(a, 'tg'); return v !== undefined && v > 500; },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Perfil lipídico completo, com ou sem jejum (CT, LDL, HDL, VLDL, TG)',
      'Non-HDL colesterol (calculado: CT − HDL)',
      'Apo B (se TG > 400 ou em síndrome metabólica)',
      'Glicemia de jejum + HbA1c (excluir DM associado)',
      'TSH (excluir hipotireoidismo como causa secundária)',
      'TGO/TGP (avaliar hepatopatia antes de estatina)',
      'CK basal (antes de iniciar estatina)',
      'Creatinina',
    ],
    exames_para_excluir_diferenciais: [
      'Proteinúria (síndrome nefrótica causa dislipidemia secundária)',
      'TSH (hipotireoidismo é causa frequente de dislipidemia secundária)',
    ],
    diferenciais: ['Dislipidemia familiar (hipercolesterolemia familiar)', 'Dislipidemia secundária a hipotireoidismo, DM, hepatopatia, medicamentos', 'Síndrome metabólica'],
    guideline: {
      diretriz: 'Diretriz Brasileira de Dislipidemias e Prevenção da Aterosclerose – 2025',
      sociedade: 'Sociedade Brasileira de Cardiologia (SBC)',
      ano: 2025,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://www.scielo.br/j/abc/a/tRJrwGzKX6C4GvMqdJpZcGk/',
    },
    raciocinio_base:
      'Diagnóstico laboratorial baseado na Diretriz Brasileira de Dislipidemias 2025. A meta de LDL depende do risco cardiovascular, estimado pelo escore PREVENT. A estratificação de risco define as metas terapêuticas e orienta a decisão entre mudança de estilo de vida isolada vs. farmacoterapia com estatina.',
  },

  // ══════════════════════════════════════════════════════════
  // 4. ASMA — J45
  // Referência: PCDT da Asma 2026 (Portaria Conjunta SAES/SCTIE nº 43) + GINA 2026
  // ══════════════════════════════════════════════════════════
  {
    id: 'asma',
    cid10: 'J45',
    nome: 'Asma Brônquica',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de Asma',
        check: a => temComorbidade(a, 'Asma'),
        peso: 10,
      },
      {
        descricao: 'Sibilância / chiado no peito referidos',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'sibil', 'chiado', 'chieira', 'broncoespasmo', 'wheezing'),
        peso: 8,
      },
      {
        descricao: 'Dispneia episódica / paroxística',
        check: a => has(txt(a.queixa_principal, a.hda), 'dispneia', 'falta de ar', 'dificuldade respirar', 'crise'),
        peso: 5,
      },
      {
        descricao: 'Tosse seca ou produtiva, piora noturna ou ao exercício',
        check: a => has(txt(a.queixa_principal, a.hda), 'tosse noturna', 'tosse ao exercício', 'piora à noite', 'tosse seca'),
        peso: 5,
      },
      {
        descricao: 'SpO2 reduzida < 95%',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 95; },
        peso: 4,
      },
      {
        descricao: 'Atopia: rinite alérgica, dermatite atópica, eczema',
        check: a => has(txt(a.queixa_principal, a.hda, a.hpp), 'rinite', 'alérgica', 'atopia', 'eczema', 'dermatite', 'alergia'),
        peso: 3,
      },
      {
        descricao: 'Tabagismo (fator de risco / agravante)',
        check: a => a.habitos_vida?.tabagismo === 'sim',
        peso: 2,
      },
    ],
    red_flags: [
      {
        descricao: 'SpO2 < 90% — risco de insuficiência respiratória',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 90; },
        urgente: true,
      },
      {
        descricao: 'FR > 25 irpm — crise asmática grave',
        check: a => { const fr = sv(a).fr; return fr !== undefined && fr > 25; },
        urgente: true,
      },
      {
        descricao: 'Uso da musculatura acessória ou tiragem descrita',
        check: a => has(txt(a.exame_fisico, a.hda), 'musculatura acessória', 'tiragem', 'retração'),
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Espirometria com prova broncodilatadora (reversibilidade ≥ 12% e ≥ 200 mL no VEF1)',
      'Peak flow (PFE) — variação diurna > 10% em 2 semanas',
      'Radiografia de tórax PA + perfil (excluir complicações)',
      'Teste de provocação brônquica (se espirometria normal e suspeita clínica alta)',
    ],
    exames_para_excluir_diferenciais: [
      'Espirometria com padrão obstrutivo não reversível (considerar DPOC)',
      'TCAR de tórax (se suspeita de DPOC, bronquiectasias, neoplasia)',
      'BNP ou NT-proBNP (excluir ICC como causa de dispneia)',
    ],
    diferenciais: ['DPOC', 'Insuficiência cardíaca congestiva (dispneia cardíaca)', 'Corpo estranho (pediátrico)', 'Bronquiectasias', 'Síndrome de hiperventilação'],
    guideline: {
      diretriz: 'PCDT da Asma 2026 (Portaria Conjunta SAES/SCTIE nº 43) e GINA 2026',
      sociedade: 'Ministério da Saúde / Global Initiative for Asthma (GINA)',
      ano: 2026,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://www.gov.br/conitec/pt-br/midias/protocolos/2026/asma-portaria-conjunta-saes-sctie-no-43.pdf/@@display-file/file',
    },
    raciocinio_base:
      'Diagnóstico clínico baseado em história de sintomas respiratórios variáveis (sibilância, dispneia, tosse) e confirmação por espirometria com reversibilidade pós-broncodilatador ≥ 12% e ≥ 200 mL no VEF1 (PCDT da Asma 2026). Excluir DPOC (ausência de reversibilidade completa) e ICC.',
  },

  // ══════════════════════════════════════════════════════════
  // 5. DPOC — J44
  // Referência: PCDT da DPOC 2025 (Portaria Conjunta SAES/SCTIE nº 29) + GOLD 2027
  // ══════════════════════════════════════════════════════════
  {
    id: 'dpoc',
    cid10: 'J44',
    nome: 'Doença Pulmonar Obstrutiva Crônica (DPOC)',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de DPOC',
        check: a => temComorbidade(a, 'DPOC'),
        peso: 10,
      },
      {
        descricao: 'Tabagismo ativo (principal fator de risco)',
        check: a => a.habitos_vida?.tabagismo === 'sim',
        peso: 8,
      },
      {
        descricao: 'Ex-tabagista (> 10 maços-ano é fator de risco significativo)',
        check: a => a.habitos_vida?.tabagismo === 'ex' || has(txt(a.hpp), 'tabagismo', 'fumante', 'ex-fumante', 'cigarro'),
        peso: 6,
      },
      {
        descricao: 'Dispneia progressiva / aos esforços',
        check: a => has(txt(a.queixa_principal, a.hda), 'dispneia', 'falta de ar', 'cansaço ao esforço', 'limitação ao exercício'),
        peso: 6,
      },
      {
        descricao: 'Tosse crônica produtiva / expectoração matinal',
        check: a => has(txt(a.queixa_principal, a.hda), 'tosse crônica', 'expectoração', 'escarro', 'catarro', 'bronquite'),
        peso: 5,
      },
      {
        descricao: 'Sibilância / hiperinsuflação ao exame físico',
        check: a => has(txt(a.exame_fisico, a.hda), 'hiperinsuflação', 'enfisema', 'murmúrio diminuído', 'sibil', 'chiado'),
        peso: 4,
      },
      {
        descricao: 'SpO2 reduzida < 95%',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 95; },
        peso: 3,
      },
    ],
    red_flags: [
      {
        descricao: 'SpO2 < 88% — hipoxemia grave, avaliar suporte ventilatório',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 88; },
        urgente: true,
      },
      {
        descricao: 'Exacerbação grave: FR > 25, uso de musculatura acessória, confusão mental',
        check: a => {
          const fr = sv(a).fr;
          const gcs = sv(a).glasgow;
          return (fr !== undefined && fr > 25) || (gcs !== undefined && gcs < 13) || has(txt(a.exame_fisico, a.hda), 'confusão', 'sonolência', 'tiragem', 'musculatura acessória');
        },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Espirometria com prova broncodilatadora (VEF1/CVF < 0,70 pós-BD confirma obstrução irreversível)',
      'Gasometria arterial (se SpO2 < 92% ou suspeita de hipercapnia)',
      'Radiografia de tórax PA + perfil',
      'TCAR de tórax (caracterizar enfisema, bronquiectasias)',
      'Hemograma (policitemia, anemia)',
    ],
    exames_para_excluir_diferenciais: [
      'Espirometria com prova broncodilatadora positiva (considerar asma ou sobreposição asma-DPOC)',
      'BNP/NT-proBNP (excluir ICC)',
    ],
    diferenciais: ['Asma (considerar ACOS — sobreposição)', 'Insuficiência cardíaca congestiva', 'Bronquiectasias', 'Tuberculose pulmonar'],
    guideline: {
      diretriz: 'PCDT da DPOC 2025 (Portaria Conjunta SAES/SCTIE nº 29) e GOLD 2027',
      sociedade: 'Ministério da Saúde / Global Initiative for Chronic Obstructive Lung Disease (GOLD)',
      ano: 2025,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://www.gov.br/conitec/pt-br/midias/protocolos/pcdt-da-doenca-pulmonar-obstrutiva-cronica/@@display-file/file',
    },
    raciocinio_base:
      'Diagnóstico baseado em espirometria pós-broncodilatador com VEF1/CVF < 0,70, na presença de fatores de risco (tabagismo, exposição a fumaça de biomassa) e quadro clínico compatível (PCDT da DPOC 2025). Os sintomas (mMRC, CAT) e as exacerbações definem o grupo A, B ou E, que orienta o tratamento inicial; o VEF1% previsto (GOLD 1–4) mede a gravidade da obstrução.',
  },

  // ══════════════════════════════════════════════════════════
  // 6. INSUFICIÊNCIA CARDÍACA — I50
  // Referência: Diretriz Brasileira de IC — SBC 2026
  // ══════════════════════════════════════════════════════════
  {
    id: 'icc',
    cid10: 'I50',
    nome: 'Insuficiência Cardíaca',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de ICC / disfunção ventricular',
        check: a => temComorbidade(a, 'Insuficiência Cardíaca', 'ICC', 'disfunção'),
        peso: 10,
      },
      {
        descricao: 'Dispneia aos esforços progressiva',
        check: a => has(txt(a.queixa_principal, a.hda), 'dispneia', 'falta de ar', 'cansaço'),
        peso: 5,
      },
      {
        descricao: 'Ortopneia (dispneia em decúbito)',
        check: a => has(txt(a.hda, a.exame_fisico), 'ortopneia', 'dormir sentado', 'travesseiro', 'decúbito'),
        peso: 8,
      },
      {
        descricao: 'Dispneia paroxística noturna',
        check: a => has(txt(a.hda), 'noturna', 'acorda com falta de ar', 'dispneia noturna', 'paroxística'),
        peso: 8,
      },
      {
        descricao: 'Edema de membros inferiores bilateral',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'edema', 'inchaço', 'tornozelo', 'perna inchada'),
        peso: 6,
      },
      {
        descricao: 'Crepitações pulmonares bilaterais ao exame físico',
        check: a => has(txt(a.exame_fisico), 'crepitação', 'estertores', 'crepitante', 'congestionamento pulmonar'),
        peso: 7,
      },
      {
        descricao: 'Cardiopatia estrutural prévia (HAS, DAC, valvopatia)',
        check: a => temComorbidade(a, 'Hipertensão', 'Coronariana', 'Infarto', 'valvulopatia', 'cardiopatia') ||
          has(txt(a.hpp), 'infarto', 'angina', 'stent', 'revascularização', 'valvulopatia'),
        peso: 5,
      },
      {
        descricao: 'SpO2 < 95%',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 95; },
        peso: 4,
      },
    ],
    red_flags: [
      {
        descricao: 'SpO2 < 90% — descompensação grave',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 90; },
        urgente: true,
      },
      {
        descricao: 'Edema agudo de pulmão (EAP) — ortopneia intensa + crepitações + SpO2 < 90%',
        check: a => {
          const s = sv(a).spo2;
          return (
            s !== undefined && s < 90 &&
            has(txt(a.hda, a.exame_fisico), 'ortopneia', 'crepitação', 'estertores') &&
            has(txt(a.queixa_principal, a.hda), 'falta de ar')
          );
        },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'BNP ou NT-proBNP. Ambulatório: IC improvável se BNP < 35 ou NT-proBNP < 125 pg/mL. Emergência: IC improvável se BNP < 100 ou NT-proBNP < 300 pg/mL',
      'Ecocardiograma transtorácico (avaliar FEVE, pressões de enchimento)',
      'ECG de repouso (12 derivações)',
      'Radiografia de tórax (cardiomegalia, congestão pulmonar)',
      'Hemograma, ureia, creatinina, eletrólitos',
      'TGO/TGP (congestão hepática)',
      'Troponina (excluir SCA como causa)',
    ],
    exames_para_excluir_diferenciais: [
      'D-dímero / angioTC pulmonar (excluir TEP como causa de dispneia)',
      'Espirometria (excluir DPOC/asma)',
    ],
    diferenciais: ['Síndrome coronariana aguda', 'DPOC exacerbado', 'TEP', 'Pneumonia', 'Hipertensão pulmonar'],
    guideline: {
      diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026',
      sociedade: 'Sociedade Brasileira de Cardiologia (SBC)',
      ano: 2026,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.36660/abc.20260830',
    },
    raciocinio_base:
      'Diagnóstico clínico baseado nos Critérios de Framingham (≥ 2 maiores ou 1 maior + 2 menores). BNP/NT-proBNP elevados confirmam a etiologia cardíaca da dispneia. Ecocardiograma é obrigatório para classificar FE preservada (≥ 50%) ou reduzida (< 50%) e orientar tratamento.',
  },

  // ══════════════════════════════════════════════════════════
  // 7. SÍNDROME CORONARIANA AGUDA — I21/I20
  // Referência: Diretriz SBC de SCA sem Supra 2021
  // ══════════════════════════════════════════════════════════
  {
    id: 'sca',
    cid10: 'I20',
    nome: 'Síndrome Coronariana Aguda (suspeita)',
    peso_minimo_para_incluir: 8,
    criterios: [
      {
        descricao: 'Dor precordial ou desconforto torácico',
        check: a => has(txt(a.queixa_principal, a.hda), 'peito', 'precordial', 'torácico', 'tórax', 'angina', 'opressão', 'aperto no peito', 'dor no peito'),
        peso: 10,
      },
      {
        descricao: 'Irradiação para braço esquerdo, pescoço ou mandíbula',
        check: a => has(txt(a.hda), 'irradiação', 'braço', 'pescoço', 'mandíbula', 'ombro', 'irradiar'),
        peso: 8,
      },
      {
        descricao: 'Sudorese, náusea ou vômito associados',
        check: a => has(txt(a.hda), 'sudorese', 'suor frio', 'náusea', 'vômito', 'mal-estar'),
        peso: 6,
      },
      {
        descricao: 'História de DAC / angina prévia / stent / revascularização',
        check: a => temComorbidade(a, 'Coronariana', 'DAC') || has(txt(a.hpp), 'infarto', 'stent', 'revascularização', 'angina', 'coronário'),
        peso: 8,
      },
      {
        descricao: 'Múltiplos fatores de risco cardiovascular (HAS, DM, tabagismo, dislipidemia)',
        check: a => [
          temComorbidade(a, 'Hipertensão'),
          temComorbidade(a, 'Diabetes'),
          a.habitos_vida?.tabagismo === 'sim',
          temComorbidade(a, 'Dislipidemia'),
        ].filter(Boolean).length >= 2,
        peso: 5,
      },
      {
        descricao: 'PA alterada (muito elevada ou hipotensão)',
        check: a => { const s = sv(a).pa_sistolica; return s !== undefined && (s > 180 || s < 90); },
        peso: 4,
      },
    ],
    red_flags: [
      {
        descricao: '⚠ RED FLAG: Dor precordial com irradiação + diaforese — descartar IAM imediatamente',
        check: a =>
          has(txt(a.queixa_principal, a.hda), 'peito', 'precordial', 'opressão') &&
          has(txt(a.hda), 'suor', 'sudorese'),
        urgente: true,
      },
      {
        descricao: 'Hipotensão (PAS < 90) com dor torácica — choque cardiogênico',
        check: a => { const s = sv(a).pa_sistolica; return s !== undefined && s < 90 && has(txt(a.queixa_principal, a.hda), 'peito', 'dor'); },
        urgente: true,
      },
      {
        descricao: 'FC > 100 bpm com dor torácica — instabilidade hemodinâmica',
        check: a => { const fc = sv(a).fc; return fc !== undefined && fc > 100 && has(txt(a.queixa_principal, a.hda), 'peito', 'dor'); },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'ECG de 12 derivações IMEDIATAMENTE (repetir em 15-30 min se negativo)',
      'Troponina I ou T de alta sensibilidade (0h e 1h ou 0h e 3h)',
      'CK-MB massa',
      'Hemograma + coagulograma',
      'Creatinina, ureia, eletrólitos',
      'Glicemia',
      'Rx tórax PA',
      'Ecocardiograma (se disponível — avaliar segmentos)',
    ],
    exames_para_excluir_diferenciais: [
      'D-dímero (excluir TEP se dor pleurítica + dispneia)',
      'Amilase/lipase (excluir pancreatite aguda)',
      'Endoscopia (excluir úlcera/esofagite se dispepsia)',
    ],
    diferenciais: ['IAM com supra de ST (STEMI)', 'IAM sem supra (NSTEMI)', 'Angina instável', 'TEP', 'Dissecção de aorta', 'Pericardite', 'Esofagite/doença do refluxo'],
    guideline: {
      diretriz: 'Diretriz Brasileira de SCA sem Supradesnivelamento de ST',
      sociedade: 'Sociedade Brasileira de Cardiologia (SBC)',
      ano: 2021,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://www.scielo.br/j/abc/a/QvqxLFycJhLvNGFzPhsbZPF/',
    },
    raciocinio_base:
      'Avaliação pelo Escore HEART (History, ECG, Age, Risk factors, Troponin). Qualquer suspeita de SCA requer ECG imediato e troponina de alta sensibilidade. SCA é diagnóstico de exclusão ativa — não esperar confirmação para iniciar protocolo.',
  },

  // ══════════════════════════════════════════════════════════
  // 8. HIPOTIREOIDISMO — E03
  // Referência: Posicionamento SBEM 2022 (hipotireoidismo primário em situações especiais, PMC10118754)
  // ══════════════════════════════════════════════════════════
  {
    id: 'hipotireoidismo',
    cid10: 'E03',
    nome: 'Hipotireoidismo',
    peso_minimo_para_incluir: 5,
    criterios: [
      {
        descricao: 'TSH elevado (> 4,5 mUI/L)',
        check: a => { const t = lab(a, 'tsh'); return t !== undefined && t > 4.5; },
        peso: 10,
      },
      {
        descricao: 'T4 livre baixo (< 0,7 ng/dL)',
        check: a => { const t = lab(a, 't4l'); return t !== undefined && t < 0.7; },
        peso: 10,
      },
      {
        descricao: 'Diagnóstico prévio de hipotireoidismo',
        check: a => temComorbidade(a, 'Hipotireoidismo'),
        peso: 10,
      },
      {
        descricao: 'Sintomas: fadiga, ganho de peso, intolerância ao frio, constipação',
        check: a => has(txt(a.queixa_principal, a.hda), 'fadiga', 'cansaço', 'ganho de peso', 'frio', 'constipação', 'prisão de ventre', 'lentidão'),
        peso: 5,
      },
      {
        descricao: 'Sexo feminino (maior prevalência)',
        check: a => has(txt(a.queixa_principal, a.hda), 'ciclo menstrual', 'irregularidade menstrual') ||
          (a.gestante === false && has(txt(a.hda), 'mulher', 'feminino')),
        peso: 2,
      },
      {
        descricao: 'Sinais: mixedema, bradicardia, reflexos lentos, pele seca',
        check: a => {
          const fc = sv(a).fc;
          return has(txt(a.exame_fisico), 'mixedema', 'bradicardia', 'pele seca', 'edema periorbitário', 'reflexo') ||
            (fc !== undefined && fc < 60);
        },
        peso: 6,
      },
      {
        descricao: 'Dislipidemia associada (hipotireoidismo causa secundária)',
        check: a => {
          const ct = lab(a, 'col_total');
          const ldl = lab(a, 'ldl');
          return (ct !== undefined && ct > 200) || (ldl !== undefined && ldl > 130);
        },
        peso: 3,
      },
    ],
    red_flags: [
      {
        descricao: 'Coma mixedematoso — hipotermia + bradicardia + alteração do nível de consciência',
        check: a => {
          const gcs = sv(a).glasgow;
          const fc = sv(a).fc;
          return gcs !== undefined && gcs < 13 && fc !== undefined && fc < 50;
        },
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'TSH (sensível)',
      'T4 livre',
      'Anti-TPO (anticorpos antiperoxidase — confirmar Hashimoto)',
      'Anti-Tg (anticorpos antitireoglobulina)',
      'Perfil lipídico (dislipidemia secundária)',
      'Hemograma (anemia normocítica)',
      'Glicemia',
      'Ultrassonografia de tireoide (avaliar volume, nódulos)',
    ],
    exames_para_excluir_diferenciais: [],
    diferenciais: ['Hipotireoidismo subclínico (TSH elevado com T4L normal)', 'Depressão maior', 'Anemia', 'Insuficiência adrenal', 'Síndrome da doença não tireoidiana'],
    guideline: {
      diretriz: 'Posicionamento SBEM: hipotireoidismo primário em situações especiais',
      sociedade: 'Sociedade Brasileira de Endocrinologia e Metabologia (SBEM)',
      ano: 2022,
      nivel_evidencia: 'B',
      grau_recomendacao: 'I',
      link: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10118754/',
    },
    raciocinio_base:
      'TSH alto com T4 livre baixo indica hipotireoidismo primário; com T4 livre normal, é subclínico. Repetir o TSH em até 3 meses antes de tratar. O limite superior sobe com a idade (cerca de 5,8 dos 60 aos 79 anos e 6,7 após os 80). No subclínico, tratar se TSH ≥ 10 (a partir dos 80 anos, preferir acompanhar); considerar se > 7 em menores de 65 anos com cardiopatia ou alto risco cardiovascular.',
  },

  // ══════════════════════════════════════════════════════════
  // 9. FARINGOAMIGDALITE BACTERIANA — J02 / J03
  // Referência: Escore de Centor modificado (McIsaac) — IDSA 2025 parte 1 (só o resumo foi lido) e IDSA 2012 (arquivada)
  // ══════════════════════════════════════════════════════════
  {
    id: 'faringoamigdalite',
    cid10: 'J03',
    nome: 'Faringoamigdalite Bacteriana (suspeita)',
    peso_minimo_para_incluir: 5,
    criterios: [
      {
        descricao: 'Dor de garganta como queixa principal',
        check: a => has(txt(a.queixa_principal, a.hda), 'garganta', 'amigdal', 'disfagia', 'odinofagia', 'engolir'),
        peso: 6,
      },
      {
        descricao: 'Febre ≥ 38°C (critério de Centor)',
        check: a => { const t = sv(a).temperatura; return t !== undefined && t >= 38; },
        peso: 5,
      },
      {
        descricao: 'Exsudato ou enantema amigdaliano ao exame físico',
        check: a => has(txt(a.exame_fisico), 'exsudato', 'pus', 'hiperemia amigdal', 'placas', 'enantema', 'amígdala'),
        peso: 5,
      },
      {
        descricao: 'Adenomegalia cervical anterior dolorosa',
        check: a => has(txt(a.exame_fisico), 'adenomegalia', 'linfonodo', 'gânglio', 'íngua no pescoço'),
        peso: 5,
      },
      {
        descricao: 'Ausência de tosse (critério de Centor — aumenta probabilidade bacteriana)',
        check: a => absenceOf(txt(a.queixa_principal, a.hda), 'tosse'),
        ausencia: true,
        peso: 3,
      },
      {
        descricao: 'Ausência de sintomas virais (coriza, conjuntivite, úlceras orais)',
        check: a => absenceOf(txt(a.queixa_principal, a.hda), 'coriza', 'conjuntivite', 'úlcera', 'afta', 'herpes'),
        ausencia: true,
        peso: 3,
      },
    ],
    red_flags: [
      {
        descricao: 'Suspeita de abscesso periamigdaliano — desconforto unilateral + voz abafada + trismo',
        check: a => has(txt(a.exame_fisico, a.hda), 'abscesso', 'voz abafada', 'trismo', 'uvular desviada', 'unilateral'),
        urgente: true,
      },
      {
        descricao: 'Stridor + disfagia intensa — suspeitar epiglotite (emergência)',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'stridor', 'epiglotite', 'posição trípode'),
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Teste rápido para Streptococcus do grupo A (RADT) — sensibilidade > 90%',
      'Cultura de orofaringe com antibiograma (se RADT negativo e suspeita alta)',
      'Hemograma (leucocitose > 12.000 com neutrofilia favorece bacteriana)',
      'Sorologia para mononucleose (EBV) — se linfadenopatia generalizada ou esplenomegalia',
    ],
    exames_para_excluir_diferenciais: [
      'Sorologia EBV (excluir mononucleose infecciosa antes de prescrever amoxicilina)',
    ],
    diferenciais: ['Faringoamigdalite viral (principal)', 'Mononucleose infecciosa (EBV)', 'Angina de Vincent (anaerobiose)', 'Candidíase orofaríngea', 'Epiglotite'],
    guideline: {
      diretriz: 'IDSA 2025, parte 1 (avaliação e teste); tratamento: IDSA 2012, arquivada',
      sociedade: 'Infectious Diseases Society of America (IDSA)',
      ano: 2025,
      nivel_evidencia: 'B',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.1093/cid/ciaf668',
    },
    raciocinio_base:
      'Escore de Centor modificado (McIsaac): febre, exsudato amigdaliano, adenomegalia cervical dolorosa e ausência de tosse (1 ponto cada). Escore ≥ 3: realizar teste rápido ou cultura; tratar se positivo. Escore < 2: etiologia viral provável — não prescrever antibiótico. Amoxicilina 500 mg 8/8h 10 dias para S. pyogenes confirmado.',
  },

  // ══════════════════════════════════════════════════════════
  // 10. PNEUMONIA ADQUIRIDA NA COMUNIDADE — J18
  // Referência: SBPT 2018 (última brasileira) + CURB-65. Tratamento: ATS/IDSA 2019
  // (antibiótico ambulatorial) e ATS 2025, doi 10.1164/rccm.202507-1692ST
  // ══════════════════════════════════════════════════════════
  {
    id: 'pac',
    cid10: 'J18',
    nome: 'Pneumonia Adquirida na Comunidade (PAC)',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Tosse com expectoração purulenta ou hemoptoica',
        check: a => has(txt(a.queixa_principal, a.hda), 'tosse', 'expectoração', 'escarro', 'hemoptise', 'sangue na tosse'),
        peso: 5,
      },
      {
        descricao: 'Febre ≥ 38°C',
        check: a => { const t = sv(a).temperatura; return t !== undefined && t >= 38; },
        peso: 7,
      },
      {
        descricao: 'Dispneia e/ou taquipneia (FR ≥ 22 irpm)',
        check: a => { const fr = sv(a).fr; return (fr !== undefined && fr >= 22) || has(txt(a.queixa_principal, a.hda), 'dispneia', 'falta de ar'); },
        peso: 6,
      },
      {
        descricao: 'Crepitações / macicez / broncofonia ao exame físico',
        check: a => has(txt(a.exame_fisico), 'crepitação', 'macicez', 'broncofonia', 'egofonia', 'condensação', 'sopro tubário'),
        peso: 8,
      },
      {
        descricao: 'SpO2 < 95%',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 95; },
        peso: 5,
      },
      {
        descricao: 'Leucocitose > 12.000/mm³',
        check: a => { const l = lab(a, 'leuco'); return l !== undefined && l > 12; },
        peso: 5,
      },
      {
        descricao: 'PCR elevada (> 10 mg/L)',
        check: a => { const p = lab(a, 'pcr'); return p !== undefined && p > 10; },
        peso: 4,
      },
      {
        descricao: 'Dor pleurítica (piora com inspiração)',
        check: a => has(txt(a.hda), 'pleurítica', 'piora ao respirar', 'dor ao inspirar', 'dor lateral'),
        peso: 4,
      },
    ],
    red_flags: [
      {
        descricao: 'SpO2 < 90% — hipoxemia grave, avaliar internação + suporte O2',
        check: a => { const s = sv(a).spo2; return s !== undefined && s < 90; },
        urgente: true,
      },
      {
        // RM-108: dizia "CURB-65 ≥ 3" com 2 critérios. A ureia não é lida deste formulário, então o
        // escore completo não é calculado; o rótulo diz o que de fato foi verificado.
        descricao: 'Pelo menos 2 critérios do CURB-65 presentes (confusão, FR ≥ 30, PA baixa ou idade ≥ 65) — ureia não avaliada; calcular o escore completo e avaliar internação',
        check: a => {
          const fr = sv(a).fr;
          const sis = sv(a).pa_sistolica;
          const dia = sv(a).pa_diastolica;
          return [
            fr !== undefined && fr >= 30,
            (sis !== undefined && sis < 90) || (dia !== undefined && dia <= 60),
            has(txt(a.hda, a.exame_fisico), 'confusão', 'desorientação'),
            a.idade !== undefined && a.idade >= 65,
          ].filter(Boolean).length >= 2;
        },
        urgente: true,
      },
      {
        descricao: 'Derrame pleural + febre alta — suspeitar empiema',
        check: a => has(txt(a.exame_fisico, a.imagem), 'derrame', 'empiema', 'pleural'),
        urgente: false,
      },
    ],
    exames_confirmatorios: [
      'Radiografia de tórax PA + perfil (infiltrado novo = critério diagnóstico)',
      'Hemograma completo + diferencial',
      'PCR e/ou procalcitonina',
      'Hemoculturas × 2 (antes de antibiótico, se hospitalizar)',
      'Creatinina, ureia (CURB-65 e adequação de dose)',
      'Gasometria arterial (se SpO2 < 92%)',
      'Antígenos urinários para Legionella e Pneumococo (PAC grave)',
    ],
    exames_para_excluir_diferenciais: [
      'TCAR de tórax (se Rx duvidoso ou não melhora com tratamento)',
      'D-dímero / angioTC pulmonar (excluir TEP se dor pleurítica proeminente)',
      'BNP (excluir ICC)',
    ],
    diferenciais: ['DPOC exacerbado', 'ICC descompensada', 'TEP com infarto pulmonar', 'Tuberculose pulmonar', 'Neoplasia pulmonar com pneumonia obstrutiva'],
    guideline: {
      diretriz: 'Recomendações para o manejo da pneumonia adquirida na comunidade 2018',
      sociedade: 'Sociedade Brasileira de Pneumologia e Tisiologia (SBPT)',
      ano: 2018,
      nivel_evidencia: 'C',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.1590/S1806-37562018000000130',
    },
    raciocinio_base:
      'Diagnóstico clínico-radiológico: tosse + febre + dispneia + síndrome de condensação + infiltrado radiológico novo. CURB-65 (Confusão, Ureia > 7, FR ≥ 30, PAS < 90 ou PAD ≤ 60, idade ≥ 65) estratifica gravidade: 0-1 ambulatorial, 2 considerar internação, ≥ 3 internação ± UTI.',
  },

  // ══════════════════════════════════════════════════════════
  // 11. ENXAQUECA — G43 — RM-90
  // Referência: critérios diagnósticos ICHD-3 (International Classification
  // of Headache Disorders, 3ª edição) — critérios clínicos estáveis e
  // amplamente adotados, sem substituto nacional divergente.
  // ══════════════════════════════════════════════════════════
  {
    id: 'enxaqueca',
    cid10: 'G43',
    nome: 'Enxaqueca (Migrânea)',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de enxaqueca/migrânea',
        check: a => temComorbidade(a, 'enxaqueca', 'migrânea', 'migranea'),
        peso: 10,
      },
      {
        descricao: 'Cefaleia pulsátil/latejante referida',
        check: a => has(txt(a.queixa_principal, a.hda), 'pulsátil', 'pulsatil', 'latejante', 'throbbing'),
        peso: 6,
      },
      {
        descricao: 'Cefaleia unilateral (hemicrania)',
        check: a => has(txt(a.queixa_principal, a.hda), 'unilateral', 'hemicrania', 'um lado da cabeça', 'um lado da cabeca'),
        peso: 5,
      },
      {
        descricao: 'Náusea ou vômito associados à cefaleia',
        check: a => has(txt(a.queixa_principal, a.hda), 'náusea', 'nausea', 'vômito', 'vomito', 'enjoo'),
        peso: 5,
      },
      {
        descricao: 'Fotofobia e/ou fonofobia (piora com luz/som)',
        check: a => has(txt(a.queixa_principal, a.hda), 'fotofobia', 'fonofobia', 'incomoda a luz', 'incomoda o barulho', 'piora com luz', 'piora com som', 'piora com barulho'),
        peso: 5,
      },
      {
        descricao: 'Piora com atividade física rotineira',
        check: a => has(txt(a.queixa_principal, a.hda), 'piora com esforço', 'piora ao se movimentar', 'piora com atividade'),
        peso: 3,
      },
      {
        descricao: 'Aura visual referida (escotomas, luzes, linhas em zigue-zague) antes ou durante a crise',
        check: a => has(txt(a.queixa_principal, a.hda), 'aura', 'escotoma', 'luzes piscando', 'visão turva antes da dor', 'visao turva antes da dor'),
        peso: 4,
      },
      {
        descricao: 'Padrão episódico recorrente (crises prévias semelhantes)',
        check: a => has(txt(a.queixa_principal, a.hda), 'crises recorrentes', 'episódios semelhantes', 'episodios semelhantes', 'já teve antes', 'ja teve antes', 'de novo'),
        peso: 2,
      },
    ],
    red_flags: [
      {
        descricao: 'Início após os 50 anos (SNOOP) — investigar causa secundária antes de tratar como enxaqueca primária',
        check: a => has(txt(a.hpp, a.hda), 'início após os 50', 'inicio apos os 50', 'primeira crise aos'),
        urgente: false,
      },
      {
        descricao: 'Cefaleia de início súbito/thunderclap ("pior dor de cabeça da vida")',
        check: a => has(txt(a.queixa_principal, a.hda), 'pior dor de cabeça da vida', 'pior dor de cabeca da vida', 'início súbito', 'inicio subito', 'thunderclap', 'explosão'),
        urgente: true,
      },
      {
        descricao: 'Déficit neurológico focal associado (fraqueza, alteração de fala, confusão)',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'déficit neurológico', 'deficit neurologico', 'fraqueza em', 'dificuldade para falar', 'confusão mental', 'confusao mental'),
        urgente: true,
      },
      {
        descricao: 'Febre, rigidez de nuca ou sinais meníngeos associados',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'rigidez de nuca', 'sinais meníngeos', 'sinais meningeos', 'febre') && has(txt(a.queixa_principal, a.hda), 'cefaleia', 'dor de cabeça', 'dor de cabeca'),
        urgente: true,
      },
      {
        descricao: 'Mudança de padrão ou piora progressiva de cefaleia crônica prévia',
        check: a => has(txt(a.hda), 'piora progressiva', 'mudou o padrão', 'mudou o padrao', 'diferente das outras vezes'),
        urgente: false,
      },
    ],
    exames_confirmatorios: [
      'Diagnóstico clínico — não há exame confirmatório para enxaqueca primária (critérios ICHD-3)',
      'Neuroimagem (RM ou TC de crânio) reservada para sinais de alarme ou exame neurológico anormal — não é rotina em enxaqueca típica',
    ],
    exames_para_excluir_diferenciais: [
      'RM de crânio (excluir lesão expansiva, malformação vascular em aura atípica ou red flag)',
      'Angio-RM/Angio-TC (se suspeita de hemorragia subaracnóidea em cefaleia thunderclap)',
      'PCR/VHS (excluir arterite temporal em > 50 anos com cefaleia nova)',
    ],
    diferenciais: ['Cefaleia tensional', 'Cefaleia em salvas (cluster)', 'Cefaleia por uso excessivo de medicação (MOH)', 'Cefaleia secundária (hemorragia subaracnóidea, hipertensão intracraniana, arterite temporal, sinusite)'],
    guideline: {
      diretriz: 'International Classification of Headache Disorders, 3rd edition (ICHD-3)',
      sociedade: 'International Headache Society (IHS)',
      ano: 2018,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.1177/0333102417738202',
    },
    raciocinio_base:
      'Diagnóstico clínico baseado nos critérios ICHD-3 para enxaqueca sem aura: ≥ 5 crises, duração 4–72h sem tratamento, ≥ 2 de (unilateral, pulsátil, intensidade moderada-grave, piora com atividade física rotineira), e ≥ 1 de (náusea/vômito, fotofobia E fonofobia). Sinais de alarme (SNOOP) obrigam investigar causa secundária antes de tratar como enxaqueca primária.',
  },

  // ══════════════════════════════════════════════════════════
  // 12. GOTA — M10 — RM-91
  // Referência: critérios de classificação ACR/EULAR 2015 — critérios
  // clínicos estáveis, amplamente adotados.
  // ══════════════════════════════════════════════════════════
  {
    id: 'gota',
    cid10: 'M10',
    nome: 'Gota (Artrite Gotosa)',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de gota',
        check: a => temComorbidade(a, 'gota', 'artrite gotosa'),
        peso: 10,
      },
      {
        descricao: 'Podagra — dor/inflamação no 1º metatarsofalangeano (hálux/dedão do pé)',
        check: a => has(txt(a.queixa_principal, a.hda), 'podagra', 'hálux', 'halux', 'dedão do pé', 'dedao do pe', '1º metatarso', 'primeiro metatarso'),
        peso: 9,
      },
      {
        descricao: 'Dor articular aguda monoarticular de início súbito',
        check: a => has(txt(a.queixa_principal, a.hda), 'dor articular súbita', 'dor articular subita', 'monoarticular', 'articulação única', 'articulacao unica', 'início súbito na articulação', 'inicio subito na articulacao'),
        peso: 6,
      },
      {
        descricao: 'Sinais inflamatórios articulares (rubor, calor, edema)',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'rubor', 'calor articular', 'edema articular', 'vermelhidão na articulação', 'vermelhidao na articulacao', 'articulação quente', 'articulacao quente'),
        peso: 5,
      },
      {
        descricao: 'Tofos (depósitos de urato) referidos ou ao exame',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'tofo', 'tofos'),
        peso: 6,
      },
      {
        descricao: 'Hiperuricemia laboratorial (ácido úrico > 6,8 mg/dL)',
        check: a => { const v = lab(a, 'acido_urico'); return v !== undefined && v > 6.8; },
        peso: 5,
      },
      {
        descricao: 'Fatores de risco: etilismo, uso de diurético, obesidade',
        check: a => a.habitos_vida?.etilismo === 'abusivo' || has(txt(a.medicamentos_em_uso?.map(m => m.nome).join(' ')), 'hidroclorotiazida', 'furosemida', 'clortalidona') || temComorbidade(a, 'obesidade'),
        peso: 2,
      },
    ],
    red_flags: [
      {
        descricao: 'Monoartrite aguda + febre — investigar artrite séptica antes de tratar como gota (aspiração articular obrigatória)',
        check: a => has(txt(a.queixa_principal, a.hda), 'febre') && has(txt(a.queixa_principal, a.hda), 'articulação', 'articulacao', 'podagra'),
        urgente: true,
      },
      {
        descricao: 'Poliartrite com comprometimento sistêmico grave',
        check: a => has(txt(a.queixa_principal, a.hda), 'várias articulações', 'varias articulacoes', 'poliarticular') && has(txt(a.queixa_principal, a.hda), 'mal-estar geral', 'mal estar geral', 'prostração', 'prostracao'),
        urgente: true,
      },
    ],
    exames_confirmatorios: [
      'Análise do líquido sinovial — cristais de urato monossódico com birrefringência negativa (padrão-ouro)',
      'Ácido úrico sérico (pode estar normal durante a crise aguda — não exclui o diagnóstico)',
      'Radiografia da articulação (erosões "em saca-bocado" em doença crônica)',
      'Ultrassonografia articular (sinal do "duplo contorno")',
    ],
    exames_para_excluir_diferenciais: [
      'Líquido sinovial com Gram e cultura (excluir artrite séptica)',
      'Líquido sinovial com cristais de pirofosfato de cálcio (excluir pseudogota/condrocalcinose)',
      'Fator reumatoide, anti-CCP (excluir artrite reumatoide em quadro poliarticular atípico)',
    ],
    diferenciais: ['Artrite séptica', 'Pseudogota (condrocalcinose)', 'Celulite', 'Artrite reumatoide (quadro poliarticular)', 'Trauma/fratura por estresse'],
    guideline: {
      diretriz: '2020 American College of Rheumatology Guideline for the Management of Gout',
      sociedade: 'American College of Rheumatology (ACR)',
      ano: 2020,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.1002/acr.24180',
    },
    raciocinio_base:
      'Diagnóstico clínico de alta probabilidade com podagra + início súbito + sinais inflamatórios articulares, confirmado idealmente por análise do líquido sinovial (cristais de urato). Hiperuricemia sérica isolada não confirma nem exclui o diagnóstico durante a crise aguda. Febre associada a monoartrite exige excluir artrite séptica antes de tratar como gota.',
  },

  // ══════════════════════════════════════════════════════════
  // 13. DOENÇA DO REFLUXO GASTROESOFÁGICO (DRGE) — K21 — RM-91
  // Referência: ACG Clinical Guideline for GERD — critérios clínicos e
  // sinais de alarme (alarm features) amplamente adotados.
  // ══════════════════════════════════════════════════════════
  {
    id: 'drge',
    cid10: 'K21',
    nome: 'Doença do Refluxo Gastroesofágico (DRGE)',
    peso_minimo_para_incluir: 6,
    criterios: [
      {
        descricao: 'Diagnóstico prévio de DRGE',
        check: a => temComorbidade(a, 'drge', 'refluxo', 'esofagite'),
        peso: 10,
      },
      {
        descricao: 'Pirose/azia retroesternal',
        check: a => has(txt(a.queixa_principal, a.hda), 'pirose', 'azia', 'queimação no peito', 'queimacao no peito', 'queimação retroesternal', 'queimacao retroesternal', 'queimação no estômago', 'queimacao no estomago'),
        peso: 8,
      },
      {
        descricao: 'Regurgitação ácida',
        check: a => has(txt(a.queixa_principal, a.hda), 'regurgitação', 'regurgitacao', 'gosto amargo na boca', 'gosto ácido', 'gosto acido', 'retorno de alimento', 'retorno de comida'),
        peso: 6,
      },
      {
        descricao: 'Piora pós-prandial ou ao deitar/à noite',
        check: a => has(txt(a.queixa_principal, a.hda), 'piora ao deitar', 'piora à noite', 'piora a noite', 'piora após comer', 'piora apos comer', 'piora depois das refeições', 'piora depois das refeicoes'),
        peso: 4,
      },
      {
        descricao: 'Sintomas atípicos associados (tosse crônica, rouquidão, pigarro)',
        check: a => has(txt(a.queixa_principal, a.hda), 'tosse crônica', 'tosse cronica', 'rouquidão', 'rouquidao', 'pigarro'),
        peso: 2,
      },
      {
        descricao: 'Dor torácica não cardíaca associada a sintomas típicos de refluxo',
        check: a => has(txt(a.queixa_principal, a.hda), 'dor no peito') && has(txt(a.queixa_principal, a.hda), 'pirose', 'azia', 'queimação', 'queimacao'),
        peso: 2,
      },
    ],
    red_flags: [
      {
        descricao: 'Disfagia ou odinofagia — investigar EDA urgente (excluir estenose/neoplasia)',
        check: a => has(txt(a.queixa_principal, a.hda), 'disfagia', 'dificuldade para engolir', 'odinofagia', 'dor para engolir'),
        urgente: true,
      },
      {
        descricao: 'Perda de peso não intencional associada',
        check: a => has(txt(a.queixa_principal, a.hda, a.hpp), 'perda de peso', 'emagrecimento não intencional', 'emagrecimento nao intencional'),
        urgente: true,
      },
      {
        descricao: 'Sinais de sangramento gastrointestinal (hematêmese, melena, anemia)',
        check: a => has(txt(a.queixa_principal, a.hda, a.exame_fisico), 'hematêmese', 'hematemese', 'melena', 'sangue nas fezes', 'vômito com sangue', 'vomito com sangue'),
        urgente: true,
      },
      {
        descricao: 'Vômitos recorrentes ou idade > 60 anos com sintomas novos',
        check: a => has(txt(a.hda), 'vômitos recorrentes', 'vomitos recorrentes'),
        urgente: false,
      },
    ],
    exames_confirmatorios: [
      'Diagnóstico clínico em quadro típico — teste terapêutico com IBP é aceitável sem exame confirmatório inicial',
      'Endoscopia digestiva alta (EDA) — se sinais de alarme, falha terapêutica ou sintomas atípicos predominantes',
      'pHmetria esofágica de 24h (casos refratários ou atípicos, antes de considerar cirurgia)',
      'Manometria esofágica (excluir distúrbio motor antes de cirurgia antirrefluxo)',
    ],
    exames_para_excluir_diferenciais: [
      'EDA com biópsia (excluir esôfago de Barrett, neoplasia, esofagite eosinofílica)',
      'ECG/troponina (excluir origem cardíaca em dor torácica atípica)',
      'Teste para H. pylori (dispepsia associada) — antes do teste, suspender IBP ou vonoprazana por 14 dias, antagonista H2 por 72 horas, antibióticos e bismuto por 4 semanas',
    ],
    diferenciais: ['Dispepsia funcional', 'Úlcera péptica', 'Esofagite eosinofílica', 'Acalasia/distúrbio motor esofágico', 'Doença coronariana (dor torácica atípica)', 'Gastrite'],
    guideline: {
      diretriz: 'ACG Clinical Guideline for the Diagnosis and Management of Gastroesophageal Reflux Disease',
      sociedade: 'American College of Gastroenterology (ACG)',
      ano: 2022,
      nivel_evidencia: 'A',
      grau_recomendacao: 'I',
      link: 'https://doi.org/10.14309/ajg.0000000000001538',
    },
    raciocinio_base:
      'Diagnóstico clínico em quadro típico (pirose + regurgitação, piora pós-prandial/decúbito) permite teste terapêutico empírico com IBP sem exame prévio. Sinais de alarme (disfagia, perda de peso, sangramento, idade > 60 com sintomas novos) exigem EDA antes de tratar empiricamente, para excluir neoplasia ou complicação.',
  },

];

// ─── MOTOR DE DECISÃO ─────────────────────────────────────────

function scoreCondition(rule: ConditionRule, a: Anamnesis): {
  score: number;
  maxScore: number;
  positivos: string[];
  negativos: string[];
} {
  let score = 0;
  const maxScore = rule.criterios.reduce((s, c) => s + c.peso, 0);
  const positivos: string[] = [];
  const negativos: string[] = [];

  for (const criterio of rule.criterios) {
    if (criterio.check(a)) {
      score += criterio.peso;
      positivos.push(criterio.descricao);
    } else {
      negativos.push(criterio.descricao);
    }
  }

  return { score, maxScore, positivos, negativos };
}

function getRedFlags(rule: ConditionRule, a: Anamnesis): { descricao: string; urgente: boolean }[] {
  return rule.red_flags
    .filter(rf => rf.check(a))
    .map(rf => ({ descricao: rf.descricao, urgente: rf.urgente ?? false }));
}

function getExamesFaltantes(rule: ConditionRule, a: Anamnesis): string[] {
  // Exames que ainda não foram realizados e são confirmatórios
  const realizados = txt(
    Object.keys(a.laboratorio ?? {}).join(' '),
    a.imagem,
  );

  return rule.exames_confirmatorios.filter(ex => {
    const key = ex.toLowerCase().replace(/[^a-záéíóú0-9]/g, '');
    return !realizados.includes(key.slice(0, 8)); // busca literal: aqui não há sintoma a negar
  });
}

function gradesFromScore(pct: number): DiagnosticHypothesis['probabilidade'] {
  if (pct >= 60) return 'alta';
  if (pct >= 35) return 'media';
  return 'baixa';
}

// ─── FUNÇÃO PRINCIPAL ─────────────────────────────────────────

export function analyzeClinical(anamnesis: Anamnesis): DiagnosticSupport {
  const resultados: DiagnosticHypothesis[] = [];
  const allRedFlags: string[] = [];
  let encaminhamentoUrgente = false;

  for (const rule of BASE_CLINICA) {
    const { score, maxScore, positivos, negativos } = scoreCondition(rule, anamnesis);

    if (score < rule.peso_minimo_para_incluir) continue;
    // RM-108: ausência de sintoma reforça uma hipótese, mas nunca a cria sozinha.
    if (!rule.criterios.some(c => !c.ausencia && positivos.includes(c.descricao))) continue;

    const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const flags = getRedFlags(rule, anamnesis);
    const examesFaltantes = getExamesFaltantes(rule, anamnesis);

    if (flags.some(f => f.urgente)) {
      encaminhamentoUrgente = true;
    }

    flags.forEach(f => {
      if (!allRedFlags.includes(f.descricao)) {
        allRedFlags.push(f.descricao);
      }
    });

    resultados.push({
      id: rule.id,
      cid10: rule.cid10,
      nome: rule.nome,
      probabilidade: gradesFromScore(pct),
      grau_confianca: pct,
      criterios_favoraveis: positivos,
      criterios_desfavoraveis: negativos.slice(0, 4), // limit to 4 most relevant
      exames_sugeridos: rule.exames_confirmatorios,
      exames_faltantes: examesFaltantes,
      diferenciais: rule.diferenciais,
      raciocinio_clinico: rule.raciocinio_base,
      guideline: rule.guideline,
    });
  }

  // Ordenar: urgentes primeiro, depois por grau de confiança
  resultados.sort((a, b) => {
    const aUrgente = allRedFlags.some(rf => BASE_CLINICA.find(r => r.id === a.id)?.red_flags.some(rf2 => rf2.urgente && rf.includes(rf2.descricao.slice(0, 20)))) ? 1 : 0;
    const bUrgente = allRedFlags.some(rf => BASE_CLINICA.find(r => r.id === b.id)?.red_flags.some(rf2 => rf2.urgente && rf.includes(rf2.descricao.slice(0, 20)))) ? 1 : 0;
    if (bUrgente !== aUrgente) return bUrgente - aUrgente;
    return (b.grau_confianca ?? 0) - (a.grau_confianca ?? 0);
  });

  // Síntese clínica baseada nos dados disponíveis
  const hipPrincipal = resultados[0];
  let sintese = 'Análise baseada nos dados clínicos informados.';
  if (resultados.length === 0) {
    sintese = 'Dados clínicos insuficientes para sugestão de hipóteses. Preencha sinais vitais, queixa principal e exames disponíveis para uma análise mais precisa.';
  } else if (hipPrincipal) {
    const n = resultados.length;
    sintese = `${n > 1 ? `Foram identificadas ${n} hipóteses compatíveis` : 'Foi identificada 1 hipótese compatível'} com os dados clínicos informados. ` +
      `Hipótese principal: ${hipPrincipal.nome} (${hipPrincipal.grau_confianca}% dos critérios desta base; não é probabilidade). ` +
      (encaminhamentoUrgente ? 'Existem sinais de alarme que requerem avaliação imediata. ' : '') +
      'O diagnóstico final é de responsabilidade exclusiva do médico.';
  }

  const naoLidos = examesNaoInterpretados(anamnesis);
  if (naoLidos.length) {
    sintese += ` ATENÇÃO: exame(s) não interpretado(s), por formato ou unidade não reconhecidos, e fora desta análise: ${naoLidos.join('; ')}.`;
  }

  return {
    hipoteses: resultados,
    sintese_clinica: sintese,
    red_flags: allRedFlags,
    encaminhamento_urgente: encaminhamentoUrgente,
  };
}

export const CDS_VERSION = '1.0.0';
export const CDS_BASE_CONHECIMENTO = `${BASE_CLINICA.length} condições | Diretrizes SBC, SBD, SBEM, SBPT, GINA, GOLD, IDSA`;

// ─── Cross-engine: Evidence + Conflict + Knowledge Graph ─────

import { EVIDENCE_DB } from './evidence-engine';
import { detectarConflitos } from './guideline-conflict-engine';
import { buscarRelacionamentos } from './medical-knowledge-graph';

export interface CDSContextoEnriquecido {
  diagnostico_id: string;
  hipoteses_cds: DiagnosticSupport;
  conflitos_guideline: ReturnType<typeof detectarConflitos>;
  relacionamentos_grafo: ReturnType<typeof buscarRelacionamentos>;
  estudos_disponiveis: number;
}

export function gerarContextoEnriquecido(
  anamnesis: import('./types').Anamnesis,
  diagnostico_id: string,
): CDSContextoEnriquecido {
  const hipoteses_cds      = analyzeClinical(anamnesis);
  const conflitos_guideline = detectarConflitos(diagnostico_id);
  const relacionamentos_grafo = buscarRelacionamentos(diagnostico_id);

  const diagEv = EVIDENCE_DB.find(d =>
    d.cid10 === diagnostico_id ||
    d.nome.toLowerCase().includes(diagnostico_id.toLowerCase())
  );
  const estudos_disponiveis = diagEv
    ? diagEv.diretrizes.reduce((s, d) => s + d.terapias.reduce((s2, t) => s2 + t.estudos.length, 0), 0)
    : 0;

  return { diagnostico_id, hipoteses_cds, conflitos_guideline, relacionamentos_grafo, estudos_disponiveis };
}
