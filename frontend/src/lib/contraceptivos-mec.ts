// ============================================================
// RM-110 — Critérios de elegibilidade para contraceptivos (MEC). Módulo puro: não importa banco nem tela.
// Regra: categoria da OMS (6ª ed., 2025). Quando CDC (2024) ou UKMEC (2025) divergem, a divergência vai no texto do alerta.
// "I2/C3" = categoria 2 para INICIAR e 3 para CONTINUAR. Dado ausente vira "não avaliado", nunca "seguro".
// As palavras-chave e a gravidade dos alertas são regra interna; não vêm das diretrizes.
// ============================================================
import type { QuickSafetyAlert } from './safety-rules';

export const FONTES_MEC = {
  oms: { titulo: 'OMS, Medical eligibility criteria for contraceptive use, 6ª ed.', ano: 2025, url: 'https://www.who.int/publications/i/item/9789240115583' },
  cdc: { titulo: 'CDC, US MEC 2024 (quadro-resumo)', ano: 2024, url: 'https://depts.washington.edu/cfas/wordpress/wp-content/uploads/2025/02/2024-US-MEC.pdf' },
  ukmec: { titulo: 'UKMEC 2025 (CoSRH)', ano: 2025, url: 'https://www.cosrh.org/Common/Uploaded%20files/documents/UKMEC_2025.pdf' },
} as const;

export type MetodoContraceptivo = 'combinado' | 'injetavel_mensal' | 'pilula_progestagenio' | 'injetavel_trimestral' | 'implante' | 'diu_cobre' | 'diu_lng';
export interface ItemContraceptivo { texto?: string; molecula: string; via?: string; forma?: string }

export const ROTULO_METODO: Record<MetodoContraceptivo, string> = {
  combinado: 'Contraceptivo combinado (pílula, adesivo ou anel)', injetavel_mensal: 'Injetável mensal combinado', pilula_progestagenio: 'Pílula de progestagênio',
  injetavel_trimestral: 'Injetável trimestral (medroxiprogesterona)', implante: 'Implante de progestagênio', diu_cobre: 'DIU de cobre', diu_lng: 'DIU de levonorgestrel',
};

const norm = (s: string | undefined): string => (s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ \t]+/g, ' ');

/** Identifica o método. `null` = não é contraceptivo regular desta matriz (contracepção de emergência, terapia hormonal, dienogeste isolado, dado insuficiente). */
export function metodoContraceptivo(item: ItemContraceptivo): MetodoContraceptivo | null {
  const t = norm([item.molecula, item.texto, item.via, item.forma].filter(Boolean).join(' '));
  if (/\b(diu|siu)\b|intrauterin|endoceptivo|\bmirena\b/.test(t)) return /cobre/.test(t) ? 'diu_cobre' : /levonorgestrel|\blng\b|mirena/.test(t) ? 'diu_lng' : null;
  if (/algestona/.test(t)) return 'injetavel_mensal';
  const injetavel = /\b(im|sc)\b|injet|intramuscular|subcutane|ampola|seringa/.test(t);
  if (/(cipionato|valerato) de estradiol|estradiol,? (cipionato|valerato)/.test(t) && (/medroxiprogesterona/.test(t) || (/noretisterona/.test(t) && (injetavel || /enantato/.test(t))))) return 'injetavel_mensal';
  if (/etinilestradiol|\bethinyl|norelgestromina|\bnordette\b|\bciclo 21\b|\bmercilon\b|\bmarvelon\b|\bprimera\b/.test(t)) return 'combinado';
  if ((/nomegestrol/.test(t) && /estradiol/.test(t)) || (/estetrol/.test(t) && /drospirenona/.test(t)) || (/dienogeste/.test(t) && /valerato/.test(t))) return 'combinado';
  if (/estradiol|estriol|estrogenio/.test(t)) return null; // terapia hormonal
  if (/medroxiprogesterona|\bdepo-?provera\b/.test(t)) return injetavel || /depo-?provera|trimestral|\b150 ?mg/.test(t) ? 'injetavel_trimestral' : null;
  if (/etonogestrel|implanon/.test(t) || (/implante/.test(t) && /levonorgestrel/.test(t))) return 'implante';
  if (/desogestrel|\bcerazette\b|\bcerelle\b/.test(t)) return 'pilula_progestagenio';
  if (/drospirenona/.test(t)) return 'pilula_progestagenio';
  if (/noretisterona/.test(t) && /\b0[.,]35 ?mg|\b350 ?mcg/.test(t)) return 'pilula_progestagenio';
  if (/levonorgestrel/.test(t) && /\b0[.,]03 ?mg|\b30 ?mcg/.test(t)) return 'pilula_progestagenio';
  return null; // inclui levonorgestrel 1,5 mg (emergência): a matriz não se aplica
}

