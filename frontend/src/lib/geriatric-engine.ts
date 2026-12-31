// ============================================================
// PRESCREVE-AI — Motor Geriátrico (Phase 21.10)
// Beers 2023 · STOPP v3 · START v3 · Fragilidade · Deprescrição
// Polifarmácia · Carga Anticolinérgica · Ajuste Geriátrico
// ============================================================

// ─── TIPOS BASE ───────────────────────────────────────────────

export interface PatientProfile {
  idadeAnos: number;
  sexo: 'M' | 'F';
  pesoKg?: number;
  clcrMlMin?: number;           // Clearance de creatinina (Cockroft-Gault)
  creatininaUmolL?: number;
  potassioMmolL?: number;
  diagnosticos: string[];        // lista livre ex: 'demencia', 'insuficiencia cardiaca'
  medicamentosAtivos: string[];  // IDs dos medicamentos
  fragilidadeScore?: number;     // CFS 1–9
  quedaUltimoAno?: boolean;
  demencia?: boolean;
  delirio?: boolean;
  hxSangramento?: boolean;
}

export interface BeersItem {
  id: string;
  categoria: string;
  medicamentos: string[];        // nomes/classes afetadas
  risco: string;                 // descrição do risco
  recomendacao: 'evitar' | 'evitar_exceto' | 'ajustar_dose' | 'monitorar';
  excecoes?: string;
  evidencia: 'moderada' | 'forte';
  forcaRecomendacao: 'forte' | 'moderada';
  sistemaAfetado?: string;
  fonte?: string;                // rótulo do alerta quando a regra não é do Beers 2023
}

export interface StoppItem {
  id: string;
  sistema: string;
  criterio: string;
  medicamentosAlvo: string[];
  condicao: string;              // quando aplicar (ex: "em pacientes com DRC < 30")
  racionaleClinico: string;
  fonte?: string;                // rótulo do alerta quando a regra não é do STOPP v3
}

export interface StartItem {
  id: string;
  sistema: string;
  indicacao: string;
  medicamentosRecomendados: string[];
  condicao: string;
  racionaleClinico: string;
}

export interface PIMResult {
  tipo: 'beers' | 'stopp' | 'start';
  id: string;
  medicamento: string;
  alerta: string;
  severidade: 'alta' | 'moderada' | 'baixa';
  recomendacao: string;
}

export interface FrailtyResult {
  score: number;
  categoria: string;
  descricao: string;
  implicacoesTerapeuticas: string[];
}

export interface DeprescribingPlan {
  medicamentoId: string;
  medicamentoNome: string;
  prioridade: 'alta' | 'media' | 'baixa';
  razao: string;
  estrategia: string;
  monitoramento: string;
  reducaoGradual?: boolean;
}

// ─── RM-108: identificação de fármacos e classes ──────────────

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
const SINONIMOS: Record<string, string> = { aas: 'acido acetilsalicilico', aspirina: 'acido acetilsalicilico' };

/** Medicamentos em uso, normalizados; textos vazios são descartados (antes casavam com tudo). */
const medsDe = (profile: PatientProfile) => profile.medicamentosAtivos.map(m => { const n = norm(m); return SINONIMOS[n] ?? n; }).filter(m => m.length >= 3);

/** Verdadeiro se o alvo aparece como palavra inteira no medicamento (nunca o contrário). */
const contem = (med: string, alvo: string) => ` ${med.replace(/[/+,()]/g, ' ').replace(/\s+/g, ' ')} `.includes(` ${norm(alvo)} `);
const usa = (meds: string[], lista: string[]) => meds.find(m => lista.some(a => contem(m, a)));

const CLASSES: Record<string, string[]> = {
  bzd: ['benzodiazepinico', 'diazepam', 'clonazepam', 'lorazepam', 'alprazolam', 'midazolam', 'triazolam', 'temazepam', 'clordiazepoxido', 'bromazepam', 'clobazam', 'flunitrazepam', 'nitrazepam', 'estazolam', 'flurazepam', 'cloxazolam'],
  ibp: ['ibp', 'omeprazol', 'pantoprazol', 'lansoprazol', 'rabeprazol', 'esomeprazol', 'dexlansoprazol'],
  estatina: ['estatina', 'sinvastatina', 'atorvastatina', 'rosuvastatina', 'pravastatina', 'pitavastatina', 'fluvastatina', 'lovastatina'],
  sulfonilureia: ['sulfonilureia', 'glibenclamida', 'clorpropamida', 'glimepirida', 'gliclazida', 'glicazida', 'glipizida'],
  antipsicotico: ['antipsicotico', 'haloperidol', 'quetiapina', 'risperidona', 'olanzapina', 'clorpromazina', 'tioridazina', 'levomepromazina', 'aripiprazol', 'ziprasidona', 'periciazina'],
  antiHipertensivo: ['anti hipertensivo', 'losartana', 'valsartana', 'olmesartana', 'candesartana', 'telmisartana', 'irbesartana', 'enalapril', 'captopril', 'ramipril', 'lisinopril', 'perindopril', 'anlodipino', 'nifedipino', 'hidroclorotiazida', 'clortalidona', 'indapamida', 'atenolol', 'metoprolol', 'propranolol', 'nebivolol', 'clonidina', 'metildopa', 'hidralazina', 'doxazosina'],
  opioide: ['morfina', 'codeina', 'tramadol', 'oxicodona', 'metadona', 'fentanil', 'hidromorfona', 'buprenorfina', 'tapentadol'],
  anticoagulante: ['apixabana', 'rivaroxabana', 'dabigatrana', 'edoxabana', 'varfarina', 'enoxaparina'],
  insulinaBasal: ['nph', 'glargina', 'degludeca', 'detemir', 'icodeca', 'lantus', 'toujeo', 'basaglar', 'tresiba', 'levemir'],
};

/** true/false = condição avaliada; undefined = falta dado no perfil (vira aviso, não alerta). */
type Condicao = boolean | undefined;

const temDiag = (p: PatientProfile, re: RegExp) => p.diagnosticos.some(d => re.test(norm(d)));
const clcrAbaixo = (p: PatientProfile, limite: number): Condicao => (p.clcrMlMin === undefined ? undefined : p.clcrMlMin < limite);
/** Doença cardiovascular aterosclerótica já estabelecida (prevenção secundária). */
const DCV_ESTABELECIDA = /coronari|\bdac\b|infarto|\biam\b|\bsca\b|angina|stent|revasculariza|\bavc\b(?! hemorragico)|\bait\b|isquemic|arterial periferica|\bdap\b/;
const FA_OU_TEV = /fibrilacao|\btev\b|\btvp\b|\btep\b|tromboembol|trombose venosa|embolia pulmonar/;

