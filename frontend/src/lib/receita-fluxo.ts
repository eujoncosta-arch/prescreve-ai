/**
 * Regras do fluxo de consulta: contexto do paciente para o motor de segurança, motivos que pesam contra cada
 * opção do plano e o que pode vir preenchido na prescrição. Funções puras; a decisão é sempre do médico.
 */
import { calcCrCl } from './dose-calculator';
import { drugRepository } from './pharma-core';
import { alertasContraceptivo, type ContextoContraceptivo } from './contraceptivos-mec';
import { alertasGraves, diasDaDuracao } from './receita';
import { reconhecerMarca } from './marcas';
import { runSafetyCheck, type SafetyCheckInput, type SafetyCheckResult } from './safety-rules';
import { eligibilityContextFromAnamnesis, isEligible } from './therapeutic-class-expansion';
import type { AlergiasInput } from './safety-allergy';
import type { Anamnesis, TherapeuticPlan, TherapeuticSuggestion } from './types';

const numero = (s: string | undefined) => {
  const n = Number((s ?? '').trim().replace(',', '.'));
  return (s ?? '').trim() !== '' && Number.isFinite(n) ? n : undefined;
};

/** Lista vazia sem resposta explícita significa "não informado", nunca "sem alergias". */
function alergiasDaAnamnese(a: Anamnesis | undefined): AlergiasInput {
  const registros = (a?.alergias ?? []).filter((x) => x.substancia.trim() !== '');
  if (registros.length === 0) return { status: a?.alergias_status === 'sem_alergias_conhecidas' ? 'sem_alergias_conhecidas' : 'nao_informado' };
  return { status: 'informadas', registros: registros.map((x) => ({ substancia: x.substancia, tipo: x.tipo, gravidade: x.gravidade, reacao: x.reacao, origem: 'anamnese' })) };
}

/** Menor valor entre a TFG informada e o clearance calculado (Cockcroft-Gault), quando os dois existem. */
export function funcaoRenalDaAnamnese(a: Anamnesis | undefined): number | undefined {
  if (!a) return undefined;
  const cr = a.funcao_renal?.creatinina;
  const calculado = a.idade !== undefined && a.idade >= 18 && a.sexo && a.peso && cr
    ? calcCrCl({ idade: a.idade, sexo: a.sexo, peso: a.peso, altura: a.altura ? a.altura * 100 : undefined, creatinina: cr })?.crcl
    : undefined;
  const valores = [a.funcao_renal?.tfg, calculado].filter((v): v is number => v !== undefined && Number.isFinite(v));
  return valores.length ? Math.min(...valores) : undefined;
}

export function contextoDeSeguranca(a: Anamnesis | undefined): Omit<SafetyCheckInput, 'moleculas' | 'entidade_ids'> {
  return {
    gestante: a?.gestante ?? (a?.sexo === 'M' ? false : undefined), lactante: a?.lactante ?? (a?.sexo === 'M' ? false : undefined), sexo: a?.sexo, peso_kg: a?.peso,
    idade: a?.idade === undefined ? undefined : { valor: a.idade, unidade: 'anos' },
    alergias: alergiasDaAnamnese(a), crclValue: funcaoRenalDaAnamnese(a), potassiumLevel: numero(a?.laboratorio?.potassio),
  };
}

const emUso = (a: Anamnesis | undefined) => (a?.medicamentos_em_uso ?? []).filter((m) => m.em_uso && m.nome.trim() !== '').map((m) => m.nome.trim());

/** Soma ao resultado do motor os critérios de elegibilidade da OMS para anticoncepcionais. `emUso` diz se o paciente já usa o método. */
export function comContraceptivos(r: SafetyCheckResult | null, itens: { molecula: string; texto?: string; via?: string; forma?: string; emUso?: boolean }[], ctx: Omit<ContextoContraceptivo, 'em_uso'>): SafetyCheckResult | null {
  if (!r) return r;
  const novos = itens.flatMap((i) => alertasContraceptivo([i], { ...ctx, em_uso: i.emUso }));
  return novos.length ? { ...r, alertas: [...r.alertas, ...novos.filter((n, k) => novos.findIndex((x) => x.id === n.id) === k)] } : r;
}

/** Dados da anamnese que mudam a categoria do anticoncepcional. A história familiar vai numa frase só, para não ser lida como doença da paciente. */
function contextoContraceptivo(a: Anamnesis | undefined): Omit<ContextoContraceptivo, 'em_uso'> {
  const familiar = (a?.historia_familiar ?? '').replace(/[.;\n]+/g, ', ').trim();
  const fumo = a?.habitos_vida?.tabagismo;
  return {
    condicoes: a?.comorbidades ?? [], textoLivre: [a?.hpp, a?.hda, familiar && `História familiar: ${familiar}`].filter(Boolean).join('\n'),
    idade: a?.idade, tabagista: fumo === undefined ? undefined : fumo === 'sim', cigarros_dia: fumo === 'sim' ? a?.habitos_vida?.cigarros_dia : undefined,
    pa_sistolica: a?.sinais_vitais?.pa_sistolica, pa_diastolica: a?.sinais_vitais?.pa_diastolica, lactante: a?.lactante,
  };
}

