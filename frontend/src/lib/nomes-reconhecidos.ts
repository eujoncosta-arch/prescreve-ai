/**
 * RM-108 — Nomes comerciais que saíram do CATÁLOGO, mas que o sistema ainda
 * precisa RECONHECER quando digitados (alergia, medicamento em uso, interação).
 *
 * Retirar uma marca do catálogo significa "não a oferecemos para prescrever"
 * (sem registro localizado, descontinuada ou importada). Não significa que o
 * paciente nunca a tomou: sem este vocabulário, "alergia a Dalacin T" deixaria
 * de ser ligada à clindamicina.
 *
 * NÃO é fonte de marca, apresentação ou dose e nada daqui é oferecido na tela.
 * O nome entra como sinônimo NÃO validado, e a verificação de segurança informa
 * que a identidade não está confirmada.
 *
 * Ficaram de fora, de propósito, nomes que o cadastro antigo ligava à molécula
 * errada ou ambígua: Lacday (lactase, não macrogol), cloreto de cálcio (não é
 * gluconato), Micronor (noretisterona), Resonium A (sal de sódio, não de
 * cálcio), Airsupra (tem salbutamol, não formoterol).
 */
export const NOMES_RECONHECIDOS: Readonly<Record<string, readonly string[]>> = {
  pramipexol: ['mirapex'],
  litio: ['litiocar'],
  metoprolol: ['seloken zok'],
  memantina: ['akatinol'],
  glimepirida: ['azulix'],
  umeclidinio: ['incruse'],
  diltiazem: ['cardizem cd'],
  verapamil: ['isoptin'],
  nitroglicerina: ['nitradisc'],
  orlistate: ['alli'],
  clindamicina: ['dalacin t'],
  indacaterol: ['onbrez'],
  beclometasona: ['qvar'],
  budesonida_formoterol_glicopirronio: ['trixeo'],
  teofilina: ['euphyllin'],
  carbocisteina: ['lisomucil'],
  quetiapina: ['seroquel xr'],
  galantamina: ['reminyl lp'],
  'micofenolato-mofetil': ['myfortic'],
  'hidroxido-aluminio': ['maalox'],
  'cafeina-citrato': ['cafcit'],
  'levonorgestrel-emergencia': ['postinor', 'norlevo'],
  paclitaxel: ['abraxane'],
  doxorrubicina: ['doxil', 'caelyx'],
  rituximabe: ['riabni', 'ruxience'],
  bevacizumabe: ['zirabev', 'mvasi'],
  filgrastim: ['granulokine'],
  'epinefrina-uti': ['epipen'],
  vasopressina: ['pitressin'],
  'ketamina-uti': ['ketalar'],
  succinilcolina: ['quelicin'],
  naloxona: ['narcan'],
  'morfina-paliativa': ['dimorf', 'mst continus', 'sevredol'],
  'buprenorfina-transdermico': ['transtec', 'butrans'],
  hidromorfona: ['dilaudid'],
}

/** Sinônimos do cadastro + nomes só reconhecidos, sem repetição. */
export function sinonimosParaReconhecimento(id: string, sinonimos: readonly string[] | undefined): string[] {
  return [...new Set([...(sinonimos ?? []), ...(NOMES_RECONHECIDOS[id] ?? [])])]
}