const CONDICAO_STOPP: Record<string, (p: PatientProfile, meds: string[]) => Condicao> = {
  'stopp-a1': (p, m) => temDiag(p, /fibrilacao/) && !usa(m, CLASSES.anticoagulante),
  'stopp-a2': p => clcrAbaixo(p, 30),
  'stopp-a3': (_p, m) => !!usa(m, ['verapamil', 'diltiazem']),
  'stopp-a4': (_p, m) => (m.some(x => x.includes('nifedipino') && /imediata|sublingual|comum/.test(x)) ? true : m.some(x => x.includes('nifedipino') && /retard|oros|xl|prolongada/.test(x)) ? false : undefined),
  'stopp-b1': p => p.quedaUltimoAno,
  'stopp-b2': p => temDiag(p, /parkinson/),
  'stopp-b3': p => p.demencia || temDiag(p, /demencia|alzheimer/) || (p.demencia === undefined ? undefined : false),
  'stopp-b4': p => temDiag(p, /constipacao/),
  'stopp-c1': (p, m) => (temDiag(p, /drge|refluxo|esofagite|barrett|ulcera/) || !!usa(m, ['ibuprofeno', 'naproxeno', 'diclofenaco', 'acido acetilsalicilico']) ? false : undefined),
  'stopp-d1': p => clcrAbaixo(p, 50),
  'stopp-d2': p => p.sexo === 'M' && temDiag(p, /hiperplasia|\bhpb\b|retencao urinaria/),
  'stopp-e1': p => p.idadeAnos >= 65,
  'stopp-e2': p => p.demencia || (p.fragilidadeScore === undefined ? undefined : p.fragilidadeScore >= 6),
  // DPOC sem gasometria não basta: o critério exige insuficiência respiratória.
  'stopp-f1': p => (temDiag(p, /insuficiencia respiratoria|hipercapni|hipoxemi/) ? true : temDiag(p, /dpoc|pulmonar obstrutiva/) ? undefined : false),
  'stopp-dabigatrana': p => clcrAbaixo(p, 30),
  'stopp-xa': p => clcrAbaixo(p, 15),
  'stopp-colchicina': p => clcrAbaixo(p, 15),
  'stopp-espironolactona': p => clcrAbaixo(p, 30),
  'stopp-nitrofurantoina': p => clcrAbaixo(p, 45),
  'stopp-metotrexato': p => clcrAbaixo(p, 30),
  'stopp-ieca-bra-k': p => (p.potassioMmolL === undefined ? undefined : p.potassioMmolL > 5.5),
  'stopp-metoclopramida-parkinson': p => temDiag(p, /parkinson/),
  // Duração (> 3 meses) não está no perfil: nunca passa de "não avaliada".
  'stopp-gota-cronica': (p, m) => (temDiag(p, /\bgota\b|artrite gotosa/) && !usa(m, ['alopurinol', 'febuxostate']) ? undefined : false),
};

const CONDICAO_BEERS: Record<string, (p: PatientProfile) => Condicao> = {
  'beers-aines-renal-19': p => clcrAbaixo(p, 30),
  'beers-metf-20': p => clcrAbaixo(p, 45),
  'beers-asa-08': p => (temDiag(p, DCV_ESTABELECIDA) ? false : temDiag(p, /prevencao primaria/) ? true : undefined),
  'beers-rivaroxabana-21': p => (temDiag(p, FA_OU_TEV) ? true : undefined),
  'beers-varfarina-22': p => (temDiag(p, /protese|valva mecanica|estenose mitral/) ? false : temDiag(p, FA_OU_TEV) ? true : undefined),
  'beers-doxazosina-24': p =>
    (temDiag(p, /sincope/) || (p.sexo === 'F' && temDiag(p, /incontinencia/)) || (temDiag(p, /hipertens|\bhas\b/) && !temDiag(p, /hiperplasia|\bhpb\b/)) ? true : undefined),
};

/** Dado que falta quando a condição do Beers não pôde ser avaliada (padrão: clearance). */
const DADO_BEERS: Record<string, string> = {
  'beers-asa-08': 'se há doença cardiovascular estabelecida',
  'beers-rivaroxabana-21': 'indicação e duração do anticoagulante',
  'beers-varfarina-22': 'indicação do anticoagulante',
  'beers-doxazosina-24': 'indicação, história de síncope e incontinência urinária',
};

// ─── BEERS CRITERIA 2023 (AGS — American Geriatrics Society) ──