/** O mesmo motor da Prescrição Rápida, incluindo os medicamentos que o paciente já usa. */
export function verificarPrescricao(moleculas: string[], a: Anamnesis | undefined): SafetyCheckResult | null {
  const itens = moleculas.map((m) => m.trim()).filter(Boolean);
  if (itens.length === 0) return null;
  const ja = new Set(itens.map((m) => m.toLowerCase()));
  const jaUsa = emUso(a);
  const usados = new Set(jaUsa.map((m) => m.toLowerCase()));
  const todos = [...itens, ...jaUsa.filter((m) => !ja.has(m.toLowerCase()))];
  return comContraceptivos(runSafetyCheck({ moleculas: todos, ...contextoDeSeguranca(a) }), todos.map((m) => ({ molecula: m, emUso: usados.has(m.toLowerCase()) || undefined })), contextoContraceptivo(a));
}

/**
 * Alertas graves que esta receita acrescenta. O que já existia só entre medicamentos que o paciente usa (e que não estão na receita)
 * continua visível, mas não exige justificativa de quem está prescrevendo outra coisa.
 */
export function gravesDaReceita(moleculas: string[], a: Anamnesis | undefined): { exigem: ReturnType<typeof alertasGraves>; jaEmUso: number } {
  const naReceita = new Set(moleculas.map((m) => m.trim().toLowerCase()));
  const chaveDe = (x: ReturnType<typeof alertasGraves>[number]) => `${x.id}|${x.descricao}`;
  const antes = new Set(alertasGraves(verificarPrescricao(emUso(a).filter((m) => !naReceita.has(m.toLowerCase())), a)).map(chaveDe));
  const todos = alertasGraves(verificarPrescricao(moleculas, a));
  const exigem = todos.filter((x) => !antes.has(chaveDe(x)));
  return { exigem, jaEmUso: todos.length - exigem.length };
}

/** Motivos graves que pesam contra um medicamento neste paciente (alergia, contraindicação, interação com o que já usa). */
export function motivosContra(molecula: string, a: Anamnesis | undefined): string[] {
  // Compara sem o próprio medicamento: o paciente já usar espironolactona escondia o alerta de potássio dela.
  const outros = emUso(a).filter((m) => (reconhecerMarca(m)?.molecula ?? m).toLowerCase() !== molecula.trim().toLowerCase());
  const semEle = new Set(alertasGraves(verificarPrescricao(outros, a)).map((x) => x.id));
  const motivos = alertasGraves(verificarPrescricao([molecula], a)).filter((x) => !semEle.has(x.id)).map((x) => `${x.titulo}. ${x.descricao}`);
  const ctx = eligibilityContextFromAnamnesis(a);
  for (const e of drugRepository.getByActiveIngredient(molecula)) {
    const r = isEligible(e, ctx);
    if (!r.eligible && r.reason && motivos.length === 0) motivos.push(r.reason);
  }
  return motivos;
}

/** Só entram na receita as opções que o médico marcou. */
export function escolhidosDoPlano(plano: TherapeuticPlan | null | undefined) {
  return (plano?.selecionados ?? []).flatMap((s) => {
    const med = plano!.farmacologico.find((m) => m.id === s.id);
    return med ? [{ med, escolha: s }] : [];
  });
}

/** "1–2x/dia", "20 a 40 mg", "ou": o texto oferece opções e o médico ainda precisa escolher uma. */
export function posologiaEmAberto(texto: string): boolean {
  return /\d\s*[–—-]\s*\d|\d\s*(?:mg|mcg|g|ml|ui|x)?\s+a\s+\d|\bou\b|→|conforme bula/i.test((texto ?? '').replace(/\d+\s*[–—-]\s*\d+\s*min(utos)?\b/gi, ''));
}

/**
 * Por que a posologia do plano não pode vir preenchida para este paciente. `null` = pode.
 * As doses do plano são de adulto com função renal e hepática preservadas.
 */
export function motivoParaNaoPreencher(m: TherapeuticSuggestion, a: Anamnesis | undefined): string | null {
  if (a?.idade === undefined) return 'A idade não foi informada e a dose do plano é de adulto. Escreva a dose.';
  if (a.idade < 18) return 'Paciente menor de 18 anos: a dose do plano é de adulto. Escreva a dose pediátrica.';
  const semAjuste = (t: string) => /^sem ajuste/i.test(t.trim());
  const renal = funcaoRenalDaAnamnese(a);
  if (renal !== undefined && renal < 60 && m.dose.ajuste_renal && !semAjuste(m.dose.ajuste_renal)) return `Função renal ${Math.round(renal)} mL/min. Ajuste: ${m.dose.ajuste_renal}. Escreva a dose.`;
  if (a.funcao_hepatica?.child_pugh && m.dose.ajuste_hepatico && !semAjuste(m.dose.ajuste_hepatico)) return `Child-Pugh ${a.funcao_hepatica.child_pugh}. Ajuste: ${m.dose.ajuste_hepatico}. Escreva a dose.`;
  return null;
}

/** Duração aproveitável do plano; texto vago fica em branco para o médico definir. */
export function duracaoDoPlano(texto: string | undefined): { duracao: string; uso_continuo: boolean } {
  const t = (texto ?? '').trim();
  if (/^(uso )?cont[ií]nuo/i.test(t)) return { duracao: 'Uso contínuo', uso_continuo: true };
  const dias = /\d\s*[–—-]\s*\d/.test(t) ? null : diasDaDuracao(t.replace(/\s*\(.*$/, ''));
  return { duracao: dias ? `${dias} dias` : '', uso_continuo: false };
}
