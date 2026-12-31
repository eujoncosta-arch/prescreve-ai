// ─── Types ────────────────────────────────────────────────────────────────────

export type Populacao = 'neonato' | 'lactente' | 'pediatrico' | 'adolescente' | 'adulto' | 'geriatrico';
export type Unidade = 'mg/kg' | 'mcg/kg' | 'g/kg' | 'mg/m²' | 'mg/kg/dia' | 'mcg/kg/min' | 'UI/kg' | 'mg' | 'mL' | 'gotas' | 'UI' | 'mcg' | 'g';
export type Via = 'oral' | 'iv' | 'im' | 'sc' | 'inalatorio' | 'topico' | 'retal';
export type TipoForma = 'comprimido' | 'capsula' | 'suspensao' | 'solucao_oral' | 'gotas_oral' | 'injetavel' | 'inalatorio' | 'supositorio' | 'sache';

export interface FormulacaoMedicamento {
  id: string;
  descricao: string;
  tipo: TipoForma;
  via: Via;
  concentracao_mg: number;   // mg por unidade de referência
  volume_ref_mL?: number;    // mL da unidade de referência (ex: 5mL num sachê/colher)
  gotas_por_mL?: number;     // OBRIGATÓRIO para tipo 'gotas_oral' — fator do conta-gotas desta apresentação específica (varia por produto/fabricante; nunca assumir 20 como padrão)
  unidade_dispensa: string;  // "comprimido", "mL", "gotas", "dose"
  /** RM-108: `false` = não pode ser partido (ex.: liberação prolongada). Cápsula e sachê nunca são fracionados. */
  divisivel?: boolean;
  /** RM-108: peso mínimo (kg) para usar esta apresentação em menores de 18 anos. */
  peso_min_pediatrico_kg?: number;
}

export interface RegraDoagem {
  populacoes: Populacao[];
  dose: number;              // valor numérico
  unidade: Unidade;
  frequencia_horas: number;  // 6 → 6/6h  | 8 → 8/8h | 12 → 12/12h | 24 → 1x/dia
  dose_maxima_por_dose_mg?: number;
  dose_maxima_por_dia_mg?: number;
  /** RM-110: teto diário menor quando a TFG informada fica abaixo de `abaixo_de` (ex.: metformina com TFGe 30–44). */
  teto_tfg?: { abaixo_de: number; dose_maxima_por_dia_mg: number; fonte: string };
  /** Piso por tomada, independente do peso (ex.: salbutamol nebulizado 0,15 mg/kg, mín 2,5 mg). Só se aplica à dose por tomada. */
  dose_minima_por_dose_mg?: number;
  via: Via;
  indicacao?: string;
  observacao?: string;
  ajuste_renal?: boolean;
  ajuste_hepatico?: boolean;
  /**
   * RM-100: quando a posologia depende da APRESENTAÇÃO (ex.: amoxicilina-
   * clavulanato — 875/125 mg de 12/12h, 500/125 mg de 8/8h), a regra só vale
   * para as formulações listadas. Sem este campo a regra vale para todas.
   */
  formulacao_ids?: string[];
  contraindicado_em?: Populacao[];
  /**
   * RM-41/RM-48: `contraindicado_em` só opera na granularidade de bucket
   * populacional (ex.: todo o bucket 'lactente', 28–364 dias) — insuficiente
   * quando a contraindicação real é um corte em dias/meses que cai DENTRO de
   * um bucket (ex.: "contraindicado < 3 meses" = 90 dias, mas 'lactente' vai
   * até 364 dias). Quando presente, contraindica qualquer idade
   * ESTRITAMENTE MENOR que este valor, independentemente do bucket.
   */
  contraindicado_ate_dias?: number;
  /** RM-108: idade máxima EXCLUSIVA (dias) da regra, quando a faixa da fonte termina dentro de um bucket. */
  idade_max_dias?: number;
  /** RM-108: faixa de peso da regra (kg, inclusiva). Fora dela a regra não é usada. */
  peso_min_kg?: number;
  peso_max_kg?: number;
  /** RM-108: TFG/ClCr (mL/min) abaixo da qual a regra é contraindicada. */
  tfg_minima?: number;
}

export interface MedicamentoDosagem {
  id: string;
  nome_generico: string;
  classe: string;
  cids?: string[];
  formulacoes: FormulacaoMedicamento[];
  regras: RegraDoagem[];
  diretriz?: string;
  evidencia?: string;
  observacao_geral?: string;
  alerta_especial?: string;
}

// ─── Population detection ────────────────────────────────────────────────────

export function detectarPopulacao(idade_dias: number): Populacao {
  if (idade_dias < 28)   return 'neonato';
  if (idade_dias < 365)  return 'lactente';
  if (idade_dias < 4380) return 'pediatrico';   // < 12 anos
  if (idade_dias < 6570) return 'adolescente';  // 12–17 anos
  if (idade_dias < 23725) return 'adulto';      // 18–64 anos
  return 'geriatrico';
}

export function idadeDias(anos: number, meses: number, dias: number): number {
  return anos * 365 + meses * 30 + dias;
}

export function labelPopulacao(p: Populacao): string {
  const M: Record<Populacao, string> = {
    neonato:     'Neonatologia (< 28 dias)',
    lactente:    'Lactente (28 dias – 11 meses)',
    pediatrico:  'Pediatria (1–11 anos)',
    adolescente: 'Adolescente (12–17 anos)',
    adulto:      'Adulto (18–64 anos)',
    geriatrico:  'Geriatria (≥ 65 anos)',
  };
  return M[p];
}

export function corPopulacao(p: Populacao): string {
  const M: Record<Populacao, string> = {
    neonato:     'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
    lactente:    'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    pediatrico:  'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    adolescente: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300',
    adulto:      'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    geriatrico:  'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  };
  return M[p];
}

// ─── BSA (Mosteller) ─────────────────────────────────────────────────────────

export function calcularBSA(peso_kg: number, altura_cm: number): number {
  return Math.sqrt((peso_kg * altura_cm) / 3600);
}

// ─── Dose calculation ─────────────────────────────────────────────────────────

export interface ResultadoDosagem {
  ok: boolean;
  erro?: string;
  aviso?: string;
  populacao: Populacao;
  regra: RegraDoagem;
  formulacao: FormulacaoMedicamento;
  // raw
  dose_por_dose_mg: number;
  dose_total_dia_mg: number;
  frequencia_horas: number;
  doses_por_dia: number;
  // formatted for display
  volume_por_dose_mL?: number;
  gotas_por_dose?: number;
  comprimidos_por_dose?: number;
  /** RM-108: dose em mg calculada, mas não obtível com esta apresentação. Nenhuma quantidade é devolvida. */
  apresentacao_incompativel?: string;
  unidade_resultado: string;
  // validation
  dose_maxima_por_dose_mg?: number;
  dose_maxima_por_dia_mg?: number;
  excede_dose_maxima_dose: boolean;
  excede_dose_maxima_dia: boolean;
  // formula
  formula_texto: string;
  bsa?: number;
}

/** Texto de idade a partir de dias, para mensagens de bloqueio. */
function textoIdade(dias: number): string {
  if (dias >= 730 || (dias >= 365 && dias % 365 === 0)) return `${numeroPt(Math.floor((dias / 365) * 10) / 10, 1)} ano(s)`;
  if (dias >= 91) return `${numeroPt(Math.floor((dias / 365) * 120) / 10, 1)} meses`;
  return `${numeroPt(Math.floor(dias), 0)} dias`;
}

/**
 * RM-108: limites de PLAUSIBILIDADE DE DIGITAÇÃO (não são critério clínico nem curva de crescimento). São
 * folgados de propósito: só barram valor que indica troca de unidade ou de campo (ex.: 500 kg com 1 ano).
 */
const PESO_PLAUSIVEL_KG: ReadonlyArray<{ ate_dias: number; min: number; max: number }> = [
  { ate_dias: 28, min: 0.3, max: 8 },
  { ate_dias: 365, min: 1, max: 20 },
  { ate_dias: 6 * 365, min: 4, max: 60 },
  { ate_dias: 12 * 365, min: 9, max: 150 },
  { ate_dias: 18 * 365, min: 15, max: 300 },
  { ate_dias: Infinity, min: 20, max: 400 },
];

/** Devolve o motivo do bloqueio, ou null quando idade e peso são utilizáveis no cálculo. */
export function validarEntradaDosagem(peso_kg: number, idade_dias: number): string | null {
  if (!Number.isFinite(idade_dias) || idade_dias < 0) return 'Idade inválida: informe um valor maior ou igual a zero.';
  if (idade_dias > 120 * 365) return 'Idade acima de 120 anos: confira o valor e a unidade.';
  if (!Number.isFinite(peso_kg) || peso_kg <= 0) return 'Peso inválido: informe um valor em kg maior que zero.';
  const faixa = PESO_PLAUSIVEL_KG.find(f => idade_dias < f.ate_dias)!;
  if (peso_kg < faixa.min || peso_kg > faixa.max) {
    return `Peso de ${numeroPt(peso_kg, 2)} kg implausível para a idade informada (${textoIdade(idade_dias)}). Confira peso, idade e unidades.`;
  }
  return null;
}

export interface OpcoesDosagem {
  /** TFG ou ClCr em mL/min. `undefined` = não informada (nunca tratada como normal). */
  tfg_ml_min?: number;
}