export const BEERS_2023: BeersItem[] = [
  // Sistema Nervoso Central
  {
    id: 'beers-bnz-01',
    categoria: 'SNC — Benzodiazepínicos',
    medicamentos: ['diazepam', 'clonazepam', 'lorazepam', 'alprazolam', 'midazolam', 'triazolam', 'temazepam', 'clordiazepóxido'],
    risco: '↑ risco de sedação, delirium, quedas, fraturas, acidentes automobilísticos. Idosos metabolizam mais lentamente.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC',
  },
  {
    id: 'beers-zbz-02',
    categoria: 'SNC — Hipnóticos Z (não-benzodiazepínicos)',
    medicamentos: ['zolpidem', 'zaleplon', 'eszopiclona', 'zopiclona'],
    risco: '↑ risco de quedas, fraturas, delirium. Mesmo perfil de risco dos benzodiazepínicos. Eficácia mínima no idoso.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC',
  },
  {
    id: 'beers-antip-03',
    categoria: 'SNC — Antipsicóticos',
    medicamentos: ['haloperidol', 'quetiapina', 'risperidona', 'olanzapina', 'clorpromazina', 'tioridazina'],
    risco: '↑ risco de AVC, mortalidade em demência, parkinsonismo, sedação, quedas.',
    recomendacao: 'evitar_exceto',
    excecoes: 'Esquizofrenia, transtorno bipolar, delírio grave refratário (risco x benefício documentado).',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC',
  },
  {
    id: 'beers-tca-04',
    categoria: 'SNC — Antidepressivos tricíclicos',
    medicamentos: ['amitriptilina', 'imipramina', 'clomipramina', 'nortriptilina', 'doxepina > 6mg'],
    risco: 'Alta atividade anticolinérgica → retenção urinária, constipação, confusão, visão turva. ↑ risco de quedas, arritmias (QT).',
    recomendacao: 'evitar',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/Cardiovascular',
  },
  {
    id: 'beers-anti-p-05',
    categoria: 'SNC — Antiparkinsonianos (1ª geração)',
    medicamentos: ['biperideno', 'triexifenidila', 'benztropina'],
    risco: 'Alta atividade anticolinérgica. Não recomendados em DP. Preferir agentes dopaminérgicos.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC',
  },
  // Cardiovascular
  {
    id: 'beers-dig-06',
    categoria: 'Cardiovascular — Digoxina',
    medicamentos: ['digoxina'],
    risco: '↑ risco de toxicidade. Clearance renal reduzido no idoso → acúmulo. Índice terapêutico estreito.',
    recomendacao: 'ajustar_dose',
    excecoes: 'FA com resposta ventricular inadequada a outros fármacos, IC com baixa FE refratária: máx 0,125 mg/dia. Nível sérico < 0,9 ng/mL.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Cardiovascular',
  },
  {
    id: 'beers-nia-07',
    categoria: 'Cardiovascular — Nifedipino de ação imediata',
    medicamentos: ['nifedipino comprimido comum', 'nifedipino sublingual'],
    risco: 'Hipotensão ortostática grave, isquemia miocárdica reflexa (taquicardia). Risco de AVC.',
    recomendacao: 'evitar',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Cardiovascular',
  },
  {
    id: 'beers-asa-08',
    categoria: 'Cardiovascular — AAS em prevenção primária (qualquer dose)',
    medicamentos: ['ácido acetilsalicílico'],
    risco: 'Prevenção primária, em qualquer dose: evitar iniciar; em quem já usa, considerar suspender. Risco de sangramento GI e intracraniano.',
    recomendacao: 'evitar',
    excecoes: 'Prevenção secundária (após IAM, AVC isquêmico, doença coronariana estabelecida): benefício claramente supera risco.',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Cardiovascular',
  },
  {
    id: 'beers-diu-09',
    categoria: 'Cardiovascular — Diuréticos (hiponatremia)',
    medicamentos: ['furosemida', 'bumetanida', 'torsemida', 'hidroclorotiazida', 'clortalidona', 'indapamida'],
    risco: 'Usar com cautela: pode causar ou agravar hiponatremia. Monitorar o sódio ao iniciar e ao mudar a dose.',
    recomendacao: 'monitorar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Cardiovascular/Renal',
  },
  // Gastrointestinal
  {
    id: 'beers-meto-10',
    categoria: 'GI — Metoclopramida',
    medicamentos: ['metoclopramida'],
    risco: 'Sintomas extrapiramidais, parkinsonismo tardio (discinesia tardia) — riscos maiores em idosos.',
    recomendacao: 'evitar_exceto',
    excecoes: 'Gastroparesia grave documentada. Limitar a < 12 semanas.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/GI',
  },
  {
    id: 'beers-ibp-11',
    categoria: 'GI — Inibidores de Bomba de Prótons',
    medicamentos: ['omeprazol', 'pantoprazol', 'lansoprazol', 'rabeprazol', 'esomeprazol'],
    risco: 'Uso > 8 semanas sem indicação clara: ↑ risco de infecção por C. difficile, fraturas, hipomagnesemia, deficiência de B12.',
    recomendacao: 'evitar',
    excecoes: 'Uso crônico justificado: DRGE erosiva, esofagite de Barrett, alto risco GI com AINEs ou anticoagulantes, úlcera refratária.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'GI/Ósseo',
  },
  // Analgésicos
  {
    id: 'beers-aine-12',
    categoria: 'Analgésicos — AINEs orais',
    medicamentos: ['ibuprofeno', 'naproxeno', 'diclofenaco', 'celecoxibe', 'meloxicam', 'piroxicam', 'cetoprofeno'],
    risco: '↑ risco de sangramento GI/péptico, IRA, retenção de sódio, IC descompensada, HTN.',
    recomendacao: 'evitar_exceto',
    excecoes: 'Artrite gotosa aguda, osteoartrite sem resposta a paracetamol: usar por < 5 dias com proteção gástrica (IBP).',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'GI/Renal/Cardiovascular',
  },
  {
    id: 'beers-opios-13',
    categoria: 'Analgésicos — Opioide + BZD',
    medicamentos: ['morfina + diazepam', 'codeína + alprazolam', 'tramadol + clonazepam'],
    risco: 'Combinação opioides + BZD: ↑↑ risco de depressão respiratória grave, sedação, quedas.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/Respiratório',
  },
  {
    id: 'beers-tramadol-14',
    categoria: 'Analgésicos — Tramadol',
    medicamentos: ['tramadol'],
    risco: '↑ risco de hipoglicemia (em diabéticos), hiponatremia (SIADH), convulsões, quedas, delirium.',
    recomendacao: 'evitar',
    excecoes: 'Dor moderada-grave sem alternativa — avaliar risco-benefício individualmente.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/Metabólico',
  },
  // Urológico
  {
    id: 'beers-anti-col-uro-15',
    categoria: 'Urológico — Anticolinérgicos para bexiga',
    medicamentos: ['oxibutinina', 'tolterodina', 'solifenacina', 'fesoterodina', 'tróspio'],
    risco: 'Alta carga anticolinérgica → delirium, piora cognitiva, retenção urinária, constipação. Alternativas: mirabegron.',
    recomendacao: 'evitar',
    excecoes: 'Mirabegron é alternativa mais segura com eficácia equivalente.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/Urológico',
  },
  // Anti-histamínicos
  {
    id: 'beers-anti-hist-16',
    categoria: 'Anti-histamínicos de 1ª geração',
    medicamentos: ['difenidramina', 'hidroxizina', 'prometazina', 'clorfeniramina', 'doxilamina'],
    risco: 'Alta atividade anticolinérgica → delirium, sedação excessiva, queda, retenção urinária.',
    recomendacao: 'evitar',
    excecoes: 'Hidroxizina para prurido refratário a anti-histamínicos de 2ª geração: uso cauteloso < 50 mg. Prometazina IV em náuseas graves intratáveis hospitalizados.',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'SNC/Urológico',
  },
  // Endócrino
  {
    id: 'beers-sulfo-17',
    categoria: 'Endócrino — Sulfonilureias (todas)',
    medicamentos: ['glibenclamida', 'clorpropamida', 'glimepirida', 'gliclazida', 'glicazida', 'glipizida'],
    risco: 'Hipoglicemia prolongada e grave. Clorpropamida: hiponatremia (SIADH). Glibenclamida: metabolismo ativo.',
    recomendacao: 'evitar',
    excecoes: 'Não usar como 1ª ou 2ª linha, salvo barreira a opção mais segura; se usar, preferir ação curta (glipizida).',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Endócrino/SNC',
  },
  {
    id: 'beers-insul-18',
    categoria: 'Endócrino — Insulina em escala móvel sem basal',
    medicamentos: ['insulina regular, rápida ou ultrarrápida em escala móvel'],
    risco: 'Escala móvel só com insulina rápida, sem basal: mais hipoglicemia sem melhor controle.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Endócrino',
  },
  // Renal
  {
    id: 'beers-aines-renal-19',
    categoria: 'Renal — AINEs em DRC',
    medicamentos: ['ibuprofeno', 'naproxeno', 'diclofenaco', 'indometacina'],
    risco: 'ClCr < 30 mL/min: ↑↑ toxicidade renal e hipercalemia. ClCr 30–60: usar com cautela.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Renal',
  },
  {
    id: 'beers-metf-20',
    categoria: 'Renal — Metformina em DRC',
    medicamentos: ['metformina'],
    risco: 'ClCr < 30 mL/min: ↑ risco de acidose lática. TFGe 30–44: no máximo 1000 mg/dia (SBD 2026).',
    recomendacao: 'evitar',
    excecoes: 'TFGe ≥ 45: dose habitual (a bula do Glifage limita a 1000 mg/dia já com 45–59). TFGe 30–44: até 1000 mg/dia. TFGe < 30: CONTRAINDICADO.',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Renal/Metabólico',
    fonte: 'STOPP v3 E6 / bula',
  },
  // Anticoagulantes
  {
    id: 'beers-rivaroxabana-21',
    categoria: 'Anticoagulante — Rivaroxabana',
    medicamentos: ['rivaroxabana'],
    risco: 'Tratamento prolongado de FA não valvar ou TEV: evitar; preferir alternativa mais segura, como apixabana.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Hematológico',
  },
  {
    id: 'beers-varfarina-22',
    categoria: 'Anticoagulante — Varfarina',
    medicamentos: ['varfarina'],
    risco: 'Evitar iniciar como 1ª escolha em FA não valvar ou TEV.',
    recomendacao: 'evitar',
    excecoes: 'Quem já usa e está bem controlado pode manter.',
    evidencia: 'forte',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Hematológico',
  },
  {
    id: 'beers-dabigatrana-23',
    categoria: 'Anticoagulante — Dabigatrana',
    medicamentos: ['dabigatrana'],
    risco: 'Cautela na escolha para uso prolongado; evitar se ClCr < 30 mL/min.',
    recomendacao: 'monitorar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Hematológico',
  },
  {
    id: 'beers-doxazosina-24',
    categoria: 'Cardiovascular — Alfa-1 bloqueador (doxazosina)',
    medicamentos: ['doxazosina'],
    risco: 'Evitar como anti-hipertensivo de rotina (hipotensão ortostática), em história de síncope e em mulher com incontinência urinária.',
    recomendacao: 'evitar',
    evidencia: 'moderada',
    forcaRecomendacao: 'forte',
    sistemaAfetado: 'Cardiovascular/Urológico',
  },
];