// ── Matriz ──────────────────────────────────────────────────
const COLUNAS: MetodoContraceptivo[] = ['combinado', 'injetavel_mensal', 'pilula_progestagenio', 'injetavel_trimestral', 'implante', 'diu_cobre', 'diu_lng'];
type Linha = { rotulo: string; cat: (string | null)[]; divergencia?: string };
const l = (rotulo: string, cat: (string | null)[], divergencia?: string): Linha => ({ rotulo, cat, divergencia });
const N = null;

export const MATRIZ_MEC = {
  enxaqueca_com_aura: l('Enxaqueca com aura', ['4', '4', 'I2/C3', 'I2/C3', 'I2/C3', '1', 'I2/C3'], 'CDC: combinados 4, demais 1. UKMEC: combinados 4, progestagênios 2; última aura há 5 anos ou mais, combinados 3.'),
  enxaqueca_sem_aura_lt35: l('Enxaqueca sem aura, menos de 35 anos', ['I2/C3', 'I2/C3', 'I1/C2', '2', '2', '1', '2'], 'CDC: combinados 2, demais 1. UKMEC: combinados I2/C3, pílula de progestagênio I1/C2.'),
  enxaqueca_sem_aura_ge35: l('Enxaqueca sem aura, 35 anos ou mais', ['I3/C4', 'I3/C4', 'I1/C2', '2', '2', '1', '2'], 'Combinados: CDC 2; UKMEC I2/C3.'),
  tabagismo_lt35: l('Tabagismo, menos de 35 anos', ['2', '2', '1', '1', '1', '1', '1']),
  tabagismo_ge35_lt15: l('Tabagismo, 35 anos ou mais, menos de 15 cigarros/dia', ['3', '2', '1', '1', '1', '1', '1'], 'UKMEC: parou há menos de 1 ano = 3; há 1 ano ou mais = 2.'),
  tabagismo_ge35_ge15: l('Tabagismo, 35 anos ou mais, 15 ou mais cigarros/dia', ['4', '3', '1', '1', '1', '1', '1']),
  has_controlada: l('Hipertensão controlada', ['3', '3', '1', '2', '1', '1', '1']),
  has_140_159_90_99: l('PA 140–159 / 90–99 mmHg', ['3', '3', '1', '2', '1', '1', '1']),
  has_ge160_100: l('PA ≥ 160 / 100 mmHg', ['4', '4', '2', '3', '2', '1', '2'], 'UKMEC: injetável trimestral 2; pílula de progestagênio, implante e DIU-LNG 1.'),
  has_doenca_vascular: l('Hipertensão com doença vascular', ['4', '4', '2', '3', '2', '1', '2']),
  multiplos_fatores_cv: l('Múltiplos fatores de risco cardiovascular', ['3/4', '3/4', '2', '3', '2', '1', '2']),
  tev_historia: l('TVP/TEP prévia', ['4', '4', '2', '2', '2', '1', '2'], 'Injetável trimestral: UKMEC 3; CDC 3 no maior risco de recorrência. CDC: combinados 3 no menor risco de recorrência.'),
  tev_agudo: l('TVP/TEP aguda', ['4', '4', '3', '3', '3', '1', '3']),
  tev_anticoagulada: l('TVP/TEP em anticoagulação', ['4', '4', '2', '2', '2', '1', '2'], 'CDC: combinados 3 em anticoagulação terapêutica.'),
  tev_historia_familiar: l('TEV em parente de 1º grau', ['2', '2', '1', '1', '1', '1', '1'], 'UKMEC: combinados 3.'),
  trombofilia: l('Trombofilia (mutação trombogênica)', ['4', '4', '2', '2', '2', '1', '2'], 'CDC e UKMEC: injetável trimestral 3.'),
  les_antifosfolipide: l('Lúpus com antifosfolípide positivo ou desconhecido', ['4', '4', '3', '3', '3', '1', '3'], 'CDC: combinados 4, trimestral 3, pílula, implante e DIU-LNG 2, cobre 1.'),
  cirurgia_imobilizacao: l('Cirurgia maior com imobilização prolongada', ['4', '4', '2', '2', '2', '1', '2']),
  cardiopatia_isquemica: l('Cardiopatia isquêmica atual ou prévia', ['4', '4', 'I2/C3', '3', 'I2/C3', '1', 'I2/C3'], 'CDC: DIU-LNG 2.'),
  avc: l('AVC atual ou prévio', ['4', '4', 'I2/C3', '3', 'I2/C3', '1', '2']),
  cancer_mama_atual: l('Câncer de mama atual (ou há menos de 5 anos)', ['4', '4', '4', '4', '4', '1', '4']),
  cancer_mama_previo: l('Câncer de mama prévio, 5 anos sem doença', ['3', '3', '3', '3', '3', '1', '3'], 'UKMEC: tratamento concluído = 3.'),
  lactacao_lt6sem: l('Lactação, menos de 6 semanas pós-parto', ['4', '4', '2', '2', '2', N, N], 'CDC: combinados 4 até 21 dias, 3 de 21 a 30 dias e 2 ou 3 de 30 a 42 dias, conforme o risco de TEV. UKMEC: combinados 4, pílula e implante 1, trimestral 2.'),
  lactacao_6sem_6m: l('Lactação, 6 semanas a 6 meses pós-parto', ['3', '3', '1', '1', '1', N, N], 'CDC (após 42 dias) e UKMEC: combinados 2.'),
  lactacao_ge6m: l('Lactação, 6 meses ou mais', ['2', '2', '1', '1', '1', N, N], 'UKMEC: 1.'),
  puerperio_nao_lact_lt21d: l('Pós-parto sem lactação, menos de 21 dias', ['3', '3', '1', '1', '1', N, N], 'OMS: 4 se houver outro fator de risco para TEV. CDC: combinados 4.'),
  puerperio_nao_lact_21_42d: l('Pós-parto sem lactação, 21 a 42 dias', ['2', '2', '1', '1', '1', N, N], 'OMS e CDC: 3 se houver outro fator de risco para TEV.'),
  puerperio_diu_lt4sem: l('DIU de 48 h a 4 semanas pós-parto', [N, N, N, N, N, '3', '3'], 'Até 48 h: 1 (DIU-LNG 2 se amamenta). Sepse puerperal: 4.'),
  cirrose_compensada: l('Cirrose compensada', ['1', '1', '1', '1', '1', '1', '1']),
  cirrose_descompensada: l('Cirrose descompensada', ['4', '3', '3', '3', '3', '1', '3'], 'CDC: pílula, implante e DIU-LNG 2.'),
  hepatite_viral_aguda: l('Hepatite viral aguda ou em atividade', ['I3-4/C2', 'I3/C2', '1', '1', '1', '1', '1']),
  adenoma_hepatocelular: l('Adenoma hepatocelular', ['4', '3', '3', '3', '3', '1', '3']),
  hepatoma: l('Tumor maligno do fígado', ['4', '3/4', '3', '3', '3', '1', '3']),
  diabetes_sem_vasculopatia: l('Diabetes sem doença vascular', ['2', '2', '2', '2', '2', '1', '2']),
  diabetes_vasculopatia: l('Diabetes com nefro, retino ou neuropatia, outra doença vascular ou mais de 20 anos', ['3/4', '3/4', '2', '3', '2', '1', '2'], 'UKMEC: combinados 3, trimestral 2.'),
} satisfies Record<string, Linha>;
export type LinhaMec = keyof typeof MATRIZ_MEC;