export function calcularDosagem(
  peso_kg: number,
  altura_cm: number | undefined,
  idade_dias: number,
  medicamento: MedicamentoDosagem,
  formulacao_id: string,
  opcoes: OpcoesDosagem = {},
): ResultadoDosagem | null {
  const populacao = detectarPopulacao(idade_dias);
  const formulacao = medicamento.formulacoes.find(f => f.id === formulacao_id);
  if (!formulacao) return null;

  const bloquear = (erro: string, regraRef: RegraDoagem = medicamento.regras[0]): ResultadoDosagem => ({
    ok: false, erro, populacao, regra: regraRef, formulacao,
    dose_por_dose_mg: 0, dose_total_dia_mg: 0, frequencia_horas: 0, doses_por_dia: 0,
    excede_dose_maxima_dose: false, excede_dose_maxima_dia: false,
    unidade_resultado: '', formula_texto: '',
  });

  const entradaInvalida = validarEntradaDosagem(peso_kg, idade_dias);
  if (entradaInvalida) return bloquear(entradaInvalida);

  if (formulacao.peso_min_pediatrico_kg !== undefined && idade_dias < 6570 && peso_kg < formulacao.peso_min_pediatrico_kg) {
    return bloquear(`${formulacao.descricao}: esta apresentação só é usada em menores de 18 anos com ${numeroPt(formulacao.peso_min_pediatrico_kg, 1)} kg ou mais. Escolha outra forma farmacêutica.`);
  }

  // RM-108: regra de outra VIA nunca é aproveitada. Antes, `aplicaveis[0]` calculava volume intravenoso
  // com a regra oral (dipirona em lactente, fenitoína em qualquer idade).
  const daApresentacao = medicamento.regras.filter(r =>
    r.via === formulacao.via && (!r.formulacao_ids || r.formulacao_ids.includes(formulacao_id)));
  if (daApresentacao.length === 0) {
    const viaTexto: Record<Via, string> = { oral: 'oral', iv: 'intravenosa', im: 'intramuscular', sc: 'subcutânea', inalatorio: 'inalatória', topico: 'tópica', retal: 'retal' };
    return bloquear(`Não há posologia cadastrada para esta apresentação (via ${viaTexto[formulacao.via]}). O cálculo não usa a regra de outra via ou apresentação: consulte a bula.`);
  }

  // find most specific rule for this population. RM-100: regras presas a uma
  // apresentação (`formulacao_ids`) só entram para ela, e têm prioridade sobre
  // as genéricas — antes, escolher 500/125 mg aplicava a regra de 875 mg 12/12h.
  const aplicaveis = daApresentacao.filter(r => r.populacoes.includes(populacao));
  // RM-108: idade e peso da própria regra são condição de uso, não texto. Se nenhuma regra do bucket
  // cobre o paciente, a primeira segue adiante só para que o bloqueio informe o motivo.
  const cobre = (r: RegraDoagem) =>
    (r.contraindicado_ate_dias === undefined || idade_dias >= r.contraindicado_ate_dias) &&
    (r.idade_max_dias === undefined || idade_dias < r.idade_max_dias) &&
    (r.peso_min_kg === undefined || peso_kg >= r.peso_min_kg) &&
    (r.peso_max_kg === undefined || peso_kg <= r.peso_max_kg);
  const cobertas = aplicaveis.filter(cobre);
  const regra = cobertas.find(r => r.formulacao_ids) ?? cobertas[0] ?? aplicaveis[0];

  if (!regra) {
    return {
      ok: false,
      erro: `Não há posologia definida para ${labelPopulacao(populacao)} nesta apresentação.`,
      populacao,
      regra: medicamento.regras[0],
      formulacao,
      dose_por_dose_mg: 0,
      dose_total_dia_mg: 0,
      frequencia_horas: 0,
      doses_por_dia: 0,
      excede_dose_maxima_dose: false,
      excede_dose_maxima_dia: false,
      unidade_resultado: '',
      formula_texto: '',
    };
  }

  // Correção UNIT-AUDIT-03 (auditoria RM-36 — médio): `gotas_por_mL` tinha um
  // fallback `?? 20` — qualquer formulação `gotas_oral` SEM o fator
  // explicitamente informado nos dados assumia silenciosamente 20 gotas/mL
  // (macrogotas padrão), que não é universal (conta-gotas calibrados variam
  // por produto/fabricante). Bloqueado: sem `gotas_por_mL` explícito, a
  // conversão para gotas não é calculada — nunca inventado um fator.
  if (formulacao.tipo === 'gotas_oral' && !formulacao.gotas_por_mL) {
    return {
      ok: false,
      erro: `Formulação em gotas sem fator gotas/mL cadastrado — conversão bloqueada (nunca assumido 20 gotas/mL por padrão). Usar uma formulação com o fator explícito ou informar a dose em mL.`,
      populacao, regra, formulacao,
      dose_por_dose_mg: 0, dose_total_dia_mg: 0,
      frequencia_horas: 0, doses_por_dia: 0,
      excede_dose_maxima_dose: false, excede_dose_maxima_dia: false,
      unidade_resultado: '', formula_texto: '',
    };
  }

  if (regra.contraindicado_em?.includes(populacao)) {
    return {
      ok: false,
      erro: `Este medicamento é CONTRAINDICADO em ${labelPopulacao(populacao)}.`,
      populacao, regra, formulacao,
      dose_por_dose_mg: 0, dose_total_dia_mg: 0,
      frequencia_horas: 0, doses_por_dia: 0,
      excede_dose_maxima_dose: false, excede_dose_maxima_dia: false,
      unidade_resultado: '', formula_texto: '',
    };
  }

  // RM-41/RM-48: corte fino em dias — cobre contraindicações que caem DENTRO
  // de um bucket populacional (ex.: "< 3 meses" dentro de 'lactente').
  if (regra.contraindicado_ate_dias !== undefined && idade_dias < regra.contraindicado_ate_dias) {
    return {
      ok: false,
      erro: `CONTRAINDICADO em idade < ${textoIdade(regra.contraindicado_ate_dias)}, ou sem regra segura para essa idade (paciente tem ${textoIdade(idade_dias)}). Nenhuma dose foi calculada.`,
      populacao, regra, formulacao,
      dose_por_dose_mg: 0, dose_total_dia_mg: 0,
      frequencia_horas: 0, doses_por_dia: 0,
      excede_dose_maxima_dose: false, excede_dose_maxima_dia: false,
      unidade_resultado: '', formula_texto: '',
    };
  }

  if (regra.idade_max_dias !== undefined && idade_dias >= regra.idade_max_dias) {
    return bloquear(`A regra desta apresentação vale só até ${textoIdade(regra.idade_max_dias)} (exclusive); paciente tem ${textoIdade(idade_dias)}. Nenhuma dose foi calculada.`, regra);
  }
  if (regra.peso_min_kg !== undefined && peso_kg < regra.peso_min_kg) {
    return bloquear(`CONTRAINDICADO ou sem regra segura para peso < ${numeroPt(regra.peso_min_kg, 1)} kg nesta apresentação. Nenhuma dose foi calculada.`, regra);
  }
  if (regra.peso_max_kg !== undefined && peso_kg > regra.peso_max_kg) {
    return bloquear(`Não há regra cadastrada para peso > ${numeroPt(regra.peso_max_kg, 1)} kg nesta apresentação. Nenhuma dose foi calculada.`, regra);
  }

  // RM-108 (fiscalização): dose FIXA compartilhada com o adulto não vai para adolescente com menos de 40 kg (mesma trava de `calcFullDose`).
  // Ex. medido: paracetamol 750 mg 6/6h em 32 kg = 94 mg/kg/dia, acima do limite de 75 da bula.
  if (populacao === 'adolescente' && peso_kg < 40 && regra.peso_min_kg === undefined && regra.populacoes.includes('adulto') && (regra.unidade === 'mg' || regra.unidade === 'mcg')) {
    return bloquear(`Adolescente com ${numeroPt(peso_kg, 1)} kg: a dose fixa de adulto não é aplicada abaixo de 40 kg. Calcule por peso pela bula ou referência pediátrica.`, regra);
  }

  // RM-108: função renal. Não informada nunca é tratada como normal; TFG < 30 em regra que exige ajuste
  // sem parâmetro numérico bloqueia, em vez de mostrar a dose cheia.
  const tfg = opcoes.tfg_ml_min;
  const avisos: string[] = [];
  if (tfg !== undefined && (!Number.isFinite(tfg) || tfg < 0 || tfg > 250)) return bloquear('TFG/ClCr inválida: informe um valor entre 0 e 250 mL/min.', regra);
  if (tfg === undefined) {
    if (regra.ajuste_renal || regra.tfg_minima !== undefined) avisos.push('TFG não informada: esta dose NÃO foi ajustada à função renal.');
  } else if (regra.tfg_minima !== undefined && tfg < regra.tfg_minima) {
    return bloquear(`CONTRAINDICADO com TFG < ${regra.tfg_minima} mL/min (informada: ${numeroPt(tfg, 1)} mL/min). ${regra.observacao ?? ''}`.trim(), regra);
  } else if (regra.ajuste_renal && tfg < 30) {
    return bloquear(`TFG ${numeroPt(tfg, 1)} mL/min: exige ajuste renal que esta calculadora não faz. ${regra.observacao ?? 'Consulte a bula.'}`, regra);
  } else if (regra.ajuste_renal && tfg < 60) {
    avisos.push(`TFG ${numeroPt(tfg, 1)} mL/min: esta dose NÃO foi ajustada à função renal; confira a bula.`);
  } else if (tfg < 60) {
    avisos.push('Não há dado de ajuste renal cadastrado nesta regra; confira a bula.');
  }
  const teto_renal = tfg !== undefined && regra.teto_tfg && tfg < regra.teto_tfg.abaixo_de ? regra.teto_tfg : undefined;
  if (teto_renal) avisos.push(`Com TFG < ${teto_renal.abaixo_de} mL/min, o máximo é ${teto_renal.dose_maxima_por_dia_mg} mg/dia (${teto_renal.fonte}).`);
  const maximo_dia_mg = teto_renal
    ? Math.min(teto_renal.dose_maxima_por_dia_mg, regra.dose_maxima_por_dia_mg ?? Infinity)
    : regra.dose_maxima_por_dia_mg;

  const doses_por_dia = 24 / regra.frequencia_horas;
  let formula_texto = '';
  let bsa: number | undefined;

  // RM-103: semântica de `regra.unidade`. Todas as unidades são POR TOMADA,
  // exceto `mg/kg/dia`, que é o total do DIA (a frequência o divide em
  // tomadas). Era o contrário para `mg` e `mg/kg`: o valor por tomada dos
  // dados (ex.: dipirona 500 mg 6/6h, paracetamol 15 mg/kg 6/6h) era dividido
  // de novo por `doses_por_dia`, subdosando 2-4x.
  let dose_base_mg = 0;
  const base_por_dia = regra.unidade === 'mg/kg/dia';

  switch (regra.unidade) {
    case 'mg/kg':
    case 'mg/kg/dia':
      dose_base_mg = regra.dose * peso_kg;
      formula_texto = `${regra.dose} ${regra.unidade} × ${peso_kg} kg = ${dose_base_mg.toFixed(1)} mg${base_por_dia ? '/dia' : ' por tomada'}`;
      break;
    case 'mcg/kg':
      dose_base_mg = (regra.dose * peso_kg) / 1000;
      formula_texto = `${regra.dose} mcg/kg × ${peso_kg} kg ÷ 1000 = ${dose_base_mg.toFixed(3)} mg por tomada`;
      break;
    case 'g/kg':
      dose_base_mg = regra.dose * peso_kg * 1000;
      formula_texto = `${regra.dose} g/kg × ${peso_kg} kg × 1000 = ${dose_base_mg.toFixed(1)} mg por tomada`;
      break;
    case 'mg/m²':
      if (!altura_cm) {
        return {
          ok: false, erro: 'Altura é necessária para calcular mg/m².',
          populacao, regra, formulacao,
          dose_por_dose_mg: 0, dose_total_dia_mg: 0,
          frequencia_horas: 0, doses_por_dia: 0,
          excede_dose_maxima_dose: false, excede_dose_maxima_dia: false,
          unidade_resultado: '', formula_texto: '',
        };
      }
      bsa = calcularBSA(peso_kg, altura_cm);
      dose_base_mg = regra.dose * bsa;
      formula_texto = `BSA: √(${peso_kg}×${altura_cm}/3600) = ${bsa.toFixed(2)} m² → ${regra.dose} mg/m² × ${bsa.toFixed(2)} = ${dose_base_mg.toFixed(1)} mg por tomada`;
      break;
    case 'UI/kg':
      dose_base_mg = regra.dose * peso_kg;
      formula_texto = `${regra.dose} UI/kg × ${peso_kg} kg = ${dose_base_mg.toFixed(0)} UI por tomada`;
      break;
    case 'mg':
    case 'UI':
    case 'mcg':
    case 'g':
      dose_base_mg = regra.unidade === 'g'
        ? regra.dose * 1000
        : regra.unidade === 'mcg'
        ? regra.dose / 1000
        : regra.dose;
      formula_texto = `Dose fixa: ${regra.dose} ${regra.unidade} por tomada`;
      break;
    case 'mL':
      dose_base_mg = regra.dose * (formulacao.concentracao_mg / (formulacao.volume_ref_mL ?? 1));
      formula_texto = `${regra.dose} mL × ${formulacao.concentracao_mg} mg/${formulacao.volume_ref_mL ?? 1} mL = ${dose_base_mg.toFixed(1)} mg por tomada`;
      break;
    default:
      dose_base_mg = regra.dose;
      formula_texto = `Dose: ${regra.dose} ${regra.unidade} por tomada`;
  }

  let dose_total_dia_mg = base_por_dia ? dose_base_mg : dose_base_mg * doses_por_dia;
  const dose_por_dose_mg_bruta = dose_total_dia_mg / doses_por_dia;
  if (!base_por_dia && doses_por_dia !== 1) {
    formula_texto += ` × ${doses_por_dia} tomadas = ${dose_total_dia_mg.toFixed(1)} mg/dia`;
  }

  // Correção UNIT-AUDIT-02 (auditoria RM-36 — alto): `excede_dose_maxima_dia`/
  // `_dose` eram calculadas DEPOIS do clamp, comparando o valor JÁ LIMITADO
  // contra o mesmo limite (nunca `true`). `app/dosagem/page.tsx` usa esses
  // booleanos de teto atingido. Comparam-se os valores BRUTOS.
  const dose_total_dia_mg_bruta = dose_total_dia_mg;
  const excede_dose_maxima_dia = !!(maximo_dia_mg && dose_total_dia_mg_bruta > maximo_dia_mg * 1.01);
  const excede_dose_maxima_dose = !!(regra.dose_maxima_por_dose_mg && dose_por_dose_mg_bruta > regra.dose_maxima_por_dose_mg * 1.01);

  // apply max constraints
  if (maximo_dia_mg && dose_total_dia_mg > maximo_dia_mg) {
    dose_total_dia_mg = maximo_dia_mg;
    formula_texto += ` → limitado a ${maximo_dia_mg} mg/dia (dose máxima)`;
  }

  let dose_por_dose_mg = dose_total_dia_mg / doses_por_dia;

  if (regra.dose_minima_por_dose_mg && dose_por_dose_mg < regra.dose_minima_por_dose_mg) {
    dose_por_dose_mg = regra.dose_minima_por_dose_mg;
    dose_total_dia_mg = dose_por_dose_mg * doses_por_dia;
    formula_texto += ` → elevada à dose mínima por tomada de ${regra.dose_minima_por_dose_mg} mg (independente do peso)`;
  }

  if (regra.dose_maxima_por_dose_mg && dose_por_dose_mg > regra.dose_maxima_por_dose_mg) {
    dose_por_dose_mg = regra.dose_maxima_por_dose_mg;
    dose_total_dia_mg = dose_por_dose_mg * doses_por_dia;
    formula_texto += ` → dose por tomada limitada a ${regra.dose_maxima_por_dose_mg} mg (${dose_total_dia_mg.toFixed(1)} mg/dia)`;
  }

  // volume calculations
  let volume_por_dose_mL: number | undefined;
  let gotas_por_dose: number | undefined;
  let comprimidos_por_dose: number | undefined;
  let apresentacao_incompativel: string | undefined;
  let unidade_resultado = 'mg';

  if (formulacao.tipo === 'comprimido' || formulacao.tipo === 'capsula' || formulacao.tipo === 'sache') {
    const nome = formulacao.tipo === 'capsula' ? 'cápsula' : formulacao.tipo === 'sache' ? 'sachê' : 'comprimido';
    unidade_resultado = `${nome}(s)`;
    const quantidade = dose_por_dose_mg / formulacao.concentracao_mg;
    const multiploDe = (passo: number) => quantidade > 0 && Math.abs(quantidade / passo - Math.round(quantidade / passo)) < 1e-6;
    // RM-108: sem arredondar a fração. Forma indivisível bloqueia; comprimido comum aceita só inteiro ou metade.
    if (formulacao.tipo !== 'comprimido' || formulacao.divisivel === false) {
      if (!multiploDe(1)) {
        return bloquear(`A dose calculada (${formatarDose(dose_por_dose_mg)}) exigiria ${numeroPt(quantidade, 2)} ${nome} de ${formatarDose(formulacao.concentracao_mg)}, que não pode ser partido(a). Escolha outra apresentação.`, regra);
      }
      comprimidos_por_dose = Math.round(quantidade);
    } else if (multiploDe(0.5)) {
      comprimidos_por_dose = Math.round(quantidade * 2) / 2;
    } else {
      apresentacao_incompativel = `A dose calculada (${formatarDose(dose_por_dose_mg)}) corresponderia a ${numeroPt(quantidade, 2)} ${nome} de ${formatarDose(formulacao.concentracao_mg)}, fração que não se obtém com segurança. Escolha outra apresentação ou redefina a dose.`;
    }
  } else if (formulacao.tipo === 'suspensao' || formulacao.tipo === 'solucao_oral' || formulacao.tipo === 'injetavel') {
    const conc_por_mL = formulacao.concentracao_mg / (formulacao.volume_ref_mL ?? 1);
    volume_por_dose_mL = dose_por_dose_mg / conc_por_mL;
    unidade_resultado = 'mL';
  } else if (formulacao.tipo === 'gotas_oral' && formulacao.gotas_por_mL) {
    // `gotas_por_mL` explícito e validado aqui (a ausência já bloqueou a
    // função inteira com early return acima). Nunca mais um fallback ?? 20.
    const gotas_por_mL = formulacao.gotas_por_mL;
    const conc_por_gota = formulacao.concentracao_mg / (gotas_por_mL * (formulacao.volume_ref_mL ?? 1));
    const gotas_float = dose_por_dose_mg / conc_por_gota;
    // RM-108: arredonda para BAIXO (nunca acima da dose calculada) e o volume exibido corresponde às gotas exibidas.
    gotas_por_dose = Math.floor(gotas_float + 1e-6);
    if (gotas_por_dose < 1) return bloquear('A dose calculada é menor que 1 gota desta apresentação. Escolha outra forma farmacêutica.', regra);
    volume_por_dose_mL = gotas_por_dose / gotas_por_mL;
    unidade_resultado = 'gotas';
  } else if (formulacao.tipo === 'inalatorio') {
    if (formulacao.unidade_dispensa === 'dose') {
      comprimidos_por_dose = dose_por_dose_mg / formulacao.concentracao_mg;
      unidade_resultado = 'dose(s)';
    }
  }

  return {
    ok: true,
    aviso: avisos.length ? avisos.join(' ') : undefined,
    apresentacao_incompativel,
    populacao, regra, formulacao, bsa,
    dose_por_dose_mg,
    dose_total_dia_mg,
    frequencia_horas: regra.frequencia_horas,
    doses_por_dia,
    volume_por_dose_mL,
    gotas_por_dose,
    comprimidos_por_dose,
    unidade_resultado,
    dose_maxima_por_dose_mg: regra.dose_maxima_por_dose_mg,
    dose_maxima_por_dia_mg: maximo_dia_mg,
    excede_dose_maxima_dose,
    excede_dose_maxima_dia,
    formula_texto,
  };
}