// ─── STOPP v3 (Screening Tool of Older Persons' Prescriptions) ─

export const STOPP_V3: StoppItem[] = [
  // Cardiovascular
  { id: 'stopp-a1', sistema: 'Cardiovascular', criterio: 'AAS em FA sem anticoagulação', medicamentosAlvo: ['ácido acetilsalicílico'], condicao: 'FA permanente/persistente sem contraindicação a anticoagulante', racionaleClinico: 'AAS não previne AVC em FA — anticoagulação oral é superior. Risco de sangramento sem benefício claro.' },
  { id: 'stopp-a2', sistema: 'Cardiovascular', criterio: 'Digoxina ≥ 125 mcg/dia por mais de 90 dias com TFG < 30 (E1)', medicamentosAlvo: ['digoxina'], condicao: 'TFG < 30 mL/min/1,73m² (sem dosagem de nível sérico)', racionaleClinico: 'Excreção renal reduzida → acúmulo → toxicidade (náuseas, bloqueio AV, arritmias).' },
  { id: 'stopp-a3', sistema: 'Cardiovascular', criterio: 'Betabloqueador + verapamil ou diltiazem', medicamentosAlvo: ['atenolol', 'metoprolol', 'carvedilol', 'bisoprolol'], condicao: 'Uso concomitante com verapamil ou diltiazem', racionaleClinico: 'Risco de bloqueio AV de alto grau e bradicardia sintomática.' },
  { id: 'stopp-a4', sistema: 'Cardiovascular', criterio: 'Nifedipino de liberação imediata para hipertensão', medicamentosAlvo: ['nifedipino'], condicao: 'Hipertensão arterial crônica', racionaleClinico: 'Picos de hipotensão, taquicardia reflexa, risco de AVC.', fonte: 'BEERS 2023' },
  // SNC
  { id: 'stopp-b1', sistema: 'SNC', criterio: 'Benzodiazepínicos em idoso com risco de queda', medicamentosAlvo: ['diazepam', 'clonazepam', 'lorazepam', 'alprazolam', 'midazolam'], condicao: 'Histórico de queda no último ano', racionaleClinico: 'BZD → sedação, ataxia, reação lenta → queda. Risco fratura de fêmur ↑ 60%.' },
  { id: 'stopp-b2', sistema: 'SNC', criterio: 'Antipsicótico em parkinsonismo', medicamentosAlvo: ['haloperidol', 'risperidona', 'olanzapina'], condicao: 'Diagnóstico de doença de Parkinson', racionaleClinico: 'Bloqueio dopaminérgico → piora do parkinsonismo.' },
  { id: 'stopp-b3', sistema: 'SNC', criterio: 'Anticolinérgico em demência', medicamentosAlvo: ['oxibutinina', 'difenidramina', 'amitriptilina', 'prometazina'], condicao: 'Diagnóstico de demência', racionaleClinico: 'Anticolinérgicos pioram déficit cognitivo em pacientes com demência.' },
  { id: 'stopp-b4', sistema: 'SNC', criterio: 'Opioide sem proteção intestinal', medicamentosAlvo: ['morfina', 'tramadol', 'codeína', 'oxicodona'], condicao: 'Constipação crônica', racionaleClinico: 'Opioide → reduz motilidade intestinal. Necessário laxativo osmótico profilático (PEG, lactulose).' },
  // Gastrointestinal
  { id: 'stopp-c1', sistema: 'GI', criterio: 'IBP sem indicação em dose plena > 8 semanas', medicamentosAlvo: ['omeprazol', 'pantoprazol', 'lansoprazol', 'rabeprazol'], condicao: 'Ausência de DRGE erosiva, Barrett, úlcera ativa, uso de AINEs/AAS', racionaleClinico: 'Uso excessivo de IBP: hipomagnesemia, deficiência de B12, C. difficile, fraturas.' },
  { id: 'stopp-c2', sistema: 'GI', criterio: 'Metoclopramida em uso crônico', medicamentosAlvo: ['metoclopramida'], condicao: 'Uso > 12 semanas contínuas', racionaleClinico: 'Discinesia tardia irreversível — risco maior em idosos com uso prolongado.', fonte: 'BEERS 2023' },
  // Renal / Urológico
  { id: 'stopp-d1', sistema: 'Renal', criterio: 'AINE em DRC', medicamentosAlvo: ['ibuprofeno', 'naproxeno', 'diclofenaco', 'celecoxibe'], condicao: 'TFG < 50 mL/min/1,73m²', racionaleClinico: 'AINEs reduzem PGE2 renal → vasoconstrição aferente → IRA.' },
  { id: 'stopp-d2', sistema: 'Urológico', criterio: 'Anticolinérgico em HPB', medicamentosAlvo: ['oxibutinina', 'tolterodina', 'solifenacina'], condicao: 'Homem com HPB ou antecedente de retenção urinária', racionaleClinico: 'Anticolinérgico → relaxamento do detrusor → piora da retenção urinária.' },
  // Endócrino
  { id: 'stopp-e1', sistema: 'Endócrino', criterio: 'Sulfonilureia de longa ação em DM2 (J1)', medicamentosAlvo: ['glibenclamida', 'clorpropamida', 'glimepirida'], condicao: 'Idoso (≥ 65 anos) com DM2', racionaleClinico: 'Hipoglicemia prolongada e grave.' },
  { id: 'stopp-e2', sistema: 'Endócrino', criterio: 'Alvo de HbA1c < 7% em idoso frágil', medicamentosAlvo: ['insulina', 'sulfonilureia', 'glinida'], condicao: 'Demência, fragilidade grave (CFS ≥ 6), expectativa de vida < 5 anos', racionaleClinico: 'Hipoglicemia > dano que hiperglicemia em idosos frágeis. Individualizar o alvo.', fonte: 'Alvo glicêmico — diretriz de diabetes' },
  // Respiratório
  { id: 'stopp-f1', sistema: 'Respiratório', criterio: 'Benzodiazepínico em insuficiência respiratória aguda ou crônica (G4)', medicamentosAlvo: CLASSES.bzd, condicao: 'pO2 < 60 mmHg (8,0 kPa) e/ou pCO2 > 49 mmHg (6,5 kPa)', racionaleClinico: 'Depressão respiratória pode precipitar insuficiência respiratória.' },
  // Musculoesquelético
  { id: 'stopp-g1', sistema: 'Musculoesquelético', criterio: 'Corticoide sistêmico crônico sem osteoprotecção', medicamentosAlvo: ['prednisona', 'prednisolona', 'dexametasona'], condicao: 'Uso oral > 3 meses sem bisfosfonato + cálcio + vitamina D', racionaleClinico: 'Osteoporose corticoinducida: risco de fratura vertebral e fêmur.', fonte: 'START v3 H2' },
  // Função renal (seção E do STOPP v3), potássio, parkinsonismo e gota
  { id: 'stopp-dabigatrana', sistema: 'Renal', criterio: 'Dabigatrana com TFG < 30 (E2)', medicamentosAlvo: ['dabigatrana'], condicao: 'TFG < 30 mL/min/1,73m²', racionaleClinico: 'Acúmulo e risco de sangramento.' },
  { id: 'stopp-xa', sistema: 'Renal', criterio: 'Inibidor do fator Xa com TFG < 15 (E3)', medicamentosAlvo: ['rivaroxabana', 'apixabana', 'edoxabana'], condicao: 'TFG < 15 mL/min/1,73m²', racionaleClinico: 'Risco de sangramento.' },
  { id: 'stopp-colchicina', sistema: 'Renal', criterio: 'Colchicina na insuficiência renal grave (E5: TFG < 10; bula: < 15)', medicamentosAlvo: ['colchicina'], condicao: 'TFG < 15 mL/min/1,73m² (limite da bula)', racionaleClinico: 'Toxicidade por colchicina.' },
  { id: 'stopp-espironolactona', sistema: 'Renal', criterio: 'Espironolactona com TFG < 30 (E7)', medicamentosAlvo: ['espironolactona'], condicao: 'TFG < 30 mL/min/1,73m²', racionaleClinico: 'Risco de hipercalemia grave.' },
  { id: 'stopp-nitrofurantoina', sistema: 'Renal', criterio: 'Nitrofurantoína com TFG < 45 (E8)', medicamentosAlvo: ['nitrofurantoína'], condicao: 'TFG < 45 mL/min/1,73m²', racionaleClinico: 'Maior risco de toxicidade.' },
  { id: 'stopp-metotrexato', sistema: 'Renal', criterio: 'Metotrexato com TFG < 30 (E10)', medicamentosAlvo: ['metotrexato'], condicao: 'TFG < 30 mL/min/1,73m²', racionaleClinico: 'Acúmulo e mielotoxicidade.' },
  { id: 'stopp-ieca-bra-k', sistema: 'Cardiovascular', criterio: 'IECA ou BRA com potássio > 5,5 mmol/L (B12)', medicamentosAlvo: ['enalapril', 'captopril', 'ramipril', 'lisinopril', 'perindopril', 'benazepril', 'losartana', 'valsartana', 'olmesartana', 'candesartana', 'telmisartana', 'irbesartana'], condicao: 'Potássio sérico > 5,5 mmol/L', racionaleClinico: 'Agrava a hipercalemia.' },
  { id: 'stopp-metoclopramida-parkinson', sistema: 'GI', criterio: 'Metoclopramida no parkinsonismo (F1)', medicamentosAlvo: ['metoclopramida'], condicao: 'Doença de Parkinson ou parkinsonismo', racionaleClinico: 'Piora dos sintomas parkinsonianos.' },
  { id: 'stopp-gota-cronica', sistema: 'Musculoesquelético', criterio: 'AINE ou colchicina por mais de 3 meses na gota, sem hipouricemiante (H6)', medicamentosAlvo: ['colchicina', 'ibuprofeno', 'naproxeno', 'diclofenaco', 'indometacina', 'celecoxibe', 'meloxicam', 'cetoprofeno'], condicao: 'Uso > 3 meses na gota sem contraindicação a inibidor da xantina oxidase (ex.: alopurinol)', racionaleClinico: 'O inibidor da xantina oxidase é a primeira escolha na prevenção.' },
];