export interface CategoriaMec { codigo: string; iniciar: number; continuar: number; condicao: string; fonte: typeof FONTES_MEC.oms; divergencia?: string }

/** Categoria da OMS. `null` = combinação sem categoria nesta base (não significa liberado). */
export function categoria(metodo: MetodoContraceptivo, condicao: string): CategoriaMec | null {
  const linha: Linha | undefined = Object.prototype.hasOwnProperty.call(MATRIZ_MEC, condicao) ? MATRIZ_MEC[condicao as LinhaMec] : undefined;
  const codigo = linha?.cat[COLUNAS.indexOf(metodo)]; if (!linha || !codigo) return null;
  const maior = (s: string) => Math.max(...(s.match(/\d/g) ?? []).map(Number)); // "3/4" e "3-4": vale a maior
  const ic = codigo.match(/^I(.+)\/C(.+)$/);
  return { codigo, iniciar: maior(ic ? ic[1] : codigo), continuar: maior(ic ? ic[2] : codigo), condicao: linha.rotulo, fonte: FONTES_MEC.oms, ...(linha.divergencia ? { divergencia: linha.divergencia } : {}) };
}

// ── Condições ───────────────────────────────────────────────
export interface CondicaoMec { id: string; rotulo: string; /** aplicar em texto minúsculo e sem acento; use `reconhecerCondicoes`, que trata negação */ regex: RegExp }
const TEV = String.raw`\btvp\b|\btep\b|\btev\b|trombose(?! arterial| hemorroid)|embolia pulmonar|tromboembolismo`;
const ANTICOAG = String.raw`anticoagul|varfarina|rivaroxabana|apixabana|edoxabana|dabigatrana|enoxaparina`;