// ─── Frequency label ──────────────────────────────────────────────────────────

export function labelFrequencia(horas: number): string {
  const M: Record<number, string> = {
    4:  '4/4 horas (6x/dia)',
    6:  '6/6 horas (4x/dia)',
    8:  '8/8 horas (3x/dia)',
    12: '12/12 horas (2x/dia)',
    24: '1x ao dia',
    48: '1x a cada 48 horas',
  };
  return M[horas] ?? `a cada ${horas} horas`;
}

// ─── Drug database ────────────────────────────────────────────────────────────

const TETO_METFORMINA = { abaixo_de: 45, dose_maxima_por_dia_mg: 1000, fonte: 'SBD 2026 e PCDT DM2 2026' };

export const MEDICAMENTOS_DOSAGEM: MedicamentoDosagem[] = [
  // ── ANTIBIÓTICOS ─────────────────────────────────────────────────────────
  {
    id: 'amoxicilina',
    nome_generico: 'Amoxicilina',
    classe: 'Antibiótico — Penicilina',
    cids: ['J00', 'J01', 'J02', 'J03', 'J06', 'J18', 'L01', 'N30'],
    formulacoes: [
      { id: 'amox-susp-250', descricao: 'Suspensão 250 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 250, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'amox-susp-500', descricao: 'Suspensão 500 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 500, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'amox-cap-500',  descricao: 'Cápsula 500 mg',        tipo: 'capsula',   via: 'oral', concentracao_mg: 500, unidade_dispensa: 'cápsula' },
      { id: 'amox-cap-875',  descricao: 'Cápsula 875 mg',        tipo: 'capsula',   via: 'oral', concentracao_mg: 875, unidade_dispensa: 'cápsula' },
    ],
    regras: [
      // RM-108: rótulo FDA (DailyMed 8bac30bb-1dbc-41de-ad50-0a1883f96198): até 12 semanas (≤ 3 meses), no máximo 30 mg/kg/dia de 12/12h.
      { populacoes: ['neonato', 'lactente'], idade_max_dias: 92, dose: 30, unidade: 'mg/kg/dia', frequencia_horas: 12, via: 'oral', ajuste_renal: true, indicacao: 'Neonato e lactente até 3 meses', observacao: '30 mg/kg/dia é o TETO nesta idade (função renal imatura), de 12/12h (rótulo FDA). Sem posologia para esta idade com função renal alterada.' },
      { populacoes: ['lactente', 'pediatrico'], contraindicado_ate_dias: 92, dose: 50, unidade: 'mg/kg/dia', frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 3000, ajuste_renal: true, indicacao: 'Infecções leves a moderadas', observacao: 'Dose máxima 3 g/dia. Otite: 80–90 mg/kg/dia. ClCr 10–30 mL/min: 15 mg/kg 2x/dia (máx 500 mg 2x/dia); < 10: 15 mg/kg 1x/dia (máx 500 mg) (bula Eurofarma, crianças < 40 kg).' },
      { populacoes: ['adolescente', 'adulto'],             dose: 500, unidade: 'mg',       frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 3000, ajuste_renal: true, indicacao: 'Infecções leves a moderadas', observacao: 'ClCr 10–30 mL/min: no máximo 500 mg 2x/dia; < 10 mL/min: no máximo 500 mg 1x/dia (bula Eurofarma).' },
      { populacoes: ['geriatrico'],                        dose: 500, unidade: 'mg',       frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 2000, observacao: 'ClCr 10–30 mL/min: no máximo 500 mg 2x/dia; < 10 mL/min: no máximo 500 mg 1x/dia (bula Eurofarma).', ajuste_renal: true },
    ],
    diretriz: 'IDSA 2022 — Diretrizes de antibioticoterapia ambulatorial',
    evidencia: 'Nível I-A para infecções do trato respiratório superior e ITU não complicada',
    observacao_geral: 'Otite média aguda: 80–90 mg/kg/dia 12/12h. Sinusite bacteriana: 45 mg/kg/dia. Ajustar em insuficiência renal (TFGe < 30).',
  },
  {
    id: 'amoxicilina-clavulanato',
    nome_generico: 'Amoxicilina + Clavulanato',
    classe: 'Antibiótico — Penicilina + Inibidor de β-lactamase',
    cids: ['J01', 'J06', 'J18', 'L01', 'K65'],
    formulacoes: [
      { id: 'amoxiclav-susp-400', descricao: 'Suspensão 400 mg/5 mL (amoxicilina)', tipo: 'suspensao', via: 'oral', concentracao_mg: 400, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'amoxiclav-comp-875', descricao: 'Comprimido 875/125 mg',               tipo: 'comprimido', via: 'oral', concentracao_mg: 875, unidade_dispensa: 'comprimido' },
      { id: 'amoxiclav-comp-500', descricao: 'Comprimido 500/125 mg',               tipo: 'comprimido', via: 'oral', concentracao_mg: 500, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      // Bula Eurofarma (pó p/ susp. 400 mg + 57 mg/5 mL, uso a partir de 2 meses): dose baixa 25/3,6 a
      // 45/6,4 mg/kg/dia; dose alta (infecções graves) 45/6,4 a 70/10 mg/kg/dia — sempre em 2 doses.
      { populacoes: ['lactente', 'pediatrico'], formulacao_ids: ['amoxiclav-susp-400'], dose: 45, unidade: 'mg/kg/dia', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 2000, contraindicado_ate_dias: 60, indicacao: 'Infecções por germes beta-lactamase+', observacao: 'Dose baixa 25–45 mg/kg/dia; dose alta (otite média, sinusite, ITU, broncopneumonia) 45–70 mg/kg/dia, em 2 doses (bula Eurofarma). Acima de 70 mg/kg/dia (ex.: 90 mg/kg/dia da AAP) exige a formulação ES 14:1, não a 400/57 mg/5 mL. Sem posologia em < 2 meses.' },
      // RM-100: a posologia depende da apresentação do comprimido (875/125 mg de 12/12h; 500/125 mg de 8/8h).
      // Unidade 'mg' = POR TOMADA (RM-103).
      { populacoes: ['adolescente', 'adulto', 'geriatrico'], formulacao_ids: ['amoxiclav-comp-875'], dose: 875, unidade: 'mg', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 1750, ajuste_renal: true, tfg_minima: 30, observacao: '875/125 mg de 12/12h. TFG < 30 mL/min: não usar o comprimido de 875 mg (bula Eurofarma e rótulo FDA).' },
      { populacoes: ['adolescente', 'adulto', 'geriatrico'], formulacao_ids: ['amoxiclav-comp-500'], dose: 500, unidade: 'mg', frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 1500, ajuste_renal: true, observacao: '500/125 mg de 8/8h. TFG 10–30 mL/min: 500 mg de 12/12h; TFG < 10 mL/min: 500 mg de 24/24h (rótulo FDA; a bula Eurofarma da suspensão considera TFG < 30 "não recomendável").' },
    ],
    diretriz: 'IDSA / SBI 2022',
    observacao_geral: 'Dose baseada no componente amoxicilina. Evitar em pacientes com hepatotoxicidade prévia à amoxicilina-clavulanato.',
    alerta_especial: 'Risco aumentado de hepatotoxicidade colestática. Monitorar função hepática em uso > 14 dias.',
  },
  {
    id: 'azitromicina',
    nome_generico: 'Azitromicina',
    classe: 'Antibiótico — Macrolídeo',
    cids: ['J01', 'J06', 'J18', 'A70'],
    formulacoes: [
      { id: 'azitro-susp-200', descricao: 'Suspensão 200 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 200, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'azitro-comp-500', descricao: 'Comprimido 500 mg',      tipo: 'comprimido', via: 'oral', concentracao_mg: 500, unidade_dispensa: 'comprimido', peso_min_pediatrico_kg: 45 }, // bula Eurofarma: comprimido só em crianças com mais de 45 kg
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 10, unidade: 'mg/kg',  frequencia_horas: 24, via: 'oral', dose_maxima_por_dose_mg: 500, dose_maxima_por_dia_mg: 500, indicacao: '5 dias (dose única diária)' },
      { populacoes: ['adolescente', 'adulto'],  dose: 500, unidade: 'mg',    frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 500 },
      { populacoes: ['geriatrico'],             dose: 500, unidade: 'mg',    frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 500, observacao: 'Risco aumentado de QTc prolongado. Solicitar ECG.' },
    ],
    diretriz: 'IDSA CAP Guidelines 2019',
    observacao_geral: 'Duração padrão: 3–5 dias. Prolongamento QTc: evitar em cardiopatas ou associação com outros fármacos que prolongam QT.',
    alerta_especial: 'Monitorar intervalo QTc — risco de arritmia. Evitar em pacientes com QTc > 450 ms.',
  },
  {
    id: 'cefalexina',
    nome_generico: 'Cefalexina',
    classe: 'Antibiótico — Cefalosporina 1ª geração',
    cids: ['L01', 'L02', 'L08', 'J01', 'N30'],
    formulacoes: [
      { id: 'cef-susp-250', descricao: 'Suspensão 250 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 250, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'cef-cap-500',  descricao: 'Cápsula 500 mg',        tipo: 'capsula',   via: 'oral', concentracao_mg: 500, unidade_dispensa: 'cápsula' },
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 25, unidade: 'mg/kg/dia', frequencia_horas: 6,  via: 'oral', dose_maxima_por_dia_mg: 4000 },
      { populacoes: ['adolescente', 'adulto'],  dose: 500, unidade: 'mg',       frequencia_horas: 6,  via: 'oral', dose_maxima_por_dia_mg: 4000 },
      { populacoes: ['geriatrico'],             dose: 500, unidade: 'mg',       frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 2000, ajuste_renal: true },
    ],
    diretriz: 'IDSA SSTI Guidelines 2014',
    observacao_geral: 'Infecções de pele e tecidos moles por Staphylococcus/Streptococcus. Ajustar dose em insuficiência renal (TFGe < 30).',
  },
  {
    id: 'sulfametoxazol-trimetoprim',
    nome_generico: 'Sulfametoxazol + Trimetoprima (SMX-TMP)',
    classe: 'Antibiótico — Sulfonamida',
    cids: ['N30', 'N39.0', 'J18'],
    formulacoes: [
      { id: 'smxtmp-susp', descricao: 'Suspensão 200/40 mg/5 mL (SMX/TMP)', tipo: 'suspensao', via: 'oral', concentracao_mg: 40, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'smxtmp-comp', descricao: 'Comprimido 400/80 mg',                tipo: 'comprimido', via: 'oral', concentracao_mg: 80, unidade_dispensa: 'comprimido' },
      { id: 'smxtmp-comp-forte', descricao: 'Comprimido Forte 800/160 mg',   tipo: 'comprimido', via: 'oral', concentracao_mg: 160, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 8, unidade: 'mg/kg/dia', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 320, indicacao: 'Dose baseada em TMP. ITU/Infecções respiratórias', observacao: 'Evitar < 2 meses', contraindicado_em: ['neonato'], contraindicado_ate_dias: 60 },
      { populacoes: ['adolescente', 'adulto'],  dose: 160, unidade: 'mg',      frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 320, indicacao: 'ITU não complicada: 3–7 dias' },
      { populacoes: ['geriatrico'],             dose: 160, unidade: 'mg',      frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 320, ajuste_renal: true, observacao: 'Risco de hiperpotassemia. Monitorar K+ e função renal.' },
    ],
    diretriz: 'IDSA UTI Guidelines 2010; SBU 2021',
    observacao_geral: 'Dose expressa em componente TMP. Contraindicado em < 2 meses (kernicterus). Evitar na gestação (1º e 3º trimestre).',
    alerta_especial: 'Contraindicado em < 2 meses de vida. Risco de hiperpotassemia em associação com BRA/IECA ou em idosos com DRC.',
  },

  // ── ANALGÉSICOS / ANTIPIRÉTICOS ───────────────────────────────────────────
  {
    id: 'paracetamol',
    nome_generico: 'Paracetamol (Acetaminofeno)',
    classe: 'Analgésico / Antipirético',
    cids: ['R50', 'R51', 'M79.3'],
    formulacoes: [
      // RM-108: bulas brasileiras de 200 mg/mL trazem 14–16 gotas/mL (13,3 mg/gota); 75 gotas = 1000 mg na bula Aché/Biosintética. O antigo 20 gotas/mL dava ~33% a mais.
      { id: 'parac-gotas', descricao: 'Gotas 200 mg/mL (15 gotas/mL; confira o frasco)', tipo: 'gotas_oral', via: 'oral', concentracao_mg: 200, volume_ref_mL: 1, gotas_por_mL: 15, unidade_dispensa: 'gotas' },
      { id: 'parac-susp',  descricao: 'Suspensão 160 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 160, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'parac-comp-500',  descricao: 'Comprimido 500 mg',    tipo: 'comprimido', via: 'oral', concentracao_mg: 500, unidade_dispensa: 'comprimido' },
      { id: 'parac-comp-750',  descricao: 'Comprimido 750 mg',    tipo: 'comprimido', via: 'oral', concentracao_mg: 750, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['neonato'],                            dose: 10, unidade: 'mg/kg', frequencia_horas: 6,  via: 'oral', observacao: 'Máx 40 mg/kg/dia em neonatos (10 mg/kg 6/6h já é o teto; sem teto absoluto em mg — a unidade do campo é mg/dia, não mg/kg/dia)' },
      { populacoes: ['lactente', 'pediatrico'], formulacao_ids: ['parac-gotas'], dose: 15, unidade: 'mg/kg', frequencia_horas: 6, via: 'oral', dose_maxima_por_dose_mg: 35 * 200 / 15, dose_maxima_por_dia_mg: 4000, observacao: 'Bula das gotas (< 12 anos): 10–15 mg/kg/dose, máximo 35 gotas por dose. Gotas por mL variam por fabricante (14–16 na maioria): confira o frasco.' },
      { populacoes: ['lactente', 'pediatrico'],             dose: 15, unidade: 'mg/kg', frequencia_horas: 6,  via: 'oral', dose_maxima_por_dose_mg: 1000, dose_maxima_por_dia_mg: 4000, observacao: 'Máx 60 mg/kg/dia ou 4g/dia' },
      { populacoes: ['adolescente', 'adulto'],              dose: 750, unidade: 'mg',   frequencia_horas: 6,  via: 'oral', dose_maxima_por_dose_mg: 1000, dose_maxima_por_dia_mg: 4000 },
      { populacoes: ['geriatrico'],                         dose: 500, unidade: 'mg',   frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 2000, observacao: 'Reduzir dose máxima em hepatopatas e idosos frágeis' },
    ],
    diretriz: 'WHO Pain Ladder; Guia Farmacológico SBP 2023',
    evidencia: 'Segurança consolidada em todas as faixas etárias quando respeitada a dose máxima',
    observacao_geral: 'Dose máxima adulto: 4g/dia (3g/dia em hepatopatas ou etilistas). Intervalo mínimo de 4 horas entre doses.',
    alerta_especial: 'Hepatotoxicidade em superdosagem (> 150 mg/kg ou > 7,5g). Antídoto: N-acetilcisteína.',
  },
  {
    id: 'ibuprofeno',
    nome_generico: 'Ibuprofeno',
    classe: 'Anti-inflamatório não esteroidal (AINE)',
    cids: ['R50', 'R51', 'M79.3', 'M05', 'M06'],
    formulacoes: [
      { id: 'ibu-susp-100', descricao: 'Suspensão 100 mg/5 mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 100, volume_ref_mL: 5, unidade_dispensa: 'mL' },
      { id: 'ibu-comp-300', descricao: 'Comprimido 300 mg',      tipo: 'comprimido', via: 'oral', concentracao_mg: 300, unidade_dispensa: 'comprimido' },
      { id: 'ibu-comp-600', descricao: 'Comprimido 600 mg',      tipo: 'comprimido', via: 'oral', concentracao_mg: 600, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['pediatrico'], dose: 10, unidade: 'mg/kg', frequencia_horas: 8,  via: 'oral', dose_maxima_por_dose_mg: 400, dose_maxima_por_dia_mg: 2400, indicacao: '≥ 1 ano. Febre e dor. Lactentes 6–11 meses: uso possível mas requer avaliação médica individualizada — calculadora não disponível.' },
      { populacoes: ['adolescente', 'adulto'],  dose: 400, unidade: 'mg',   frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 2400, indicacao: 'Anti-inflamatório: 600–800mg 8/8h' },
      { populacoes: ['geriatrico'],             dose: 200, unidade: 'mg',   frequencia_horas: 8,  via: 'oral', dose_maxima_por_dia_mg: 1200, observacao: 'Risco aumentado de eventos GI e renais. Usar com protetor gástrico.', ajuste_renal: true },
    ],
    diretriz: 'SBP Guia Terapêutico 2023; Micromedex',
    observacao_geral: 'Contraindicado em < 6 meses. Usar com omeprazol em adultos/idosos. Evitar em DRC, IC e uso de anticoagulantes.',
    alerta_especial: 'Contraindicado < 6 meses. Risco cardiovascular aumentado em uso prolongado. Evitar na gestação (3º trimestre).',
  },
  {
    id: 'dipirona',
    nome_generico: 'Dipirona Sódica (Metamizol)',
    classe: 'Analgésico / Antipirético',
    cids: ['R50', 'R51', 'R10'],
    formulacoes: [
      { id: 'dip-gotas', descricao: 'Gotas 500 mg/mL', tipo: 'gotas_oral', via: 'oral', concentracao_mg: 500, volume_ref_mL: 1, gotas_por_mL: 20, unidade_dispensa: 'gotas' },
      { id: 'dip-comp-500', descricao: 'Comprimido 500 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 500, unidade_dispensa: 'comprimido' },
      { id: 'dip-comp-1g',  descricao: 'Comprimido 1 g',    tipo: 'comprimido', via: 'oral', concentracao_mg: 1000, unidade_dispensa: 'comprimido' },
      { id: 'dip-inj-500',  descricao: 'Solução injetável 500 mg/mL', tipo: 'injetavel', via: 'iv', concentracao_mg: 500, volume_ref_mL: 1, unidade_dispensa: 'mL' },
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 15, unidade: 'mg/kg', frequencia_horas: 6, via: 'oral', dose_maxima_por_dose_mg: 1000, dose_maxima_por_dia_mg: 4000, contraindicado_em: ['neonato'], contraindicado_ate_dias: 90, peso_min_kg: 5, observacao: '> 3 meses (90 dias). Contraindicado < 3 meses ou < 5 kg. 1 gota = 25 mg (500mg/mL, 20 gotas/mL)' },
      { populacoes: ['adolescente', 'adulto'],  dose: 500, unidade: 'mg',   frequencia_horas: 6, via: 'oral', dose_maxima_por_dose_mg: 1000, dose_maxima_por_dia_mg: 4000 },
      { populacoes: ['geriatrico'],             dose: 500, unidade: 'mg',   frequencia_horas: 8, via: 'oral', dose_maxima_por_dia_mg: 2000 },
      { populacoes: ['adolescente', 'adulto'],  dose: 1000, unidade: 'mg',  frequencia_horas: 8, via: 'iv', dose_maxima_por_dose_mg: 2500, dose_maxima_por_dia_mg: 5000, indicacao: 'Dor intensa hospitalar / IV lento (> 15 min)' },
    ],
    observacao_geral: 'Administrar IV lentamente (> 15 min) para evitar hipotensão. Injetável em crianças de 3 a 11 meses ou < 9 kg: NÃO usar IV, somente IM (bula Hipolabor); sem regra pediátrica injetável nesta calculadora. Contraindicado < 3 meses ou < 5 kg. Agranulocitose (raro, ~1:1 milhão).',
    alerta_especial: 'Agranulocitose (rara). Interromper imediatamente se febre + neutropenia. IV rápido causa hipotensão grave.',
  },

  // ── ANTIPIRÉTICOS / DOR NEUROPÁTICA ──────────────────────────────────────
  {
    id: 'prednisona',
    nome_generico: 'Prednisona',
    classe: 'Corticosteroide',
    cids: ['J45', 'M05', 'M06', 'K50', 'K51'],
    formulacoes: [
      { id: 'pred-comp-5',  descricao: 'Comprimido 5 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 5,  unidade_dispensa: 'comprimido' },
      { id: 'pred-comp-20', descricao: 'Comprimido 20 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 20, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 1, unidade: 'mg/kg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 40, indicacao: 'Crise asmática, síndrome nefrótica, doenças autoimunes' },
      { populacoes: ['adolescente', 'adulto'],  dose: 0.5, unidade: 'mg/kg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 60, indicacao: 'Anti-inflamatório / imunossupressor' },
      { populacoes: ['geriatrico'],             dose: 0.25, unidade: 'mg/kg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 40, observacao: 'Risco de hiperglicemia, osteoporose e infecção. Suplementar Ca²⁺ + vitamina D.' },
    ],
    diretriz: 'GINA 2023 (crise asmática); ACR 2022 (artrite reumatoide)',
    observacao_geral: 'Dose de 1 mg/kg/dia para crise asmática pediátrica (máx 40 mg, 3–5 dias). Nunca suspender abruptamente em uso > 7 dias.',
    alerta_especial: 'Nunca suspender abruptamente. Suplementar cálcio e vitamina D em uso prolongado. Rastrear glicemia e PA.',
  },

  // ── RESPIRATÓRIO ─────────────────────────────────────────────────────────
  {
    id: 'salbutamol',
    nome_generico: 'Salbutamol (Albuterol)',
    classe: 'Broncodilatador — Beta-2 agonista de curta ação (SABA)',
    cids: ['J45', 'J44'],
    formulacoes: [
      { id: 'salb-aerossol', descricao: 'Aerossol inalatório 100 mcg/dose', tipo: 'inalatorio', via: 'inalatorio', concentracao_mg: 0.1, unidade_dispensa: 'dose' },
      { id: 'salb-susp-neb', descricao: 'Solução nebulização 5 mg/mL', tipo: 'solucao_oral', via: 'inalatorio', concentracao_mg: 5, volume_ref_mL: 1, unidade_dispensa: 'mL' },
    ],
    regras: [
      { populacoes: ['lactente', 'pediatrico'], dose: 0.15, unidade: 'mg/kg', frequencia_horas: 6, via: 'inalatorio', formulacao_ids: ['salb-susp-neb'], dose_minima_por_dose_mg: 2.5, dose_maxima_por_dose_mg: 5, indicacao: 'Crise asmática / broncoespasmo', observacao: 'Diluir em 3 mL SF para nebulização. Dose mínima 2,5 mg e máxima 5 mg por tomada, independente do peso (protocolo Shared Health Manitoba: 0,15 mg/kg, mín 2,5 mg, máx 5 mg; ensaio pediátrico australiano usou 2,5 mg < 25 kg e 5 mg > 25 kg). Eficácia incerta em < 18 meses (SmPC).' },
      { populacoes: ['adolescente', 'adulto'],  dose: 2.5, unidade: 'mg',     frequencia_horas: 6, via: 'inalatorio', formulacao_ids: ['salb-susp-neb'], dose_maxima_por_dia_mg: 20, indicacao: 'Resgate em crise (nebulização)' },
      { populacoes: ['geriatrico'],             dose: 2.5, unidade: 'mg',     frequencia_horas: 8, via: 'inalatorio', formulacao_ids: ['salb-susp-neb'], dose_maxima_por_dia_mg: 12, observacao: 'Risco de taquicardia e hipopotassemia' },
      // Aerossol dosimetrado 100 mcg/jato (RM-103): bula Ventolin Evohaler (emc) — 1 jato (100 mcg) a 2 jatos (200 mcg) sob demanda, máx 8 jatos/24 h (0,8 mg/dia); crianças 4–11 anos: 1 jato.
      { populacoes: ['pediatrico'],             dose: 0.1, unidade: 'mg',     frequencia_horas: 6, via: 'inalatorio', contraindicado_ate_dias: 4 * 365, formulacao_ids: ['salb-aerossol'], dose_maxima_por_dia_mg: 0.8, indicacao: 'Resgate (aerossol, com espaçador)', observacao: 'Bula: crianças de 4 a 11 anos; 1 jato (100 mcg) sob demanda, máx 8 jatos/24 h. Não há regra de aerossol para < 4 anos. Na crise aguda em PS, ver alerta do fármaco (mais jatos sob supervisão).' },
      { populacoes: ['adolescente', 'adulto', 'geriatrico'], dose: 0.2, unidade: 'mg', frequencia_horas: 6, via: 'inalatorio', formulacao_ids: ['salb-aerossol'], dose_maxima_por_dia_mg: 0.8, indicacao: 'Resgate (aerossol)', observacao: '1 jato (100 mcg), aumentável a 2 jatos (200 mcg) se necessário; máx 8 jatos/24 h em uso sob demanda. Na crise aguda em PS, ver alerta do fármaco (mais jatos sob supervisão).' },
    ],
    observacao_geral: 'Aerossol: 1–2 jatos por dose com espaçador (máx 8 jatos/24 h na bula do aerossol dosimetrado, uso sob demanda). Nebulização: diluir em SF 0,9% até 3 mL. Monitorar FC e K+ em altas doses.',
    alerta_especial: 'Crise aguda de asma em pronto-socorro: o teto de 8 jatos/24 h é da bula para uso sob demanda e NÃO limita o tratamento supervisionado da exacerbação. Protocolos usam doses repetidas a cada 20 min na 1ª hora (GINA; Australian Asthma Handbook): ex. 6 jatos (100 mcg) com espaçador em crianças de 1–5 anos no PS; faixas de 4–8 jatos (crianças maiores) e 2–10 jatos (adultos) a cada 20 min, até 3 doses, e depois a cada 1–4 h. Somente sob supervisão médica, com reavaliação de resposta, FC e K+; nunca como autoadministração domiciliar.',
  },
  {
    id: 'montelucaste',
    nome_generico: 'Montelucaste Sódico',
    classe: 'Antileucotrieno — Antagonista do receptor CysLT1',
    cids: ['J45', 'J30'],
    formulacoes: [
      { id: 'mont-sache-4', descricao: 'Sachê 4 mg (PIEMONTE® Sachê)', tipo: 'sache', via: 'oral', concentracao_mg: 4, unidade_dispensa: 'sachê' },
      { id: 'mont-comp-10', descricao: 'Comprimido 10 mg (PIEMONTE®)', tipo: 'comprimido', via: 'oral', concentracao_mg: 10, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      // RM-108: faixas da bula PIEMONTE Sachê. A faixa de 6 a 14 anos (mastigável 5 mg) fica bloqueada: não há essa apresentação cadastrada aqui.
      { populacoes: ['lactente', 'pediatrico'], formulacao_ids: ['mont-sache-4'], contraindicado_ate_dias: 182.5, idade_max_dias: 6 * 365, dose: 4,  unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 4, indicacao: '6 meses a 5 anos — 1 sachê de 4 mg', observacao: 'Usar o sachê inteiro. De 6 meses a 2 anos a bula indica só para asma. De 6 a 14 anos a dose é 5 mg (comprimido mastigável, não cadastrado aqui).' },
      { populacoes: ['adolescente', 'adulto', 'geriatrico'], formulacao_ids: ['mont-comp-10'], contraindicado_ate_dias: 15 * 365, dose: 10, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 10, indicacao: '≥ 15 anos — comprimido 10mg' },
    ],
    diretriz: 'GINA 2023 (adjuvante ICS); ARIA 2021 (rinite alérgica)',
    observacao_geral: 'Administrar à noite. Não usar como monoterapia em asma moderada-grave. FDA Black Box Warning (2020): avaliar neuropsiquiátrico.',
    alerta_especial: 'FDA Black Box Warning 2020: risco de alterações neuropsiquiátricas (sonhos vívidos, depressão, pensamentos suicidas). Avaliar benefício-risco.',
    marcas_eurofarma: ['PIEMONTE® (10mg adulto)', 'PIEMONTE® Sachê (4mg pediátrico)'],
  } as MedicamentoDosagem,

  // ── CARDIOVASCULAR ────────────────────────────────────────────────────────
  {
    id: 'atenolol',
    nome_generico: 'Atenolol',
    classe: 'Anti-hipertensivo — Betabloqueador cardioseletivo',
    cids: ['I10', 'I25'],
    formulacoes: [
      { id: 'aten-comp-25',  descricao: 'Comprimido 25 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 25,  unidade_dispensa: 'comprimido' },
      { id: 'aten-comp-50',  descricao: 'Comprimido 50 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 50,  unidade_dispensa: 'comprimido' },
      { id: 'aten-comp-100', descricao: 'Comprimido 100 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 100, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['adolescente', 'adulto'],  dose: 50,  unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 100, indicacao: 'HAS, angina, pós-IAM' },
      { populacoes: ['geriatrico'],             dose: 25,  unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 50,  observacao: 'Iniciar com 25 mg. Risco de bradicardia e broncoespasmo.', ajuste_renal: true },
    ],
    observacao_geral: 'Nunca suspender abruptamente (rebote cardíaco). Contraindicado em asma grave, BAV 2º/3º grau sem MP, IC descompensada.',
  },
  {
    id: 'losartana',
    nome_generico: 'Losartana Potássica',
    classe: 'Anti-hipertensivo — BRA (Bloqueador do Receptor de Angiotensina II)',
    cids: ['I10', 'N18'],
    formulacoes: [
      { id: 'los-comp-25',  descricao: 'Comprimido 25 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 25,  unidade_dispensa: 'comprimido' },
      { id: 'los-comp-50',  descricao: 'Comprimido 50 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 50,  unidade_dispensa: 'comprimido' },
      { id: 'los-comp-100', descricao: 'Comprimido 100 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 100, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['pediatrico'],             dose: 0.7, unidade: 'mg/kg', frequencia_horas: 24, via: 'oral', contraindicado_ate_dias: 6 * 365, tfg_minima: 30, dose_maxima_por_dia_mg: 50, indicacao: '≥ 6 anos, hipertensão', observacao: 'Rótulo FDA: 0,7 mg/kg 1x/dia (até 50 mg) a partir de 6 anos; não recomendado < 6 anos nem com TFG < 30. A bula brasileira (Eurofarma) declara que segurança e eficácia em crianças não foram estabelecidas: uso fora de bula no Brasil.' },
      { populacoes: ['adolescente', 'adulto'],  dose: 50,  unidade: 'mg',   frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 100 },
      { populacoes: ['geriatrico'],             dose: 25,  unidade: 'mg',   frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 100, ajuste_renal: true, observacao: 'Monitorar K+ e creatinina nas primeiras semanas.' },
    ],
    diretriz: 'Diretriz Brasileira de Hipertensão 2025; ESH 2023',
    observacao_geral: 'Contraindicado na gravidez. Monitorar K+ e creatinina 2–4 semanas após início.',
  },

  // ── ENDOCRINOLOGIA ────────────────────────────────────────────────────────
  {
    id: 'metformina',
    nome_generico: 'Metformina',
    classe: 'Antidiabético — Biguanida',
    cids: ['E11'],
    formulacoes: [
      { id: 'met-comp-500',  descricao: 'Comprimido 500 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 500,  unidade_dispensa: 'comprimido' },
      { id: 'met-comp-850',  descricao: 'Comprimido 850 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 850,  unidade_dispensa: 'comprimido' },
      { id: 'met-comp-1000', descricao: 'Comprimido 1000 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 1000, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      // RM-108: rótulo FDA (DailyMed 8cd5555c-f6b2-28d8-e053-2a95a90a5f1e): ≥ 10 anos, 500 mg 2x/dia, máx 2000 mg/dia; contraindicada com TFG < 30.
      { populacoes: ['pediatrico', 'adolescente'], contraindicado_ate_dias: 10 * 365, tfg_minima: 30, dose: 500, unidade: 'mg', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 2000, teto_tfg: TETO_METFORMINA, indicacao: '10 a 17 anos com DM2 — dose inicial, máx 2000 mg/dia' },
      { populacoes: ['adulto'],                 tfg_minima: 30, ajuste_renal: true, dose: 500, unidade: 'mg', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 2550, teto_tfg: TETO_METFORMINA, indicacao: 'Iniciar 500 mg 12/12h; titular a cada 1–2 semanas até 2550 mg/dia' },
      { populacoes: ['geriatrico'],             dose: 500, unidade: 'mg', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 2000, teto_tfg: TETO_METFORMINA, ajuste_renal: true, tfg_minima: 30, observacao: 'Suspender se TFGe < 30. No máximo 1000 mg/dia se TFGe 30–44. Risco de acidose lática.' },
    ],
    diretriz: 'SBD 2026; PCDT DM2 2026 (ADA 2027 ao lado)',
    observacao_geral: 'Tomar com refeições para reduzir efeitos GI. TFGe 30–44: no máximo 1000 mg/dia (SBD e PCDT 2026); FDA e ADA não recomendam iniciar nessa faixa. TFGe 45–59: a bula do Glifage é mais restritiva e já limita a 1000 mg/dia, só sem outro risco de acidose láctica; o cálculo segue a SBD. Contraindicado TFGe < 30.',
    alerta_especial: 'Contraindicado em TFGe < 30 mL/min. Exame com contraste iodado: suspender (PCDT DM2 2026) e só reiniciar após reavaliar a TFGe 48 h depois, com função renal estável. FDA e ADA pedem a suspensão só se TFGe 30–60, hepatopatia, alcoolismo, insuficiência cardíaca ou contraste intra-arterial.',
  },

  // ── GASTRO ────────────────────────────────────────────────────────────────
  {
    id: 'omeprazol',
    nome_generico: 'Omeprazol',
    classe: 'Inibidor da Bomba de Prótons (IBP)',
    cids: ['K21', 'K25', 'K27', 'K92.0'],
    formulacoes: [
      { id: 'ome-caps-20', descricao: 'Cápsula 20 mg', tipo: 'capsula', via: 'oral', concentracao_mg: 20, unidade_dispensa: 'cápsula' },
      { id: 'ome-caps-40', descricao: 'Cápsula 40 mg', tipo: 'capsula', via: 'oral', concentracao_mg: 40, unidade_dispensa: 'cápsula' },
    ],
    regras: [
      // RM-108: bula Losec MUPS — esofagite de refluxo grave a partir de 1 ano: 10–20 kg, 10 mg/dia; > 20 kg, 20 mg/dia. Não recomendado < 1 ano.
      { populacoes: ['pediatrico'], peso_min_kg: 10, peso_max_kg: 20, dose: 10, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 10, indicacao: 'Esofagite de refluxo grave, ≥ 1 ano, 10–20 kg' },
      { populacoes: ['pediatrico'], peso_min_kg: 20, dose: 20, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 20, indicacao: 'Esofagite de refluxo grave, ≥ 1 ano, > 20 kg' },
      { populacoes: ['adolescente', 'adulto'],  dose: 20, unidade: 'mg',   frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 40, indicacao: 'Profilaxia GI com AINE/AAS; DRGE' },
      { populacoes: ['geriatrico'],             dose: 20, unidade: 'mg',   frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 40, observacao: 'Risco de hipomagnesemia, fraturas e infecção por C. difficile em uso > 1 ano.' },
    ],
    observacao_geral: 'Tomar 30–60 min antes do café da manhã. Uso > 1 ano: risco de deficiência de magnésio, vitamina B12 e fraturas. Rever indicação periodicamente.',
  },

  // ── NEUROLOGIA ────────────────────────────────────────────────────────────
  {
    id: 'pramipexol',
    nome_generico: 'Dicloridrato de Pramipexol',
    classe: 'Antiparkinsoniano — Agonista dopaminérgico D2/D3',
    cids: ['G20', 'G25.81'],
    formulacoes: [
      { id: 'prami-comp-ir-0125', descricao: 'Comprimido IR 0,125 mg',  tipo: 'comprimido', via: 'oral', concentracao_mg: 0.125, unidade_dispensa: 'comprimido' },
      { id: 'prami-comp-lp-0375', descricao: 'Comprimido LP 0,375 mg (PISA® LP)', tipo: 'comprimido', via: 'oral', concentracao_mg: 0.375, unidade_dispensa: 'comprimido', divisivel: false },
      { id: 'prami-comp-lp-075',  descricao: 'Comprimido LP 0,75 mg (PISA® LP)',  tipo: 'comprimido', via: 'oral', concentracao_mg: 0.75,  unidade_dispensa: 'comprimido', divisivel: false },
      { id: 'prami-comp-lp-1125', descricao: 'Comprimido LP 1,125 mg (PISA® LP)', tipo: 'comprimido', via: 'oral', concentracao_mg: 1.125, unidade_dispensa: 'comprimido', divisivel: false },
    ],
    regras: [
      // RM-108: posologia 1x/dia é só do comprimido LP (bula PISA). A formulação IR não tem regra própria e por isso é bloqueada.
      { populacoes: ['adulto'], formulacao_ids: ['prami-comp-lp-0375', 'prami-comp-lp-075', 'prami-comp-lp-1125'], dose: 0.375, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 4.5, ajuste_renal: true, indicacao: 'Parkinson inicial (LP). Iniciar 0,375 mg/dia; titular a cada 5–7 dias.', observacao: 'Engolir inteiro. ClCr 30–50 mL/min: iniciar 0,375 mg em dias alternados (bula PISA).' },
      { populacoes: ['geriatrico'], formulacao_ids: ['prami-comp-lp-0375', 'prami-comp-lp-075', 'prami-comp-lp-1125'], dose: 0.375, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 2.25, ajuste_renal: true, observacao: 'Engolir inteiro. ClCr 30–50 mL/min: iniciar 0,375 mg em dias alternados (bula PISA). Titular mais lentamente. Risco de hipotensão ortostática e alucinações aumentado.' },
    ],
    diretriz: 'MDS Evidence-Based Medicine Review 2023; ABN Consenso Parkinson 2022',
    observacao_geral: 'Início: 0,375 mg/dia (LP) → aumentar 0,375 mg a cada 5–7 dias conforme tolerância. Dose terapêutica usual: 1,5–4,5 mg/dia. Reduzir em TFGe < 50.',
    alerta_especial: 'Transtornos do controle de impulso (jogo patológico, hipersexualidade): questionar a cada consulta. Sonolência súbita durante condução de veículos.',
  },
  {
    id: 'fenitoina',
    nome_generico: 'Fenitoína',
    classe: 'Antiepiléptico — Bloqueador de canal de sódio',
    cids: ['G40', 'G41'],
    formulacoes: [
      { id: 'feni-susp', descricao: 'Suspensão 25 mg/mL', tipo: 'suspensao', via: 'oral', concentracao_mg: 25, volume_ref_mL: 1, unidade_dispensa: 'mL' },
      { id: 'feni-comp-100', descricao: 'Comprimido 100 mg', tipo: 'comprimido', via: 'oral', concentracao_mg: 100, unidade_dispensa: 'comprimido' },
      { id: 'feni-inj', descricao: 'Solução injetável 50 mg/mL', tipo: 'injetavel', via: 'iv', concentracao_mg: 50, volume_ref_mL: 1, unidade_dispensa: 'mL' },
    ],
    regras: [
      { populacoes: ['neonato'],                           dose: 5,  unidade: 'mg/kg/dia', frequencia_horas: 12, via: 'oral', indicacao: 'Crises neonatais', observacao: 'Manutenção neonatal 4–8 mg/kg/dia em 2 tomadas (diretrizes neonatais NSW/Escócia/CHEO). Sem teto absoluto em mg: o antigo 20 mg/dia não tem fonte. Monitorar nível sérico alvo 10–20 mcg/mL' },
      { populacoes: ['lactente', 'pediatrico'],            dose: 5,  unidade: 'mg/kg/dia', frequencia_horas: 12, via: 'oral', dose_maxima_por_dia_mg: 300 },
      { populacoes: ['adolescente', 'adulto', 'geriatrico'], dose: 300, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 600, ajuste_hepatico: true },
    ],
    observacao_geral: 'Monitorar nível sérico (alvo 10–20 μg/mL). Múltiplas interações medicamentosas (indução de CYP). Ajustar em hepatopatas. Hiperplasia gengival em uso crônico.',
    alerta_especial: 'Janela terapêutica estreita. Monitorar nível sérico. Interações com vários anticoagulantes, AINEs, antibióticos e antifúngicos.',
  },

  // ── GINECOLOGIA ──────────────────────────────────────────────────────────
  {
    id: 'dienogeste',
    nome_generico: 'Dienogeste',
    classe: 'Progestagênio — Tratamento da endometriose',
    cids: ['N80'],
    formulacoes: [
      { id: 'dien-comp-2', descricao: 'Comprimido 2 mg (PIETRA ED®)', tipo: 'comprimido', via: 'oral', concentracao_mg: 2, unidade_dispensa: 'comprimido' },
    ],
    regras: [
      { populacoes: ['adolescente', 'adulto'], dose: 2, unidade: 'mg', frequencia_horas: 24, via: 'oral', dose_maxima_por_dia_mg: 2, indicacao: 'Endometriose — 1 comprimido (2 mg) 1x/dia continuamente, sem pausa' },
    ],
    diretriz: 'ESHRE Endometriosis Guideline 2022; FEBRASGO 2021',
    observacao_geral: 'Uso contínuo (sem pausa). Sangramento irregular esperado nos primeiros 3 meses. Densitometria óssea após 24 meses de uso.',
    alerta_especial: 'Não usar para contracepção de emergência. Uso contínuo sem intervalo. Monitorar DMO em uso > 24 meses.',
  },
];

// ─── Lookup ───────────────────────────────────────────────────────────────────

export function buscarMedicamento(query: string): MedicamentoDosagem[] {
  const q = query.toLowerCase().trim();
  if (!q) return MEDICAMENTOS_DOSAGEM;
  return MEDICAMENTOS_DOSAGEM.filter(m =>
    m.nome_generico.toLowerCase().includes(q) ||
    m.classe.toLowerCase().includes(q) ||
    m.cids?.some(c => c.toLowerCase().includes(q)) ||
    m.id.includes(q)
  );
}

export function getMedicamentoById(id: string): MedicamentoDosagem | undefined {
  return MEDICAMENTOS_DOSAGEM.find(m => m.id === id);
}

// ─── Display helpers ──────────────────────────────────────────────────────────

/** Número em português (vírgula), sem zeros à direita e sem separador de milhar. */
export function numeroPt(n: number, casas: number): string {
  return String(Number(n.toFixed(casas))).replace('.', ',');
}

/** Sempre em mL (seringa oral não mede microlitros), com até 2 casas. */
export function formatarVolume(mL: number): string {
  return `${numeroPt(mL, mL < 0.1 ? 3 : 2)} mL`;
}

/** Sempre em mg; abaixo de 1 mg acrescenta o equivalente em mcg. */
export function formatarDose(mg: number): string {
  const texto = `${numeroPt(mg, mg < 10 ? 3 : 1)} mg`;
  return mg > 0 && mg < 1 ? `${texto} (${numeroPt(mg * 1000, 1)} mcg)` : texto;
}

/**
 * Returns a structured message when a molecule exists in the pharmacological
 * library (QuickDrug) but has no structured posology rules in MEDICAMENTOS_DOSAGEM.
 * Display this instead of a blank/null dose field to avoid physician confusion.
 */
export function getDoseIndisponivelMsg(moleculaNome: string): {
  titulo: string;
  mensagem: string;
  orientacao: string;
} {
  return {
    titulo: 'Cálculo de dose indisponível',
    mensagem: `${moleculaNome} está cadastrada na biblioteca farmacológica, porém ainda não possui regras posológicas estruturadas no mecanismo de cálculo.`,
    orientacao: 'Consulte a bula, protocolo institucional ou diretriz da especialidade para a posologia adequada.',
  };
}

/**
 * Returns true when a molecule can be dosed via calcularDosagem().
 * Use before calling calcularDosagem to decide whether to show the
 * dose calculator UI or the getDoseIndisponivelMsg() message.
 */
export function isDoseCalculavel(medicamentoId: string): boolean {
  return getMedicamentoById(medicamentoId) !== undefined;
}