// ─── START v3 (Screening Tool to Alert to Right Treatment) ────

export const START_V3: StartItem[] = [
  // Cardiovascular
  { id: 'start-a1', sistema: 'Cardiovascular', indicacao: 'Anticoagulação oral em FA, inclusive paroxística', medicamentosRecomendados: ['apixabana', 'rivaroxabana', 'dabigatrana', 'varfarina'], condicao: 'FA + escore CHA₂DS₂-VA ≥ 2 (SBC 2025)', racionaleClinico: 'Reduz AVC em até 70% — superioridade dos NOACs vs varfarina confirmada.' },
  { id: 'start-a2', sistema: 'Cardiovascular', indicacao: 'Betabloqueador em IC com FE reduzida', medicamentosRecomendados: ['carvedilol', 'bisoprolol', 'metoprolol succinato'], condicao: 'IC sistólica (FE < 40%) clinicamente estável', racionaleClinico: 'Reduz mortalidade cardiovascular em 35%.' },
  { id: 'start-a3', sistema: 'Cardiovascular', indicacao: 'IECA ou BRA em IC com FE reduzida', medicamentosRecomendados: ['enalapril', 'lisinopril', 'ramipril', 'valsartan', 'sacubitril/valsartan'], condicao: 'IC sistólica (FE < 40%) + sem contraindicação (K > 5,5, creat > 220)', racionaleClinico: 'Pilar do tratamento da IC: reduz hospitalização e mortalidade.' },
  { id: 'start-a4', sistema: 'Cardiovascular', indicacao: 'Estatina em DAC estabelecida', medicamentosRecomendados: ['rosuvastatina', 'atorvastatina'], condicao: 'Doença coronariana, AVC isquêmico ou DAP documentada, sem terminalidade', racionaleClinico: 'Prevenção secundária: redução de ~25% em eventos CV maiores.' },
  { id: 'start-a5', sistema: 'Cardiovascular', indicacao: 'AAS (baixa dose) em DAC estabelecida', medicamentosRecomendados: ['ácido acetilsalicílico 100 mg'], condicao: 'Coronariopatia, AVC isquêmico ou DAP — sem sangramento ativo', racionaleClinico: 'Prevenção secundária com benefício claramente estabelecido.' },
  // Respiratório
  { id: 'start-b1', sistema: 'Respiratório', indicacao: 'β2-agonista de longa ação + corticoide inalatório em DPOC grave', medicamentosRecomendados: ['salmeterol/fluticasona', 'formoterol/budesonida', 'indacaterol/mometasona'], condicao: 'DPOC GOLD 3–4 com ≥ 2 exacerbações/ano e eosinófilos > 300/µL', racionaleClinico: 'Reduz exacerbações e melhora QV.' },
  { id: 'start-b2', sistema: 'Respiratório', indicacao: 'Anticolinérgico de longa ação (LAMA) em DPOC', medicamentosRecomendados: ['tiotrópio', 'umeclidínio', 'glicopirrônio'], condicao: 'DPOC GOLD 2–4 sem contraindicação', racionaleClinico: 'Melhora função pulmonar, reduz exacerbações.' },
  // Endócrino
  { id: 'start-c1', sistema: 'Endócrino', indicacao: 'Vitamina D + Cálcio em osteoporose/fragilidade', medicamentosRecomendados: ['colecalciferol 1000–2000 UI/dia', 'carbonato de cálcio 500 mg/dia'], condicao: '≥ 65 anos com risco de queda ou T-score < -2,5', racionaleClinico: 'Reduz risco de queda e fratura em idosos.' },
  { id: 'start-c2', sistema: 'Endócrino', indicacao: 'Bisfosfonato em osteoporose estabelecida', medicamentosRecomendados: ['alendronato', 'risedronato', 'ácido zoledrônico'], condicao: 'Fratura por fragilidade prévia ou T-score < -2,5 em idosa pós-menopausa', racionaleClinico: 'Reduz fratura vertebral em 50–70% e fratura de quadril em 40%.' },
  { id: 'start-c3', sistema: 'Endócrino', indicacao: 'Metformina como 1ª linha em DM2 sem DRC grave', medicamentosRecomendados: ['metformina'], condicao: 'DM2 + TFG > 30 mL/min/1,73m²', racionaleClinico: 'Eficácia metabólica + benefício cardiovascular + baixo custo.' },
  // Neurológico
  { id: 'start-d1', sistema: 'Neurológico', indicacao: 'Antiparkinsoniano em DP não tratada', medicamentosRecomendados: ['levodopa/carbidopa', 'pramipexol', 'rasagilina'], condicao: 'Diagnóstico de Doença de Parkinson com impacto funcional', racionaleClinico: 'Melhora função motora e qualidade de vida.' },
  { id: 'start-d2', sistema: 'Neurológico', indicacao: 'Inibidor de colinesterase em demência de Alzheimer leve-moderada', medicamentosRecomendados: ['donepezila', 'rivastigmina', 'galantamina'], condicao: 'Doença de Alzheimer ou Parkinson com demência (MMSE 10–26)', racionaleClinico: 'Melhora modesta mas consistente na cognição e função. Único tratamento aprovado.' },
  // Gastrointestinal
  { id: 'start-e1', sistema: 'GI', indicacao: 'Proteção gástrica em AINE crônico', medicamentosRecomendados: ['omeprazol', 'pantoprazol', 'misoprostol'], condicao: 'AINE regular por > 4 semanas', racionaleClinico: 'Reduz risco de úlcera péptica e sangramento GI em 80% quando associado a AINE.' },
  // Imunológico
  { id: 'start-f1', sistema: 'Vacinação', indicacao: 'Vacina pneumocócica (PCV15 + PPSV23)', medicamentosRecomendados: ['PCV15/PCV20 + PPSV23'], condicao: '≥ 65 anos sem vacinação prévia documentada', racionaleClinico: 'Reduz pneumonia bacteriana invasiva em idosos.' },
  { id: 'start-f2', sistema: 'Vacinação', indicacao: 'Vacina influenza anual', medicamentosRecomendados: ['vacina influenza tetravalente (dose alta ≥ 65 anos)'], condicao: '≥ 65 anos — vacinar anualmente', racionaleClinico: 'Reduz hospitalização por influenza em 30–70% em idosos.' },
];