/** Lista para os checkboxes. Tabagismo, PA, idade e lactação entram pelo contexto. */
export const CONDICOES_MEC: CondicaoMec[] = [
  { id: 'enxaqueca_com_aura', rotulo: 'Enxaqueca com aura', regex: /(enxaqueca|migranea)[^.;\n]{0,60}\baura\b|\baura visual\b|\bg43\.?1\b/ },
  { id: 'enxaqueca_sem_aura', rotulo: 'Enxaqueca sem aura', regex: /(enxaqueca|migranea)[^.;\n]{0,40}(sem|nega|nao tem|ausencia de) aura|\bg43\.?0\b/ },
  { id: 'enxaqueca_nao_especificada', rotulo: 'Enxaqueca (aura não avaliada)', regex: /enxaqueca|migranea|\bg43\b/ },
  { id: 'hipertensao', rotulo: 'Hipertensão arterial', regex: /hipertens(a|ao|o)\b(?! (pulmonar|intracrania|porta|ocular|gestacional))|\bhas\b|pressao alta/ },
  { id: 'has_doenca_vascular', rotulo: 'Hipertensão com doença vascular', regex: /(hipertens|\bhas\b)[^.;\n]{0,40}doenca vascular|doenca arterial periferica/ },
  { id: 'multiplos_fatores_cv', rotulo: 'Múltiplos fatores de risco cardiovascular', regex: /multiplos fatores de risco/ },
  { id: 'tev_agudo', rotulo: 'TVP/TEP aguda', regex: new RegExp(`(${TEV})[^.;\\n]{0,25}\\b(agud[ao]|atual|recente|em tratamento)`) },
  { id: 'tev_anticoagulada', rotulo: 'TVP/TEP em anticoagulação', regex: new RegExp(`(${TEV})[^.;\\n]{0,60}(${ANTICOAG})|(${ANTICOAG})[^.;\\n]{0,40}(${TEV})`) },
  { id: 'tev_historia', rotulo: 'TVP/TEP prévia', regex: new RegExp(TEV) },
  { id: 'tev_historia_familiar', rotulo: 'TVP/TEP em parente de 1º grau', regex: new RegExp(`\\b(mae|pai|irma|irmao|filh[ao]|familia|familiar|parente|hf)\\b[^.;\\n]{0,50}(${TEV})|(${TEV})[^.;\\n]{0,25}\\b(mae|pai|irma|irmao|filh[ao]|familiar|familia|parente)\\b`) },
  { id: 'trombofilia', rotulo: 'Trombofilia', regex: /trombofilia|fator v|leiden|deficiencia de (antitrombina|proteina [cs])|mutacao da protrombina|sindrome antifosfolip|\bsaf\b/ },
  { id: 'les_antifosfolipide', rotulo: 'Lúpus com antifosfolípide positivo ou desconhecido', regex: /lupus|\bles\b/ },
  { id: 'cirurgia_imobilizacao', rotulo: 'Cirurgia maior com imobilização prolongada', regex: /imobilizacao prolongada|imobilizad[ao]/ },
  { id: 'cardiopatia_isquemica', rotulo: 'Infarto, angina ou cardiopatia isquêmica', regex: /infarto(?! cerebral)|\biam\b(?! (a|ao|para|ser|embora)\b)|\bangina\b|cardiopatia isquemica|doenca (arterial )?coronariana/ },
  { id: 'avc', rotulo: 'AVC ou AIT', regex: /\bavc[ih]?\b|\bave[ih]\b|acidente vascular|derrame cerebral|infarto cerebral|\bait\b|ataque isquemico/ },
  { id: 'cancer_mama_atual', rotulo: 'Câncer de mama atual (ou há menos de 5 anos)', regex: /(cancer|\bca|carcinoma|neoplasia|tumor maligno)( invasivo| ductal| lobular)? (de|da) mama/ },
  { id: 'cancer_mama_previo', rotulo: 'Câncer de mama prévio, 5 anos sem doença', regex: /(cancer|\bca|carcinoma|neoplasia)( invasivo| ductal| lobular)? (de|da) mama[^.;\n]{0,50}(remissao|curad|sem doenca|ha (0?[5-9]|[1-9]\d) anos)/ },
  { id: 'cirrose_descompensada', rotulo: 'Cirrose descompensada', regex: /cirros[^.;\n]{0,60}(\bdescompensad|child[- ]?(pugh)? ?[bc]\b|ascite|encefalopatia|\bgrave)/ },
  { id: 'cirrose_compensada', rotulo: 'Cirrose compensada', regex: /cirros[^.;\n]{0,40}(\bcompensad|child[- ]?(pugh)? ?a\b)/ },
  { id: 'cirrose_nao_especificada', rotulo: 'Cirrose (grau não informado)', regex: /cirros/ },
  { id: 'hepatite_viral_aguda', rotulo: 'Hepatite viral aguda ou em atividade', regex: /hepatite[^.;\n]{0,20}\b(aguda|ativa|em atividade)/ },
  { id: 'adenoma_hepatocelular', rotulo: 'Adenoma hepatocelular', regex: /adenoma (hepat|do figado|de figado)/ },
  { id: 'hepatoma', rotulo: 'Tumor maligno do fígado', regex: /hepatocarcinoma|carcinoma hepatocelular|hepatoma|cancer (de|do) figado/ },
  { id: 'diabetes_vasculopatia', rotulo: 'Diabetes com lesão vascular ou mais de 20 anos', regex: /(nefropatia|retinopatia|neuropatia) diabetica|(diabet|\bdm ?[12]\b)[^.;\n]{0,40}(nefropatia|retinopatia|neuropatia|pe diabetico|vasculopatia|ha (2\d|[3-9]\d) anos)/ },
  { id: 'diabetes_sem_vasculopatia', rotulo: 'Diabetes sem doença vascular', regex: /diabet(?!.{0,4}insip)|\bdm ?[12]\b/ },
  { id: 'meningioma', rotulo: 'Meningioma atual ou prévio', regex: /meningioma/ },
];
/** A 1ª de cada grupo prevalece: a condição genérica não acompanha a específica. */
const ESPECIFICA_SOBRE: Record<string, string[]> = {
  enxaqueca_com_aura: ['enxaqueca_sem_aura', 'enxaqueca_nao_especificada'], enxaqueca_sem_aura: ['enxaqueca_nao_especificada'], has_doenca_vascular: ['hipertensao'],
  tev_agudo: ['tev_anticoagulada', 'tev_historia'], tev_anticoagulada: ['tev_historia'], cancer_mama_previo: ['cancer_mama_atual'],
  cirrose_descompensada: ['cirrose_compensada', 'cirrose_nao_especificada'], cirrose_compensada: ['cirrose_nao_especificada'], diabetes_vasculopatia: ['diabetes_sem_vasculopatia'],
};
const ID_VALIDO = new Set<string>([...CONDICOES_MEC.map((c) => c.id), ...Object.keys(MATRIZ_MEC)]);