// ─── CARGA ANTICOLINÉRGICA (ACB Score) ───────────────────────

export const ANTICHOLINERGIC_BURDEN: Record<string, number> = {
  // Score 3 (alto)
  amitriptilina: 3, clomipramina: 3, imipramina: 3, nortriptilina: 3,
  difenidramina: 3, prometazina: 3, doxilamina: 3, clorfeniramina: 3,
  oxibutinina: 3, tolterodina: 3, solifenacina: 3, fesoterodina: 3,
  biperideno: 3, triexifenidila: 3, benztropina: 3,
  clorpromazina: 3, tioridazina: 3, clozapina: 3,
  atropina: 3, escopolamina: 3,
  // Score 2 (moderado)
  paroxetina: 2, olanzapina: 2, quetiapina: 2,
  loperamida: 2, hioscina: 2,
  // Score 1 (baixo)
  furosemida: 1, digoxina: 1, nifedipino: 1,
  prednisolona: 1, metoprolol: 1, atenolol: 1,
  ranitidina: 1, cimetidina: 1, metoclopramida: 1,
  haloperidol: 1, risperidona: 1,
  codeína: 1, tramadol: 1,
};

export function calcAnticholinergicBurden(medicamentos: string[]): {
  score: number;
  risco: 'baixo' | 'moderado' | 'alto';
  medicamentosContribuintes: { nome: string; score: number }[];
  recomendacao: string;
} {
  const contribuintes = medicamentos
    .map(m => ({ nome: m, score: ANTICHOLINERGIC_BURDEN[m.toLowerCase()] ?? 0 }))
    .filter(x => x.score > 0);
  const score = contribuintes.reduce((s, x) => s + x.score, 0);
  const risco = score >= 3 ? 'alto' : score >= 2 ? 'moderado' : 'baixo';
  const recomendacao =
    risco === 'alto' ? 'Rever urgentemente — ACB ≥ 3 associado a déficit cognitivo, delirium e quedas. Substituir por alternativas sem atividade anticolinérgica.' :
    risco === 'moderado' ? 'Avaliar possibilidade de deprescrição ou substituição.' :
    'Carga aceitável — manter monitoramento clínico.';
  return { score, risco, medicamentosContribuintes: contribuintes, recomendacao };
}

// ─── CLINICAL FRAILTY SCALE (CFS) ─────────────────────────────

export const FRAILTY_SCALE: FrailtyResult[] = [
  { score: 1, categoria: 'Muito ativo', descricao: 'Robusto, ativo, motivado e enérgico. Exerce atividade física regular.', implicacoesTerapeuticas: ['Metas glicêmicas e pressóricas convencionais', 'Nenhuma restrição de medicamentos por fragilidade'] },
  { score: 2, categoria: 'Bem', descricao: 'Sem doenças ativas. Exercita-se ou é muito ativo occasionalmente.', implicacoesTerapeuticas: ['Tratamento pleno conforme guidelines', 'Rastreamento oncológico conforme idade'] },
  { score: 3, categoria: 'Bem (com comorbidades tratadas)', descricao: 'Sintomas de doença bem controlados, mas menos ativo que grau 1–2.', implicacoesTerapeuticas: ['Atenção às interações medicamentosas', 'Rever polifarmácia anualmente'] },
  { score: 4, categoria: 'Vulnerável', descricao: 'Não depende para AVDs, mas refere lentidão e/ou cansaço.', implicacoesTerapeuticas: ['Metas terapêuticas levemente relaxadas', 'Vacinas em dia', 'Revisar indicação de cada medicamento'] },
  { score: 5, categoria: 'Levemente frágil', descricao: 'Evidente lentidão. Dependência em IAVDs (finanças, transporte, tarefas domésticas).', implicacoesTerapeuticas: ['Evitar hipoglicemia: HbA1c alvo < 8,0 a 8,5% (SBD 2026)', 'PAS alvo < 140 mmHg (não < 120)', 'Iniciar revisão de polifarmácia'] },
  { score: 6, categoria: 'Moderadamente frágil', descricao: 'Dependência nas AVDs básicas. Pode ter incontinência.', implicacoesTerapeuticas: ['HbA1c alvo < 8,5% (SBD 2026)', 'PAS alvo < 150 mmHg', 'Avaliar deprescrição ativa', 'Fisioterapia/prevenção de quedas'] },
  { score: 7, categoria: 'Gravemente frágil', descricao: 'Totalmente dependente. Doença estável ou em progressão lenta.', implicacoesTerapeuticas: ['Suspender estatinas, AAS prevenção primária, rastreamento oncológico', 'Sem meta de HbA1c; evitar hiperglicemia sintomática e hipoglicemia (SBD 2026)', 'Focar em conforto e qualidade de vida'] },
  { score: 8, categoria: 'Muito gravemente frágil', descricao: 'Completamente dependente, próximo ao fim da vida.', implicacoesTerapeuticas: ['Cuidados paliativos', 'Suspender prevenção primária e secundária distante', 'Manter apenas medicamentos de conforto'] },
  { score: 9, categoria: 'Fase terminal', descricao: 'Expectativa de vida < 6 meses.', implicacoesTerapeuticas: ['Suspender todos os medicamentos não voltados ao conforto', 'Priorizar controle de dor, dispneia e sintomas'] },
];

export function assessFrailty(score: number): FrailtyResult {
  return FRAILTY_SCALE.find(f => f.score === score) ?? FRAILTY_SCALE[3];
}

// ─── DETECÇÃO DE POLIFARMÁCIA ─────────────────────────────────

export function detectPolypharmacy(medicamentos: string[]): {
  n: number;
  classificacao: 'normal' | 'polifarmacia' | 'hiperpolifarmacia';
  alerta: string;
  acaoRecomendada: string;
} {
  const n = medicamentos.length;
  if (n >= 10) return {
    n, classificacao: 'hiperpolifarmacia',
    alerta: `Hiperpolifarmácia: ${n} medicamentos ativos`,
    acaoRecomendada: 'Revisão urgente com critérios STOPP/START. Identificar duplicidades terapêuticas, prescrições em cascata e medicamentos sem indicação atual.',
  };
  if (n >= 5) return {
    n, classificacao: 'polifarmacia',
    alerta: `Polifarmácia: ${n} medicamentos ativos`,
    acaoRecomendada: 'Revisão semestral. Aplicar STOPP/Beers. Identificar medicamentos passíveis de deprescrição.',
  };
  return {
    n, classificacao: 'normal',
    alerta: `${n} medicamentos — sem critério de polifarmácia`,
    acaoRecomendada: 'Monitoramento clínico de rotina.',
  };
}

// ─── ALGORITMO DE DEPRESCRIÇÃO ────────────────────────────────

export const DEPRESCRIBING_PROTOCOLS: Record<string, {
  nome: string;
  prioridade: 'alta' | 'media' | 'baixa';
  razao: string;
  reducaoGradual: boolean;
  esquema?: string;
  monitoramento: string;
}> = {
  'benzodiazepínico': {
    nome: 'Benzodiazepínico',
    prioridade: 'alta',
    razao: 'Risco de quedas, delirium, dependência. Sem benefício em insônia crônica após 4 semanas.',
    reducaoGradual: true,
    esquema: 'Reduzir 25% da dose a cada 2 semanas. Trocar por BZD de meia-vida curta (lorazepam) antes de reduzir. Total: 8–16 semanas.',
    monitoramento: 'Sintomas de abstinência (ansiedade, sudorese, tremor). Sono subjetivo.',
  },
  'ibp': {
    nome: 'Inibidor de Bomba de Prótons',
    prioridade: 'media',
    razao: 'Uso sem indicação clara > 8 semanas. Risco de hipomagnesemia, C. difficile, fraturas.',
    reducaoGradual: true,
    esquema: 'Reduzir dose pela metade por 4 semanas → então dia alternado por 4 semanas → suspender. Sintomas de rebote: reassegurar e manter desmame.',
    monitoramento: 'Sintomas de refluxo/dispepsia. Hipomagnesemia se uso > 1 ano.',
  },
  'estatina': {
    nome: 'Estatina',
    prioridade: 'media',
    razao: 'Prevenção primária em ≥ 75 anos frágeis com expectativa de vida < 5 anos: benefício incerto.',
    reducaoGradual: false,
    esquema: 'Pode-se suspender diretamente. Discutir com paciente/família.',
    monitoramento: 'Sintomas musculares após reinício se necessário.',
  },
  'anti-hipertensivo': {
    nome: 'Anti-hipertensivo (1+ agentes)',
    prioridade: 'media',
    razao: 'Hipotensão ortostática, quedas. PAS < 130 em idoso frágil aumenta mortalidade.',
    reducaoGradual: true,
    esquema: 'Reduzir um agente por vez. Começar pelo mais recente ou pelo de maior dose. Monitorar PA em 2 semanas.',
    monitoramento: 'PA em posição supina e após 1–3 min em pé. Sintomas ortostáticos.',
  },
  'sulfonilureia': {
    nome: 'Sulfonilureia',
    prioridade: 'alta',
    razao: 'Hipoglicemia grave em idosos com alimentação irregular, DRC ou hepatopatia.',
    reducaoGradual: false,
    esquema: 'Substituir por DPP-4 inibidor ou ajustar para glicazida se sulfonilureia for necessária.',
    monitoramento: 'Glicemia em jejum e HbA1c. Sintomas de hipoglicemia.',
  },
  'antipsicótico': {
    nome: 'Antipsicótico (demência)',
    prioridade: 'alta',
    razao: 'Mortalidade aumentada, AVC, parkinsonismo farmacológico. Indicação off-label em demência.',
    reducaoGradual: true,
    esquema: 'Reduzir 25% a cada 2 semanas se BPSD controlado por ≥ 3 meses. Manter se psicose ou agressividade grave.',
    monitoramento: 'Comportamento, sintomas extrapiramidais, sedação.',
  },
};

export function generateDeprescribingPlan(
  profile: PatientProfile,
): DeprescribingPlan[] {
  const plans: DeprescribingPlan[] = [];
  const meds = medsDe(profile);
  // RM-108: as chaves são nomes de CLASSE e eram comparadas com o nome do fármaco ("diazepam" nunca casava).
  const fragil = profile.fragilidadeScore !== undefined && profile.fragilidadeScore >= 5;
  const REGRAS: Record<string, { farmacos: string[]; aplica: boolean }> = {
    'benzodiazepínico': { farmacos: CLASSES.bzd, aplica: true },
    'ibp': { farmacos: CLASSES.ibp, aplica: true },
    'sulfonilureia': { farmacos: CLASSES.sulfonilureia, aplica: true },
    'antipsicótico': { farmacos: CLASSES.antipsicotico, aplica: !temDiag(profile, /esquizofrenia|bipolar/) },
    // Só entram com o critério que o próprio texto do protocolo exige.
    'estatina': { farmacos: CLASSES.estatina, aplica: fragil && profile.idadeAnos >= 75 },
    'anti-hipertensivo': { farmacos: CLASSES.antiHipertensivo, aplica: fragil || !!profile.quedaUltimoAno },
  };

  for (const [key, proto] of Object.entries(DEPRESCRIBING_PROTOCOLS)) {
    const regra = REGRAS[key];
    const found = regra?.aplica ? usa(meds, regra.farmacos) : undefined;
    if (found) {
      plans.push({
        medicamentoId: found,
        medicamentoNome: proto.nome,
        prioridade: proto.prioridade,
        razao: proto.razao,
        estrategia: proto.esquema ?? 'Consultar protocolo específico',
        monitoramento: proto.monitoramento,
        reducaoGradual: proto.reducaoGradual,
      });
    }
  }

  // Priorizar por: alta > media > baixa
  return plans.sort((a, b) =>
    (a.prioridade === 'alta' ? 0 : a.prioridade === 'media' ? 1 : 2) -
    (b.prioridade === 'alta' ? 0 : b.prioridade === 'media' ? 1 : 2)
  );
}

// ─── AJUSTE GERIÁTRICO DE DOSE ("Start Low, Go Slow") ─────────

export interface GeriatricDoseAdjustment {
  classe: string;
  principio: string;
  doseInicial: string;
  ajusteRenal?: string;
  ajusteHepatico?: string;
  observacao?: string;
}