const NEGADOR = /\b(nega|negou|negam|nao (?:tem|possui|apresenta|refere|teve|ha|e)|sem|ausencia de|descartad[ao]|afastad[ao])\b/g;
const FIM_NEGACAO = /\b(mas|porem|contudo|refere|relata|apresenta|tem|teve|portadora|diagnostico de|em uso|com)\b/;
const NEGADO_DEPOIS = /^\s*(?:[:\-–(]\s*)?(?:nao\b|negativ|descartad|afastad|ausente|excluid)/;
const FAMILIAR = /\b(mae|pai|irma|irmao|filh[ao]|avo|tia|tio|prim[ao]|familia|familiar|familiares|parente|hf)\b/;

type Leitura = 'presente' | 'negada' | 'duvidosa';
/** Negação antes ou depois do termo. Depois de vírgula, o alcance de "nega" é incerto ("nega alergias, enxaqueca com aura"): fica como duvidosa. */
function lerTrecho(frase: string, ini: number, fim: number): Leitura {
  if (NEGADO_DEPOIS.test(frase.slice(fim))) return 'negada';
  const antes = frase.slice(0, ini); let ult: RegExpMatchArray | undefined;
  for (const m of antes.matchAll(NEGADOR)) ult = m;
  if (!ult) return 'presente';
  const entre = antes.slice(ult.index! + ult[0].length);
  if (FIM_NEGACAO.test(entre)) return 'presente';
  if (!entre.includes(',')) return 'negada';
  return ult[1] === 'sem' ? 'presente' : 'duvidosa';
}

export function reconhecerCondicoes(textoLivre: string | undefined): { presentes: string[]; duvidosas: string[]; mencionadas: string[] } {
  const achado = new Map<string, Leitura>();
  const forca: Record<Leitura, number> = { presente: 3, duvidosa: 2, negada: 1 };
  for (const frase of norm(textoLivre).split(/[.;\n](?!\d)/)) {
    const naFrase = new Map<string, Leitura>();
    for (const c of CONDICOES_MEC) for (const m of frase.matchAll(new RegExp(c.regex.source, 'g'))) {
      let ini = m.index!; const fim = ini + m[0].length;
      if (c.id === 'enxaqueca_com_aura' && !/com (e|ou) sem aura/.test(m[0])) {
        if (/(sem|nega|nao tem|nao ha|ausencia de|nao apresenta) aura/.test(m[0])) continue;
      }
      if (c.id === 'cardiopatia_isquemica' && /cerebral/.test(m[0])) continue;
      if (c.id === 'les_antifosfolipide' && /antifosfolip\w*( \w+)? negativ/.test(frase)) continue;
      if (c.id !== 'tev_historia_familiar') {
        // "mãe com AVC", "câncer de mama na irmã" e "história familiar: TVP, AVC" não são condição da paciente
        const segIni = frase.lastIndexOf(',', ini) + 1; const v = frase.indexOf(',', fim); const segmento = frase.slice(segIni, v < 0 ? undefined : v);
        if (FAMILIAR.test(segmento) || /\b(historia|antecedentes?) familiar|\bhf\b/.test(frase.slice(0, ini))) continue;
      } else ini = m.index! + Math.max(0, m[0].search(new RegExp(TEV)));
      const r = lerTrecho(frase, ini, fim); const a = naFrase.get(c.id); if (!a || forca[r] > forca[a]) naFrase.set(c.id, r);
    }
    for (const [esp, genericas] of Object.entries(ESPECIFICA_SOBRE)) if (naFrase.has(esp)) for (const g of genericas) naFrase.delete(g);
    for (const [id, r] of naFrase) { const a = achado.get(id); if (!a || forca[r] > forca[a]) achado.set(id, r); }
  }
  const de = (r: Leitura) => [...achado].filter(([, x]) => x === r).map(([id]) => id);
  return { presentes: semGenericas(de('presente')), duvidosas: de('duvidosa'), mencionadas: [...achado.keys()] };
}
function semGenericas(ids: string[]): string[] {
  const s = new Set(ids); for (const [esp, gs] of Object.entries(ESPECIFICA_SOBRE)) if (s.has(esp)) gs.forEach((g) => s.delete(g)); return [...s];
}

// ── Meningioma (fora da matriz da OMS) ──────────────────────
const EMA_MENINGIOMA: { re: RegExp; nome: string; fonte: string }[] = [
  { re: /desogestrel|etonogestrel|implanon|cerazette|cerelle|mercilon|marvelon|\bprimera\b/, nome: 'desogestrel/etonogestrel', fonte: 'EMA, comunicado de segurança (2026): https://www.ema.europa.eu/en/documents/dhpc/direct-healthcare-professional-communication-dhpc-desogestrel-etonogestrel-containing-medicinal-products-risk-meningioma-measures-minimise-risk_en.pdf' },
  { re: /medroxiprogesterona|depo-?provera/, nome: 'medroxiprogesterona injetável', fonte: 'EMA/PRAC (2024): https://www.ema.europa.eu/system/files/documents/prac-recommendation/new-product-information-wording-sep-2024_pt.pdf' },
  { re: /clormadinona|nomegestrol/, nome: 'clormadinona/nomegestrol', fonte: 'EMA (2022): https://www.ema.europa.eu/en/medicines/human/referrals/nomegestrol-chlormadinone' },
  { re: /ciproterona/, nome: 'ciproterona', fonte: 'EMA (2020): https://www.ema.europa.eu/en/medicines/human/referrals/cyproterone-containing-medicinal-products' },
];

// ── Alertas ─────────────────────────────────────────────────
export interface ContextoContraceptivo {
  condicoes: string[]; textoLivre?: string; idade?: number; tabagista?: boolean; cigarros_dia?: number; pa_sistolica?: number; pa_diastolica?: number; lactante?: boolean; semanas_pos_parto?: number;
  /** true = já usa o método; false = vai iniciar. Ausente = não sabemos: o texto mostra as duas categorias. */
  em_uso?: boolean;
}
type Sev = QuickSafetyAlert['severidade'];
/** Enxaqueca com aura, TEV, AVC e IAM: categoria 3 já é 'danger'. */
const CRITICAS = new Set<string>(['enxaqueca_com_aura', 'tev_historia', 'tev_agudo', 'tev_anticoagulada', 'avc', 'cardiopatia_isquemica']);
const num = (x: number | undefined): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined);
const SIGNIFICADO = ['', 'sem restrição', 'a vantagem costuma superar o risco', 'o risco costuma superar a vantagem', 'risco inaceitável, não usar'];