export const GERIATRIC_DOSE_PRINCIPLES: GeriatricDoseAdjustment[] = [
  { classe: 'Benzodiazepínico', principio: 'Se absolutamente necessário: metade da dose adulta', doseInicial: '50% da dose usual adulto', ajusteRenal: 'Não necessário (metabolismo hepático)', observacao: 'Lorazepam preferível (metabolismo direto por conjugação — sem acúmulo)' },
  { classe: 'IECA/BRA', principio: 'Iniciar com 50% da dose usual. Titular lentamente', doseInicial: 'Enalapril 2,5 mg/dia → titular até 10 mg', ajusteRenal: 'TFG < 30: reduzir 50%; monitorar K e creatinina', observacao: 'Risco de hipercalemia e IRA em DRC' },
  { classe: 'Diurético tiazídico', principio: 'HCTZ ou clortalidona — iniciar dose baixa', doseInicial: 'Clortalidona 12,5 mg/dia ou HCTZ 12,5 mg/dia', ajusteRenal: 'Tiazídicos perdem eficácia se TFG < 30 — trocar por furosemida', observacao: 'Hiponatremia dilucional mais comum em idosas' },
  { classe: 'Opioide', principio: '"Start low, go slow" — reduzir 25–50% em idosos', doseInicial: 'Morfina 2,5 mg VO 4/4h (vs 5–10 mg em adultos)', ajusteRenal: 'DRC: evitar morfina (metabólitos ativos acumulam). Preferir hidromorfona.', observacao: 'Sempre prescrever laxativo junto' },
  { classe: 'Antidepressivo ISRS', principio: 'Dose usual eficaz — monitorar hiponatremia', doseInicial: 'Sertralina 25–50 mg → 50–100 mg. Escitalopram 5–10 mg → 10 mg.', ajusteRenal: 'Ajuste não necessário', observacao: 'Paroxetina: alta atividade anticolinérgica — evitar em idosos' },
  { classe: 'Anticoagulante (NOAC)', principio: 'Dose reduzida em ≥ 80 anos ou peso < 60 kg', doseInicial: 'Apixabana 2,5 mg 2×/dia se ≥ 2: idade ≥ 80 anos, peso ≤ 60 kg, creat ≥ 1,5', ajusteRenal: 'Dabigatrana: evitar se TFG < 30. Rivaroxabana e apixabana: reduzir se TFG 15–50', observacao: 'Monitorar função renal a cada 6–12 meses' },
];

// ─── RASTREAMENTO DE PIM (Potentially Inappropriate Medications) ─

/** Casa um item de Beers com os medicamentos em uso. "incerto" = a regra depende de dado que o texto não traz. */
function casarBeers(beers: BeersItem, meds: string[]): { medicamento: string; incerto?: string } | null {
  if (beers.id === 'beers-opios-13') {
    const o = usa(meds, CLASSES.opioide), b = usa(meds, CLASSES.bzd);
    return o && b ? { medicamento: `${o} + ${b}` } : null;
  }
  for (const bruto of beers.medicamentos) {
    const alvo = norm(bruto);
    const porDose = /^(.*?)\s*>\s*(\d+)\s*mg$/.exec(alvo);
    if (porDose) {
      const med = meds.find(m => contem(m, porDose[1]));
      if (!med) continue;
      const dose = /(\d+(?:[.,]\d+)?)\s*mg/.exec(med);
      if (!dose) return { medicamento: med, incerto: `dose (a regra vale acima de ${porDose[2]} mg)` };
      if (Number(dose[1].replace(',', '.')) > Number(porDose[2])) return { medicamento: med };
      continue;
    }
    if (alvo.startsWith('nifedipino')) {
      const med = meds.find(m => contem(m, 'nifedipino'));
      if (!med || /retard|oros|\bxl\b|prolongada/.test(med)) continue;
      return /comum|sublingual|imediata/.test(med) ? { medicamento: med } : { medicamento: med, incerto: 'apresentação (a regra vale para liberação imediata)' };
    }
    if (alvo.startsWith('insulina')) {
      if (usa(meds, CLASSES.insulinaBasal)) continue;
      const med = meds.find(m => contem(m, 'insulina'));
      if (med) return { medicamento: med, incerto: 'esquema de insulina (se é escala móvel e se há insulina basal)' };
      continue;
    }
    const med = meds.find(m => contem(m, alvo));
    if (med) return { medicamento: med };
  }
  return null;
}

export function screenPIMs(profile: PatientProfile): PIMResult[] {
  const results: PIMResult[] = [];
  const meds = medsDe(profile);

  // Beers screening
  for (const beers of BEERS_2023) {
    const achado = casarBeers(beers, meds);
    if (!achado) continue;
    const condicao = achado.incerto ? undefined : CONDICAO_BEERS[beers.id] ? CONDICAO_BEERS[beers.id](profile) : true;
    if (condicao === false) continue;
    results.push({
      tipo: 'beers',
      id: beers.id,
      medicamento: achado.medicamento,
      alerta: `[${beers.fonte ?? 'BEERS 2023'}] ${condicao ? '' : `Condição NÃO AVALIADA (falta dado: ${achado.incerto ?? DADO_BEERS[beers.id] ?? 'clearance de creatinina'}): `}${beers.risco}`,
      severidade: !condicao ? 'baixa' : beers.evidencia === 'forte' ? 'alta' : 'moderada',
      recomendacao: !condicao
        ? 'Completar o dado e reavaliar'
        : beers.excecoes
          ? `${beers.recomendacao.toUpperCase()} — exceto: ${beers.excecoes}`
          : beers.recomendacao.toUpperCase(),
    });
  }

  // STOPP screening
  for (const stopp of STOPP_V3) {
    const alvos = stopp.id === 'stopp-e2' ? ['insulina', ...CLASSES.sulfonilureia] : stopp.medicamentosAlvo;
    const drug = usa(meds, alvos);
    if (!drug) continue;
    const condicao = CONDICAO_STOPP[stopp.id]?.(profile, meds);
    if (condicao === false) continue;
    results.push({
      tipo: 'stopp',
      id: stopp.id,
      medicamento: drug,
      alerta: `[${stopp.fonte ?? 'STOPP v3'}] ${condicao ? '' : 'Condição NÃO AVALIADA — '}${stopp.criterio}: ${stopp.racionaleClinico}`,
      severidade: condicao ? 'alta' : 'baixa',
      recomendacao: condicao ? `Considerar suspensão ou substituição — ${stopp.condicao}` : `Verificar se se aplica: ${stopp.condicao}`,
    });
  }

  // START screening (alertas de omissão)
  for (const start of START_V3) {
    const indicado = start.medicamentosRecomendados.some(r =>
      r.split(/[/+]/).some(parte => { const nome = norm(parte).split(' ')[0]; return nome.length > 4 && meds.some(m => m.includes(nome)); })
    );
    if (!indicado) {
      const relevante =
        (start.id === 'start-a1' && temDiag(profile, /fibrilacao/)) ||
        (start.id === 'start-a2' && temDiag(profile, /insuficiencia cardiaca|\bicc?\b/)) ||
        (start.id === 'start-d2' && profile.demencia) ||
        false;
      if (relevante) {
        results.push({
          tipo: 'start',
          id: start.id,
          medicamento: start.medicamentosRecomendados[0],
          alerta: `[START v3] Medicamento potencialmente omitido: ${start.indicacao}`,
          severidade: 'moderada',
          recomendacao: `Considerar iniciar ${start.medicamentosRecomendados.join(' ou ')} — ${start.racionaleClinico}`,
        });
      }
    }
  }

  return results;
}

// ─── CALCULADORA DE COCKROFT-GAULT (para idosos) ─────────────
export function calcClCrCockcroft(
  idadeAnos: number,
  pesoKg: number,
  creatininaUmolL: number,
  sexo: 'M' | 'F',
): number {
  const creatMgDl = creatininaUmolL / 88.42;
  const base = ((140 - idadeAnos) * pesoKg) / (72 * creatMgDl);
  return sexo === 'F' ? base * 0.85 : base;
}