export function alertasContraceptivo(itens: ItemContraceptivo[], ctx: ContextoContraceptivo): QuickSafetyAlert[] {
  const out = new Map<string, QuickSafetyAlert>();
  const texto = norm(ctx.textoLivre); const lido = reconhecerCondicoes(ctx.textoLivre);
  const marcadas = (ctx.condicoes ?? []).flatMap((c) => (ID_VALIDO.has(c) ? [c] : reconhecerCondicoes(c).presentes)); // aceita também comorbidade digitada
  const cond = new Set(semGenericas([...marcadas, ...lido.presentes]));
  const idade = num(ctx.idade); const pas = num(ctx.pa_sistolica) || undefined; const pad = num(ctx.pa_diastolica) || undefined;
  const cig = num(ctx.cigarros_dia) ?? num(Number(texto.match(/(\d{1,2}) ?cig/)?.[1] ?? NaN));
  let fuma = ctx.tabagista;
  if (fuma === undefined && (cig ?? 0) > 0) fuma = true;
  if (fuma === undefined && /\b(nao fuma|nao fumante|nao tabagista|nega (tabagismo|fumo)|nunca fumou)\b/.test(texto)) fuma = false;
  if (fuma === undefined && /(?<!ex[- ])\b(tabagista|fumante)\b|\bfuma\b|(?<!ex[- ])\btabagismo (atual|ativo)/.test(texto)) fuma = true;
  const lactante = ctx.lactante ?? (/(?<!nao |nega )\b(amamentando|amamenta|lactante|em aleitamento)\b/.test(texto) ? true : undefined);
  const sem = num(ctx.semanas_pos_parto);

  for (const item of itens) {
    const metodo = metodoContraceptivo(item); if (!metodo) continue;
    const nome = item.molecula || item.texto || ROTULO_METODO[metodo]; const combinado = metodo === 'combinado' || metodo === 'injetavel_mensal';
    const alvo = norm(`${item.molecula} ${item.texto ?? ''}`);
    const por = (chave: string, severidade: Sev, titulo: string, descricao: string, acao: string) => {
      const id = `mec-${metodo}-${chave}-${norm(nome).replace(/[^a-z0-9]+/g, '-')}`; if (!out.has(id)) out.set(id, { id, tipo: 'contraind', severidade, titulo, descricao, acao });
    };
    const aplicar = (linha: string, extra = '') => {
      const c = categoria(metodo, linha);
      if (!c) {
        const r = Object.prototype.hasOwnProperty.call(MATRIZ_MEC, linha) ? MATRIZ_MEC[linha as LinhaMec].rotulo : linha;
        if (!/^(lactacao|puerperio)/.test(linha)) por(linha, 'info', `${nome}: ${r}`, 'Categoria não disponível nesta base para este método. Não significa que esteja liberado.', 'Consultar a tabela da OMS antes de prescrever.');
        return;
      }
      const vale = ctx.em_uso === true ? c.continuar : ctx.em_uso === false ? c.iniciar : Math.max(c.iniciar, c.continuar); if (vale < 2) return;
      const critica = CRITICAS.has(linha); const soContinuar = ctx.em_uso === undefined && c.iniciar <= 2 && c.continuar === 3;
      const severidade: Sev = vale === 4 ? 'danger' : vale === 3 ? (critica && !soContinuar ? 'danger' : 'warning') : 'info';
      const cat = c.iniciar === c.continuar ? `categoria ${c.codigo}` : `categoria ${c.codigo.replace(/^I(.+)\/C(.+)$/, '$1 para iniciar e $2 para continuar')}`;
      por(linha, severidade, `${nome}: ${c.condicao}`, `${ROTULO_METODO[metodo]}, OMS 2025: ${cat} (${SIGNIFICADO[vale]}).${extra}${c.divergencia ? ` Outras referências: ${c.divergencia}` : ''} Fonte: ${c.fonte.url}`,
        vale === 4 ? 'Não usar. Escolher outro método conforme a categoria.' : vale === 3 ? 'Preferir outro método. Se mantiver, registrar o motivo e acompanhar.' : 'Pode usar, com acompanhamento.');
    };

    for (const id of cond) {
      if (id === 'enxaqueca_nao_especificada') { if (metodo !== 'diu_cobre') por(id, 'warning', `${nome}: enxaqueca, com ou sem aura?`, `Com aura, este método é categoria ${categoria(metodo, 'enxaqueca_com_aura')!.codigo} na OMS 2025${combinado ? ' (risco inaceitável)' : ''}. A informação sobre aura não foi registrada. Fonte: ${FONTES_MEC.oms.url}`, 'Perguntar sobre aura (sintoma visual, sensitivo ou de fala antes da dor) antes de prescrever.'); continue; }
      if (id === 'cirrose_nao_especificada') { if (metodo !== 'diu_cobre') por(id, 'warning', `${nome}: cirrose compensada ou descompensada?`, `Descompensada: categoria ${categoria(metodo, 'cirrose_descompensada')!.codigo} na OMS 2025. Compensada: 1. Fonte: ${FONTES_MEC.oms.url}`, 'Definir o grau da doença hepática antes de prescrever.'); continue; }
      if (id === 'enxaqueca_sem_aura') { aplicar(idade === undefined || idade >= 35 ? 'enxaqueca_sem_aura_ge35' : 'enxaqueca_sem_aura_lt35', idade === undefined ? ' Idade não informada: usada a regra de 35 anos ou mais.' : ''); continue; }
      if (id === 'meningioma') {
        const m = EMA_MENINGIOMA.find((x) => x.re.test(alvo) || (metodo === 'implante' && /etonogestrel/.test(x.nome) && /etonogestrel|implanon/.test(alvo)));
        if (m) por(id, 'danger', `${nome}: meningioma atual ou prévio`, `A EMA contraindica ${m.nome} quando há meningioma ou história de meningioma. Não confirmamos alerta igual da Anvisa. Fonte: ${m.fonte}`, 'Não usar. Escolher outro método.');
        else if (metodo !== 'diu_cobre') por(id, 'info', `${nome}: meningioma`, 'Esta molécula não está nos alertas de meningioma que conferimos. Isso não confirma segurança.', 'Conferir a bula antes de prescrever.');
        continue;
      }
      if (id === 'hipertensao') { if (pas === undefined && pad === undefined) aplicar('has_controlada', ' PA não informada: categoria da hipertensão controlada; com PA ≥ 160/100 mmHg a restrição é maior.'); continue; }
      aplicar(id);
    }
    // Pressão arterial medida
    if ((pas ?? 0) >= 160 || (pad ?? 0) >= 100) aplicar('has_ge160_100');
    else if ((pas ?? 0) >= 140 || (pad ?? 0) >= 90) aplicar('has_140_159_90_99');
    else if ((pas !== undefined || pad !== undefined) && cond.has('hipertensao')) aplicar('has_controlada');
    // Tabagismo (só muda categoria nos combinados)
    if (fuma && combinado) {
      if (idade === undefined) por('tabagismo', 'warning', `${nome}: tabagismo sem idade informada`, `Com 35 anos ou mais, a categoria da OMS 2025 é ${metodo === 'combinado' ? '3 (menos de 15 cigarros/dia) ou 4 (15 ou mais)' : '2 (menos de 15 cigarros/dia) ou 3 (15 ou mais)'}. Fonte: ${FONTES_MEC.oms.url}`, 'Informar a idade e o número de cigarros por dia.');
      else if (idade < 35) aplicar('tabagismo_lt35');
      else if (cig === undefined || cig === 0) aplicar('tabagismo_ge35_ge15', ' Número de cigarros não informado: usada a faixa de maior risco.');
      else aplicar(cig >= 15 ? 'tabagismo_ge35_ge15' : 'tabagismo_ge35_lt15');
    }
    // Pós-parto e lactação
    if (metodo === 'diu_cobre' || metodo === 'diu_lng') { if (sem !== undefined && sem < 4) aplicar('puerperio_diu_lt4sem', ' Conferir se passaram mais de 48 h do parto.'); }
    else if (lactante) {
      if (sem !== undefined) aplicar(sem < 6 ? 'lactacao_lt6sem' : sem < 26 ? 'lactacao_6sem_6m' : 'lactacao_ge6m');
      else if (combinado) por('lactacao', 'warning', `${nome}: lactação sem tempo de pós-parto`, `OMS 2025: categoria 4 antes de 6 semanas, 3 de 6 semanas a 6 meses e 2 depois. Outras referências: ${MATRIZ_MEC.lactacao_6sem_6m.divergencia} Fonte: ${FONTES_MEC.oms.url}`, 'Informar as semanas desde o parto antes de prescrever.');
      else aplicar('lactacao_lt6sem', ' Semanas desde o parto não informadas.');
    } else if (sem !== undefined && sem < 6 && combinado) {
      if (lactante === undefined) por('lactacao', 'warning', `${nome}: menos de 6 semanas de pós-parto`, `Se amamenta, categoria 4 na OMS 2025. Se não amamenta, 3 até 21 dias e 2 de 21 a 42 dias, um grau a mais com risco de TEV. Fonte: ${FONTES_MEC.oms.url}`, 'Confirmar se amamenta antes de prescrever.');
      else aplicar(sem < 3 ? 'puerperio_nao_lact_lt21d' : 'puerperio_nao_lact_21_42d');
    }
    // Leitura incerta do texto livre
    const duv = lido.duvidosas.filter((d) => !cond.has(d) && (d === 'enxaqueca_nao_especificada' || d === 'meningioma' || (categoria(metodo, d)?.continuar ?? 0) >= 3));
    if (duv.length) por('duvidosas', duv.includes('enxaqueca_com_aura') ? 'warning' : 'info', `${nome}: confirmar condições do texto`, `Lidas depois de "nega", sem certeza de que a negação vale para todas: ${duv.map((d) => CONDICOES_MEC.find((c) => c.id === d)?.rotulo ?? d).join('; ')}.`, 'Marcar as condições na lista, se existirem.');
    // Dado ausente
    const viu = (re: RegExp) => lido.mencionadas.some((m) => re.test(m)) || [...cond].some((m) => re.test(m));
    const falta = [
      combinado && idade === undefined && 'idade', combinado && fuma === undefined && 'tabagismo', (combinado || metodo === 'injetavel_trimestral') && pas === undefined && pad === undefined && 'pressão arterial',
      metodo !== 'diu_cobre' && !viu(/^enxaqueca/) && 'enxaqueca com aura', metodo !== 'diu_cobre' && !viu(/^tev_(?!historia_f)/) && 'trombose prévia', metodo !== 'diu_cobre' && !viu(/^cancer_mama/) && 'câncer de mama',
    ].filter(Boolean);
    if (falta.length) por('nao-avaliado', 'info', `${nome}: dados não avaliados`, `Sem registro de: ${falta.join(', ')}. A ausência do registro não confirma segurança.`, 'Perguntar e registrar antes de prescrever.');
  }
  const ordem: Record<Sev, number> = { critical: 0, danger: 1, warning: 2, info: 3 };
  return [...out.values()].sort((a, b) => ordem[a.severidade] - ordem[b.severidade]);
}
