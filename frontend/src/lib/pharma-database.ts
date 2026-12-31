// ============================================================
// PRESCREVE-AI — Banco Farmacológico para Prescrição Rápida
// Otimizado para busca instantânea e cálculo de doses
// ============================================================

export type DoseUnit = 'mg' | 'mcg' | 'g' | 'mL' | 'UI' | 'mg/kg' | 'mcg/kg' | 'mg/m²' | 'UI/kg' | 'gotas' | 'mg/dia' | 'mcg/dia' | 'mg/kg/dia' | 'L/min'
  | 'mcg/kg/min' | 'mcg/kg/h' | 'mg/kg/h' | 'mcg/h' | 'mcg/min' | 'UI/min' | 'UI/h' | 'mEq/kg' | 'mEq';
export type Via = 'VO' | 'IV' | 'IM' | 'SC' | 'Inalatório' | 'Tópico' | 'Retal' | 'Sublingual' | 'TD' | 'spray nasal' | 'Intratraqueal' | 'Intranasal';

export type DrugCategory =
  | 'cardiovascular' | 'antihipertensivo' | 'antidiabético' | 'respiratory'
  | 'antibiotico' | 'antifungico' | 'antiviral' | 'antiparasitario' | 'psiquiatria'
  | 'neurologico' | 'gastroenterologia' | 'analgesico' | 'antiinflamatorio'
  | 'hormonio' | 'oncologia' | 'imunossupressor' | 'pediatria' | 'neonatologia'
  | 'uti' | 'emergencia' | 'paliativo' | 'outro';

export interface QuickBrand {
  nome: string;
  laboratorio: string;
  concentracoes: string[];
  formas: string[];
  lab_id?: string; // referência ao lab-catalog
  // Campos de ligação ao catálogo verificado (preenchidos automaticamente via eurofarma-sync)
  produto_id?: string;
  bula_paciente?: string;
  bula_profissional?: string;
  verificado?: boolean; // true = dados do portal oficial Eurofarma
}

export interface PediatricDose {
  calculo: string;
  dose_por_kg: number;
  unidade: string;
  frequencia_divisoes: number;
  max_dose_dia: number;
  max_dose_dia_unidade: string;
  faixa_etaria: string;
  observacao?: string;
}

export interface RenalAdjustment {
  normal: string;
  tfg_60_30: string;
  tfg_30_15: string;
  tfg_lt_15: string;
  dialisavel: boolean;
}

export interface HepaticAdjustment {
  child_a: string;
  child_b: string;
  child_c: string;
}

/**
 * RM-108: um esquema posológico = UMA indicação + UMA via + UMA dose + UMA periodicidade. Substitui, para cálculo, os textos que reuniam vários regimes
 * ("400 mg 8/8h ou 10 mg/kg IV"), que o motor não calcula por não poder escolher um lado.
 * `habitual` precisa ser interpretável por `interpretarDoseAdulto`: valor ou faixa + unidade igual a `unidade` (ex.: "400 mg", "10–15 mg/kg", "25 mg/dia").
 */
export interface EsquemaPosologico {
  rotulo: string;                 // o que o médico lê ao escolher: "Herpes genital, 1º episódio (VO)"
  via: Via;
  habitual: string;
  max: string;                    // use "N mg/dia" quando for o máximo diário (é o que o motor consegue conferir)
  unidade: DoseUnit;
  frequencias: string[];          // o 1º item é o usado; um só regime por item
  instrucoes?: string;            // titulação, duração, velocidade de infusão
  clcr?: [number, number | null]; // faixa de ClCr (mL/min) em que o esquema é adequado: mínimo inclusivo, máximo exclusivo (null = sem limite)
  fonte?: string;                 // arquivo da bula ou URL efetivamente lida
}

export interface QuickDrug {
  id: string;
  molecula: string;
  nome_generico: string;
  sinonimos: string[]; // termos alternativos para busca
  categoria: DrugCategory;
  classe: string;
  subclasse?: string;
  indicacoes_principais: string[];

  dose_adulto: {
    habitual: string;
    min?: string;
    max: string;
    unidade: DoseUnit;
    via: Via;
    frequencias: string[];
    instrucoes?: string;
  };

  /** RM-108: quando presente, o médico escolhe o esquema antes do cálculo; `dose_adulto` fica como resumo textual. */
  esquemas?: EsquemaPosologico[];
  /** RM-108: posologia que depende da apresentação escolhida; tem precedência sobre `dose_adulto` no cálculo. */
  posologia_por_concentracao?: { concentracoes: string[]; habitual: string; unidade?: DoseUnit; frequencias: string[]; instrucoes?: string }[];
  dose_pediatrica?: PediatricDose;
  /**
   * RM-01 BAIXO-01: distingue "não se aplica" (fármaco de uso adulto) de "dose ausente".
   * 'nao_aplicavel' = sem indicação/uso pediátrico estabelecido nesta base;
   * ausência do campo com dose_pediatrica ausente = dose pediátrica a verificar.
   */
  uso_pediatrico?: 'nao_aplicavel';
  /**
   * RM-01 MED-01: quando a mesma molécula existe em múltiplos registros por contexto
   * clínico (ex.: midazolam geral vs UTI vs paliativo), este metadado torna a
   * duplicação INTENCIONAL e explícita — cada registro preserva a dose do seu
   * contexto (não consolidar/mesclar, sob risco de perder posologia específica).
   */
  indicacao_contexto?: string;
  ajuste_renal?: RenalAdjustment;
  ajuste_hepatico?: HepaticAdjustment;

  contraindicacoes_rapidas: string[];
  interacoes_importantes: InteractionRule[];
  alertas_especiais: string[];
  uso_gestante: 'seguro' | 'risco' | 'contraindicado' | 'avaliar';
  uso_lactante: 'seguro' | 'risco' | 'contraindicado' | 'avaliar';

  marcas: QuickBrand[];

  // ─── Campos opcionais — Infectologia ───────────────────────
  espectro?: string[];
  mic_breakpoints?: Record<string, string>;
  resistencia?: string[];
  guidelines_referencia?: string[];

  // ─── Campos opcionais — Neurologia/Psiquiatria ─────────────
  beers_criteria?: string;   // AGS Beers 2023 — risco em idosos
  stopp?: string;            // STOPP v3 2023 — prescrição potencialmente inapropriada
  start?: string;            // START v3 2023 — omissão potencialmente inapropriada
  pgx_genes?: string[];      // genes farmacogenômicos relevantes (CPIC/PharmGKB)

  // ─── Campos opcionais — Farmacologia / Evidência ───────────
  atc_code?: string;                             // Código ATC (ex: 'A10BA02')
  nivel_evidencia?: 'A' | 'B' | 'C';            // Nível de evidência da indicação principal
  grau_recomendacao?: 'I' | 'IIa' | 'IIb' | 'III'; // Grau de recomendação
  monitoramento?: string[];                      // Parâmetros a monitorar (ex: ['K+', 'Creatinina'])
  doi_referencia?: string;                       // DOI do guideline principal
  pmid_referencia?: number;                      // PMID do guideline principal
}

export interface InteractionRule {
  com: string; // molecule name
  severidade: 'leve' | 'moderada' | 'grave' | 'contraindicado';
  descricao: string;
}

// ─── IMPORTAÇÃO DO CATÁLOGO VERIFICADO EUROFARMA ──────────────
// A biblioteca importa os produtos oficiais e substitui as marcas hardcoded
import { EUROFARMA_CATALOG, normMol } from './eurofarma-sync';
import { BULA_DE_ORIGEM } from './eurofarma-catalogo-bulas';
import type { ProdutoComercial } from './types';
import { getAllLabProducts } from './lab-catalog';
import { resolveLaboratory } from './governance/data-governance';
import { EVIDENCE_DB } from './evidence-engine';
import { PHARMA_DB_CARDIO } from './pharma-database-cardio';
import { PHARMA_DB_ENDO } from './pharma-database-endo';
import { PHARMA_DB_INFECTOLOGY_AB } from './pharma-database-infectology-ab';
import { PHARMA_DB_INFECTOLOGY_AF } from './pharma-database-infectology-af';
import { PHARMA_DB_PULMO_A } from './pharma-database-pulmo-a';
import { PHARMA_DB_PULMO_B } from './pharma-database-pulmo-b';
import { PHARMA_DB_NEURO_A } from './pharma-database-neuro-a';
import { PHARMA_DB_NEURO_B } from './pharma-database-neuro-b';
import { PHARMA_DB_GASTRO_A, HP_BR_2026, HP_TRIPLICE_BULA } from './pharma-database-gastro-a';
import { PHARMA_DB_NEFRO } from './pharma-database-nefro';
import { PHARMA_DB_PEDIATRIA } from './pharma-database-pediatria';
import { PHARMA_DB_GINECO } from './pharma-database-gineco';
import { PHARMA_DB_ONCO } from './pharma-database-onco';
import { PHARMA_DB_ICU } from './pharma-database-icu';
import { PHARMA_DB_PALLIATIVE, OPIOIDE_LONGO_PRAZO } from './pharma-database-palliative';
import { PHARMA_DB_RM54_GAPS } from './pharma-database-rm54-gaps';
import { PHARMA_DB_RM69_COMBOS } from './pharma-database-rm69-combos';
import { RM108_ESSENCIAIS } from './pharma-database-rm108-essenciais';
import { RM110_GINECO } from './pharma-database-rm110-gineco';
import { RM110_INFECTO } from './pharma-database-rm110-infecto';

/**
 * RM-108: produtos do catálogo cuja bula profissional foi aberta nesta auditoria E cujas apresentações conferem com ela. Só estes recebem o selo
 * `verificado`; antes, a fusão marcava como verificado todo produto de qualquer laboratório, com ou sem bula. Fora da lista ⇒ "não verificado",
 * o que não significa que o dado esteja errado.
 */
const PRODUTOS_COM_BULA_LIDA: ReadonlySet<string> = new Set([
  'euro-valsartana-80', 'euro-bisoprolol-5', 'euro-noex-200', 'euro-afetus', 'euro-sertralina-50', 'euro-escitalopram-10', 'euro-venlafaxina-75',
  'euro-carbolitium-300', 'euro-astro-500', 'euro-astro-sus', 'euro-prednisolona-20', 'euro-antara', 'euro-attenze-10', 'euro-bup', 'euro-bup-xl',
  'euro-heimer', 'euro-ruva', 'euro-domperix', 'euro-ventus', 'euro-glif', 'euro-extensior', 'euro-poviztra', 'euro-betes', 'euro-esio', 'euro-coques',
  'euro-proflam', 'euro-dualgi', 'euro-bicerto', 'euro-gesico', 'euro-gesico-duo', 'euro-dep', 'euro-vod', 'euro-esc-odt', 'euro-pondera-xr', 'euro-riss',
  'euro-prysma', 'euro-turno', 'euro-turno-sl', 'euro-turno-xr', 'euro-amato', 'euro-pisa', 'euro-betina', 'euro-versa', 'euro-saliprevi', 'euro-vascor-mr',
  'euro-altiva', 'euro-ebastel', 'euro-piemonte-sache', 'euro-vilaxy', 'euro-azox', 'euro-praiva-comp', 'euro-reuplaq', 'euro-dorto', 'euro-amalfi',
  'euro-duomo', 'euro-voric',
]);

function produtoToQuickBrand(p: ProdutoComercial): QuickBrand {
  const formas = [...new Set(p.apresentacoes.map((a: { forma_farmaceutica: string }) => {
    const f = a.forma_farmaceutica.replace(/_/g, ' ');
    return f.charAt(0).toUpperCase() + f.slice(1);
  }))] as string[];
  // RM-01 (ALTO-02/03): deriva o laboratório real do produto via registro canônico
  // RM-00, em vez de fixar 'Eurofarma' — esta função também converte produtos de
  // outros labs no Passo 2 (enrichWithAllLabs).
  const lab = resolveLaboratory(p.lab_id);
  return {
    nome: p.nome_comercial,
    laboratorio: lab.nome,
    concentracoes: [...new Set(p.apresentacoes.map((a: { concentracao: string }) => a.concentracao))],
    formas,
    lab_id: lab.slug || p.lab_id,
    produto_id: p.id,
    bula_paciente: p.link_bula_paciente,
    bula_profissional: p.link_bula_profissional,
    verificado: PRODUTOS_COM_BULA_LIDA.has(p.id) || p.id in BULA_DE_ORIGEM,
  };
}

// ─── BANCO DE MEDICAMENTOS ─────────────────────────────────────

export const PHARMA_DB: QuickDrug[] = [

  // ── RM-24: agente antes ausente no PHARMA_DB (dados verificados em fonte) ──
  {
    id: 'prednisona',
    molecula: 'Prednisona',
    nome_generico: 'Prednisona',
    sinonimos: ['meticorten', 'prednisona', 'corticoide oral', 'corticosteroide', 'glicocorticoide'],
    categoria: 'imunossupressor',
    classe: 'Corticosteroide sistêmico',
    subclasse: 'Glicocorticoide de ação intermediária — pró-fármaco (ativado em prednisolona no fígado)',
    indicacoes_principais: ['Doenças inflamatórias/autoimunes', 'Exacerbação de asma/DPOC', 'Reações alérgicas graves', 'Imunossupressão', 'Doenças reumatológicas'],
    dose_adulto: {
      habitual: '5–60 mg/dia (conforme indicação)',
      min: '5 mg/dia',
      max: '1–2 mg/kg/dia (agudo)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['1x/dia (manhã)'],
      instrucoes: 'Tomar pela manhã (ritmo circadiano). Cursos > 2–3 semanas exigem desmame gradual (supressão adrenal). Proteção gástrica se associado a AINE.',
    },
    atc_code: 'H02AB07',
    ajuste_renal: { normal: 'Dose padrão', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Preferir prednisolona (prednisona depende de ativação hepática)' },
    contraindicacoes_rapidas: [
      'Infecção fúngica sistêmica',
      'Hipersensibilidade',
      'Vacinas de vírus vivo em dose imunossupressora (≥ 20 mg/dia por ≥ 2 semanas)',
    ],
    interacoes_importantes: [
      { com: 'AINEs', severidade: 'moderada', descricao: 'Risco aumentado de úlcera/sangramento gastrointestinal — associar IBP' },
      { com: 'Indutores de CYP3A4 (rifampicina, fenitoína, carbamazepina)', severidade: 'moderada', descricao: 'Reduzem a eficácia do corticoide' },
      { com: 'Hipoglicemiantes / insulina', severidade: 'moderada', descricao: 'Hiperglicemia — ajustar antidiabético' },
      { com: 'Diuréticos espoliadores de potássio', severidade: 'moderada', descricao: 'Hipocalemia aditiva' },
      { com: 'Vacinas de vírus vivo', severidade: 'grave', descricao: 'Risco de doença vacinal em imunossuprimidos — contraindicado em dose alta' },
    ],
    alertas_especiais: [
      'Uso > 2–3 semanas: desmame gradual (supressão do eixo HHA)',
      'Monitorar glicemia, PA, potássio e densidade óssea em uso crônico',
      'Pró-fármaco: usar prednisolona na hepatopatia grave (ativação hepática)',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'seguro',
    marcas: [
      { nome: 'Meticorten', laboratorio: 'Mantecorp', concentracoes: ['5 mg', '20 mg'], formas: ['Comprimido'] },
      { nome: 'Prednisona EMS', laboratorio: 'EMS', concentracoes: ['5 mg', '20 mg'], formas: ['Comprimido'], lab_id: 'ems' },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // CARDIOVASCULAR — ANTIHIPERTENSIVOS
  // ══════════════════════════════════════════════════════════

  {
    id: 'enalapril',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — IECA na IC com FE reduzida (forte, certeza alta)', 'DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — IECA 1ª linha (Classe I-A)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Enalapril',
    nome_generico: 'Maleato de Enalapril',
    sinonimos: ['enalapril', 'renitec', 'ieca'],
    categoria: 'antihipertensivo',
    classe: 'IECA',
    subclasse: 'Inibidor da ECA',
    indicacoes_principais: ['HAS', 'IC-FEr', 'DRC + proteinúria', 'Pós-IAM'],
    dose_adulto: {
      habitual: '10', min: '2.5', max: '40 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Iniciar com 5 mg/dia. Aumentar progressivamente.',
    },
    esquemas: [
      { rotulo: 'Hipertensão — início', via: 'VO', habitual: '5 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Com diurético em uso ou ClCr ≤ 30 mL/min: iniciar 2,5 mg. Faixa usual 10–40 mg/dia, em 1 ou 2 tomadas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=39631f1f-5d19-43c1-b504-bf56d991ed97' },
      { rotulo: 'Hipertensão — manutenção', via: 'VO', habitual: '10–40 mg/dia', max: '40 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Se o efeito cair no fim do intervalo, dividir em 2 tomadas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=39631f1f-5d19-43c1-b504-bf56d991ed97' },
      { rotulo: 'Insuficiência cardíaca — manutenção', via: 'VO', habitual: '2,5–20 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Dose inicial recomendada 2,5 mg; subir conforme tolerância.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=39631f1f-5d19-43c1-b504-bf56d991ed97' },
    ],
    ajuste_renal: {
      normal: '5–40 mg/dia', tfg_60_30: '5 mg/dia',
      tfg_30_15: '2,5 mg/dia', tfg_lt_15: '2,5 mg no dia de diálise',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Histórico de angioedema por IECA', 'Gestação', 'Potássio acima de 5,5 mEq/L (PCDT/MS de HAS 2025)', 'Com sacubitril/valsartana'],
    interacoes_importantes: [
      { com: 'Losartana', severidade: 'grave', descricao: 'Duplo bloqueio SRAA — hipotensão, hipercalemia, IRA' },
      { com: 'Espironolactona', severidade: 'moderada', descricao: 'Hipercalemia — monitorar K+' },
      { com: 'AINE', severidade: 'moderada', descricao: 'Redução efeito anti-hipertensivo + risco IRA' },
    ],
    alertas_especiais: ['Tosse seca (10-15%) — trocar por BRA se intolerado', 'Angioedema — risco aumentado em afro-descendentes', 'Amamentação: permitido pela DBHA 2025 (Quadro 10.3); bebê prematuro ou com poucas semanas: decidir com o pediatra'],
    uso_gestante: 'contraindicado', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'EMS Enalapril', laboratorio: 'EMS', concentracoes: ['5 mg', '10 mg', '20 mg'], formas: ['Comprimido'] },
      { nome: 'Vasopril', laboratorio: 'Biolab Sanus', concentracoes: ['5 mg', '10 mg', '20 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'olmesartana',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — BRA 1ª linha (Classe I-A)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Olmesartana',
    nome_generico: 'Olmesartana Medoxomila',
    sinonimos: ['holmes', 'olmesartan', 'bra', 'benicar'],
    categoria: 'antihipertensivo',
    classe: 'BRA',
    subclasse: 'Bloqueador do Receptor AT1',
    indicacoes_principais: ['HAS'],
    dose_adulto: {
      habitual: '20', min: '10', max: '40', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Iniciar com 20 mg/dia. Pode aumentar para 40 mg após 2 semanas se necessário.',
    },
    ajuste_renal: {
      normal: '20–40 mg/dia', tfg_60_30: 'Cautela',
      tfg_30_15: 'Máx 20 mg/dia', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Gestação (2º/3º trimestre)', 'Hipersensibilidade', 'Potássio acima de 5,5 mEq/L (PCDT/MS de HAS 2025)', 'Com alisquireno em DM/DRC'],
    interacoes_importantes: [
      { com: 'Enalapril', severidade: 'grave', descricao: 'Duplo bloqueio SRAA — contraindicado' },
      { com: 'Espironolactona', severidade: 'moderada', descricao: 'Hipercalemia' },
    ],
    alertas_especiais: ['Não causa tosse', 'Monitorar K+ e função renal', 'Raro: enteropatia tipo espru com diarreia grave', 'Angioedema intestinal (raro): dor abdominal, náusea, vômito e diarreia — suspender e acompanhar até resolver (EMA/PRAC 2024)', 'Amamentação: usar outra opção (DBHA 2025, Quadro 10.3)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Holmes®', laboratorio: 'Eurofarma', concentracoes: ['20 mg', '40 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
      { nome: 'Benicar', laboratorio: 'Daiichi Sankyo', concentracoes: ['20 mg', '40 mg'], formas: ['Comprimido'] },
      { nome: 'Olmesartana EMS', laboratorio: 'EMS', concentracoes: ['20 mg', '40 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'losartana',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — BRA 1ª linha (Classe I-A)', 'Estudo LIFE'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Losartana',
    nome_generico: 'Losartana Potássica',
    sinonimos: ['losartan', 'zart', 'cozaar', 'bra', 'bra bloq'],
    categoria: 'antihipertensivo',
    classe: 'BRA',
    subclasse: 'Bloqueador do Receptor AT1',
    indicacoes_principais: ['HAS', 'Nefropatia diabética', 'IC-FEr', 'HVE'],
    dose_adulto: {
      habitual: '50', min: '25', max: '100', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Dose máxima: 100 mg/dia. Sem tosse, substitui IECA.',
    },
    esquemas: [
      { rotulo: 'Hipertensão', via: 'VO', habitual: '50 mg', max: '100 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode aumentar para 100 mg 1x/dia.', fonte: 'Genéricos Eurofarma__bula-losartana-potassica-profissional.txt' },
      { rotulo: 'Insuficiência cardíaca — início', via: 'VO', habitual: '12,5 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Titular até a manutenção usual de 50 mg 1x/dia, conforme tolerância.', fonte: 'Genéricos Eurofarma__bula-losartana-potassica-profissional.txt' },
      { rotulo: 'Proteção renal no DM2 com proteinúria', via: 'VO', habitual: '50 mg', max: '100 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode aumentar para 100 mg 1x/dia conforme a pressão arterial.', fonte: 'Genéricos Eurofarma__bula-losartana-potassica-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '50–100 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Cautela', tfg_lt_15: 'Não recomendado em nefropatia DM',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: '25 mg/dia', child_b: '25 mg/dia', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Gestação (2º/3º trimestre)', 'Potássio acima de 5,5 mEq/L (PCDT/MS de HAS 2025)', 'Com alisquireno em DM/DRC'],
    interacoes_importantes: [
      { com: 'Enalapril', severidade: 'grave', descricao: 'Duplo bloqueio SRAA' },
      { com: 'Espironolactona', severidade: 'moderada', descricao: 'Hipercalemia' },
    ],
    alertas_especiais: ['Não causa tosse (diferente dos IECAs)', 'Monitorar K+ e função renal', 'Angioedema intestinal (raro): dor abdominal, náusea, vômito e diarreia — suspender e acompanhar até resolver (EMA/PRAC 2024)', 'Amamentação: usar outra opção (DBHA 2025, Quadro 10.3)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Zart®', laboratorio: 'Eurofarma', concentracoes: ['50 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma' },
      { nome: 'Cozaar', laboratorio: 'Organon', concentracoes: ['50 mg', '100 mg'], formas: ['Comprimido'] },
      { nome: 'Losartana EMS', laboratorio: 'EMS', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'valsartana',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — BRA 1ª linha (Classe I-A)', 'Diretriz Brasileira de Insuficiência Cardíaca 2026 — BRA na IC com FE reduzida, se intolerância a IECA (forte, certeza alta)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Valsartana',
    nome_generico: 'Valsartana',
    sinonimos: ['valsartan', 'diovan', 'bra'],
    categoria: 'antihipertensivo',
    classe: 'BRA',
    indicacoes_principais: ['HAS', 'IC-FEr pós-IAM'],
    dose_adulto: {
      habitual: '160', min: '80', max: '320 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
    },
    esquemas: [
      { rotulo: 'Hipertensão', via: 'VO', habitual: '80–160 mg', max: '320 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode chegar a 320 mg 1x/dia.', fonte: 'Genéricos Eurofarma__bula-valsartana-profissional.txt' },
      { rotulo: 'Insuficiência cardíaca — início', via: 'VO', habitual: '40 mg', max: '320 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Titular até 160 mg 2x/dia conforme tolerância.', fonte: 'Genéricos Eurofarma__bula-valsartana-profissional.txt' },
      { rotulo: 'Pós-infarto do miocárdio — início', via: 'VO', habitual: '20 mg', max: '320 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Titular até 160 mg 2x/dia conforme tolerância.', fonte: 'Genéricos Eurofarma__bula-valsartana-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '80–320 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Cautela', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste em hepatopatia não-biliar; cautela em obstrução biliar ou cirrose', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Gestação', 'Potássio acima de 5,5 mEq/L (PCDT/MS de HAS 2025)', 'Com aliskiren em DM/DRC'],
    interacoes_importantes: [
      { com: 'Enalapril', severidade: 'grave', descricao: 'Duplo bloqueio SRAA — risco aumentado de hipotensão, hipercalemia e insuficiência renal aguda.' },
      { com: 'Alisquireno', severidade: 'contraindicado', descricao: 'Inibição dupla SRAA com alisquireno em DM ou DRC — contraindicado (aumento de AVC, hipotensão, hipercalemia).' },
    ],
    alertas_especiais: ['Monitorar K+ e função renal', 'Angioedema intestinal (raro): dor abdominal, náusea, vômito e diarreia — suspender e acompanhar até resolver (EMA/PRAC 2024)', 'Amamentação: usar outra opção (DBHA 2025, Quadro 10.3); a bula não recomenda'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Vartaz®', laboratorio: 'Eurofarma', concentracoes: ['80 mg', '160 mg', '320 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-valsartana-80', verificado: true },
      { nome: 'Diovan', laboratorio: 'Novartis', concentracoes: ['80 mg', '160 mg', '320 mg'], formas: ['Comprimido'] },
      { nome: 'Valsartana EMS', laboratorio: 'EMS', concentracoes: ['80 mg', '160 mg', '320 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'anlodipino',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — BCC di-hidropiridínico 1ª linha (Classe I-A)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Anlodipino',
    nome_generico: 'Besilato de Anlodipino',
    sinonimos: ['amlodipine', 'norvasc', 'bcc', 'bloqueador canal calcio'],
    categoria: 'antihipertensivo',
    classe: 'BCC',
    subclasse: 'Di-hidropiridínico',
    indicacoes_principais: ['HAS', 'Angina estável', 'Angina vasoespástica'],
    dose_adulto: {
      habitual: '5', min: '2.5', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
    },
    // Bula Norvasc: eficácia e segurança não estabelecidas em crianças.
    uso_pediatrico: 'nao_aplicavel',
    ajuste_renal: {
      normal: '5–10 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false,
    },
    ajuste_hepatico: { child_a: '2,5 mg/dia', child_b: '2,5 mg/dia', child_c: 'Cautela extrema' },
    contraindicacoes_rapidas: ['Hipotensão grave', 'Choque cardiogênico', 'Estenose aórtica grave'],
    interacoes_importantes: [
      { com: 'Sinvastatina', severidade: 'moderada', descricao: 'Sinvastatina > 20 mg: risco de miopatia' },
      { com: 'Ciclosporina', severidade: 'grave', descricao: 'Aumento dos níveis de ciclosporina' },
    ],
    alertas_especiais: ['Edema periférico dose-dependente (10-20%)', 'Não interromper abruptamente em angina vasoespástica', 'Amamentação: incerto, aparentemente seguro (DBHA 2025, Quadro 10.3)'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Norvasc', laboratorio: 'Pfizer', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'] },
      { nome: 'Anlodipino EMS', laboratorio: 'EMS', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'hctz',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — tiazídico 1ª linha (Classe I-A)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Hidroclorotiazida',
    nome_generico: 'Hidroclorotiazida',
    sinonimos: ['hctz', 'hidroclorotiazida', 'tiazidico', 'diuretico'],
    categoria: 'antihipertensivo',
    classe: 'Diurético Tiazídico',
    indicacoes_principais: ['HAS', 'Edema'],
    dose_adulto: {
      habitual: '12.5', min: '12.5', max: '25', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (manhã)'],
      instrucoes: 'Dose baixa de uso corrente, menor que a da bula brasileira (Clorana: 50–100 mg/dia na hipertensão).',
    },
    ajuste_renal: {
      normal: '12,5–25 mg/dia', tfg_60_30: 'Sem ajuste definido em bula; vigiar potássio e creatinina',
      tfg_30_15: 'Contraindicado (ClCr < 30)', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cuidado', child_b: 'Cuidado', child_c: 'Contraindicado (distúrbio hepático grave)' },
    contraindicacoes_rapidas: [
      'Anúria',
      'TFG < 30',
      'Distúrbio hepático grave',
      'Distúrbio eletrolítico grave',
      'Gota ativa',
      'Hipersensibilidade à hidroclorotiazida ou a outros derivados de sulfonamida',
    ],
    interacoes_importantes: [
      { com: 'Digoxina', severidade: 'grave', descricao: 'Hipocalemia aumenta toxicidade digitálica' },
      { com: 'Lítio', severidade: 'grave', descricao: 'Redução da excreção renal de lítio' },
    ],
    alertas_especiais: ['Monitorar K+, Na+, ácido úrico e glicose', 'Fotossensibilidade', 'Câncer de pele não melanoma: risco aumentado com a dose cumulativa — orientar proteção solar e rever o uso em quem já teve (bula Zart H)', 'Amamentação: só em dose baixa, menos de 50 mg/dia (DBHA 2025, Quadro 10.3)'],
    uso_gestante: 'risco', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Clorana', laboratorio: 'Sanofi', concentracoes: ['25 mg', '50 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'carvedilol',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — bisoprolol, carvedilol ou succinato de metoprolol na IC com FE reduzida (forte, certeza alta)', 'Estudo COPERNICUS'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Carvedilol',
    nome_generico: 'Carvedilol',
    sinonimos: ['carvedilol', 'coreg', 'betabloqueador', 'beta-bloq'],
    categoria: 'cardiovascular',
    classe: 'Beta-bloqueador',
    subclasse: 'Não-seletivo + alfa-1',
    indicacoes_principais: ['IC-FEr', 'HAS', 'Angina'],
    dose_adulto: {
      habitual: '6.25', min: '3.125', max: '50 mg/dia (25 mg 2x/dia) — IC leve a moderada e peso > 85 kg: até 50 mg 2x/dia', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: 'Iniciar 3,125 mg 2x/dia. Dobrar a cada 2 semanas até máx 25 mg 2x/dia (< 85 kg). Tomar com alimentos.',
    },
    esquemas: [
      { rotulo: 'Hipertensão — dias 1 e 2', via: 'VO', habitual: '12,5 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Depois, 25 mg 1x/dia. No idoso, manter 12,5 mg e subir só se preciso. Tomar com alimento.', fonte: 'https://consultaremedios.com.br/carvedilol/bula' },
      { rotulo: 'Hipertensão — a partir do 3º dia', via: 'VO', habitual: '25 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Se preciso, aumentar a intervalos de 2 semanas ou mais, até 50 mg/dia em 1 ou 2 tomadas. Tomar com alimento.', fonte: 'https://consultaremedios.com.br/carvedilol/bula' },
      { rotulo: 'Angina — dias 1 e 2', via: 'VO', habitual: '12,5 mg', max: '100 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Depois, 25 mg 2x/dia. Idoso: máximo 50 mg/dia. Tomar com alimento.', fonte: 'https://consultaremedios.com.br/carvedilol/bula' },
      { rotulo: 'Angina — a partir do 3º dia', via: 'VO', habitual: '25 mg', max: '100 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Se preciso, aumentar a intervalos de 2 semanas ou mais. Idoso: máximo 50 mg/dia. Tomar com alimento.', fonte: 'https://consultaremedios.com.br/carvedilol/bula' },
      { rotulo: 'Insuficiência cardíaca — início', via: 'VO', habitual: '3,125 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Dobrar a cada 2 semanas ou mais, até 25 mg 2x/dia (peso > 85 kg, IC leve a moderada: 50 mg 2x/dia). Tomar com alimento.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=07c619c6-4a0c-445e-94fa-664a54f68a39' },
      { rotulo: 'Disfunção de VE pós-infarto — início', via: 'VO', habitual: '6,25 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Aumentar a cada 3–10 dias para 12,5 mg e depois 25 mg 2x/dia. Pode iniciar com 3,125 mg.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=07c619c6-4a0c-445e-94fa-664a54f68a39' },
    ],
    ajuste_renal: {
      normal: '3,125–25 mg 2x/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste (met. hepático)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela extrema', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Asma ativa ou broncoespasmo',
      'BAV 2°/3° grau sem MP',
      'Bradicardia sintomática',
      'Doença do nó sinusal (sem marca-passo)',
      'Choque cardiogênico',
      'IC descompensada com necessidade de inotrópico IV',
      'IH grave',
    ],
    interacoes_importantes: [
      { com: 'Verapamil', severidade: 'grave', descricao: 'Bradicardia grave e BAV IV' },
      { com: 'Amiodarona', severidade: 'moderada', descricao: 'Bradicardia e hipotensão' },
    ],
    alertas_especiais: ['Nunca suspender abruptamente', 'Mascaramento da hipoglicemia em diabéticos'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Coreg', laboratorio: 'Roche', concentracoes: ['6,25 mg', '12,5 mg', '25 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'bisoprolol',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — bisoprolol, carvedilol ou succinato de metoprolol na IC com FE reduzida (forte, certeza alta)', 'Estudo CIBIS-II'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Bisoprolol',
    nome_generico: 'Hemifumarato de Bisoprolol',
    sinonimos: ['bisoprolol', 'concor', 'bisoprol', 'betabloqueador seletivo'],
    categoria: 'cardiovascular',
    classe: 'Beta-bloqueador',
    subclasse: 'Beta-1 seletivo',
    indicacoes_principais: ['IC-FEr', 'HAS', 'Angina', 'Controle FC em FA'],
    dose_adulto: {
      habitual: '5', min: '1.25', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'IC: semana 1: 1,25 mg; semana 2: 2,5 mg; semana 3: 3,75 mg; semanas 4–7: 5 mg; semanas 8–11: 7,5 mg; semana 12 em diante: 10 mg 1x/dia, sempre conforme tolerância (bula Bizo).',
    },
    esquemas: [
      { rotulo: 'Hipertensão ou angina', via: 'VO', habitual: '5 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode aumentar para 10 mg 1x/dia.', fonte: 'bula-bizo-profissional.txt' },
      { rotulo: 'IC crônica estável — semana 1', via: 'VO', habitual: '1,25 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Semana 2: 2,5 mg; semana 3: 3,75 mg; semanas 4–7: 5 mg; semanas 8–11: 7,5 mg; semana 12 em diante: 10 mg, se tolerado.', fonte: 'bula-bizo-profissional.txt' },
      { rotulo: 'IC crônica estável — manutenção', via: 'VO', habitual: '10 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'A partir da 12ª semana de titulação; manter a maior dose tolerada.', fonte: 'bula-bizo-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '1,25–10 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Máx 10 mg/dia, cautela', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Máx 10 mg/dia', child_b: 'Máx 10 mg/dia', child_c: 'Cautela extrema' },
    contraindicacoes_rapidas: [
      'Asma grave',
      'BAV 2°/3° grau',
      'Choque cardiogênico',
      'Bradicardia (FC < 50)',
      'IC aguda ou descompensada com inotrópico IV',
      'Doença do nó sinusal ou bloqueio sinoatrial',
      'Hipotensão sintomática',
      'Doença arterial periférica grave ou Raynaud grave',
      'Feocromocitoma não tratado',
      'Acidose metabólica',
    ],
    interacoes_importantes: [
      { com: 'Verapamil', severidade: 'grave', descricao: 'Risco de parada cardíaca' },
      { com: 'Amiodarona', severidade: 'moderada', descricao: 'Bradicardia sinusal' },
    ],
    alertas_especiais: ['Nunca suspender abruptamente', 'Pode ser usado com cautela na DPOC leve (beta-1 seletivo)'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Concor', laboratorio: 'Merck', concentracoes: ['2,5 mg', '5 mg', '10 mg'], formas: ['Comprimido'] },
      { nome: 'Bisoprolol EMS', laboratorio: 'EMS', concentracoes: ['2,5 mg', '5 mg', '10 mg'], formas: ['Comprimido'] },
      { nome: 'Bizo®', laboratorio: 'Eurofarma', concentracoes: ['2,5 mg', '5 mg', '10 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'espironolactona',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — antagonista mineralocorticoide na IC com FE reduzida (forte, certeza alta)', 'Estudo RALES'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Espironolactona',
    nome_generico: 'Espironolactona',
    sinonimos: ['aldactone', 'espirono', 'arm', 'anti-aldosterona'],
    categoria: 'cardiovascular',
    classe: 'ARM — Antagonista da Aldosterona',
    indicacoes_principais: ['IC-FEr (NYHA II-IV)', 'HAS resistente', 'Hiperaldosteronismo', 'Ascite cirrótica'],
    dose_adulto: {
      habitual: '25', min: '12.5', max: '200 mg/dia (HAS e IC) — ascite cirrótica com Na/K urinário < 1: até 400 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
    },
    esquemas: [
      { rotulo: 'Hipertensão', via: 'VO', habitual: '50–100 mg/dia', max: '200 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-espironolactona-profissional.txt' },
      { rotulo: 'Insuficiência cardíaca congestiva', via: 'VO', habitual: '25–200 mg/dia', max: '200 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Bula: dose inicial 100 mg/dia, manutenção de 25 a 200 mg/dia. Monitorar potássio e função renal.', fonte: 'Genéricos Eurofarma__bula-espironolactona-profissional.txt' },
      { rotulo: 'Cirrose, Na/K urinário > 1', via: 'VO', habitual: '100 mg/dia', max: '400 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-espironolactona-profissional.txt' },
      { rotulo: 'Cirrose, Na/K urinário < 1', via: 'VO', habitual: '200–400 mg/dia', max: '400 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-espironolactona-profissional.txt' },
      { rotulo: 'Síndrome nefrótica', via: 'VO', habitual: '100–200 mg/dia', max: '200 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-espironolactona-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '25–50 mg/dia', tfg_60_30: 'Cautela + monitorar K+',
      tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cuidado', child_c: 'Pode ser benéfico na ascite' },
    contraindicacoes_rapidas: ['Hipercalemia (não iniciar com K+ > 5,0 mEq/L)', 'TFG < 30', 'Doença de Addison'],
    interacoes_importantes: [
      { com: 'Enalapril', severidade: 'moderada', descricao: 'Hipercalemia' },
      { com: 'Losartana', severidade: 'moderada', descricao: 'Hipercalemia' },
    ],
    alertas_especiais: ['Monitorar K+ e creatinina após 1 semana', 'Ginecomastia dose-dependente', 'Amamentação: DBHA 2025 e PCDT/MS 2025 permitem; a bula pede avaliar risco e benefício'],
    uso_gestante: 'contraindicado', uso_lactante: 'risco',
    marcas: [
      { nome: 'Espironolactona Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['25 mg', '50 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
      { nome: 'Aldactone', laboratorio: 'Pfizer', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'furosemida',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — diurético para congestão (na IC com FE preservada: forte, certeza baixa)'],
    nivel_evidencia: 'C',
    grau_recomendacao: 'I',
    molecula: 'Furosemida',
    nome_generico: 'Furosemida',
    sinonimos: ['furosemide', 'lasix', 'diuretico alca'],
    categoria: 'cardiovascular',
    classe: 'Diurético de Alça',
    indicacoes_principais: ['IC congestiva', 'Edema', 'HAS (DRC avançada)', 'Hipercalcemia'],
    dose_adulto: {
      habitual: '40', min: '20', max: '600 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (manhã)', '2x/dia', 'dose única'],
      instrucoes: 'Titular conforme sintomas e peso. Dose máxima em casos refratários: 600 mg/dia.',
    },
    esquemas: [
      { rotulo: 'Edema', via: 'VO', habitual: '20–80 mg', max: '600 mg/dia', unidade: 'mg', frequencias: ['1x/dia (manhã)'], instrucoes: 'Se preciso, repetir ou subir 20–40 mg após 6–8 h. Até 600 mg/dia só em edema grave, com monitorização.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f2b920b2-f8b3-1e6e-e053-2a95a90ae153' },
      { rotulo: 'Hipertensão — início', via: 'VO', habitual: '20–80 mg', max: '80 mg/dia', unidade: 'mg', frequencias: ['1x/dia (manhã)'], instrucoes: 'Usar a menor dose eficaz.', fonte: 'https://consultaremedios.com.br/lasix/bula' },
      { rotulo: 'Hipertensão — manutenção', via: 'VO', habitual: '20–40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia (manhã)'], instrucoes: 'Usar a menor dose eficaz.', fonte: 'https://consultaremedios.com.br/lasix/bula' },
    ],
    dose_pediatrica: {
      calculo: 'mg/kg/dia', dose_por_kg: 2, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 40, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: 'Todas as idades: VO 2 mg/kg/dia, máximo 40 mg/dia (bula Lasix)',
    },
    ajuste_renal: {
      normal: '20–80 mg/dia', tfg_60_30: 'Sem ajuste; titular pela diurese',
      tfg_30_15: 'Sem ajuste definido em bula; titular pela diurese (pode exigir dose maior)', tfg_lt_15: 'Sem ajuste definido em bula; titular pela diurese (pode exigir dose maior)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cuidado', child_b: 'Cuidado', child_c: 'Risco de encefalopatia' },
    contraindicacoes_rapidas: ['Anúria', 'Hipocalemia grave', 'Coma hepático'],
    interacoes_importantes: [
      { com: 'Aminoglicosídeos', severidade: 'grave', descricao: 'Ototoxicidade e nefrotoxicidade' },
      { com: 'Digoxina', severidade: 'grave', descricao: 'Hipocalemia aumenta toxicidade digitálica' },
    ],
    alertas_especiais: ['Monitorar eletrólitos e hidratação', 'Ototoxicidade com doses altas IV'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Lasix', laboratorio: 'Sanofi', concentracoes: ['40 mg'], formas: ['Comprimido'] },
    ],
  },

  // ── ESTATINAS ───────────────────────────────────────────────

  {
    id: 'atorvastatina',
    guidelines_referencia: ['Diretriz Brasileira de Dislipidemias 2025 — estatina de alta intensidade; em risco alto ou maior, já associada à ezetimiba'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Atorvastatina',
    nome_generico: 'Atorvastatina Cálcica',
    sinonimos: ['lipitor', 'vast', 'atorvastatin', 'estatina', 'colesterol'],
    categoria: 'cardiovascular',
    classe: 'Estatina (Inibidor da HMG-CoA Redutase)',
    indicacoes_principais: ['Dislipidemia', 'Prevenção CV primária e secundária', 'Síndrome coronariana aguda'],
    dose_adulto: {
      habitual: '20', min: '10', max: '80', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (à noite)'],
      instrucoes: 'Alta intensidade: 40-80 mg/dia. Moderada: 10-20 mg/dia.',
    },
    ajuste_renal: {
      normal: '10–80 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Evitar', child_b: 'Contraindicado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Hepatopatia ativa', 'Gestação', 'Lactação', 'Rabdomiólise ativa'],
    interacoes_importantes: [
      { com: 'Anlodipino', severidade: 'leve', descricao: 'Leve aumento dos níveis de atorvastatina' },
      { com: 'Claritromicina', severidade: 'moderada', descricao: 'Inibição CYP3A4 — risco de miopatia' },
    ],
    alertas_especiais: ['Monitorar CPK se dor muscular', 'Transaminases antes e após 3 meses'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Lipitor', laboratorio: 'Viatris', concentracoes: ['10 mg', '20 mg', '40 mg', '80 mg'], formas: ['Comprimido'] },
      { nome: 'Atorvastatina EMS', laboratorio: 'EMS', concentracoes: ['10 mg', '20 mg', '40 mg', '80 mg'], formas: ['Comprimido'] },
      { nome: 'Vast®', laboratorio: 'Eurofarma', concentracoes: ['10 mg', '20 mg', '40 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'rosuvastatina',
    guidelines_referencia: ['Diretriz Brasileira de Dislipidemias 2025 — estatina de alta intensidade; em risco alto ou maior, já associada à ezetimiba'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Rosuvastatina',
    nome_generico: 'Rosuvastatina Cálcica',
    sinonimos: ['crestor', 'ruva', 'rosuvastatina', 'estatina potente'],
    categoria: 'cardiovascular',
    classe: 'Estatina (Inibidor da HMG-CoA Redutase)',
    indicacoes_principais: ['Dislipidemia', 'Prevenção CV primária e secundária', 'Síndrome coronariana'],
    dose_adulto: {
      habitual: '10', min: '5', max: '40', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (qualquer horário)'],
      instrucoes: 'Alta intensidade: 20-40 mg. Iniciar com 5-10 mg em asiáticos (metabolização diferente).',
    },
    ajuste_renal: {
      normal: '5–40 mg/dia', tfg_60_30: 'Sem ajuste (bula: faixa habitual na insuficiência leve a moderada)',
      tfg_30_15: 'Máximo 10 mg 1x/dia', tfg_lt_15: 'Máximo 10 mg 1x/dia', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Faixa de dose habitual', child_b: 'Faixa de dose habitual', child_c: 'Dose > 10 mg só com avaliação cuidadosa (bula)' },
    contraindicacoes_rapidas: ['Hepatopatia ativa', 'Gestação', 'Miopatia', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Ciclosporina', severidade: 'contraindicado', descricao: 'Aumento extremo dos níveis de rosuvastatina' },
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Potencialização do efeito anticoagulante' },
    ],
    alertas_especiais: ['Ruva® é a marca Eurofarma', 'Monitorar CPK se mialgia'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Ruva®', laboratorio: 'Eurofarma', concentracoes: ['5 mg', '10 mg', '20 mg', '40 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
      { nome: 'Crestor', laboratorio: 'AstraZeneca', concentracoes: ['5 mg', '10 mg', '20 mg', '40 mg'], formas: ['Comprimido'] },
      { nome: 'Rosuvastatina EMS', laboratorio: 'EMS', concentracoes: ['5 mg', '10 mg', '20 mg', '40 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DIABETES
  // ══════════════════════════════════════════════════════════

  {
    id: 'metformina',
    guidelines_referencia: ['SBD 2026 — base do tratamento do DM2 se TFGe ≥ 30', 'PCDT DM2 2026', 'UKPDS'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Metformina',
    nome_generico: 'Cloridrato de Metformina',
    sinonimos: ['glucoformin', 'metformin', 'biguanida', 'diabetes'],
    categoria: 'antidiabético',
    classe: 'Biguanida',
    indicacoes_principais: ['DM2', 'Pré-diabetes (off-label)', 'SOP (off-label)'],
    dose_adulto: {
      habitual: '850', min: '500', max: '2550 mg/dia (liberação imediata, em doses divididas)', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Tomar com refeições. Iniciar com 500 mg 2x/dia. Aumentar 500 mg/semana.',
    },
    esquemas: [
      { rotulo: 'DM2 — início (500 mg)', via: 'VO', habitual: '500 mg', max: '2550 mg/dia', unidade: 'mg', clcr: [60, null], frequencias: ['2x/dia'], instrucoes: 'Com as refeições. Aumentar 500 mg por semana.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=48846f1d-54df-479f-9f24-4c9adb1f8829' },
      { rotulo: 'DM2 — início (850 mg)', via: 'VO', habitual: '850 mg', max: '2550 mg/dia', unidade: 'mg', clcr: [60, null], frequencias: ['1x/dia'], instrucoes: 'Com a refeição. Aumentar 850 mg a cada 2 semanas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=48846f1d-54df-479f-9f24-4c9adb1f8829' },
      { rotulo: 'DM2 — dose máxima', via: 'VO', habitual: '850 mg', max: '2550 mg/dia', unidade: 'mg', clcr: [60, null], frequencias: ['3x/dia'], instrucoes: 'Com as refeições. Acima de 2000 mg/dia, 3 tomadas são mais bem toleradas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=48846f1d-54df-479f-9f24-4c9adb1f8829' },
      { rotulo: 'DM2 com ClCr 30–59 — início (500 mg)', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só sem outro fator de risco para acidose láctica. Reavaliar risco e benefício se ClCr < 45; interromper se < 30.', clcr: [30, 60], fonte: 'https://consultaremedios.com.br/glifage/bula' },
      { rotulo: 'DM2 com ClCr 30–59 — início (850 mg)', via: 'VO', habitual: '850 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só sem outro fator de risco para acidose láctica. Reavaliar risco e benefício se ClCr < 45; interromper se < 30.', clcr: [30, 60], fonte: 'https://consultaremedios.com.br/glifage/bula' },
      { rotulo: 'DM2 com ClCr 30–59 — dose máxima', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Teto de 1000 mg/dia. Função renal a cada 3–6 meses (ClCr 45–59) ou a cada 3 meses (30–44); interromper se < 30.', clcr: [30, 60], fonte: 'https://consultaremedios.com.br/glifage/bula' },
    ],
    dose_pediatrica: {
      calculo: 'mg/dia', dose_por_kg: 0, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 2000, max_dose_dia_unidade: 'mg',
      faixa_etaria: '≥ 10 anos: iniciar 500 ou 850 mg 1x/dia',
      observacao: 'Máximo 2000 mg/dia. Titular; não calculada automaticamente. Fonte: bula Glifage.',
    },
    ajuste_renal: {
      normal: '500–2550 mg/dia', tfg_60_30: 'Iniciar 500 ou 850 mg 1x/dia; máximo 1000 mg/dia, só sem outro risco de acidose láctica. Reavaliar risco-benefício se < 45; interromper se < 30',
      tfg_30_15: 'Contraindicado (TFG < 30 — risco de acidose lática)', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Contraindicado', child_b: 'Contraindicado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['TFG < 30', 'Insuficiência hepática', 'Acidose metabólica', 'Contraste iodado: suspender no exame e reavaliar a TFGe 48 h depois'],
    interacoes_importantes: [
      { com: 'Furosemida', severidade: 'leve', descricao: 'Furosemida pode aumentar níveis de metformina' },
      { com: 'Contraste iodado IV', severidade: 'grave', descricao: 'Suspender para o exame (PCDT DM2 2026) e só reiniciar após reavaliar a TFGe 48 h depois, com função renal estável. Risco de acidose lática.' },
    ],
    alertas_especiais: ['Contraste iodado: suspender para o exame (PCDT DM2 2026). Posição internacional: FDA e ADA pedem a suspensão só se TFGe 30–60, hepatopatia, alcoolismo, insuficiência cardíaca ou contraste intra-arterial', 'TFGe 30–44: no máximo 1000 mg/dia (SBD e PCDT 2026); FDA e ADA não recomendam iniciar nessa faixa', 'Risco de acidose lática (raro, mas fatal)', 'Dosar vitamina B12 todo ano após 4 anos de uso (SBD 2026)'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Glifage', laboratorio: 'Merck', concentracoes: ['500 mg', '850 mg', '1000 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'empagliflozina',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — iSGLT2 na IC com FE reduzida ou preservada (forte, certeza alta)', 'ADA 2024 DM2', 'EMPA-REG/EMPEROR'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Empagliflozina',
    nome_generico: 'Empagliflozina',
    sinonimos: ['jardiance', 'sglt2', 'sglt-2', 'glifozina'],
    categoria: 'antidiabético',
    classe: 'SGLT-2',
    indicacoes_principais: ['DM2', 'IC (independente do DM)', 'DRC'],
    dose_adulto: {
      habitual: '10', min: '10', max: '25', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (manhã)'],
    },
    esquemas: [
      { rotulo: 'Diabetes tipo 2', via: 'VO', habitual: '10 mg', max: '25 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode aumentar para 25 mg 1x/dia. Não recomendado com TFG < 30.', fonte: 'https://bula.com.br/jardiance/posologia-como-usar' },
      { rotulo: 'Insuficiência cardíaca', via: 'VO', habitual: '10 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Não recomendado com TFG < 20.', fonte: 'https://bula.com.br/jardiance/posologia-como-usar' },
      { rotulo: 'Doença renal crônica', via: 'VO', habitual: '10 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Iniciar com TFGe ≥ 20. Em uso, manter abaixo desse valor até o início da diálise, se tolerada.', clcr: [20, null], fonte: 'https://diretriz.diabetes.org.br/doenca-renal-do-diabetes/' },
    ],
    ajuste_renal: {
      normal: '10–25 mg/dia', tfg_60_30: 'DM2: sem ajuste com TFG ≥ 30. IC: 10 mg/dia',
      tfg_30_15: 'Controle glicêmico: não recomendado. IC ou DRC: 10 mg/dia se TFGe ≥ 20', tfg_lt_15: 'Não iniciar. Em uso por IC ou DRC, pode ser mantida até diálise ou transplante, se tolerada (ADA 2027, rec. 11.11)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: ['DM tipo 1', 'TFGe < 20 (não iniciar)', 'Cetoacidose diabética'],
    interacoes_importantes: [
      { com: 'Insulina', severidade: 'moderada', descricao: 'Risco de hipoglicemia — reduzir insulina 20%' },
    ],
    alertas_especiais: ['Cetoacidose euglicêmica (rara, mas grave)', 'Infecção genital por fungos (5-10%)', 'Amputação (cuidado com feridas nos pés)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Jardiance', laboratorio: 'Boehringer/Lilly', concentracoes: ['10 mg', '25 mg'], formas: ['Comprimido'] },
      { nome: 'Empagliflozina EMS', laboratorio: 'EMS', concentracoes: ['10 mg', '25 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'sitagliptina',
    guidelines_referencia: ['ADA 2024 — inibidor de DPP-4 (eficacia intermediaria, add-on)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'IIa',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Sitagliptina',
    nome_generico: 'Fosfato de Sitagliptina',
    sinonimos: ['januvia', 'dpp4', 'dpp-4', 'gliptina'],
    categoria: 'antidiabético',
    classe: 'DPP-4',
    indicacoes_principais: ['DM2'],
    dose_adulto: {
      habitual: '100', min: '25', max: '100', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
    },
    ajuste_renal: {
      normal: '100 mg/dia', tfg_60_30: 'TFG 45–59: 100 mg/dia (sem ajuste). TFG 30–44: 50 mg/dia',
      tfg_30_15: '25 mg/dia', tfg_lt_15: '25 mg/dia', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Dados insuficientes' },
    contraindicacoes_rapidas: ['Hipersensibilidade', 'DM tipo 1'],
    interacoes_importantes: [
      { com: 'Sulfonilureias (glibenclamida, gliclazida)', severidade: 'moderada', descricao: 'Risco aumentado de hipoglicemia — considerar reduzir a dose da sulfonilureia' },
      { com: 'Insulina', severidade: 'moderada', descricao: 'Risco aumentado de hipoglicemia — considerar reduzir a dose de insulina' },
      { com: 'Digoxina', severidade: 'leve', descricao: 'Discreto aumento das concentrações de digoxina — sem ajuste de rotina, monitorar' },
    ],
    alertas_especiais: ['Pancreatite — risco aumentado de forma controversa', 'Infecção de VAS comum'],
    uso_gestante: 'contraindicado', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Januvia', laboratorio: 'MSD', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
      { nome: 'Sitagliptina EMS', laboratorio: 'EMS', concentracoes: ['50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // RESPIRATÓRIO
  // ══════════════════════════════════════════════════════════

  {
    id: 'salbutamol',
    guidelines_referencia: ['GINA 2026 — SABA de resgate (nao usar isolado; sempre com ICS)', 'PCDT Asma 2026 (Portaria Conjunta SAES/SCTIE nº 43)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Salbutamol',
    nome_generico: 'Sulfato de Salbutamol',
    sinonimos: ['albuterol', 'aerolin', 'saba', 'broncodilatador rapido', 'ventolin'],
    categoria: 'respiratory',
    classe: 'SABA (Beta-2 agonista de curta ação)',
    indicacoes_principais: ['Broncoespasmo agudo', 'Asma (resgate)', 'DPOC (resgate)'],
    dose_adulto: {
      habitual: '200 mcg', min: '100 mcg', max: '800 mcg/dia', unidade: 'mcg', via: 'Inalatório',
      frequencias: ['A cada 4-6h', 'Conforme necessidade (resgate)'],
      instrucoes: '200 mcg = 2 jatos de 100 mcg, com espaçador. Bula: até 2 jatos, 4 vezes ao dia. Crise de asma sob supervisão: 4 a 10 jatos a cada 20 min na primeira hora (PCDT 2026).',
    },
    esquemas: [
      { rotulo: 'Broncoespasmo agudo / crise de asma (spray)', via: 'Inalatório', habitual: '100–200 mcg', max: '800 mcg/dia', unidade: 'mcg', frequencias: ['Conforme necessidade (resgate)'], instrucoes: '1 ou 2 jatos de 100 mcg. Não exceder 4 usos ao dia.', fonte: 'https://br.gsk.com/media/5wtj4ekh/aerolin-spray.pdf' },
      { rotulo: 'Antes de exercício ou alérgeno (spray)', via: 'Inalatório', habitual: '200 mcg', max: '800 mcg/dia', unidade: 'mcg', frequencias: ['Dose única'], instrucoes: '2 jatos de 100 mcg antes da exposição.', fonte: 'https://br.gsk.com/media/5wtj4ekh/aerolin-spray.pdf' },
      { rotulo: 'Terapia crônica (spray)', via: 'Inalatório', habitual: '200 mcg', max: '800 mcg/dia', unidade: 'mcg', frequencias: ['4x/dia'], instrucoes: 'Até 2 jatos de 100 mcg, 4 vezes ao dia. Aumento da necessidade indica piora da asma.', fonte: 'https://br.gsk.com/media/5wtj4ekh/aerolin-spray.pdf' },
      { rotulo: 'Exacerbação de asma leve a moderada (spray com espaçador)', via: 'Inalatório', habitual: '400–1.000 mcg', max: '1.000 mcg por dose', unidade: 'mcg', frequencias: ['Conforme necessidade (resgate)'], instrucoes: '4 a 10 jatos de 100 mcg a cada 20 min na primeira hora, sob supervisão; depois ajustar conforme a resposta. Com corticoide inalatório associado.', fonte: 'https://www.gov.br/conitec/pt-br/midias/protocolos/2026/asma-portaria-conjunta-saes-sctie-no-43.pdf/@@display-file/file' },
      { rotulo: 'Nebulização, adulto', via: 'Inalatório', habitual: '2,5–5 mg', max: '10 mg por dose', unidade: 'mg', frequencias: ['4x/dia'], instrucoes: '0,5 a 1 mL da solução de 5 mg/mL em soro fisiológico, até 2 a 2,5 mL. Alguns adultos precisam de até 10 mg. Até 4 vezes ao dia.', fonte: 'https://br.gsk.com/media/6246/aerolin-solu%C3%A7%C3%A3o-para-nebuliza%C3%A7%C3%A3o.pdf' },
      // 32 mg/dia = 8 mg x 4 (cálculo; a bula traz só o máximo por dose e o número de tomadas).
      { rotulo: 'Xarope, adulto', via: 'VO', habitual: '4 mg', max: '32 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: '10 mL do xarope 2 mg/5 mL, 3 a 4 vezes ao dia. Pode subir até 8 mg por dose. Idoso ou sensível: iniciar com 2 mg. A via inalatória é preferida.', fonte: 'https://br.gsk.com/media/6248/aerolin-xarope.pdf' },
    ],
    dose_pediatrica: {
      calculo: 'jatos', dose_por_kg: 0, unidade: 'jatos',
      frequencia_divisoes: 1, max_dose_dia: 8, max_dose_dia_unidade: 'jatos/dia (manutenção)',
      faixa_etaria: 'Spray: 100 mcg, até 200 mcg (1 a 2 jatos), no máximo 4 vezes ao dia, com espaçador',
      observacao: 'Doses fixas por faixa; não calcular por kg. Nebulização, < 12 anos: 2,5 mg (0,5 mL), até 5 mg, até 4 vezes ao dia. Xarope: 2 a 6 anos, 1 a 2 mg (2,5 a 5 mL); 6 a 12 anos, 2 mg (5 mL); > 12 anos, 2 a 4 mg; todos 3 a 4 vezes ao dia.',
    },
    ajuste_renal: { normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipersensibilidade', 'Formas inalatórias: não usar em trabalho de parto prematuro ou ameaça de aborto'],
    interacoes_importantes: [
      { com: 'Beta-bloqueadores', severidade: 'grave', descricao: 'Antagonismo — ineficaz + broncoespasmo paradoxal' },
    ],
    alertas_especiais: ['Não usar como monoterapia em asma — sempre associar ICS', 'Taquicardia e tremores são efeitos comuns'],
    uso_gestante: 'avaliar', uso_lactante: 'seguro',
    marcas: [
      { nome: 'Aerolin', laboratorio: 'GSK', concentracoes: ['100 mcg/jato', '5 mg/mL nebulização', '2 mg/5 mL xarope'], formas: ['Aerossol', 'Solução para nebulização', 'Xarope'] },
    ],
  },

  {
    id: 'budesonida',
    guidelines_referencia: ['PCDT Asma 2026 / GINA 2026 — corticoide inalatorio (ICS) de base'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Budesonida',
    nome_generico: 'Budesonida',
    sinonimos: ['noex', 'pulmicort', 'ics', 'corticoide inalatorio'],
    categoria: 'respiratory',
    classe: 'Corticosteroide Inalatório (ICS)',
    indicacoes_principais: ['Asma (manutenção)', 'DPOC (overlap)', 'Rinite alérgica (spray nasal)'],
    dose_adulto: {
      habitual: 'Individualizar pela apresentação (nasal ou inalatória) — escolha o esquema', min: '200', max: 'Conforme a apresentação e o esquema', unidade: 'mcg', via: 'Inalatório',
      frequencias: ['2x/dia'],
      instrucoes: 'Noex® é de uso NASAL (rinite e pólipo) e não trata asma. Via inalatória: LAVAR A BOCA após cada uso (candidíase).',
    },
    esquemas: [
      { rotulo: 'Rinite ou pólipo nasal — Noex® 32 ou 64 mcg', via: 'spray nasal', habitual: '256 mcg/dia', max: '256 mcg/dia', unidade: 'mcg/dia', frequencias: ['1x/dia (manhã)'], instrucoes: 'Total do dia somando as duas narinas: 4 aplicações de 32 mcg ou 2 de 64 mcg em cada narina. Reduzir à menor dose eficaz. ≥ 6 anos.', fonte: 'https://bula.com.br/original/noex' },
      { rotulo: 'Rinite ou pólipo nasal — Noex® 50 ou 100 mcg', via: 'spray nasal', habitual: '400 mcg/dia', max: '400 mcg/dia', unidade: 'mcg/dia', frequencias: ['2x/dia'], instrucoes: 'Total do dia somando as duas narinas: por tomada, 2 aplicações de 50 mcg ou 1 de 100 mcg em cada narina. Reduzir à menor dose eficaz. ≥ 6 anos.', fonte: 'https://bula.com.br/original/noex' },
      { rotulo: 'Asma — início (nebulização, Pulmicort®)', via: 'Inalatório', habitual: '1–2 mg/dia', max: '4 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'Suspensão para nebulização; reduzir à menor dose eficaz. Lavar a boca após o uso.', fonte: 'https://www.precopopular.com.br/_v/leaflet/download/MzczODU4' },
      { rotulo: 'Asma — manutenção (nebulização, Pulmicort®)', via: 'Inalatório', habitual: '0,5–4 mg/dia', max: '4 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'De 0,25 a 1 mg/dia pode ser 1x/dia.', fonte: 'https://www.precopopular.com.br/_v/leaflet/download/MzczODU4' },
    ],
    dose_pediatrica: {
      calculo: 'mcg/dia (dose total)', dose_por_kg: 0, unidade: 'mcg',
      frequencia_divisoes: 2, max_dose_dia: 400, max_dose_dia_unidade: 'mcg/dia',
      faixa_etaria: '> 6 anos: 100-400 mcg/dia',
    },
    ajuste_renal: { normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false },
    ajuste_hepatico: { child_a: 'Cautela (sistêmico aumentado)', child_b: 'Cautela', child_c: 'Monitorar' },
    contraindicacoes_rapidas: ['Broncoespasmo agudo (não é broncodilatador)', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Ritonavir', severidade: 'contraindicado', descricao: 'Síndrome de Cushing iatrogênico' },
    ],
    alertas_especiais: ['Candidíase orofaríngea — lavar boca após uso', 'Uso contínuo — não suspender abruptamente'],
    uso_gestante: 'seguro', uso_lactante: 'seguro',
    marcas: [
      { nome: 'Noex®', laboratorio: 'Eurofarma', concentracoes: ['32 mcg/dose', '50 mcg/dose', '64 mcg/dose', '100 mcg/dose'], formas: ['Spray nasal'], lab_id: 'eurofarma' },
      { nome: 'Pulmicort', laboratorio: 'AstraZeneca', concentracoes: ['0,25 mg/mL', '0,5 mg/mL'], formas: ['Suspensão para nebulização'], verificado: true },
    ],
  },

  {
    id: 'montelucaste',
    guidelines_referencia: ['PCDT Asma 2026 — antileucotrieno so quando necessario; nao incorporado ao SUS para asma'],
    nivel_evidencia: 'B',
    grau_recomendacao: 'IIa',
    molecula: 'Montelucaste',
    nome_generico: 'Montelucaste Sódico',
    sinonimos: ['singulair', 'leucotrieno', 'antileucotriene'],
    categoria: 'respiratory',
    classe: 'Antagonista de Receptor de Leucotrieno',
    indicacoes_principais: ['Asma leve persistente (coadjuvante — NÃO monoterapia em moderada/grave)', 'Rinite alérgica', 'Urticária crônica'],
    dose_adulto: {
      habitual: '10', min: '10', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (à noite)'],
    },
    dose_pediatrica: {
      calculo: 'dose fixa por faixa', dose_por_kg: 0, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 10, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '≥ 6 meses: 6 meses a 2 anos (asma) 4 mg granulado; 2-5 anos: 4 mg; 6-14 anos: 5 mg; ≥ 15 anos: 10 mg',
    },
    ajuste_renal: { normal: '10 mg/dia', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela extrema' },
    contraindicacoes_rapidas: ['Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Indutores potentes de CYP (fenobarbital, rifampicina, fenitoína, carbamazepina)', severidade: 'moderada', descricao: 'Reduzem a exposição ao montelucaste (fenobarbital ↓AUC ~40%) — monitorar controle da asma; sem ajuste de dose recomendado' },
      { com: 'Genfibrozila', severidade: 'leve', descricao: 'Inibe CYP2C8 e aumenta a exposição ao montelucaste — atenção a efeitos adversos' },
    ],
    alertas_especiais: ['Efeitos neuropsiquiátricos — pesadelos, depressão (raro mas notificar ANVISA)', 'Alerta FDA/ANVISA 2020'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Singulair', laboratorio: 'Organon', concentracoes: ['4 mg', '5 mg', '10 mg'], formas: ['Comprimido mastigável', 'Comprimido'] },
      { nome: 'Montelucaste Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ANTIBIÓTICOS
  // ══════════════════════════════════════════════════════════

  {
    id: 'amoxicilina',
    guidelines_referencia: ['ATS/IDSA CAP 2019 — amoxicilina 1 g 8/8h na PAC ambulatorial sem comorbidade', 'SBPT PAC 2018', 'SBI/FEBRASGO/SBU/SBPC-ML 2020 — bacteriúria na gestação'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Amoxicilina',
    nome_generico: 'Amoxicilina Tri-hidratada',
    sinonimos: ['sinot', 'amoxil', 'amoxicillin', 'penicilina', 'antibiotico', 'amoxicilina'],
    categoria: 'antibiotico',
    classe: 'Penicilina de Amplo Espectro',
    indicacoes_principais: ['PAC leve', 'Otite média', 'Sinusite bacteriana', 'Faringoamigdalite', 'ITU não complicada'],
    dose_adulto: {
      habitual: '875', min: '500', max: '875', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Duração na PAC: reavaliar no 3º dia; com estabilidade clínica, menos de 5 dias pode bastar, mínimo de 3 (ATS 2025); SBPT 2018: 7 dias. Outras infecções: 7-10 dias. PAC ambulatorial: 1 g de 8/8 h (ver esquema). Bacteriúria assintomática na gestação, conforme urocultura: 7 dias.',
    },
    esquemas: [
      { rotulo: 'Infecções — cápsula 500 mg', via: 'VO', habitual: '500 mg', max: '6000 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Dose da bula para infecções mais graves; a dose padrão de 250 mg 3x/dia exige suspensão.', fonte: 'Genéricos Eurofarma__bula-amoxicilina-capsula-profissional.txt' },
      { rotulo: 'Infecções — comprimido 875 mg', via: 'VO', habitual: '875 mg', max: '6000 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Não usar por mais de 14 dias sem reavaliação.', fonte: 'https://bula.com.br/original/amoxil-bd' },
      { rotulo: 'PAC ambulatorial sem comorbidade (cápsula 500 mg)', via: 'VO', habitual: '1000 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: '2 cápsulas de 500 mg por tomada. Reavaliar no 3º dia; mínimo de 3 dias, com estabilidade clínica (ATS 2025). SBPT 2018: 7 dias.', fonte: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6812437/' },
      { rotulo: 'Dose alta (infecção grave ou recorrente)', via: 'VO', habitual: '3000 mg', max: '6000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Somente em casos apropriados.', fonte: 'Genéricos Eurofarma__bula-amoxicilina-capsula-profissional.txt' },
      { rotulo: 'H. pylori — tríplice (texto da bula)', via: 'VO', habitual: '750–1000 mg', max: '6000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: `Com inibidor de bomba e segundo antibiótico. ${HP_TRIPLICE_BULA}`, fonte: 'Genéricos Eurofarma__bula-amoxicilina-capsula-profissional.txt' },
    ],
    dose_pediatrica: {
      calculo: 'mg/kg/dia', dose_por_kg: 45, unidade: 'mg',
      frequencia_divisoes: 2, max_dose_dia: 3000, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '3 meses a 12 anos: 25 mg/kg/dia (leve) ou 45 mg/kg/dia (grave) em 2 doses. > 40 kg: dose adulto.',
      observacao: 'Até 3 meses: no máximo 30 mg/kg/dia, de 12/12 h (rótulo FDA) — não calculada aqui. Sinot® Susp. 400 mg/5 mL (80 mg/mL): volume por dose = (peso × 45 ÷ 2) ÷ 80. Ex. 27 kg infecção grave: dose = 27×45 = 1215 mg/dia ÷ 2 = 607 mg/dose ÷ 80 = 7,6 mL 2x/dia.',
    },
    ajuste_renal: {
      normal: '500–875 mg 2-3x/dia', tfg_60_30: 'Sem ajuste (ClCr > 30 mL/min)',
      tfg_30_15: 'ClCr 10–30: no máximo 500 mg 2x/dia', tfg_lt_15: 'ClCr 10–15: no máximo 500 mg 2x/dia. ClCr < 10: no máximo 500 mg 1x/dia', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['Alergia a penicilinas ou cefalosporinas (CRUZADA)', 'Mononucleose infecciosa (exantema)'],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Pode aumentar INR — monitorar' },
      { com: 'Metotrexato', severidade: 'grave', descricao: 'Aumento da toxicidade do metotrexato' },
    ],
    alertas_especiais: ['Anafilaxia — ter adrenalina disponível na 1ª dose em alérgicos a beta-lactâmicos', 'Completar tratamento mesmo após melhora'],
    uso_gestante: 'seguro', uso_lactante: 'seguro',
    marcas: [
      { nome: 'Sinot®', laboratorio: 'Eurofarma', concentracoes: ['500 mg', '875 mg', '250 mg/5 mL', '400 mg/5 mL'], formas: ['Cápsula', 'Comprimido', 'Suspensão Oral'], lab_id: 'eurofarma', produto_id: 'euro-sinot' },
      { nome: 'Amoxil', laboratorio: 'GSK', concentracoes: ['500 mg', '875 mg', '250 mg/5 mL'], formas: ['Cápsula', 'Comprimido', 'Suspensão'] },
    ],
  },

  {
    id: 'amoxicilina_clavulanato',
    guidelines_referencia: ['IDSA — amoxicilina-clavulanato (produtores de beta-lactamase)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Amoxicilina + Clavulanato',
    nome_generico: 'Amoxicilina Tri-hidratada + Clavulanato de Potássio',
    sinonimos: ['sinot clav', 'clavulin', 'augmentin', 'amoxicilina clavulanato', 'amoxiclav', 'sinot clavulanato'],
    categoria: 'antibiotico',
    classe: 'Aminopenicilina + Inibidor de β-lactamase',
    indicacoes_principais: ['Faringoamigdalite bacteriana recorrente', 'Otite média aguda', 'Sinusite bacteriana', 'Infecções pele/partes moles', 'PAC com cobertura ampliada', 'ITU complicada'],
    dose_adulto: {
      habitual: '875/125', min: '500/125', max: '875/125', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Tomar no início da refeição para reduzir intolerância GI. A frequência depende da apresentação: 875/125 mg de 12/12h (2x/dia) e 500/125 mg de 8/8h (3x/dia). Faringoamigdalite: 875/125 mg 2x/dia por 10 dias. Não passar de 14 dias sem reavaliação (bula).',
    },
    posologia_por_concentracao: [
      { concentracoes: ['500/125 mg', '500 mg + 125 mg', '500 mg/125 mg'], habitual: '500/125', frequencias: ['3x/dia'], instrucoes: '500/125 mg de 8/8 h' },
      { concentracoes: ['875/125 mg', '875 mg + 125 mg', '875 mg/125 mg'], habitual: '875/125', frequencias: ['2x/dia'], instrucoes: '875/125 mg de 12/12 h' },
    ],
    dose_pediatrica: {
      calculo: 'mg/kg/dia', dose_por_kg: 45, unidade: 'mg',
      frequencia_divisoes: 2, max_dose_dia: 1750, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '≥ 2 meses (bula Eurofarma): 25 a 45 mg/kg/dia (infecção leve a moderada) ou 45 a 70 mg/kg/dia (infecção grave: otite média, sinusite, ITU, broncopneumonia), em 2 doses — referente à fração amoxicilina. Sem posologia em < 2 meses.',
      observacao: 'Susp. oral 400/57 mg/5 mL (80 mg/mL amoxicilina): dose = (peso × 45 ÷ 2) ÷ 80. Ex. 27 kg/amigdalite: 27×45=1215/2=607 mg/dose ÷ 80 = 7,6 mL 2x/dia. Tomar com alimento.',
    },
    ajuste_renal: {
      normal: '875/125 mg 12/12h ou 500/125 mg 8/8h', tfg_60_30: 'Sem ajuste (TFG > 30 mL/min) — bula Eurofarma',
      tfg_30_15: 'NÃO usar 875/125 mg. Bula Eurofarma: não recomendável com TFG < 30; rótulo FDA: 500/125 mg 12/12h se TFG 10–30',
      tfg_lt_15: 'Bula Eurofarma: não recomendável; rótulo FDA: 500/125 mg a cada 24h se TFG < 10', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Monitorar TGO/TGP', child_c: 'Contraindicado (hepatotoxicidade por clavulanato)' },
    contraindicacoes_rapidas: ['Alergia a penicilinas', 'Histórico de icterícia colestática por amoxicilina+clavulanato', 'Mononucleose infecciosa'],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Pode aumentar INR — monitorar' },
      { com: 'Metotrexato', severidade: 'grave', descricao: 'Aumenta toxicidade do metotrexato' },
    ],
    alertas_especiais: ['Diarreia por C. difficile', 'Risco de icterícia colestática — hepatite colestática pode aparecer até 6 sem após suspensão', 'Tomar sempre com alimento'],
    uso_gestante: 'avaliar', uso_lactante: 'seguro',
    marcas: [
      // RM-58: concentrações reais confirmadas (Eurofarma vende apenas estas 2
      // apresentações de Sinot Clav — 250/62,5 e 500/125mg pertencem à linha
      // Clavulin/genéricos, nunca existiram sob esta marca; a entrada anterior
      // copiava as 4 concentrações do Clavulin sem verificação por marca).
      { nome: 'Sinot Clav®', laboratorio: 'Eurofarma', concentracoes: ['400/57 mg/5 mL', '875/125 mg'], formas: ['Suspensão Oral', 'Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-sinot-clav' },
      { nome: 'Clavulin', laboratorio: 'GSK', concentracoes: ['250/62,5 mg/5 mL', '400/57 mg/5 mL', '500/125 mg', '875/125 mg'], formas: ['Suspensão Oral', 'Comprimido'] },
    ],
  },

  {
    id: 'azitromicina',
    // RM-110: absorveu a ficha azitromicina_dpoc (id antigo em IDS_UNIFICADOS).
    guidelines_referencia: ['ATS/IDSA CAP 2019 — macrolideo', 'GOLD 2027 — profilaxia de exacerbação da DPOC', 'EMA 2025 — revisão da azitromicina sistêmica', 'CDC STI 2021 — gonorreia: ceftriaxona'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Azitromicina',
    nome_generico: 'Azitromicina Di-hidratada',
    sinonimos: ['astro', 'zithromax', 'macrolideo', 'antibiotico atipico', 'azitromicina', 'azithromycin', 'dpoc profilaxia', 'macrolidio 15-membros'],
    categoria: 'antibiotico',
    classe: 'Macrolídeo',
    indicacoes_principais: ['PAC (agentes atípicos)', 'IST por clamídia', 'Otite média', 'Faringoamigdalite', 'Infecções pele', 'Prevenção de exacerbação da DPOC em uso prolongado (fora de bula)'],
    dose_adulto: {
      habitual: '500', min: '250', max: '1000', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'PAC/infecções respiratórias: 500 mg/dia por 3 dias. IST por clamídia: 1 g dose única. Gonorreia: não usar azitromicina isolada; a escolha é ceftriaxona 500 mg IM em dose única.',
    },
    esquemas: [
      { rotulo: 'Infecções em geral — 3 dias', via: 'VO', habitual: '500 mg', max: '500 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 3 dias. Alternativa: 500 mg no 1º dia e 250 mg do 2º ao 5º dia.', fonte: 'Genéricos Eurofarma__bula-azitromicina-comprimido-profissional.txt' },
      { rotulo: 'Infecção sexualmente transmissível — dose única', via: 'VO', habitual: '1000 mg', max: '1000 mg (dose única)', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'Clamídia. Não usar isolada na gonorreia (escolha: ceftriaxona).', fonte: 'Genéricos Eurofarma__bula-azitromicina-comprimido-profissional.txt' },
      // Dose dos dois esquemas de DPOC: ensaios https://pubmed.ncbi.nlm.nih.gov/21864166/ (diário) e https://pubmed.ncbi.nlm.nih.gov/24746000/ (3x/semana).
      { rotulo: 'DPOC, prevenção de exacerbação — diário (fora de bula)', via: 'VO', habitual: '250 mg', max: '250 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por até 1 ano. Preferir não fumante, com eosinófilos < 100/µL, já em LAMA+LABA. Avaliar QT, audição, interações e resistência.', fonte: 'https://goldcopd.org/wp-content/uploads/2026/11/GOLD-Report-2027-FINAL-v1.1-20Nov2026_WMV.pdf' },
      { rotulo: 'DPOC, prevenção de exacerbação — 3x/semana (fora de bula)', via: 'VO', habitual: '500 mg', max: '500 mg por dose (1.500 mg/semana)', unidade: 'mg', frequencias: ['3x/semana'], instrucoes: 'Por até 1 ano. Mesmos cuidados do esquema diário.', fonte: 'https://goldcopd.org/wp-content/uploads/2026/11/GOLD-Report-2027-FINAL-v1.1-20Nov2026_WMV.pdf' },
    ],
    dose_pediatrica: {
      calculo: 'mg/kg/dia', dose_por_kg: 10, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 500, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '> 6 meses: 10 mg/kg/dia × 3 dias (máx 500 mg/dia). Otite: 30 mg/kg dose única. Astro® Susp. 200 mg/5 mL: volume = peso(kg) × 10 ÷ 40',
      observacao: 'Astro® Suspensão 200 mg/5 mL (= 40 mg/mL). Comprimido 500 mg somente se > 45 kg.',
    },
    ajuste_renal: {
      normal: '250–500 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste (TFG 10–80)', tfg_lt_15: 'TFG 10–15: sem ajuste. TFG < 10: usar com cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Arritmia/QT prolongado', 'Hepatopatia grave', 'Hipersensibilidade a azitromicina, eritromicina ou outro macrolídeo'],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Aumento do INR — monitorar' },
      { com: 'Amiodarona', severidade: 'grave', descricao: 'Prolongamento QT — risco de torsades' },
      { com: 'Digoxina', severidade: 'moderada', descricao: 'Aumenta digoxinemia via P-gp — monitorar' },
      { com: 'QT-prolongadores (haloperidol, amiodarona, quinolonas)', severidade: 'grave', descricao: 'Risco aditivo de torsades de pointes' },
    ],
    alertas_especiais: [
      'Monitorar ECG (QT) em cardiopatas',
      'Resistência crescente de S. pneumoniae — verificar epidemiologia local',
      'Gonorreia: não usar azitromicina isolada; a escolha é ceftriaxona 500 mg IM em dose única',
      'Europa (EMA/CE, 09/2025): retiradas da azitromicina oral as indicações de acne moderada, erradicação de H. pylori e prevenção de exacerbação de asma; novo alerta de resistência. Usar só após pesar risco, benefício e resistência local',
      'USO PROLONGADO (DPOC): ECG antes e durante; avaliar audição (há relato de perda auditiva); aumenta a resistência bacteriana',
    ],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    espectro: [
      'Gram-positivos: Streptococcus pyogenes, S. pneumoniae (resistência crescente)',
      'Atípicos: Mycoplasma, Chlamydophila, Legionella, Chlamydia trachomatis',
      'Gram-negativos: H. influenzae (moderado), N. gonorrhoeae (resistência crescente)',
      'MAC: Mycobacterium avium complex',
      'NÃO cobre: gram-negativos entéricos, Pseudomonas, anaeróbios',
    ],
    mic_breakpoints: {
      'S. pneumoniae (EUCAST)': 'S ≤ 0,25 mg/L · R > 0,5 mg/L',
      'Chlamydia trachomatis': 'S ≤ 1 mg/L',
    },
    resistencia: ['Genes erm(B) e mef(A): resistência em S. pneumoniae e S. pyogenes'],
    marcas: [
      { nome: 'Astro®', laboratorio: 'Eurofarma', concentracoes: ['500 mg'], formas: ['Comprimido Revestido'], lab_id: 'eurofarma', produto_id: 'euro-astro-500', verificado: true },
      { nome: 'Astro® Suspensão Oral', laboratorio: 'Eurofarma', concentracoes: ['200 mg/5 mL'], formas: ['Suspensão Oral'], lab_id: 'eurofarma', produto_id: 'euro-astro-sus', verificado: true },
      { nome: 'Zitromax', laboratorio: 'Pfizer', concentracoes: ['500 mg'], formas: ['Comprimido'] },
      { nome: 'Azitromicina EMS', laboratorio: 'EMS', concentracoes: ['500 mg'], formas: ['Comprimido'] },
      { nome: 'Azitromicina Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['500 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // PSIQUIATRIA / SNC
  // ══════════════════════════════════════════════════════════

  {
    id: 'sertralina',
    guidelines_referencia: ['NICE/APA Depressão — ISRS 1ª linha'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Sertralina',
    nome_generico: 'Cloridrato de Sertralina',
    sinonimos: ['afetus', 'zoloft', 'isrs', 'antidepressivo', 'sertraline'],
    categoria: 'psiquiatria',
    classe: 'ISRS — Inibidor Seletivo da Recaptação de Serotonina',
    indicacoes_principais: ['Depressão maior', 'TOC', 'TEPT', 'Pânico', 'Ansiedade social', 'PMDD'],
    dose_adulto: {
      habitual: '50', min: '25', max: '200', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (manhã ou noite)'],
      instrucoes: 'Iniciar 25-50 mg/dia. Aumentar 25-50 mg a cada 1-2 semanas conforme tolerância.',
    },
    esquemas: [
      { rotulo: 'Depressão ou TOC', via: 'VO', habitual: '50 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-cloridrato-de-sertralina-profissional.txt' },
      { rotulo: 'Pânico, TEPT ou fobia social — início', via: 'VO', habitual: '25 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Após 1 semana, aumentar para 50 mg 1x/dia.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-sertralina-profissional.txt' },
      { rotulo: 'Transtorno disfórico pré-menstrual', via: 'VO', habitual: '50 mg', max: '150 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Teto de 150 mg/dia no uso contínuo pelo ciclo.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-sertralina-profissional.txt' },
    ],
    dose_pediatrica: { calculo: 'titulacao', dose_por_kg: 0, unidade: 'mg', frequencia_divisoes: 1, max_dose_dia: 200, max_dose_dia_unidade: 'mg', faixa_etaria: '6 a 17 anos: só TOC', observacao: '6 a 12 anos: 25 mg 1x/dia, 50 mg/dia após 1 semana. 13 a 17 anos: 50 mg 1x/dia. Máximo 200 mg/dia, considerando o peso menor. Contraindicada abaixo de 18 anos fora do TOC: não calculada automaticamente. Fonte: bula Afetus.' },
    ajuste_renal: {
      normal: '50–200 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Dose menor ou menos frequente', child_b: 'Não recomendado (Child-Pugh B)', child_c: 'Não recomendado (Child-Pugh C)' },
    contraindicacoes_rapidas: ['IMAOs (dentro de 14 dias)', 'Pimozida', 'Dissulfiram (gotas — contém álcool)'],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Pode aumentar o risco de sangramento — monitorar INR' },
      { com: 'Tramadol', severidade: 'grave', descricao: 'Síndrome serotoninérgica' },
      { com: 'Lítio', severidade: 'moderada', descricao: 'Síndrome serotoninérgica (raro)' },
    ],
    alertas_especiais: ['Ideação suicida nas primeiras semanas (especialmente < 25 anos) — monitorar', 'Síndrome de descontinuação se suspensão abrupta', 'Efeitos surgem após 2-4 semanas'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Afetus®', laboratorio: 'Eurofarma', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
      { nome: 'Zoloft', laboratorio: 'Viatris', concentracoes: ['50 mg', '100 mg'], formas: ['Comprimido'] },
      { nome: 'Sertralina EMS', laboratorio: 'EMS', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'escitalopram',
    guidelines_referencia: ['NICE/APA Depressao — ISRS de 1a linha'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Escitalopram',
    nome_generico: 'Oxalato de Escitalopram',
    sinonimos: ['lexapro', 'isrs', 'antidepressivo', 'ansiedade'],
    categoria: 'psiquiatria',
    classe: 'ISRS',
    indicacoes_principais: ['Depressão maior', 'TAG', 'Pânico', 'Ansiedade social'],
    dose_adulto: {
      habitual: '10', min: '5', max: '20', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Iniciar 5-10 mg/dia. Aumentar após 1 semana para 20 mg se necessário.',
    },
    esquemas: [
      { rotulo: 'Depressão', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-esc-profissional.txt' },
      { rotulo: 'Pânico — 1ª semana', via: 'VO', habitual: '5 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Depois, 10 mg 1x/dia.', fonte: 'bula-esc-profissional.txt' },
      { rotulo: 'Ansiedade social', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Ajustar entre 5 e 20 mg/dia conforme resposta.', fonte: 'bula-esc-profissional.txt' },
      { rotulo: 'Ansiedade generalizada (TAG)', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-oxalato-de-escitalopram-profissional.txt' },
      { rotulo: 'Transtorno obsessivo-compulsivo (TOC)', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Conforme a resposta, reduzir para 5 mg ou subir até 20 mg/dia.', fonte: 'Genéricos Eurofarma__bula-oxalato-de-escitalopram-profissional.txt' },
      { rotulo: 'Acima de 65 anos — início', via: 'VO', habitual: '5 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Pode subir até 10 mg/dia. Eficácia na ansiedade social não estudada em idosos.', fonte: 'Genéricos Eurofarma__bula-oxalato-de-escitalopram-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '10–20 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Cautela', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Máx 10 mg/dia', child_b: 'Máx 10 mg/dia', child_c: 'Evitar' },
    contraindicacoes_rapidas: [
      'IMAOs (inclui moclobemida e linezolida)',
      'Uso com pimozida',
      'Com citalopram (duplicidade)',
      'QT prolongado ou síndrome do QT longo congênito',
      'Uso com fármacos que prolongam o QT',
    ],
    interacoes_importantes: [
      { com: 'Tramadol', severidade: 'grave', descricao: 'Síndrome serotoninérgica' },
      { com: 'Amiodarona', severidade: 'moderada', descricao: 'Prolongamento QT' },
    ],
    alertas_especiais: ['⚠ Acima de 65 anos: considerar iniciar com 5 mg/dia e não passar de 10 mg/dia', 'Monitorar QT em cardiopatas (especialmente dose 20 mg)', 'Síndrome de descontinuação'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Lexapro', laboratorio: 'Lundbeck', concentracoes: ['10 mg', '15 mg', '20 mg', '20 mg/mL gotas'], formas: ['Comprimido', 'Solução oral gotas'] },
      { nome: 'ESC®', laboratorio: 'Eurofarma', concentracoes: ['10 mg', '15 mg', '20 mg', '20 mg/mL (1 mg/gota)'], formas: ['Comprimido', 'Solução oral gotas'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'alprazolam',
    molecula: 'Alprazolam',
    nome_generico: 'Alprazolam',
    sinonimos: ['xanax', 'benzo', 'benzodiazepino', 'ansiolítico', 'controlado'],
    categoria: 'psiquiatria',
    classe: 'Benzodiazepínico',
    indicacoes_principais: ['TAG', 'Pânico', 'Ansiedade situacional', 'Fobia social'],
    dose_adulto: {
      habitual: '0.5', min: '0.25', max: '4 mg/dia (ansiedade, em doses divididas)', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Uso pelo menor tempo necessário. Não suspender abruptamente: reduzir no máximo 0,5 mg a cada 3 dias (bula); alguns pacientes exigem redução mais lenta.',
    },
    esquemas: [
      { rotulo: 'Ansiedade — início', via: 'VO', habitual: '0,25–0,5 mg', max: '4 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Faixa usual 0,5–4 mg/dia em doses divididas.', fonte: 'Genéricos Eurofarma__bula-alprazolam-profissional.txt' },
      { rotulo: 'Pânico — início ao deitar', via: 'VO', habitual: '0,5–1 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], instrucoes: 'Alternativa: 0,5 mg 3x/dia. Ajustar conforme resposta.', fonte: 'Genéricos Eurofarma__bula-alprazolam-profissional.txt' },
      { rotulo: 'Idoso ou debilitado — início', via: 'VO', habitual: '0,25 mg', max: '0,75 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: '2 ou 3 tomadas ao dia; aumentar gradualmente se necessário e tolerado.', fonte: 'Genéricos Eurofarma__bula-alprazolam-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '0,25–0,5 mg 2-3x/dia', tfg_60_30: 'Reduzir dose',
      tfg_30_15: 'Reduzir 50%', tfg_lt_15: 'Cautela extrema', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Iniciar 0,25 mg 2–3x/dia; aumentar aos poucos', child_b: 'Iniciar 0,25 mg 2–3x/dia; aumentar aos poucos', child_c: 'Contraindicado (precaução: a bula brasileira pede só atenção especial, sem dose para a forma grave; o rótulo dos EUA orienta iniciar 0,25 mg 2–3x/dia, sem separar por grau)' },
    contraindicacoes_rapidas: ['Miastenia gravis', 'Insuficiência respiratória grave', 'Glaucoma agudo de ângulo fechado', 'Dependência de álcool/benzodiazepínicos', 'Menores de 18 anos', 'Uso com inibidor potente de CYP3A4 (ex.: cetoconazol, itraconazol)'],
    interacoes_importantes: [
      { com: 'Álcool', severidade: 'contraindicado', descricao: 'Depressão SNC grave — depressão respiratória' },
      { com: 'Opioides', severidade: 'grave', descricao: 'Sedação excessiva e depressão respiratória' },
    ],
    alertas_especiais: ['⚠ RECEITA ESPECIAL BRANCA', 'Risco de dependência e tolerância', 'Idosos: alto risco de quedas e confusão'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Frontal®', laboratorio: 'Viatris', concentracoes: ['0,25 mg', '0,5 mg', '1 mg', '2 mg'], formas: ['Comprimido'], verificado: true },
      { nome: 'Alprazolam Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['1 mg', '2 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // GASTROENTEROLOGIA
  // ══════════════════════════════════════════════════════════

  {
    id: 'omeprazol',
    guidelines_referencia: ['ACG 2022 DRGE — IBP 1ª linha na doença erosiva'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Omeprazol',
    nome_generico: 'Omeprazol',
    sinonimos: ['losec', 'ppi', 'ibb', 'antiácido', 'gastrite'],
    categoria: 'gastroenterologia',
    classe: 'Inibidor de Bomba de Prótons (IBP)',
    indicacoes_principais: ['DRGE', 'Úlcera péptica', 'H. pylori (erradicação)', 'AINE + proteção gástrica', 'Sd. Zollinger-Ellison'],
    dose_adulto: {
      habitual: '20', min: '20', max: '40', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (30 min antes café)', '2x/dia (H. pylori)'],
    },
    esquemas: [
      { rotulo: 'Úlcera duodenal ativa', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 4 semanas; alguns pacientes precisam de mais 4.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fb314cb-6291-422c-98ff-24d8449992f6' },
      { rotulo: 'H. pylori — tríplice (texto da bula)', via: 'VO', habitual: '20 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: `Com amoxicilina 1000 mg e claritromicina 500 mg, ambas 2x/dia. ${HP_TRIPLICE_BULA}`, fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fb314cb-6291-422c-98ff-24d8449992f6' },
      { rotulo: 'Úlcera gástrica', via: 'VO', habitual: '20 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 4 semanas; mais 4 se não cicatrizar.', fonte: 'https://consultaremedios.com.br/losec-mups/bula' },
      { rotulo: 'Úlcera gástrica pouco responsiva', via: 'VO', habitual: '40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 8 semanas.', fonte: 'https://consultaremedios.com.br/losec-mups/bula' },
      { rotulo: 'DRGE sintomática', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por até 4 semanas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fb314cb-6291-422c-98ff-24d8449992f6' },
      { rotulo: 'Esofagite erosiva', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 4 a 8 semanas; mesma dose na manutenção.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fb314cb-6291-422c-98ff-24d8449992f6' },
      { rotulo: 'Hipersecreção patológica — início', via: 'VO', habitual: '60 mg', max: 'Individualizar conforme resposta', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fb314cb-6291-422c-98ff-24d8449992f6' },
    ],
    dose_pediatrica: {
      calculo: 'dose por faixa de peso', dose_por_kg: 0, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 40, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '≥ 1 ano: esofagite de refluxo grave',
      observacao: '10 a 20 kg: 10 mg 1x/dia; acima de 20 kg: 20 mg 1x/dia. Se preciso, 20 mg e 40 mg/dia, respectivamente. Dose por faixa de peso: não calculada automaticamente. Fonte: bula Losec Mups.',
    },
    ajuste_renal: {
      normal: '20–40 mg/dia', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Máx 20 mg/dia', child_c: 'Máx 20 mg/dia' },
    contraindicacoes_rapidas: ['Hipersensibilidade a IBP ou benzimidazóis'],
    interacoes_importantes: [
      { com: 'Clopidogrel', severidade: 'moderada', descricao: 'Reduz ativação do clopidogrel (evitar — preferir pantoprazol)' },
      { com: 'Metotrexato', severidade: 'moderada', descricao: 'Aumenta toxicidade do metotrexato' },
    ],
    alertas_especiais: ['Deficiência de B12 e magnésio com uso prolongado', 'Risco de Clostridioides difficile', 'Hipomagnesemia com uso > 1 ano', HP_BR_2026],
    uso_gestante: 'seguro', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Losec Mups', laboratorio: 'AstraZeneca', concentracoes: ['10 mg', '20 mg', '40 mg'], formas: ['Comprimido revestido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ANALGÉSICOS
  // ══════════════════════════════════════════════════════════

  {
    id: 'paracetamol',
    molecula: 'Paracetamol',
    nome_generico: 'Paracetamol (Acetaminofen)',
    sinonimos: ['tylenol', 'acetaminophen', 'analgesico', 'dipirona alternativa', 'febre'],
    categoria: 'analgesico',
    classe: 'Analgésico/Antipirético',
    indicacoes_principais: ['Dor leve a moderada', 'Febre', 'Cefaleia'],
    dose_adulto: {
      habitual: '500', min: '325', max: '1000', unidade: 'mg', via: 'VO',
      frequencias: ['A cada 4-6h', 'A cada 8h'],
      instrucoes: 'Dose máxima: 4000 mg/dia (adulto saudável). Hepatopatas: máx 2000 mg/dia.',
    },
    dose_pediatrica: {
      calculo: 'mg/kg/dose', dose_por_kg: 15, unidade: 'mg',
      frequencia_divisoes: 4, max_dose_dia: 60, max_dose_dia_unidade: 'mg/kg/dia',
      faixa_etaria: 'Todas as idades: 10-15 mg/kg/dose a cada 4-6h',
      observacao: 'Gotas 200 mg/mL: 1 gota/kg/dose, máximo 35 gotas por dose, a cada 4 a 6 horas, até 5 doses em 24 h. Menos de 11 kg ou de 2 anos: avaliação médica.',
    },
    // Fonte: bula Prati-Donaduzzi, https://img.drogasil.com.br/raiadrogasil_bula/Paracetamol200mgPrati.pdf
    posologia_por_concentracao: [{ concentracoes: ['200 mg/mL'], habitual: '35–55 gotas', unidade: 'gotas', frequencias: ['3x/dia'], instrucoes: 'Gotas 200 mg/mL (15 gotas/mL), 12 anos ou mais: de 3 a 5 vezes ao dia, máximo de 1000 mg por dose e 4000 mg/dia. Não pingar direto na boca.' }],
    ajuste_renal: {
      normal: '325–1000 mg 4-6/4-6h', tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Aumentar intervalo para 6-8h', tfg_lt_15: 'Intervalo 8h', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Máx 2000 mg/dia', child_b: 'Máx 2000 mg/dia', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Hepatite aguda ativa', 'Uso concomitante de outros produtos com paracetamol'],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Paracetamol > 2g/dia por > 1 semana aumenta INR' },
      { com: 'Álcool', severidade: 'grave', descricao: 'Hepatotoxicidade aumentada com uso crônico de álcool' },
    ],
    alertas_especiais: ['Principal causa de insuficiência hepática aguda nos EUA — respeitar dose máxima', 'Verificar outros produtos com paracetamol em uso (Tylenol flu, etc.)'],
    uso_gestante: 'seguro', uso_lactante: 'seguro',
    marcas: [
      { nome: 'Tylenol', laboratorio: 'J&J', concentracoes: ['500 mg', '750 mg'], formas: ['Comprimido', 'Solução'] },
      { nome: 'Paracetamol (genérico)', laboratorio: 'Prati-Donaduzzi', concentracoes: ['200 mg/mL'], formas: ['Solução oral (gotas) 15 mL'] },
    ],
  },

  {
    id: 'dipirona',
    molecula: 'Dipirona',
    nome_generico: 'Dipirona Monoidratada (Metamizol)',
    sinonimos: ['novalgina', 'metamizol', 'metamizole', 'analgesico', 'febre'],
    categoria: 'analgesico',
    classe: 'Analgésico/Antipirético/Espasmolítico',
    indicacoes_principais: ['Dor', 'Febre', 'Cólica renal/biliar'],
    dose_adulto: {
      habitual: '1000', min: '500', max: '4000 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['A cada 6-8h'],
      instrucoes: 'Dose máxima: 4000 mg/dia. Gotas: 1 mL = 500 mg.',
    },
    dose_pediatrica: {
      calculo: 'mg/kg/dose', dose_por_kg: 10, unidade: 'mg',
      frequencia_divisoes: 4, max_dose_dia: 50, max_dose_dia_unidade: 'mg/kg/dia',
      faixa_etaria: '≥ 3 meses (e ≥ 5 kg): 10-15 mg/kg/dose, até 4x/dia. Gotas pela tabela de peso da bula', observacao: 'Gotas 500 mg/mL (1 gota = 25 mg), dose por tomada: 5–8 kg 2–5; 9–15 kg 3–10; 16–23 kg 5–15; 24–30 kg 8–20; 31–45 kg 10–30; 46–53 kg 15–35 gotas (bula Novalgina).',
    },
    ajuste_renal: {
      normal: '500–1000 mg 3-4x/dia', tfg_60_30: 'Aumentar intervalo',
      tfg_30_15: 'Evitar', tfg_lt_15: 'Evitar', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Agranulocitose prévia por dipirona', 'Porfiria aguda', 'Deficiência de G6PD', '< 3 meses de idade'],
    interacoes_importantes: [
      { com: 'Ciclosporina', severidade: 'moderada', descricao: 'Redução dos níveis de ciclosporina' },
    ],
    alertas_especiais: ['⚠ Agranulocitose (rara, 1:1 milhão): suspender se febre alta, úlceras orais, calafrios', 'Proibida em muitos países — disponível no Brasil'],
    uso_gestante: 'contraindicado', uso_lactante: 'risco',
    marcas: [
      { nome: 'Novalgina', laboratorio: 'Sanofi', concentracoes: ['500 mg', '500 mg/mL gotas'], formas: ['Comprimido', 'Gotas'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DIABETES — iSGLT2 / GLP-1 / Sulfonilureia 3ª Geração
  // ══════════════════════════════════════════════════════════

  {
    id: 'dapagliflozina',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — iSGLT2 na IC com FE reduzida ou preservada (forte, certeza alta)', 'ADA 2024 DM2', 'DAPA-HF'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Avaliar risco-benefício (iniciar 5 mg)' },
    molecula: 'Dapagliflozina',
    nome_generico: 'Dapagliflozina',
    sinonimos: ['glif', 'dapa', 'sglt2', 'forxiga', 'isglt2', 'glifozina'],
    categoria: 'antidiabético',
    classe: 'iSGLT2',
    indicacoes_principais: ['DM2', 'IC-FEr (NYHA II-IV)', 'DRC com proteinúria'],
    dose_adulto: {
      habitual: '10', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Independente de refeições. Não iniciar com TFGe < 25 mL/min.',
    },
    ajuste_renal: {
      normal: '10 mg/dia', tfg_60_30: '10 mg/dia (efeito glicêmico reduzido)', tfg_30_15: 'IC ou DRC: 10 mg/dia; não iniciar com TFGe < 25 (não usar só para controle glicêmico)', tfg_lt_15: 'Não iniciar. Em uso, pode ser mantida até diálise ou transplante, se tolerada (ADA 2027, rec. 11.11)', dialisavel: false,
    },
    contraindicacoes_rapidas: ['DM1', 'Cetoacidose diabética', 'TFGe < 25 (não iniciar)'],
    interacoes_importantes: [
      { com: 'Insulina', severidade: 'moderada', descricao: 'Risco de hipoglicemia — reduzir insulina ao iniciar' },
      { com: 'Diuréticos', severidade: 'leve', descricao: 'Depleção de volume — monitorar PA e hidratação' },
    ],
    alertas_especiais: ['Suspender 3 dias antes de cirurgia (cetoacidose euglicêmica)', 'Infecções genitais fúngicas (frequente)', 'Poliúria'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Glif®', laboratorio: 'Eurofarma', concentracoes: ['10 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', produto_id: 'euro-glif', verificado: true },
      // RM-52 (RM41-015): `produto_id`/`verificado` ligados ao registro
      // ANVISA real em lab-catalog.ts (antes órfão por causa da grafia
      // "Farxiga®" lá, já corrigida para "Forxiga®").
      { nome: 'Forxiga', laboratorio: 'AstraZeneca', concentracoes: ['10 mg'], formas: ['Comprimido'], lab_id: 'astrazeneca', produto_id: 'az-forxiga-10', verificado: true },
    ],
  },

  {
    id: 'semaglutida',
    guidelines_referencia: ['ADA 2024 — GLP-1 RA com protecao cardiorrenal (preferencial)', 'SUSTAIN-6'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Experiência limitada (cautela)' },
    molecula: 'Semaglutida',
    nome_generico: 'Semaglutida',
    sinonimos: ['extensior', 'ozempic', 'wegovy', 'glp1', 'ar-glp1', 'semaglutide'],
    categoria: 'antidiabético',
    classe: 'AR-GLP-1',
    indicacoes_principais: ['DM2', 'Obesidade (IMC ≥ 30 ou ≥ 27 + comorbidade)', 'Prevenção CV'],
    dose_adulto: {
      habitual: '0.5', min: '0.25', max: '1 mg/semana (DM2) — obesidade: até 2,4 mg/semana só com Poviztra®', unidade: 'mg', via: 'SC',
      frequencias: ['1x/semana'],
      instrucoes: 'DM2 (Extensior®): 0,25 mg/semana por 4 semanas, depois 0,5 mg; se necessário, 1 mg/semana. Doses acima de 1 mg/semana não são recomendadas no DM2. Obesidade: marca própria (Poviztra®).',
    },
    esquemas: [
      { rotulo: 'DM2 (Extensior®) — início', via: 'SC', habitual: '0,25 mg', max: '1 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], instrucoes: 'Por 4 semanas; não é dose de controle glicêmico.', fonte: 'bula-extensior-profissional.txt' },
      { rotulo: 'DM2 (Extensior®) — manutenção', via: 'SC', habitual: '0,5 mg', max: '1 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], instrucoes: 'Após 4 semanas ou mais, pode aumentar para 1 mg/semana.', fonte: 'bula-extensior-profissional.txt' },
      { rotulo: 'DM2 (Extensior®) — dose máxima', via: 'SC', habitual: '1 mg', max: '1 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], fonte: 'bula-extensior-profissional.txt' },
      { rotulo: 'Obesidade (Poviztra®) — início', via: 'SC', habitual: '0,25 mg', max: '2,4 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], instrucoes: 'Escalonar ao longo de 16 semanas até a manutenção.', fonte: 'bula-poviztra-profissional.txt' },
      { rotulo: 'Obesidade (Poviztra®) — manutenção', via: 'SC', habitual: '2,4 mg', max: '2,4 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], fonte: 'bula-poviztra-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Titular normalmente', tfg_60_30: 'Sem ajuste (dados disponíveis)', tfg_30_15: 'Cautela (dados limitados)', tfg_lt_15: 'Não recomendado', dialisavel: false,
    },
    contraindicacoes_rapidas: ['NEM tipo 2', 'Histórico de carcinoma medular de tireoide (pessoal ou familiar)', 'Gravidez'],
    interacoes_importantes: [
      { com: 'Insulina', severidade: 'moderada', descricao: 'Hipoglicemia — reduzir insulina ao iniciar' },
    ],
    alertas_especiais: ['Receita em 2 vias, com retenção (RDC 973/2025 e IN 360/2025)', 'Pancreatite aguda, inclusive grave e fatal (alerta Anvisa 2026): orientar a procurar atendimento se dor abdominal intensa e persistente; suspender na suspeita e não reiniciar se confirmada', 'Perda súbita de visão pode ser neuropatia óptica isquêmica (NOIA): avaliar com urgência e suspender se confirmada', 'Náuseas comuns no início (transitórias)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Extensior®', laboratorio: 'Eurofarma', concentracoes: ['0,25 mg/dose', '0,5 mg/dose', '1 mg/dose'], formas: ['Solução injetável SC'], lab_id: 'eurofarma', produto_id: 'euro-extensior', verificado: true },
      { nome: 'Ozempic', laboratorio: 'Novo Nordisk', concentracoes: ['0,25 mg/dose', '0,5 mg/dose', '1 mg/dose'], formas: ['Solução injetável SC'] },
    ],
  },

  {
    id: 'glimepirida',
    guidelines_referencia: ['ADA 2024 — sulfonilureia (alta eficacia, add-on; risco de hipoglicemia)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'IIa',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Glimepirida',
    nome_generico: 'Glimepirida',
    sinonimos: ['betes', 'amaryl', 'sulfonilureia', 'glimepiride'],
    categoria: 'antidiabético',
    classe: 'Sulfonilureia',
    indicacoes_principais: ['DM2'],
    dose_adulto: {
      habitual: '2', min: '1', max: '8', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Tomar ao café da manhã. Titular a cada 1–2 semanas.',
    },
    ajuste_renal: {
      normal: '1–8 mg/dia', tfg_60_30: 'Cautela', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['DM1', 'Cetoacidose', 'IR/IH grave', 'Hipersensibilidade a sulfonamidas'],
    interacoes_importantes: [
      { com: 'Fluconazol', severidade: 'grave', descricao: 'Potencializa hipoglicemia (inibição CYP2C9)' },
      { com: 'Beta-bloqueadores', severidade: 'moderada', descricao: 'Mascara sintomas de hipoglicemia (exceto sudorese)' },
    ],
    alertas_especiais: ['Menor risco de hipoglicemia que glibenclamida', 'Preferida em idosos (vs glibenclamida)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Betes®', laboratorio: 'Eurofarma', concentracoes: ['2 mg', '4 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-betes', verificado: true },
      { nome: 'Amaryl', laboratorio: 'Sanofi', concentracoes: ['1 mg', '2 mg', '4 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // SAÚDE MENTAL — Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'duloxetina',
    guidelines_referencia: ['NICE — IRSN (depressao e dor neuropatica)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Duloxetina',
    nome_generico: 'Cloridrato de Duloxetina',
    sinonimos: ['dep', 'cymbalta', 'irsn', 'duloxetine'],
    categoria: 'psiquiatria',
    classe: 'IRSN',
    indicacoes_principais: ['Transtorno Depressivo Maior', 'TAG', 'Neuropatia diabética dolorosa', 'Fibromialgia', 'Dor musculoesquelética crônica'],
    dose_adulto: {
      habitual: '60', min: '30', max: '120 mg/dia (em 2 tomadas)', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Não abrir cápsula. Iniciar com 30 mg/dia por 1 semana.',
    },
    esquemas: [
      { rotulo: '1ª semana (adaptação)', via: 'VO', habitual: '30 mg', max: '120 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Opcional, para melhorar a tolerância antes de 60 mg.', fonte: 'bula-dep-profissional.txt' },
      { rotulo: 'Dose usual', via: 'VO', habitual: '60 mg', max: '120 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-dep-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '60 mg/dia', tfg_60_30: 'Cautela', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Não recomendado em doença hepática crônica ou cirrose', child_b: 'Não recomendado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['IMAO em uso ou suspenso há menos de 14 dias (esperar 5 dias após parar a duloxetina para iniciar IMAO)', 'IH grave', 'ClCr < 30 mL/min', 'HAS não controlada'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'contraindicado', descricao: 'Síndrome serotoninérgica grave' },
      { com: 'Paroxetina/Fluoxetina', severidade: 'moderada', descricao: 'Inibidores CYP2D6 — aumentam nível de duloxetina' },
      { com: 'AINE/Aspirina', severidade: 'moderada', descricao: 'Sangramento aumentado' },
    ],
    alertas_especiais: ['Aumenta PA — monitorar', 'Síndrome de descontinuação (não suspender abruptamente)', 'Ideação suicida (< 25 anos — monitorar primeiras semanas)'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Dep®', laboratorio: 'Eurofarma', concentracoes: ['30 mg', '60 mg'], formas: ['Cápsula lib. retardada'], lab_id: 'eurofarma', produto_id: 'euro-dep', verificado: true },
      { nome: 'Cymbalta', laboratorio: 'Lilly', concentracoes: ['30 mg', '60 mg'], formas: ['Cápsula'] },
    ],
  },

  {
    id: 'vortioxetina',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Vortioxetina',
    nome_generico: 'Bromidrato de Vortioxetina',
    sinonimos: ['vod', 'brintellix', 'vortioxetine', 'multimodal', 'antidepressivo multimodal'],
    categoria: 'psiquiatria',
    classe: 'Antidepressivo Multimodal',
    indicacoes_principais: ['Transtorno Depressivo Maior (TDM)'],
    dose_adulto: {
      habitual: '10', min: '5', max: '20', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Qualquer horário, independente de refeição. Titulação conforme tolerância. Metabolizador lento de CYP2D6: máximo 10 mg/dia; com inibidor potente de CYP2D6, usar metade da dose.',
    },
    ajuste_renal: {
      normal: '5–20 mg/dia', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste (dados limitados)', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar (dados insuficientes)' },
    contraindicacoes_rapidas: ['IMAOs (washout 14 dias)', 'Menores de 18 anos', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'contraindicado', descricao: 'Síndrome serotoninérgica grave' },
      { com: 'Paroxetina/Fluoxetina', severidade: 'moderada', descricao: 'Inibidores CYP2D6 — aumentam nível; reduzir vortioxetina 50%' },
      { com: 'Rifampicina', severidade: 'moderada', descricao: 'Indutor CYP — aumentar vortioxetina até 3×' },
    ],
    alertas_especiais: ['Retenção especial ANVISA', 'Mecanismo único: inibe recaptação 5-HT + modula receptores 5-HT1A/1B/3/7 e 5-HT1D', 'Melhora da função cognitiva (memória, concentração)'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Vod®', laboratorio: 'Eurofarma', concentracoes: ['5 mg', '10 mg', '15 mg', '20 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-vod', verificado: true },
      { nome: 'Brintellix', laboratorio: 'Lundbeck/Takeda', concentracoes: ['5 mg', '10 mg', '15 mg', '20 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'risperidona',
    guidelines_referencia: ['APA Esquizofrenia — antipsicotico de 2a geracao'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Risperidona',
    nome_generico: 'Risperidona',
    sinonimos: ['riss', 'risperdal', 'antipsicótico', 'atípico', 'risperidone'],
    categoria: 'psiquiatria',
    classe: 'Antipsicótico Atípico',
    indicacoes_principais: ['Esquizofrenia', 'Transtorno Bipolar (mania aguda)', 'TEA (irritabilidade)', 'Depressão com psicose (adjuvante)'],
    dose_adulto: {
      habitual: '4', min: '1', max: '16 mg/dia (acima de 10 mg/dia sem ganho de eficácia)', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Esquizofrenia: iniciar com 2 mg/dia; dose usual 4–6 mg/dia. Doses acima de 10 mg/dia não mostraram eficácia superior.',
    },
    esquemas: [
      { rotulo: 'Esquizofrenia — início', via: 'VO', habitual: '2 mg/dia', max: '16 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-risperidona-profissional.txt' },
      { rotulo: 'Esquizofrenia — manutenção', via: 'VO', habitual: '4–6 mg/dia', max: '16 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-risperidona-profissional.txt' },
      { rotulo: 'Esquizofrenia no idoso — início', via: 'VO', habitual: '0,5 mg', max: '16 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Ajustar individualmente em incrementos de 0,5 mg 2x/dia.', fonte: 'Genéricos Eurofarma__bula-risperidona-profissional.txt' },
      { rotulo: 'Mania bipolar — início', via: 'VO', habitual: '2 mg', max: '6 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-risperidona-profissional.txt' },
      { rotulo: 'Agitação ou psicose na demência de Alzheimer — início', via: 'VO', habitual: '0,25 mg', max: '2 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Dose ótima usual 0,5 mg 2x/dia; alguns precisam de 1 mg 2x/dia. Até 12 semanas. Maior risco de AVC e morte em idosos com demência.', fonte: 'Genéricos Eurofarma__bula-risperidona-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '4–8 mg/dia', tfg_60_30: 'Iniciar 0,5 mg 2x/dia', tfg_30_15: 'Iniciar 0,5 mg 2x/dia; titular lentamente', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Metade das doses inicial e seguintes; titular mais devagar', child_b: 'Cautela; dose inicial 0,5 mg 2x/dia', child_c: 'Iniciar 0,5 mg 2x/dia; subir até 0,5 mg por tomada; acima de 1,5 mg 2x/dia, esperar 1 semana ou mais entre aumentos (Child-Pugh 10–15, rótulo EUA, DailyMed 7e117c7e-02fc-4343-92a1-230061dfc5e0)' },
    contraindicacoes_rapidas: [
      'Hipersensibilidade',
    ],
    interacoes_importantes: [
      { com: 'Paroxetina/Fluoxetina', severidade: 'moderada', descricao: 'CYP2D6 — aumentam nível de risperidona' },
      { com: 'Carbamazepina', severidade: 'moderada', descricao: 'Reduz nível de risperidona (indução CYP3A4)' },
      { com: 'QT-prolongadores', severidade: 'moderada', descricao: 'Risco de prolongamento QT' },
    ],
    alertas_especiais: ['Retenção especial ANVISA', 'Síndrome metabólica: monitorar peso, glicose, lipídios', 'Hiperprolactinemia (amenorreia, galactorreia, disfunção sexual)', '⚠ BEERS: alto risco em idosos com demência', '⚠ Demência com psicose: maior risco de AVC e morte (alerta FDA). A bula brasileira admite uso por até 12 semanas no Alzheimer moderado a grave'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Riss®', laboratorio: 'Eurofarma', concentracoes: ['1 mg', '2 mg', '3 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-riss', verificado: true },
      { nome: 'Risperdal', laboratorio: 'Janssen', concentracoes: ['1 mg', '2 mg', '3 mg'], formas: ['Comprimido'] },
      { nome: 'Risperidona EMS', laboratorio: 'EMS', concentracoes: ['1 mg', '2 mg', '3 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'zolpidem',
    molecula: 'Zolpidem',
    nome_generico: 'Hemitartarato de Zolpidem',
    sinonimos: ['turno', 'stilnox', 'zolpidem', 'hipnotico', 'insonia'],
    categoria: 'psiquiatria',
    classe: 'Hipnótico Não-Benzodiazepínico',
    indicacoes_principais: ['Insônia (curto prazo — máximo 4 semanas)'],
    dose_adulto: {
      habitual: '10', min: '5', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (ao deitar)'],
      instrucoes: 'Imediatamente antes de deitar. Mulheres e idosos: 5 mg. Retenção especial ANVISA.',
    },
    esquemas: [
      { rotulo: 'Comprimido 10 mg — adulto < 65 anos', via: 'VO', habitual: '10 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], instrucoes: 'Dose única, sem repetir na mesma noite. Até 4 semanas.', fonte: 'bula-turno-1-profissional.txt' },
      { rotulo: 'Comprimido — > 65 anos ou insuficiência hepática', via: 'VO', habitual: '5 mg', max: '5 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], instrucoes: 'Dose única, sem repetir na mesma noite. Até 4 semanas.', fonte: 'bula-turno-1-profissional.txt' },
      { rotulo: 'Sublingual 5 mg — adulto < 65 anos', via: 'Sublingual', habitual: '5 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], instrucoes: 'Dose única, sem repetir na mesma noite.', fonte: 'Genéricos Eurofarma__bula-zolpidem-hemitartarato-de-5mg-sublingual-profissional.txt' },
      { rotulo: 'Liberação prolongada — adulto < 65 anos', via: 'VO', habitual: '12,5 mg', max: '12,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], instrucoes: '2 comprimidos de 6,25 mg. Dose única, sem repetir na mesma noite.', fonte: 'bula-turno-xr-profissional.txt' },
      { rotulo: 'Liberação prolongada — > 65 anos ou debilitado', via: 'VO', habitual: '6,25 mg', max: '6,25 mg/dia', unidade: 'mg', frequencias: ['1x/dia (ao deitar)'], fonte: 'bula-turno-xr-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '10 mg (homens); 5 mg (mulheres/idosos)', tfg_60_30: 'Sem ajuste formal; monitorar', tfg_30_15: 'Cautela', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: '5 mg', child_b: '5 mg', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Apneia do sono grave não tratada',
      'Insuficiência respiratória grave ou aguda',
      'Miastenia gravis',
      'IH grave',
      'Comportamento complexo do sono prévio com hipnóticos deste tipo',
      '< 18 anos',
      'Hipersensibilidade',
    ],
    interacoes_importantes: [
      { com: 'Álcool', severidade: 'grave', descricao: 'Depressão grave do SNC — CONTRAINDICADO combinar' },
      { com: 'Cetoconazol', severidade: 'moderada', descricao: 'CYP3A4 — aumenta nível de zolpidem' },
    ],
    alertas_especiais: ['Retenção especial ANVISA', 'Comportamentos complexos do sono (sonambulismo, comer dormindo, dirigir dormindo)', '⚠ BEERS: risco em idosos (quedas, confusão)', 'Uso máximo: 4 semanas'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Turno®', laboratorio: 'Eurofarma', concentracoes: ['10 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', produto_id: 'euro-turno', verificado: true },
      { nome: 'Turno SL®', laboratorio: 'Eurofarma', concentracoes: ['5 mg'], formas: ['Comprimido sublingual'], lab_id: 'eurofarma', produto_id: 'euro-turno-sl', verificado: true },
      { nome: 'Turno XR®', laboratorio: 'Eurofarma', concentracoes: ['6,25 mg', '12,5 mg'], formas: ['Comprimido lib. prolongada'], lab_id: 'eurofarma', produto_id: 'euro-turno-xr', verificado: true },
      { nome: 'Stilnox', laboratorio: 'Sanofi', concentracoes: ['10 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'eszopiclona',
    molecula: 'Eszopiclona',
    nome_generico: 'Eszopiclona',
    sinonimos: ['prysma', 'lunesta', 'eszopiclone', 'hipnotico', 'insonia'],
    categoria: 'psiquiatria',
    classe: 'Hipnótico Não-Benzodiazepínico',
    indicacoes_principais: ['Insônia (iniciação e manutenção do sono)'],
    dose_adulto: {
      habitual: '1', min: '1', max: '3', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia (ao deitar)'],
      instrucoes: 'Dose inicial 1 mg; aumentar para 2 ou 3 mg se necessário. Imediatamente antes de deitar, com 7 a 8 h de sono disponíveis. Debilitado ou em uso de inibidor potente de CYP3A4: máximo 2 mg. CI pela bula: > 65 anos e < 18 anos. Retenção especial ANVISA.',
    },
    ajuste_renal: {
      normal: '1–3 mg', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Cautela', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: '1 mg', child_b: '1 mg', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['> 65 anos', '< 18 anos', 'IH grave', 'Apneia do sono grave', 'Miastenia gravis'],
    interacoes_importantes: [
      { com: 'Álcool', severidade: 'grave', descricao: 'Depressão grave do SNC' },
      { com: 'Cetoconazol', severidade: 'moderada', descricao: 'Inibidor CYP3A4 — aumenta eszopiclona' },
    ],
    alertas_especiais: ['Retenção especial ANVISA', 'Paladar metálico amargo (característico)', 'Comportamentos complexos do sono', 'Tolerância em uso prolongado (> 3–6 meses)'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Prysma®', laboratorio: 'Eurofarma', concentracoes: ['1 mg', '2 mg', '3 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-prysma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ANALGÉSICOS / ANTI-INFLAMATÓRIOS — Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'celecoxibe',
    molecula: 'Celecoxibe',
    nome_generico: 'Celecoxibe',
    sinonimos: ['coques', 'celebra', 'cox2', 'coxibe', 'celecoxib'],
    categoria: 'antiinflamatorio',
    classe: 'AINE — Coxibe (seletivo COX-2)',
    indicacoes_principais: ['Artrite Reumatoide', 'Osteoartrite', 'Espondilite anquilosante', 'Dor aguda'],
    dose_adulto: {
      habitual: '200', min: '100', max: '400 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
    },
    esquemas: [
      { rotulo: 'Osteoartrite ou espondilite anquilosante', via: 'VO', habitual: '200 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Alternativa: 100 mg 2x/dia.', fonte: 'bula-coques-profissional.txt' },
      { rotulo: 'Artrite reumatoide', via: 'VO', habitual: '100–200 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], fonte: 'bula-coques-profissional.txt' },
      { rotulo: 'Dor aguda ou dismenorreia — dose inicial', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'Depois, 200 mg 2x/dia, a partir de 12 h.', fonte: 'bula-coques-profissional.txt' },
      { rotulo: 'Dor aguda ou dismenorreia — manutenção', via: 'VO', habitual: '200 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], fonte: 'bula-coques-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '200–400 mg/dia', tfg_60_30: 'Cautela', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Reduzir 50%', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Alergia a sulfonamidas',
      'Asma, urticária ou reação alérgica com AAS ou outros AINEs',
      'Pós-CRM imediato',
      'IR/IH grave',
      'Gestação 3º trimestre',
    ],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Aumenta INR — monitorar' },
      { com: 'Fluconazol', severidade: 'moderada', descricao: 'Inibidor CYP2C9 — aumenta celecoxibe significativamente' },
    ],
    alertas_especiais: ['Menor risco GI que AINEs não-seletivos', 'Mesmo risco CV que AINEs (usar com cautela em coronariopatas)', 'Cautela: alergia a sulfonamidas'],
    uso_gestante: 'contraindicado', uso_lactante: 'risco',
    marcas: [
      { nome: 'Coques®', laboratorio: 'Eurofarma', concentracoes: ['200 mg'], formas: ['Cápsula'], lab_id: 'eurofarma', produto_id: 'euro-coques', verificado: true },
      { nome: 'Celebra', laboratorio: 'Pfizer', concentracoes: ['100 mg', '200 mg'], formas: ['Cápsula'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // NEUROLÓGICO — Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'topiramato',
    molecula: 'Topiramato',
    nome_generico: 'Topiramato',
    sinonimos: ['amato', 'topamax', 'anticonvulsivante', 'epilepsia', 'enxaqueca'],
    categoria: 'neurologico',
    classe: 'Anticonvulsivante',
    indicacoes_principais: ['Epilepsia focal', 'Epilepsia generalizada', 'Profilaxia de enxaqueca'],
    dose_adulto: {
      habitual: '100', min: '25', max: '500 mg/dia (monoterapia na epilepsia) — em adjuvância, usual 200–400 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: 'Titular lentamente: 25–50 mg/semana. Pode ser tomado com ou sem alimentos.',
    },
    esquemas: [
      { rotulo: 'Epilepsia — 1ª semana (início)', via: 'VO', habitual: '25 mg', max: '500 mg/dia', unidade: 'mg', frequencias: ['1x/dia (à noite)'], instrucoes: 'Depois, subir 25–50 mg/dia a cada 1–2 semanas, em 2 tomadas. ClCr < 70: metade da dose.', fonte: 'Genéricos Eurofarma__bula-topiramato-profissional.txt' },
      { rotulo: 'Epilepsia em monoterapia — alvo inicial', via: 'VO', habitual: '100 mg/dia', max: '500 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'Alcançar por titulação. ClCr < 70: metade da dose.', fonte: 'Genéricos Eurofarma__bula-topiramato-profissional.txt' },
      { rotulo: 'Epilepsia, tratamento adjuvante — manutenção', via: 'VO', habitual: '200–400 mg/dia', max: '1600 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'Alcançar por titulação. ClCr < 70: metade da dose.', fonte: 'Genéricos Eurofarma__bula-topiramato-profissional.txt' },
      { rotulo: 'Profilaxia da enxaqueca — alvo', via: 'VO', habitual: '100 mg/dia', max: '100 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'Alcançar por titulação, iniciando com 25 mg à noite. Contraindicado na gestação e em quem pode engravidar sem contracepção altamente eficaz.', fonte: 'Genéricos Eurofarma__bula-topiramato-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '100–400 mg/dia', tfg_60_30: 'Reduzir 50%', tfg_30_15: 'Reduzir 50%', tfg_lt_15: 'Evitar', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste formal', child_b: 'Cautela', child_c: 'Cautela extrema' },
    contraindicacoes_rapidas: ['Gravidez (Cat. D — fenda palatina)', 'Hipersensibilidade', 'Litíase renal recorrente com hipercalciúria', 'Enxaqueca: quem pode engravidar sem contracepção altamente eficaz'],
    interacoes_importantes: [
      { com: 'Valproato', severidade: 'moderada', descricao: 'Hiperamonemia — monitorar amônia sérica' },
      { com: 'Anticoncepcionais orais', severidade: 'moderada', descricao: 'Reduz eficácia — usar método adicional' },
      { com: 'Carbamazepina', severidade: 'moderada', descricao: 'Reduz nível de topiramato (indução CYP3A4)' },
    ],
    alertas_especiais: ['Cat. D — CONTRAINDICADO na gravidez (fenda palatina, labioschisis)', 'Hipertermia/hipoidrose (cautela em crianças e no verão)', 'Glaucoma agudo de ângulo fechado (descontinuar imediatamente)', 'Nefrolitíase — hidratação', 'Perda de peso (pode ser desejada ou indesejada)'],
    uso_gestante: 'contraindicado', uso_lactante: 'risco',
    marcas: [
      { nome: 'Amato®', laboratorio: 'Eurofarma', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-amato', verificado: true },
      { nome: 'Topamax', laboratorio: 'Janssen', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'pramipexol',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Pramipexol',
    nome_generico: 'Dicloridrato de Pramipexol',
    sinonimos: ['pisa', 'mirapex', 'pramipexole', 'parkinson', 'spi', 'agonista dopaminergico'],
    categoria: 'neurologico',
    classe: 'Agonista Dopaminérgico D2/D3',
    indicacoes_principais: ['Doença de Parkinson', 'Síndrome das Pernas Inquietas (SPI)'],
    dose_adulto: {
      habitual: '0,375', min: '0.375', max: '4.5', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'LP: 1x/dia, qualquer horário. Iniciar 0,375 mg/dia; a cada 5–7 dias: 0,75 mg e depois 1,5 mg/dia. Se necessário, subir 0,75 mg/dia por semana até 4,5 mg/dia.',
    },
    esquemas: [
      { rotulo: 'Parkinson, LP — 1ª semana', via: 'VO', habitual: '0,375 mg', max: '4,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-pisa-profissional.txt' },
      { rotulo: 'Parkinson, LP — 2ª semana', via: 'VO', habitual: '0,75 mg', max: '4,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-pisa-profissional.txt' },
      { rotulo: 'Parkinson, LP — 3ª semana em diante', via: 'VO', habitual: '1,5 mg', max: '4,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Se necessário, subir 0,75 mg/dia por semana até 4,5 mg/dia.', fonte: 'bula-pisa-profissional.txt' },
      { rotulo: 'Parkinson, LP — ClCr 30–50, início', via: 'VO', habitual: '0,375 mg', max: '2,25 mg/dia', unidade: 'mg', clcr: [30, 50.01], frequencias: ['A cada 2 dias'], instrucoes: 'Dias alternados na 1ª semana; depois subir 0,375 mg/dia por semana, até 2,25 mg/dia.', fonte: 'bula-pisa-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '0,375–4,5 mg/dia', tfg_60_30: 'ClCr > 50: sem ajuste. ClCr 30–50 (LP): iniciar 0,375 mg em dias alternados; subir 0,375 mg/semana; máx. 2,25 mg/dia', tfg_30_15: 'Não usar o LP com ClCr < 30 mL/min (sem dados)', tfg_lt_15: 'Não usar o LP (sem dados)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Cautela' },
    contraindicacoes_rapidas: [
      'Hipersensibilidade',
      'Liberação prolongada: não usar com ClCr < 30 mL/min (sem dados)',
    ],
    interacoes_importantes: [
      { com: 'Metoclopramida', severidade: 'grave', descricao: 'Antagonismo dopaminérgico — reduz efeito; usar domperidona se necessário' },
      { com: 'Levodopa', severidade: 'leve', descricao: 'Efeito aditivo — possível potencialização; monitorar discinesias' },
    ],
    alertas_especiais: ['Retenção especial ANVISA', 'Controle de impulsos (jogo, hipersexualidade, compulsão): alertar paciente e familiar', 'Sonolência súbita (não dirigir até confirmar tolerância)', 'Augmentation na SPI (aumentar necessidade de dose com tempo)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Pisa®', laboratorio: 'Eurofarma', concentracoes: ['0,375 mg', '0,75 mg', '1,5 mg'], formas: ['Comprimido lib. prolongada'], lab_id: 'eurofarma', produto_id: 'euro-pisa', verificado: true },
      { nome: 'Sifrol ER', laboratorio: 'Boehringer', concentracoes: ['0,375 mg', '0,75 mg', '1,5 mg'], formas: ['Comprimido lib. prolongada'] },
    ],
  },

  {
    id: 'betaistina',
    molecula: 'Betaistina',
    nome_generico: 'Dicloridrato de Betaistina',
    sinonimos: ['betina', 'serc', 'betahistine', 'vertigem', 'meniere'],
    categoria: 'neurologico',
    classe: 'Antivertiginoso — Análogo da Histamina',
    indicacoes_principais: ['Doença de Ménière', 'Vertigem vestibular'],
    dose_adulto: {
      habitual: '24', min: '16', max: '48 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: '24 mg: 1 comprimido 2x/dia. 16 mg: ½ a 1 comprimido 3x/dia. Tomar às refeições. Efeito máximo em 2–4 semanas.',
    },
    posologia_por_concentracao: [
      { concentracoes: ['16 mg'], habitual: '16 mg', frequencias: ['3x/dia'], instrucoes: '½ a 1 comprimido de 16 mg 3x/dia' },
      { concentracoes: ['24 mg'], habitual: '24 mg', frequencias: ['2x/dia'], instrucoes: '1 comprimido de 24 mg 2x/dia' },
    ],
    ajuste_renal: {
      normal: '16–48 mg/dia', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Cautela', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Feocromocitoma', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Anti-histamínicos (H1)', severidade: 'moderada', descricao: 'Antagonismo mútuo — reduzem o efeito da betaistina (análogo de histamina) e vice-versa' },
      { com: 'Inibidores da MAO (incl. MAO-B, ex.: selegilina)', severidade: 'moderada', descricao: 'Reduzem o metabolismo da betaistina, ↑ exposição e risco de efeitos adversos' },
    ],
    alertas_especiais: ['Asma: cautela (pode potencializar broncoespasmo)', 'Úlcera péptica ativa: cautela'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Betina®', laboratorio: 'Eurofarma', concentracoes: ['16 mg', '24 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-betina', verificado: true },
      { nome: 'Betaserc', laboratorio: 'Abbott', concentracoes: ['16 mg', '24 mg'], formas: ['Comprimido'], verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // CARDIOVASCULAR — Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'enoxaparina',
    guidelines_referencia: ['ESC/ACCP — profilaxia e tratamento de TEV (Classe I)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Enoxaparina',
    nome_generico: 'Enoxaparina Sódica',
    sinonimos: ['versa', 'clexane', 'hbpm', 'anticoagulante', 'enoxaparin', 'heparina baixo peso'],
    categoria: 'cardiovascular',
    classe: 'Anticoagulante — HBPM',
    indicacoes_principais: ['Profilaxia de TVP (cirurgia, internação)', 'Tratamento de TVP/TEP', 'SCA (UA/IAMSST)', 'Anticoagulação na gestação'],
    dose_adulto: {
      habitual: '40', min: '20', max: '40 mg/dia (profilaxia) — tratamento é por peso, sem teto fixo de 80 mg', unidade: 'mg', via: 'SC',
      frequencias: ['1x/dia (profilaxia)'],
      instrucoes: 'Profilaxia: 20 ou 40 mg SC 1x/dia conforme o risco. Tratamento: 1 mg/kg SC 12/12h ou 1,5 mg/kg 1x/dia (TVP).',
    },
    esquemas: [
      { rotulo: 'Profilaxia cirúrgica — risco moderado', via: 'SC', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'Profilaxia cirúrgica — risco alto', via: 'SC', habitual: '40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'ClCr < 30: 20 mg 1x/dia.', fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'Profilaxia no paciente clínico', via: 'SC', habitual: '40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 6 a 14 dias. ClCr < 30: 20 mg 1x/dia.', fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'TVP — 2x/dia', via: 'SC', habitual: '1 mg/kg', max: '2 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], instrucoes: 'ClCr < 30: 1 mg/kg 1x/dia.', fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'TVP — 1x/dia', via: 'SC', habitual: '1,5 mg/kg', max: '1,5 mg/kg/dia', unidade: 'mg/kg', frequencias: ['1x/dia'], instrucoes: 'ClCr < 30: 1 mg/kg 1x/dia.', fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'Profilaxia — ClCr 15 a 30 mL/min', via: 'SC', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', clcr: [15, 30], frequencias: ['1x/dia'], fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'Tratamento (TVP ou angina/IAM sem onda Q) — ClCr 15 a 30 mL/min', via: 'SC', habitual: '1 mg/kg', max: '1 mg/kg/dia', unidade: 'mg/kg', clcr: [15, 30], frequencias: ['1x/dia'], fonte: 'bula-versa-profissional.txt' },
      { rotulo: 'Angina instável / IAM sem onda Q', via: 'SC', habitual: '1 mg/kg', max: '2 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], instrucoes: 'Com AAS 100–325 mg/dia, por 2 a 8 dias. ClCr < 30: 1 mg/kg 1x/dia.', fonte: 'bula-versa-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '40 mg/dia (profilaxia) ou 1 mg/kg 12/12h (tratamento)', tfg_60_30: 'Monitorar anti-Xa', tfg_30_15: 'Reduzir: profilaxia 20 mg/dia; tratamento 1 mg/kg 1x/dia', tfg_lt_15: 'Evitar ou usar apenas com monitoração anti-Xa', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela', child_c: 'Evitar (trombocitopenia, sangramento)' },
    contraindicacoes_rapidas: [
      'Sangramento ativo maior',
      'AVC hemorrágico recente ou outra condição com alto risco de hemorragia incontrolável',
      'HIT (trombocitopenia induzida por heparina)',
      'Hipersensibilidade a enoxaparina, heparina ou outras HBPM',
    ],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Sangramento aditivo — monitorar durante transição' },
      { com: 'AINE/Aspirina', severidade: 'moderada', descricao: 'Risco hemorrágico aumentado' },
    ],
    alertas_especiais: ['Monitorar plaquetas (HIT entre 5–10 dias)', 'Preferida na gravidez (não atravessa placenta)', 'Anti-Xa em obesos, IR, gestantes'],
    uso_gestante: 'seguro', uso_lactante: 'seguro',
    marcas: [
      { nome: 'Versa®', laboratorio: 'Eurofarma', concentracoes: ['20 mg', '40 mg', '60 mg', '80 mg'], formas: ['Solução injetável SC'], lab_id: 'eurofarma', produto_id: 'euro-versa', verificado: true },
      { nome: 'Clexane', laboratorio: 'Sanofi', concentracoes: ['20 mg', '40 mg', '60 mg', '80 mg', '100 mg'], formas: ['Solução injetável'] },
    ],
  },

  {
    id: 'aas',
    guidelines_referencia: ['AHA/ACC — antiagregante na prevenção secundária de DCV (Classe I)', 'Antithrombotic Trialists'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Ácido Acetilsalicílico',
    nome_generico: 'Ácido Acetilsalicílico (AAS)',
    sinonimos: ['saliprevi', 'aspirina', 'aas', 'aspirin', 'antiagregante'],
    categoria: 'cardiovascular',
    classe: 'Antiagregante Plaquetário — Inibidor COX Irreversível',
    indicacoes_principais: ['Prevenção CV secundária (IAM, AVC, Angina)', 'SCA', 'Prevenção primária em alto risco (selecionado)'],
    dose_adulto: {
      habitual: '100', min: '75', max: '325', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Dose baixa (100 mg) para antiagregação. Preferir formulação entérica para proteção gástrica.',
    },
    ajuste_renal: {
      normal: '100 mg/dia', tfg_60_30: 'Sem ajuste (cautela — maior risco sangramento)', tfg_30_15: 'Evitar doses analgésicas', tfg_lt_15: 'Evitar doses analgésicas', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar (sangramento GI)', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Sangramento ativo ou diátese hemorrágica',
      'Úlcera péptica ativa',
      'Alergia a AINEs ou asma induzida por salicilatos',
      'IR, IH ou IC grave',
      'Metotrexato ≥ 15 mg/semana',
      'Suspeita de dengue',
      '< 16 anos (Síndrome de Reye)',
      'Gestação 3º trimestre',
    ],
    interacoes_importantes: [
      { com: 'Ibuprofeno', severidade: 'moderada', descricao: 'Ibuprofeno bloqueia sítio da COX — tomar AAS 2h antes de ibuprofeno' },
      { com: 'Varfarina', severidade: 'grave', descricao: 'Sangramento aumentado — monitorar INR e sinais de sangramento' },
      { com: 'Clopidogrel', severidade: 'moderada', descricao: 'Dupla antiagregação: indicada em SCA/stent; risco GI — associar IBP' },
    ],
    alertas_especiais: ['Resistência em ~25% dos pacientes', 'Suspender 7 dias antes de cirurgia eletiva (exceto CV)', 'Associar IBP em risco GI alto (idosos, úlcera prévia, dupla antiagregação)'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Saliprevi®', laboratorio: 'Eurofarma', concentracoes: ['100 mg'], formas: ['Comprimido gastrorresistente'], lab_id: 'eurofarma', produto_id: 'euro-saliprevi', verificado: true },
      { nome: 'Aspirina Prevent®', laboratorio: 'Bayer', concentracoes: ['100 mg', '300 mg'], formas: ['Comprimido gastrorresistente'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // INFECTOLOGIA — Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'valaciclovir',
    molecula: 'Valaciclovir',
    nome_generico: 'Cloridrato de Valaciclovir',
    sinonimos: ['vilaxy', 'valtrex', 'valacyclovir', 'herpes', 'zoster', 'hsv'],
    categoria: 'antibiotico',
    classe: 'Antiviral — Pró-fármaco do Aciclovir',
    indicacoes_principais: ['Herpes zoster', 'HSV genital (1º episódio e recorrências)', 'Herpes labial', 'Supressão de HSV recorrente'],
    dose_adulto: {
      habitual: '1000', min: '500', max: '3000 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Zóster: 1 g 3x/dia × 7 dias. Herpes simples: 500 mg 2x/dia (inicial 5–10 dias; recorrente 3–5 dias). Supressão: 500 mg 1x/dia (imunossuprimido: 500 mg 2x/dia).',
    },
    esquemas: [
      { rotulo: 'Herpes-zóster', via: 'VO', habitual: '1000 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Por 7 dias. ClCr 15–30: 1 g 12/12h; ClCr < 15: 1 g 1x/dia.', fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Herpes simples — episódio inicial', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Por 5 a 10 dias. ClCr < 15: 500 mg 1x/dia.', fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Herpes simples — recorrência', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Por 3 a 5 dias. ClCr < 15: 500 mg 1x/dia.', fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Herpes labial — 1 dia', via: 'VO', habitual: '2000 mg', max: '4000 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Somente 2 doses, com 12 h de intervalo.', fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Supressão do herpes simples — imunocompetente', via: 'VO', habitual: '500 mg', max: '500 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Supressão do herpes simples — imunossuprimido', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], fonte: 'bula-vilaxy-profissional.txt' },
      { rotulo: 'Profilaxia de CMV', via: 'VO', habitual: '2000 mg', max: '8000 mg/dia', unidade: 'mg', frequencias: ['4x/dia'], instrucoes: 'Por 90 dias. Ajustar pela função renal conforme a bula.', fonte: 'bula-vilaxy-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '1 g 3x/dia (zoster)', tfg_60_30: 'Sem ajuste no zóster e no herpes simples', tfg_30_15: 'Zóster: 1 g 12/12h. Herpes simples: sem ajuste', tfg_lt_15: 'Zóster: 1 g 1x/dia. Herpes simples: 500 mg 1x/dia', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Dados insuficientes' },
    contraindicacoes_rapidas: ['Hipersensibilidade a valaciclovir/aciclovir', '< 12 anos'],
    interacoes_importantes: [
      { com: 'Probenecida/Cimetidina', severidade: 'leve', descricao: 'Redução da eliminação renal — aumentam nível' },
    ],
    alertas_especiais: ['Ajuste obrigatório em IR (encefalopatia em doses altas)', 'Micrangiopatia trombótica em imunossuprimidos (TTP/SHU — raro)', 'Hidratação adequada'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Vilaxy®', laboratorio: 'Eurofarma', concentracoes: ['500 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', produto_id: 'euro-vilaxy', verificado: true },
      { nome: 'Valtrex', laboratorio: 'GSK', concentracoes: ['500 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // RESPIRATÓRIO — Anti-H1 Novos
  // ══════════════════════════════════════════════════════════

  {
    id: 'fexofenadina',
    molecula: 'Fexofenadina',
    nome_generico: 'Cloridrato de Fexofenadina',
    sinonimos: ['altiva', 'allegra', 'fexofenadine', 'anti-h1', 'anti-histaminico'],
    categoria: 'respiratory',
    classe: 'Anti-histamínico H1 de 2ª Geração',
    indicacoes_principais: ['Rinite alérgica sazonal e perene', 'Urticária crônica idiopática'],
    dose_adulto: {
      habitual: '180', min: '60', max: '180', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'NÃO tomar com suco de laranja, toranja ou maçã (reduz absorção em 36%). Tomar com água.',
    },
    esquemas: [
      { rotulo: 'Rinite alérgica — 120 mg', via: 'VO', habitual: '120 mg', max: '180 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-altiva-profissional.txt' },
      { rotulo: 'Rinite alérgica — 180 mg', via: 'VO', habitual: '180 mg', max: '180 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-altiva-profissional.txt' },
      { rotulo: 'Urticária', via: 'VO', habitual: '180 mg', max: '180 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-altiva-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '180 mg/dia', tfg_60_30: 'Sem ajuste (bula Altiva)', tfg_30_15: 'Sem ajuste (bula Altiva)', tfg_lt_15: 'Sem ajuste (bula Altiva)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['Hipersensibilidade à fexofenadina'],
    interacoes_importantes: [
      { com: 'Suco cítrico/maçã', severidade: 'moderada', descricao: 'Reduz absorção em 36% — evitar; tomar com água' },
    ],
    alertas_especiais: ['Mínima sedação — seguro para dirigir', 'Sem efeitos anticolinérgicos'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Altiva®', laboratorio: 'Eurofarma', concentracoes: ['120 mg', '180 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', produto_id: 'euro-altiva', verificado: true },
      { nome: 'Allegra', laboratorio: 'Sanofi', concentracoes: ['120 mg', '180 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'ebastina',
    molecula: 'Ebastina',
    nome_generico: 'Ebastina',
    sinonimos: ['ebastel', 'kestine', 'anti-h1', 'anti-histaminico'],
    categoria: 'respiratory',
    classe: 'Anti-histamínico H1 de 2ª Geração',
    indicacoes_principais: ['Rinite alérgica sazonal e perene', 'Urticária crônica'],
    dose_adulto: {
      habitual: '10', min: '10', max: '20', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
    },
    dose_pediatrica: { calculo: 'dose_fixa', dose_por_kg: 5, unidade: 'mg', frequencia_divisoes: 1, max_dose_dia: 5, max_dose_dia_unidade: 'mg/dia', faixa_etaria: '6 a 11 anos: 5 mg (5 mL do xarope 1 mg/mL) 1x/dia', observacao: '2 a 5 anos: 2,5 mg (2,5 mL) 1x/dia. ≥ 12 anos: 10 mg (10 mL) 1x/dia. Bula Ebastel.' },
    ajuste_renal: {
      normal: '10 mg/dia', tfg_60_30: 'Sem ajuste formal', tfg_30_15: 'Cautela', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['IH grave', 'QT longo congênito', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Cetoconazol/Eritromicina', severidade: 'moderada', descricao: 'Inibidores CYP3A4 — aumentam nível de ebastina; risco QT' },
    ],
    alertas_especiais: ['Risco de prolongamento QT (menor que terfenadina/astemizol — já retirados)', 'Metabolismo exclusivamente hepático'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Ebastel®', laboratorio: 'Eurofarma', concentracoes: ['10 mg', '1 mg/mL xarope'], formas: ['Comprimido', 'Xarope'], lab_id: 'eurofarma', produto_id: 'euro-ebastel', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ANALGÉSICO — CETOROLACO (VORIC®)
  // ══════════════════════════════════════════════════════════

  {
    id: 'cetorolaco',
    molecula: 'Cetorolaco de Trometamol',
    nome_generico: 'Cetorolaco de Trometamol',
    sinonimos: ['voric', 'cetorolaco', 'ketorolac', 'aine', 'analgesico', 'dor aguda', 'dor pós-operatória'],
    categoria: 'analgesico',
    classe: 'AINE — Inibidor COX não seletivo (potente analgésico)',
    indicacoes_principais: ['Dor aguda moderada a intensa de curta duração', 'Dor pós-operatória', 'Cólica renal', 'Dor musculoesquelética aguda'],
    dose_adulto: {
      habitual: '10', min: '10', max: '60 mg/dia (≤ 65 anos) — 40 mg/dia se > 65 anos, < 50 kg ou insuficiência renal', unidade: 'mg', via: 'Sublingual',
      frequencias: ['3x/dia', '4x/dia'],
      instrucoes: 'Comprimido sublingual: 10 a 20 mg em dose única ou 10 mg a cada 6–8 h. Uso máximo: 5 dias.',
    },
    esquemas: [
      { rotulo: 'Dor aguda, até 65 anos — dose única', via: 'Sublingual', habitual: '10–20 mg', max: '60 mg/dia', unidade: 'mg', frequencias: ['Dose única'], fonte: 'bula-voric-profissional.txt' },
      { rotulo: 'Dor aguda, até 65 anos — 8/8h', via: 'Sublingual', habitual: '10 mg', max: '60 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: 'Pode ser a cada 6–8 h. Até 5 dias.', fonte: 'bula-voric-profissional.txt' },
      { rotulo: '> 65 anos, < 50 kg ou insuficiência renal leve — 8/8h', via: 'Sublingual', habitual: '10 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: 'Até 5 dias. Contraindicado na insuficiência renal moderada ou grave.', fonte: 'bula-voric-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '10 mg até 4x/dia', tfg_60_30: 'Contraindicado na IR moderada (bula Voric)', tfg_30_15: 'Contraindicado', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Uso > 5 dias',
      'Úlcera péptica ativa',
      'Sangramento GI ou cerebrovascular, ou distúrbio de coagulação',
      'Uso de anticoagulantes (inclusive heparina em dose baixa)',
      'Uso com outros AINEs, pentoxifilina, probenecida ou lítio',
      'IR moderada ou grave, ou hipovolemia',
      'IC grave',
      'Pós-operatório de revascularização miocárdica',
      'Asma ou alergia a AAS/AINEs',
      'Gestação, parto e lactação',
    ],
    interacoes_importantes: [
      { com: 'Anticoagulantes', severidade: 'grave', descricao: 'Alto risco hemorrágico' },
      { com: 'Outros AINEs', severidade: 'grave', descricao: 'Não combinar — toxicidade aditiva' },
    ],
    alertas_especiais: ['⚠ USO MÁXIMO 5 DIAS — risco GI e renal com uso prolongado', 'Potente analgésico — alternativa a opioides em dor aguda'],
    uso_gestante: 'risco', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Voric®', laboratorio: 'Eurofarma', concentracoes: ['10 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-voric', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ANTI-INFLAMATÓRIO — MELOXICAM
  // ══════════════════════════════════════════════════════════

  {
    id: 'meloxicam',
    molecula: 'Meloxicam',
    nome_generico: 'Meloxicam',
    sinonimos: ['meloxicam', 'mobic', 'movatec', 'aine', 'cox-2', 'artrite', 'artrose'],
    categoria: 'antiinflamatorio',
    classe: 'AINE — Inibidor COX preferencial (COX-2 > COX-1)',
    indicacoes_principais: ['Osteoartrite', 'Artrite Reumatoide', 'Espondilite Anquilosante', 'Dor musculoesquelética aguda'],
    dose_adulto: {
      habitual: '7.5', min: '7.5', max: '15 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Iniciar 7,5 mg 1x/dia; pode aumentar para 15 mg 1x/dia. Usar a menor dose eficaz pelo menor tempo. Hemodiálise: máximo 7,5 mg/dia.',
    },
    ajuste_renal: {
      normal: '15 mg/dia', tfg_60_30: 'Cautela — 7,5 mg/dia', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Úlcera péptica ativa', 'IRC grave', 'Alergia a AINEs', 'Gestação 3º trimestre'],
    interacoes_importantes: [
      { com: 'Anticoagulantes', severidade: 'moderada', descricao: 'Aumenta risco hemorrágico' },
      { com: 'Anti-hipertensivos', severidade: 'moderada', descricao: 'Reduz efeito anti-hipertensivo' },
    ],
    alertas_especiais: ['Menor risco GI que AINEs não seletivos (COX-2 preferencial, não exclusivo)', 'Preferir dose mínima eficaz pelo menor tempo possível'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Movatec', laboratorio: 'Boehringer Ingelheim', concentracoes: ['15 mg'], formas: ['Comprimido'] },
      { nome: 'Meloxicam EMS', laboratorio: 'EMS', concentracoes: ['7,5 mg', '15 mg'], formas: ['Comprimido'] },
      { nome: 'Meloxicam Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['15 mg'], formas: ['Comprimido'], lab_id: 'eurofarma' },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // CORTICÓIDE — PREDNISOLONA / PREDNISONA
  // ══════════════════════════════════════════════════════════

  {
    id: 'prednisolona',
    // RM-110: absorveu a ficha prednisolona_asma (id antigo em IDS_UNIFICADOS).
    guidelines_referencia: ['PCDT Asma 2026 (Portaria Conjunta SAES/SCTIE nº 43)', 'GOLD 2027 — exacerbação de DPOC'],
    molecula: 'Prednisolona',
    nome_generico: 'Prednisolona',
    sinonimos: ['preni', 'prednisolona', 'corticoide', 'corticosteroide', 'anti-inflamatorio', 'imunossupressor', 'preni solução', 'preni gotas', 'predsim', 'prelone', 'corticoide oral asma', 'corticoide dpoc'],
    categoria: 'imunossupressor',
    classe: 'Corticosteroide Sistêmico — Glicocorticoide',
    indicacoes_principais: ['Asma aguda', 'DPOC exacerbado', 'Doenças autoimunes', 'Reações alérgicas graves', 'Artrite Reumatoide (ponte)'],
    dose_adulto: {
      habitual: '20', min: '5', max: '60 mg/dia (dose inicial da bula: 5–60 mg/dia)', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Dose altamente variável conforme indicação. Exacerbação de asma: 40–50 mg/dia por 5–7 dias. Tomar pela manhã com alimento.',
    },
    esquemas: [
      { rotulo: 'Uso geral (dose inicial)', via: 'VO', habitual: '5–60 mg/dia', max: '60 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Individualizar pela doença e reduzir à menor dose eficaz.', fonte: 'Genéricos Eurofarma__bula-prednisolona-solucao-profissional.txt' },
      { rotulo: 'Exacerbação grave de asma, adulto e adolescente', via: 'VO', habitual: '40–50 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 5 a 7 dias, de preferência pela manhã. Sem desmame se o uso for menor que 2 semanas.', fonte: 'https://www.gov.br/conitec/pt-br/midias/protocolos/2026/asma-portaria-conjunta-saes-sctie-no-43.pdf/@@display-file/file' },
      { rotulo: 'Exacerbação de DPOC', via: 'VO', habitual: '40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Dose equivalente a prednisona, por 5 dias.', fonte: 'https://goldcopd.org/wp-content/uploads/2026/11/GOLD-Report-2027-FINAL-v1.1-20Nov2026_WMV.pdf' },
    ],
    dose_pediatrica: {
      calculo: 'mg/kg/dia', dose_por_kg: 1, unidade: 'mg',
      frequencia_divisoes: 1, max_dose_dia: 40, max_dose_dia_unidade: 'mg/dia',
      faixa_etaria: '> 1 ano: 1–2 mg/kg/dia (máx 40 mg/dia) — Asma: curso curto 3–5 dias',
      observacao: 'Asma leve-moderada: 1 mg/kg/dia. Asma grave/croup: 2 mg/kg/dia. Exacerbação de asma, 6 a 11 anos: 1 a 2 mg/kg/dia, máx. 40 mg/dia, por 3 a 5 dias (PCDT 2026). Bula: 0,14 a 2 mg/kg/dia. Preni® Sol. Oral 3 mg/mL: volume = dose(mg) ÷ 3',
    },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Sem ajuste formal', tfg_30_15: 'Sem ajuste formal', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Preferir prednisolona à prednisona (IH)', child_c: 'Usar prednisolona — prednisona requer conversão hepática' },
    contraindicacoes_rapidas: ['Infecção sistêmica não tratada', 'Varicela/herpes-zóster ativo', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'AINEs', severidade: 'moderada', descricao: 'Risco GI aditivo — evitar combinação sem proteção' },
      { com: 'Antidiabéticos', severidade: 'moderada', descricao: 'Hiperglicemia — monitorar glicemia' },
      { com: 'Inibidores CYP3A4', severidade: 'moderada', descricao: 'Aumentam nível do corticoide' },
      { com: 'Fluorquinolonas', severidade: 'moderada', descricao: 'Risco aditivo de tendinite/ruptura tendinosa' },
    ],
    alertas_especiais: ['Retirada gradual em uso > 2 semanas (supressão adrenal)', 'CURSO CURTO (< 2 semanas): desmame não necessário (PCDT Asma 2026)', 'Exacerbação de DPOC: 5 dias (GOLD 2027)', 'Monitorar PA, glicemia, densidade óssea em uso prolongado'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Preni®', laboratorio: 'Eurofarma', concentracoes: ['5 mg', '20 mg', '40 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-prednisolona-20', verificado: true },
      { nome: 'Preni® Solução Oral', laboratorio: 'Eurofarma', concentracoes: ['3 mg/mL'], formas: ['Solução Oral'], lab_id: 'eurofarma', produto_id: 'euro-prednisolona-sol', verificado: true },
      { nome: 'Preni® Gotas', laboratorio: 'Eurofarma', concentracoes: ['11 mg/mL (0,55 mg/gota)'], formas: ['Gotas'], lab_id: 'eurofarma', produto_id: 'euro-prednisolona-gotas' },
      { nome: 'Predsim®', laboratorio: 'Cosmed (Hypera/Mantecorp)', concentracoes: ['5 mg', '10 mg', '20 mg', '40 mg'], formas: ['Comprimido'] },
      { nome: 'Prelone®', laboratorio: 'Aché', concentracoes: ['3 mg/mL solução oral', '11 mg/mL gotas', '5 mg', '20 mg', '40 mg'], formas: ['Solução oral', 'Gotas', 'Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // PSIQUIATRIA/ALERGIA — HIDROXIZINA
  // ══════════════════════════════════════════════════════════

  // ══════════════════════════════════════════════════════════
  // DOR/ANTI-INFLAMATÓRIO — ACECLOFENACO
  // ══════════════════════════════════════════════════════════

  {
    id: 'aceclofenaco',
    molecula: 'Aceclofenaco',
    nome_generico: 'Aceclofenaco',
    sinonimos: ['proflam', 'aceclofenaco', 'aine', 'anti-inflamatorio', 'artrite', 'dor musculoesquelética'],
    categoria: 'antiinflamatorio',
    classe: 'AINE — Inibidor COX preferencial (COX-2 > COX-1)',
    indicacoes_principais: ['Osteoartrite', 'Artrite Reumatoide', 'Espondilite Anquilosante', 'Lombalgias', 'Dor musculoesquelética aguda'],
    dose_adulto: {
      habitual: '100', min: '100', max: '200 mg/dia (100 mg 12/12h)', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: 'Tomar com alimentos. 100 mg 2x/dia (manhã e noite).',
    },
    ajuste_renal: {
      normal: '100 mg 2x/dia', tfg_60_30: 'Cautela', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Iniciar 100 mg 1x/dia', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Úlcera péptica ativa', 'IRC grave', 'IC grave', 'Alergia a AINEs', 'Gestação 3º trimestre'],
    interacoes_importantes: [
      { com: 'Anticoagulantes (varfarina)', severidade: 'grave', descricao: 'Aumenta risco de sangramento — monitorar INR' },
      { com: 'Lítio', severidade: 'moderada', descricao: 'Aumenta nível sérico de lítio' },
      { com: 'Anti-hipertensivos', severidade: 'moderada', descricao: 'Reduz efeito anti-hipertensivo' },
    ],
    alertas_especiais: ['Perfil GI melhor que diclofenaco (COX-2 preferencial)', 'Disponível também como creme tópico (Proflam® creme)', 'Monitorar PA, função renal e hepática'],
    uso_gestante: 'risco', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Proflam®', laboratorio: 'Eurofarma', concentracoes: ['100 mg', 'Creme tópico'], formas: ['Comprimido', 'Creme'], lab_id: 'eurofarma', produto_id: 'euro-proflam', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // PSIQUIATRIA — VENLAFAXINA
  // ══════════════════════════════════════════════════════════

  {
    id: 'venlafaxina',
    guidelines_referencia: ['NICE Depressao — IRSN'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Cloridrato de Venlafaxina',
    nome_generico: 'Cloridrato de Venlafaxina',
    sinonimos: ['effexor', 'venlafaxina', 'irsn', 'antidepressivo', 'ansiedade generalizada', 'tdm'],
    categoria: 'psiquiatria',
    classe: 'IRSN — Inibidor da Recaptação de Serotonina e Noradrenalina',
    indicacoes_principais: ['Transtorno Depressivo Maior (TDM)', 'Transtorno de Ansiedade Generalizada (TAG)', 'Transtorno de Pânico', 'Fobia Social', 'Dor neuropática (off-label)'],
    dose_adulto: {
      habitual: '75', min: '37.5', max: '225 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Cápsula de liberação prolongada: 1x/dia com alimento. Iniciar 75 mg/dia (pânico: 37,5 mg por 7 dias). Aumentar conforme resposta até 225 mg/dia.',
    },
    esquemas: [
      { rotulo: 'Depressão ou ansiedade generalizada (LP)', via: 'VO', habitual: '75 mg', max: '225 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-cloridrato-de-venlafaxina-profissional.txt' },
      { rotulo: 'Fobia social (LP)', via: 'VO', habitual: '75 mg', max: '225 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-cloridrato-de-venlafaxina-profissional.txt' },
      { rotulo: 'Pânico (LP) — primeiros 7 dias', via: 'VO', habitual: '37,5 mg', max: '225 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Depois, 75 mg 1x/dia.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-venlafaxina-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Reduzir 25–50%', tfg_30_15: 'Reduzir 50%', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Reduzir 50%', child_b: 'Reduzir 50%', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['IMAOs (14 dias de intervalo)', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'grave', descricao: 'Síndrome serotoninérgica — contraindicado' },
      { com: 'Tramadol/triptanos', severidade: 'moderada', descricao: 'Risco de síndrome serotoninérgica' },
    ],
    alertas_especiais: ['Monitorar PA (pode elevar diastólica em doses altas ≥ 225 mg)', 'Retirada gradual — síndrome de descontinuação', 'Caixa preta FDA: risco suicída em < 24 anos'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    atc_code: 'N06AX16',
    pgx_genes: ['CYP2D6 (metabolização)', 'CYP3A4'],
    monitoramento: ['PA (monitoramento regular em doses ≥ 150 mg)', 'FC', 'Sintomas depressivos', 'Ideação suicida (< 24 anos)'],
    marcas: [
      { nome: 'Efexor XR®', laboratorio: 'Pfizer', concentracoes: ['37,5 mg', '75 mg', '150 mg'], formas: ['Cápsula LP'] },
      { nome: 'Venlift OD®', laboratorio: 'Torrent', concentracoes: ['37,5 mg', '75 mg', '150 mg'], formas: ['Cápsula LP'] },
      { nome: 'Venlafaxina EMS', laboratorio: 'EMS', concentracoes: ['75 mg', '150 mg'], formas: ['Cápsula LP'] },
      { nome: 'Venlafaxina Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['37,5 mg', '75 mg', '150 mg'], formas: ['Cápsula liberação prolongada'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'paroxetina',
    guidelines_referencia: ['NICE/APA Depressao — ISRS de 1a linha'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Cloridrato de Paroxetina',
    nome_generico: 'Cloridrato de Paroxetina',
    sinonimos: ['pondera', 'pondera xr', 'paroxetina', 'isrs', 'antidepressivo', 'ansiedade', 'toc', 'tdm'],
    categoria: 'psiquiatria',
    classe: 'ISRS — Inibidor Seletivo da Recaptação de Serotonina',
    indicacoes_principais: ['Transtorno Depressivo Maior', 'Transtorno de Pânico', 'TOC', 'Fobia Social', 'TEPT', 'TAG'],
    dose_adulto: {
      habitual: '20', min: '10', max: '50 mg/dia (60 mg/dia só no TOC) — formulação XR usa outra escala', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Iniciar 10–20 mg/dia. Aumentar 10 mg a cada 2 semanas. Tomar pela manhã com alimento.',
    },
    esquemas: [
      { rotulo: 'Depressão', via: 'VO', habitual: '20 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Aumentar 10 mg por vez, conforme resposta.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-paroxetina-profissional.txt' },
      { rotulo: 'TOC', via: 'VO', habitual: '20 mg', max: '60 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Dose recomendada 40 mg/dia; aumentar 10 mg por vez.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-paroxetina-profissional.txt' },
      { rotulo: 'Pânico — início', via: 'VO', habitual: '10 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Dose recomendada 40 mg/dia; aumentar 10 mg por vez.', fonte: 'Genéricos Eurofarma__bula-cloridrato-de-paroxetina-profissional.txt' },
      { rotulo: 'Fobia social, TAG ou TEPT', via: 'VO', habitual: '20 mg', max: '50 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'Genéricos Eurofarma__bula-cloridrato-de-paroxetina-profissional.txt' },
      { rotulo: 'XR — depressão', via: 'VO', habitual: '25 mg', max: '62,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só liberação modificada; não intercambiar mg a mg com o comprimido comum.', fonte: 'bula-pondera-xr-profissional.txt' },
      { rotulo: 'XR — pânico, início', via: 'VO', habitual: '12,5 mg', max: '75 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só liberação modificada.', fonte: 'bula-pondera-xr-profissional.txt' },
      { rotulo: 'XR — disfórico pré-menstrual', via: 'VO', habitual: '12,5 mg', max: '25 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só liberação modificada.', fonte: 'bula-pondera-xr-profissional.txt' },
      { rotulo: 'XR — fobia social', via: 'VO', habitual: '12,5 mg', max: '37,5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só liberação modificada.', fonte: 'bula-pondera-xr-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Iniciar com dose baixa', tfg_30_15: '20 mg/dia; aumentos restritos à menor dose eficaz', tfg_lt_15: '20 mg/dia; aumentos restritos à menor dose eficaz', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Iniciar com dose baixa', child_b: '10 mg/dia máximo', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['IMAOs (14 dias)', 'Tioridazina', 'Pimozida', 'Gestação (Cat. D — especialmente 3º trim.)'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'grave', descricao: 'Síndrome serotoninérgica' },
      { com: 'Tamoxifeno', severidade: 'grave', descricao: 'Inibidor CYP2D6 potente — reduz eficácia do tamoxifeno' },
    ],
    alertas_especiais: ['Maior potencial de descontinuação entre os ISRS (meia-vida curta)', 'Efeitos anticolinérgicos maiores que outros ISRS', 'Pondera XR® 12,5/25 mg — formulação de liberação prolongada'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    atc_code: 'N06AB05',
    pgx_genes: ['CYP2D6 (metabolização — PM: risco de toxicidade; UM: subdosagem)', 'CYP3A4'],
    beers_criteria: 'Cautela em idosos — atividade anticolinérgica (Beers 2023)',
    monitoramento: ['Sintomas depressivos (PHQ-9)', 'Ideação suicida (< 24 anos, primeiras 4 semanas)', 'Interações CYP2D6 (verificar antes de prescr.)'],
    marcas: [
      { nome: 'Pondera®', laboratorio: 'Eurofarma', concentracoes: ['20 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-paroxetina-20', verificado: true },
      { nome: 'Pondera XR®', laboratorio: 'Eurofarma', concentracoes: ['12,5 mg', '25 mg'], formas: ['Comprimido LP'], lab_id: 'eurofarma', produto_id: 'euro-pondera-xr', verificado: true },
      { nome: 'Aropax®', laboratorio: 'GSK', concentracoes: ['20 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'bupropiona',
    molecula: 'Cloridrato de Bupropiona',
    nome_generico: 'Cloridrato de Bupropiona',
    sinonimos: ['bupropiona', 'wellbutrin', 'zyban', 'antidepressivo', 'tdm', 'tabagismo', 'tdah'],
    categoria: 'psiquiatria',
    classe: 'IRND — Inibidor da Recaptação de Noradrenalina e Dopamina',
    indicacoes_principais: ['Transtorno Depressivo Maior', 'Cessação do tabagismo', 'TDAH (off-label adultos)', 'Depressão com hipersônia/fadiga'],
    dose_adulto: {
      habitual: '150', min: '150', max: '300 mg/dia (dose única máxima 150 mg no comprimido de 12 h)', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Comprimido de 12 h (Bup®): iniciar 150 mg 1x/dia; depois 150 mg 2x/dia (intervalo ≥ 8h). XL (24 h): 1x/dia pela manhã. Não partir/mastigar.',
    },
    esquemas: [
      { rotulo: 'Comprimido de 12 h — início', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-bup-profissional.txt' },
      { rotulo: 'Comprimido de 12 h — manutenção', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Intervalo mínimo de 8 h entre as tomadas; nunca mais de 150 mg por tomada (risco de convulsão).', fonte: 'bula-bup-profissional.txt' },
      { rotulo: 'XL (24 h) — início', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia (manhã)'], fonte: 'bula-bup-xl-profissional.txt' },
      { rotulo: 'XL (24 h) — manutenção', via: 'VO', habitual: '300 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia (manhã)'], instrucoes: 'Somente comprimido XL.', fonte: 'bula-bup-xl-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: '150 mg/dia máximo', tfg_lt_15: '150 mg/dia', dialisavel: false,
    },
    ajuste_hepatico: { child_a: '150 mg/dia', child_b: '150 mg a cada 2 dias', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Epilepsia ou limiar convulsivo baixo', 'Bulimia/anorexia nervosa (risco convulsão)', 'IMAOs (14 dias)', 'Abstinência abrupta de benzodiazepínico/álcool'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'grave', descricao: 'Contraindicado — risco de crise hipertensiva' },
      { com: 'Tamoxifeno', severidade: 'moderada', descricao: 'Inibidor CYP2D6 moderado' },
    ],
    alertas_especiais: ['Risco de convulsão dose-dependente (raro com doses corretas)', 'Não causa disfunção sexual — vantagem sobre ISRS/IRSN', 'Pode auxiliar em perda de peso'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Wellbutrin XL®', laboratorio: 'GSK', concentracoes: ['150 mg', '300 mg'], formas: ['Comprimido LP'] },
      { nome: 'Bup®', laboratorio: 'Eurofarma', concentracoes: ['150 mg', '300 mg'], formas: ['Comprimido LP'], lab_id: 'eurofarma' },
      { nome: 'Zyban®', laboratorio: 'GSK', concentracoes: ['150 mg'], formas: ['Comprimido LP'] },
      { nome: 'Bupropiona EMS', laboratorio: 'EMS', concentracoes: ['150 mg', '300 mg'], formas: ['Comprimido LP'] },
    ],
  },

  {
    id: 'nortriptilina',
    molecula: 'Cloridrato de Nortriptilina',
    nome_generico: 'Cloridrato de Nortriptilina',
    sinonimos: ['nortriptilina', 'pamelor', 'antidepressivo', 'antidepressivo triclico', 'dor neuropatica', 'enxaqueca'],
    categoria: 'psiquiatria',
    classe: 'Antidepressivo Tricíclico (ATC) — Amina Secundária',
    indicacoes_principais: ['Transtorno Depressivo Maior', 'Dor neuropática', 'Profilaxia de enxaqueca', 'Incontinência urinária (off-label)'],
    dose_adulto: {
      habitual: '50', min: '25', max: '150 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Iniciar 25 mg/dia. Aumentar 25 mg a cada 1–2 semanas. Tomar à noite (sedação).',
    },
    esquemas: [
      { rotulo: 'Depressão — adulto', via: 'VO', habitual: '25 mg', max: '150 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: '3 ou 4 tomadas; começar com dose baixa. A dose total pode ser dada 1x/dia. Acima de 100 mg/dia, monitorar nível sérico.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=60763e7a-d22c-47d5-a260-f64bd4a4f654' },
      { rotulo: 'Depressão — idoso', via: 'VO', habitual: '30–50 mg/dia', max: '50 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Dose única ou dividida.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=60763e7a-d22c-47d5-a260-f64bd4a4f654' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: 'Dose reduzida', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Iniciar com dose baixa', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['IAM recente', 'Bloqueio AV', 'Glaucoma de ângulo fechado', 'Retenção urinária', 'IMAOs'],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'grave', descricao: 'Crise hipertensiva — contraindicado' },
      { com: 'QT-prolongadores', severidade: 'grave', descricao: 'Risco de torsades' },
    ],
    alertas_especiais: ['ECG antes de iniciar (prolongamento QT)', 'Menos sedativo e anticolinérgico que amitriptilina', 'Idosos: critérios Beers — preferir outros antidepressivos'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    atc_code: 'N06AA10',
    pgx_genes: ['CYP2D6 (metabolização — PM: risco de toxicidade)', 'CYP1A2'],
    beers_criteria: 'Cautela em idosos — anticolinérgico (preferir outros antidepressivos) (Beers 2023)',
    monitoramento: ['ECG (QTc) antes e após ajuste de dose', 'PA ortostática (hipotensão)', 'Nível sérico (se disponível: 50–150 ng/mL)'],
    marcas: [
      { nome: 'Pamelor®', laboratorio: 'Cellera', concentracoes: ['10 mg', '25 mg', '50 mg', '75 mg', '2 mg/mL solução'], formas: ['Cápsula', 'Solução Oral'], verificado: true },
      { nome: 'Nortriptilina EMS', laboratorio: 'EMS', concentracoes: ['25 mg', '50 mg', '75 mg'], formas: ['Cápsula'] },
      { nome: 'Nortriptilina Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['25 mg'], formas: ['Cápsula'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'litio',
    guidelines_referencia: ['CANMAT — estabilizador de humor de 1a linha no TB; reduz suicidio'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Carbonato de Lítio',
    nome_generico: 'Carbonato de Lítio',
    sinonimos: ['litio', 'carbolitium', 'lítio', 'estabilizador humor', 'bipolar', 'tab'],
    categoria: 'psiquiatria',
    classe: 'Estabilizador do Humor — Sal de Lítio',
    indicacoes_principais: ['Transtorno Afetivo Bipolar (TAB) — manutenção', 'Episódio maníaco agudo', 'Prevenção de recaídas no TAB', 'Potencialização de antidepressivos'],
    dose_adulto: {
      habitual: '900', min: '600', max: '1800 mg/dia', unidade: 'mg/dia', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Litemia 12 h após a dose. Manutenção: 0,6–1,2 mEq/L pela bula; a CANMAT/ISBD considera 0,6–1,0 suficiente. Idoso: alvo menor, em geral 0,4–0,8 mEq/L. Tomar com alimento.',
    },
    esquemas: [
      { rotulo: 'Mania aguda — comprimido 300 mg', via: 'VO', habitual: '600 mg', max: '1800 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: 'Alvo de litemia 0,8–1,4 mEq/L.', fonte: 'bula-carbolitium-profissional.txt' },
      { rotulo: 'Mania aguda — CR 450 mg', via: 'VO', habitual: '900–1800 mg/dia', max: '1800 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: 'Só liberação prolongada. Alvo de litemia 0,8–1,4 mEq/L.', fonte: 'bula-carbolitium-profissional.txt' },
      { rotulo: 'Manutenção — comprimido 300 mg', via: 'VO', habitual: '300 mg', max: '1800 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: '3 ou 4 tomadas ao dia. Alvo de litemia 0,6–1,2 mEq/L.', fonte: 'bula-carbolitium-profissional.txt' },
      { rotulo: 'Manutenção — CR 450 mg', via: 'VO', habitual: '450 mg', max: '1800 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Só liberação prolongada. Alvo de litemia 0,6–1,2 mEq/L.', fonte: 'bula-carbolitium-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Litemia 0,6–1,2 mEq/L', tfg_60_30: 'Reduzir dose — litemia semanal', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste (excreção renal)' },
    contraindicacoes_rapidas: [
      'IR grave',
      'Doença cardiovascular significativa',
      'Paciente debilitado, desidratado ou com depleção de sódio',
      'Uso de diuréticos ou IECA (a bula admite só se o benefício superar o risco, com litemia frequente e dose menor)',
      'Gestação (anomalia de Ebstein no 1º trimestre)',
      'Aleitamento',
      'Doença de Addison',
      'Síndrome do nó sinusal',
    ],
    interacoes_importantes: [
      { com: 'AINEs/tiazídicos', severidade: 'grave', descricao: 'Elevam litemia — risco de toxicidade' },
      { com: 'IECA/BRA', severidade: 'grave', descricao: 'Reduzem clearance renal do lítio' },
    ],
    alertas_especiais: ['🚨 Índice terapêutico estreito — monitorar litemia regularmente', 'Sinais de toxicidade: tremores grosseiros, confusão, ataxia, vômitos', 'Hidratação adequada obrigatória — evitar dieta hipossódica', 'Cat. D na gestação'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    atc_code: 'N05AN01',
    pgx_genes: ['SLC12A1 (transportador renal — influência na clearance)'],
    monitoramento: ['Litemia (0,6–1,2 mEq/L; idoso em geral 0,4–0,8; colher 12h após última dose)', 'TSH anual', 'Creatinina/TFGe semestral', 'ECG (onda T)', 'Na+ sérico'],
    marcas: [
      { nome: 'Carbolitium®', laboratorio: 'Eurofarma', concentracoes: ['300 mg', '450 mg LP'], formas: ['Comprimido', 'Comprimido LP'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'metilfenidato',
    molecula: 'Cloridrato de Metilfenidato',
    nome_generico: 'Cloridrato de Metilfenidato',
    sinonimos: ['ritalina', 'concerta', 'metilfenidato', 'tdah', 'add', 'estimulante', 'psicoestimulante'],
    categoria: 'psiquiatria',
    classe: 'Psicoestimulante — Inibidor da Recaptação de Dopamina e Noradrenalina',
    indicacoes_principais: ['TDAH (Transtorno de Déficit de Atenção e Hiperatividade)', 'Narcolepsia (off-label)'],
    dose_adulto: {
      habitual: '20', min: '10', max: '80 mg/dia (TDAH no adulto) — 60 mg/dia na narcolepsia e em crianças', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia', '3x/dia'],
      instrucoes: 'Iniciar 5–10 mg 2x/dia (café da manhã e almoço). Não tomar após 18h. Liberação prolongada: 1x/dia pela manhã.',
    },
    esquemas: [
      { rotulo: 'Narcolepsia no adulto (liberação imediata)', via: 'VO', habitual: '20–30 mg/dia', max: '60 mg/dia', unidade: 'mg/dia', frequencias: ['2x/dia'], instrucoes: '2 ou 3 tomadas; última antes das 18 h.', fonte: 'bula-attenze-10mg-profissional.txt' },
    ],
    dose_pediatrica: { calculo: 'dose_fixa', dose_por_kg: 5, unidade: 'mg', frequencia_divisoes: 1, max_dose_dia: 60, max_dose_dia_unidade: 'mg/dia', faixa_etaria: '≥ 6 anos: TDAH, iniciar 5 mg 1 ou 2x/dia', observacao: 'Aumentar 5–10 mg por semana, em doses divididas (café da manhã e almoço). Máximo 60 mg/dia. Comprimido de liberação imediata (bula Attenze).' },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: 'Cautela', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: [
      'Ansiedade, tensão ou agitação',
      'Glaucoma',
      'Tiques/Tourette (pessoal ou familiar)',
      'IMAOs (14 dias)',
      'Hipertireoidismo',
      'Doença cardiovascular preexistente (HAS grave, angina, DAOP, IC, cardiopatia congênita relevante, cardiomiopatia, IAM, arritmias, canalopatias)',
      'Feocromocitoma',
    ],
    interacoes_importantes: [
      { com: 'IMAOs', severidade: 'grave', descricao: 'Crise hipertensiva — contraindicado' },
      { com: 'Antihipertensivos', severidade: 'moderada', descricao: 'Pode antagonizar efeito anti-hipertensivo' },
    ],
    alertas_especiais: ['⚠ RECEITA ESPECIAL AMARELA (lista A3 — psicotrópico)', 'Monitorar FC, PA e crescimento em crianças', 'Potencial de abuso — avaliar antes de prescrever', 'Menores de 6 anos com liberação prolongada: maior risco de perda de peso (FDA, junho de 2025); se ocorrer, suspender ou trocar'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Ritalina®', laboratorio: 'Novartis', concentracoes: ['10 mg'], formas: ['Comprimido'] },
      { nome: 'Ritalina LA®', laboratorio: 'Novartis', concentracoes: ['20 mg', '30 mg', '40 mg'], formas: ['Cápsula LP'] },
      { nome: 'Concerta®', laboratorio: 'Janssen', concentracoes: ['18 mg', '36 mg', '54 mg'], formas: ['Comprimido LP'], verificado: true },
      { nome: 'Metilfenidato EMS', laboratorio: 'EMS', concentracoes: ['10 mg', '20 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DOR — TRAMADOL
  // ══════════════════════════════════════════════════════════

  {
    id: 'tramadol',
    indicacao_contexto: 'Dor aguda moderada (geral)',
    molecula: 'Tramadol',
    nome_generico: 'Cloridrato de Tramadol',
    sinonimos: ['gesico', 'tramadol', 'opioid', 'analgesico', 'dor moderada', 'dor intensa'],
    categoria: 'analgesico',
    classe: 'Opioide Fraco — Agonista µ parcial + Inibidor Recaptação Serotonina/Noradrenalina',
    indicacoes_principais: ['Dor moderada a intensa', 'Dor pós-operatória', 'Dor oncológica (escada OMS 2ª degrau)', 'Dor neuropática'],
    dose_adulto: {
      habitual: '50', min: '50', max: '400 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['4x/dia'],
      instrucoes: 'Liberação imediata: 50–100 mg a cada 4–6 horas, sem passar de 400 mg/dia. LP (Gésico Retard® 100 mg): 12/12h.',
    },
    esquemas: [
      { rotulo: 'Dor — cápsula 50 mg, 6/6h', via: 'VO', habitual: '50–100 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['6/6h'], instrucoes: 'A bula admite 4/4h ou 6/6h, respeitando 400 mg/dia. > 75 anos, IR ou IH: aumentar o intervalo.', fonte: 'bula-gesico-profissional.txt' },
      { rotulo: 'Dor — liberação prolongada (Gésico Retard®)', via: 'VO', habitual: '100 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Pode chegar a 150–200 mg 12/12h. Não usar em IR ou IH grave.', fonte: 'bula-gesico-retard-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '50 mg 4–6x/dia', tfg_60_30: 'Sem ajuste definido; considerar intervalo maior', tfg_30_15: 'Intervalo ≥ 12h, máximo 200 mg/dia (rótulo FDA). Não usar liberação prolongada', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: '50 mg a cada 12h', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Intoxicação aguda por álcool, hipnóticos, analgésicos, opioides ou psicotrópicos',
      'Epilepsia não controlada',
      'Uso com IMAOs (14 dias)',
      'Depressão respiratória aguda',
      'Tratamento de abstinência de opioides',
      '< 12 anos',
    ],
    interacoes_importantes: [
      { com: 'IMAOs/antidepressivos serotoninérgicos', severidade: 'grave', descricao: 'Síndrome serotoninérgica — risco de vida' },
      { com: 'Benzodiazepínicos/depressores SNC', severidade: 'grave', descricao: 'Depressão respiratória aditiva' },
      { com: 'Carbamazepina', severidade: 'moderada', descricao: 'Induz metabolismo — reduz analgesia' },
    ],
    alertas_especiais: ['⚠ Abaixar limiar convulsivo — cuidado em epilépticos', 'Síndrome de abstinência com retirada abrupta', 'Receita Especial Branca em 2 vias (lista C1)', 'Gésico Duo® = tramadol 37,5 mg + paracetamol 325 mg', OPIOIDE_LONGO_PRAZO],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Gésico®', laboratorio: 'Eurofarma', concentracoes: ['50 mg'], formas: ['Cápsula'], lab_id: 'eurofarma', produto_id: 'euro-gesico', verificado: true },
      { nome: 'Gésico Duo®', laboratorio: 'Eurofarma', concentracoes: ['37,5 mg + 325 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-gesico-duo', verificado: true },
      { nome: 'Gésico Retard®', laboratorio: 'Eurofarma', concentracoes: ['100 mg LP'], formas: ['Comprimido liberação prolongada'], lab_id: 'eurofarma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // CARDIOVASCULAR — METOPROLOL
  // ══════════════════════════════════════════════════════════

  {
    id: 'metoprolol',
    guidelines_referencia: ['Diretriz Brasileira de Insuficiência Cardíaca 2026 — bisoprolol, carvedilol ou succinato de metoprolol na IC com FE reduzida (forte, certeza alta)', 'MERIT-HF'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Succinato de Metoprolol',
    nome_generico: 'Succinato de Metoprolol',
    sinonimos: ['selozok', 'metoprolol', 'betabloqueador', 'hipertensão', 'ic', 'angina', 'arritmia'],
    categoria: 'antihipertensivo',
    classe: 'Betabloqueador Cardiosseletivo (β1) — Ação Prolongada',
    indicacoes_principais: ['Hipertensão Arterial', 'Insuficiência Cardíaca (FE reduzida)', 'Angina Estável', 'Pós-IAM', 'Taquiarritmias supraventriculares'],
    dose_adulto: {
      habitual: '50', min: '25', max: '200 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Succinato (LP): 1x/dia. Iniciar com dose baixa e titular. Tomar com ou sem alimento.',
    },
    esquemas: [
      { rotulo: 'Hipertensão (succinato)', via: 'VO', habitual: '50 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Se não houver resposta, 100–200 mg/dia ou associação.', fonte: 'https://bula.com.br/original/selozok' },
      { rotulo: 'Angina (succinato)', via: 'VO', habitual: '100–200 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://bula.com.br/original/selozok' },
      { rotulo: 'IC crônica estável (succinato) — início', via: 'VO', habitual: '25 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'NYHA III–IV: 12,5 mg na 1ª semana. Dobrar a cada 2 semanas até 200 mg/dia ou a dose tolerada.', fonte: 'https://bula.com.br/original/selozok' },
      { rotulo: 'Arritmia ou profilaxia da enxaqueca (succinato)', via: 'VO', habitual: '100–200 mg', max: '200 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://bula.com.br/original/selozok' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste necessário', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste (excreção hepática)', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Reduzir dose', child_b: 'Reduzir significativamente', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Bradicardia sintomática (FC < 50)', 'BAV 2º/3º grau', 'Asma grave ativa', 'IC descompensada aguda', 'Choque cardiogênico'],
    interacoes_importantes: [
      { com: 'Verapamil/diltiazem', severidade: 'grave', descricao: 'Bradicardia e bloqueio AV combinados' },
      { com: 'Clonidina', severidade: 'moderada', descricao: 'Hipertensão rebote na retirada da clonidina' },
    ],
    alertas_especiais: ['Não suspender abruptamente (angina de rebote/IAM)', 'Preferir succinato (LP) ao tartarato para IC e dose única diária', 'Pode mascarar hipoglicemia em diabéticos insulino-dependentes', 'Amamentação: pouca excreção no leite, permitido (DBHA 2025, Quadro 10.3)'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Selozok', laboratorio: 'AstraZeneca', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido LP'] },
      { nome: 'Metoprolol EMS', laboratorio: 'EMS', concentracoes: ['25 mg', '50 mg', '100 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'irbesartana',
    guidelines_referencia: ['DBHA 2025 — tratamento inicial da HA', 'ESC 2024 HAS — BRA 1ª linha (Classe I-A)', 'IDNT (nefropatia diabetica)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Irbesartana',
    nome_generico: 'Irbesartana',
    sinonimos: ['aprovel', 'irbesartana', 'bra', 'sartana', 'hipertensão', 'nefropatia diabetica'],
    categoria: 'antihipertensivo',
    classe: 'BRA — Bloqueador do Receptor de Angiotensina II (AT1)',
    indicacoes_principais: ['Hipertensão Arterial', 'Nefropatia diabética (DM2 + HAS)', 'Proteinúria'],
    dose_adulto: {
      habitual: '150', min: '75', max: '300', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: '150 mg/dia. Pode aumentar para 300 mg/dia conforme resposta.',
    },
    esquemas: [
      { rotulo: 'Hipertensão', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Depleção de volume ou sal: iniciar com 75 mg.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7885b2a8-be4e-48ab-8113-4e6ab791eb98' },
      { rotulo: 'Nefropatia do DM2', via: 'VO', habitual: '300 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7885b2a8-be4e-48ab-8113-4e6ab791eb98' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Cautela', tfg_lt_15: 'Cautela — monitorar K+', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Gestação 2º/3º trimestre', 'Potássio acima de 5,5 mEq/L (PCDT/MS de HAS 2025)', 'Uso concomitante de alisquireno em DM'],
    interacoes_importantes: [
      { com: 'IECA (duplo bloqueio)', severidade: 'grave', descricao: 'Hipotensão, hiperpotassemia, IRA — evitar' },
      { com: 'AINEs', severidade: 'moderada', descricao: 'Reduzem efeito anti-hipertensivo e aumentam risco renal' },
    ],
    alertas_especiais: ['Não usar em gestação (fetotóxico)', 'Monitorar K+ e creatinina especialmente em IRC', 'Angioedema intestinal (raro): dor abdominal, náusea, vômito e diarreia — suspender e acompanhar até resolver (EMA/PRAC 2024)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Aprovel®', laboratorio: 'Sanofi', concentracoes: ['150 mg', '300 mg'], formas: ['Comprimido'] },
      { nome: 'Irbesartana EMS', laboratorio: 'EMS', concentracoes: ['150 mg', '300 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'doxazosina',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Mesilato de Doxazosina',
    nome_generico: 'Mesilato de Doxazosina',
    sinonimos: ['duomo', 'doxazosina', 'alfa-bloqueador', 'hiperplasia prostática', 'hbp', 'hipertensão'],
    categoria: 'antihipertensivo',
    classe: 'Alfa-1 Bloqueador Seletivo',
    indicacoes_principais: ['Hiperplasia Prostática Benigna (HPB)', 'Hipertensão Arterial (2ª linha)'],
    dose_adulto: {
      habitual: '4', min: '1', max: '8', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'HPB: iniciar 1 mg/dia à noite. Dobrar dose a cada 1–2 semanas até 4 mg/dia. Tomar à noite para minimizar hipotensão postural.',
    },
    esquemas: [
      { rotulo: 'HPB ou hipertensão — início', via: 'VO', habitual: '1 mg', max: '8 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Dobrar a cada 1–2 semanas conforme resposta. Risco de hipotensão postural.', fonte: 'bula-duomo-profissional.txt' },
      { rotulo: 'HPB — manutenção', via: 'VO', habitual: '2–4 mg', max: '8 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-duomo-profissional.txt' },
      { rotulo: 'Hipertensão — manutenção', via: 'VO', habitual: '2–4 mg', max: '16 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-duomo-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Cautela', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Hipotensão postural sintomática', 'Hipersensibilidade a quinazolinonas'],
    interacoes_importantes: [
      { com: 'Inibidores PDE5 (sildenafila/tadalafila)', severidade: 'grave', descricao: 'Hipotensão grave — separar temporalmente' },
      { com: 'Anti-hipertensivos', severidade: 'moderada', descricao: 'Hipotensão aditiva' },
    ],
    alertas_especiais: ['Síndrome do Íris Flácido Intraoperatória (SIFI) — avisar oftalmologista antes de cirurgia de catarata', 'Duomo® monocomponente (doxazosina); Duomo HP® = doxazosina + finasterida', '⚠ Beers 2023: evitar em idoso como anti-hipertensivo de rotina (hipotensão ortostática), em história de síncope e em mulher com incontinência urinária'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Duomo®', laboratorio: 'Eurofarma', concentracoes: ['2 mg', '4 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-duomo', verificado: true },
    ],
  },

  {
    id: 'tadalafila',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Tadalafila',
    nome_generico: 'Tadalafila',
    sinonimos: ['cialis', 'tadalafila', 'pde5', 'disfunção erétil', 'hbp', 'hipertensão pulmonar'],
    categoria: 'outro',
    classe: 'Inibidor da PDE5 — Vasodilatador',
    indicacoes_principais: ['Disfunção Erétil', 'Hiperplasia Prostática Benigna (HPB)', 'Hipertensão Arterial Pulmonar (HAP)'],
    dose_adulto: {
      habitual: '10', min: '2.5', max: '20', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', 'uso sob demanda'],
      instrucoes: 'DE sob demanda: 10 mg antes da atividade (máx 20 mg). DE diário: 2,5–5 mg/dia. HPB: 5 mg/dia.',
    },
    esquemas: [
      { rotulo: 'Disfunção erétil — sob demanda', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'Antes da relação; no máximo 1x/dia. Ajustar para 5 ou 20 mg. Contraindicado com nitratos.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bcd8f8ab-81a2-4891-83db-24a0b0e25895' },
      { rotulo: 'Disfunção erétil — uso diário', via: 'VO', habitual: '2,5–5 mg', max: '5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Contraindicado com nitratos.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bcd8f8ab-81a2-4891-83db-24a0b0e25895' },
      { rotulo: 'HPB — uso diário', via: 'VO', habitual: '5 mg', max: '5 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Contraindicado com nitratos.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bcd8f8ab-81a2-4891-83db-24a0b0e25895' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'ClCr 30–50, sob demanda: iniciar 5 mg; máx. 10 mg a cada 48 h', tfg_30_15: 'Sob demanda: máx. 5 mg a cada 72 h. Uso diário não recomendado', tfg_lt_15: 'Sob demanda: máx. 5 mg a cada 72 h. Uso diário não recomendado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Não ultrapassar 10 mg', child_b: 'Não recomendado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Nitratos (qualquer forma — hipotensão grave)', 'Alfabloqueadores (cautela — hipotensão)', 'Riociguate'],
    interacoes_importantes: [
      { com: 'Nitratos (nitroglicerina, isossorbida)', severidade: 'grave', descricao: 'Hipotensão grave potencialmente fatal — CONTRAINDICADO' },
      { com: 'Inibidores CYP3A4 (cetoconazol, ritonavir)', severidade: 'moderada', descricao: 'Aumentam nível de tadalafila — reduzir dose' },
    ],
    alertas_especiais: ['⚠ Contraindicado com nitratos — risco de vida', 'Meia-vida longa (~17h) — menos urgência vs sildenafila (4h)', 'Pode causar lombalgia/mialgia (diferencial vs sildenafila)'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Cialis®', laboratorio: 'Eli Lilly', concentracoes: ['5 mg', '10 mg', '20 mg'], formas: ['Comprimido'] },
      { nome: 'Tadalafila Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['20 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', verificado: true },
      { nome: 'Tadalafila EMS', laboratorio: 'EMS', concentracoes: ['5 mg', '10 mg', '20 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // GASTROENTEROLOGIA — ESOMEPRAZOL E DOMPERIDONA
  // ══════════════════════════════════════════════════════════

  {
    id: 'esomeprazol',
    guidelines_referencia: ['ACG DRGE — IBP de 1a linha na doenca erosiva'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Esomeprazol Magnésico',
    nome_generico: 'Esomeprazol Magnésico',
    sinonimos: ['esio', 'esomeprazol', 'nexium', 'ibb', 'inibidor bomba protónica', 'drge', 'ulcera', 'refluxo'],
    categoria: 'gastroenterologia',
    classe: 'Inibidor da Bomba de Prótons (IBP)',
    indicacoes_principais: ['DRGE', 'Úlcera Péptica (H. pylori — erradicação)', 'Esofagite erosiva', 'Prevenção de úlcera por AINEs', 'Síndrome de Zollinger-Ellison'],
    dose_adulto: {
      habitual: '40', min: '20', max: '40', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Tomar 30–60 min antes da refeição principal. DRGE: 20–40 mg/dia por 4–8 semanas.',
    },
    esquemas: [
      { rotulo: 'Esofagite de refluxo erosiva', via: 'VO', habitual: '40 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 4 semanas; mais 4 se não cicatrizar.', fonte: 'bula-esio-comprimido-profissional.txt' },
      { rotulo: 'Manutenção, sintomas de DRGE ou proteção no uso de AINE', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-esio-comprimido-profissional.txt' },
      { rotulo: 'H. pylori — tríplice (texto da bula)', via: 'VO', habitual: '20 mg', max: '40 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: HP_TRIPLICE_BULA, fonte: 'bula-esio-comprimido-profissional.txt' },
      { rotulo: 'Hipersecreção / Zollinger-Ellison — início', via: 'VO', habitual: '40 mg', max: '240 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Individualizar.', fonte: 'bula-esio-comprimido-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: '20 mg máximo', child_c: '20 mg máximo' },
    contraindicacoes_rapidas: ['Hipersensibilidade a benzimidazóis', 'Uso com nelfinavir/rilpivirina'],
    interacoes_importantes: [
      { com: 'Clopidogrel', severidade: 'moderada', descricao: 'IBP reduzem ativação via CYP2C19 — preferir pantoprazol em coronariopatas' },
    ],
    alertas_especiais: ['Uso prolongado > 1 ano: risco de hipomagnesemia, deficiência B12, fraturas por osteoporose', 'Preferir S-enantiômero do omeprazol — metabolismo mais previsível', HP_BR_2026],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Ésio®', laboratorio: 'Eurofarma', concentracoes: ['20 mg', '40 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-esio', verificado: true },
    ],
  },

  {
    id: 'domperidona',
    guidelines_referencia: ['Diretriz — procinetico (cautela com QT)'],
    nivel_evidencia: 'B',
    grau_recomendacao: 'IIa',
    molecula: 'Domperidona',
    nome_generico: 'Domperidona',
    sinonimos: ['domperidona', 'motilium', 'procinético', 'nausei', 'vomito', 'motilidade', 'refluxo'],
    categoria: 'gastroenterologia',
    classe: 'Procinético — Antagonista Dopaminérgico D2 Periférico',
    indicacoes_principais: ['Náuseas e vômitos', 'Gastroparesia', 'Dispepsia funcional'],
    dose_adulto: {
      habitual: '10', min: '10', max: '30 mg/dia usual (bula Domperix: até 40 mg/dia)', unidade: 'mg', via: 'VO',
      frequencias: ['3x/dia'],
      instrucoes: '10 mg 3x/dia, 15–30 min antes das refeições. Duração máxima recomendada: 7 dias (risco QT).',
    },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Reduzir frequência para 2x/dia', tfg_30_15: '1x/dia', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Contraindicado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'QT prolongado',
      'Prolactinoma',
      'Hemorragia GI/perfuração',
      'IH moderada ou grave',
      'Uso com fármacos que prolongam o QT ou inibidores fortes de CYP3A4 (azólicos, macrolídeos, amiodarona, ritonavir)',
    ],
    interacoes_importantes: [
      { com: 'Antifúngicos azólicos (cetoconazol)', severidade: 'grave', descricao: 'Prolongamento QT — contraindicado' },
      { com: 'Eritromicina/claritromicina', severidade: 'grave', descricao: 'Risco QT aditivo' },
    ],
    alertas_especiais: ['⚠ Risco de prolongamento QT — ANVISA recomenda uso pelo menor tempo possível', 'Preferir metoclopramida para uso agudo hospitalar (acessa SNC)', 'Não usar com inibidores CYP3A4 fortes', 'Não indicada na DRGE sem gastroparesia comprovada (FBG 2024, ACG 2022)'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Motilium®', laboratorio: 'Janssen', concentracoes: ['10 mg', '1 mg/mL suspensão oral'], formas: ['Comprimido', 'Suspensão Oral'] },
      { nome: 'Domperidona EMS', laboratorio: 'EMS', concentracoes: ['10 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // NEUROLOGIA — MEMANTINA, DONEPEZILA, LEVETIRACETAM
  // ══════════════════════════════════════════════════════════

  {
    id: 'memantina',
    guidelines_referencia: ['Diretriz de demencia — antagonista NMDA (Alzheimer moderado-grave)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Cloridrato de Memantina',
    nome_generico: 'Cloridrato de Memantina',
    sinonimos: ['memantina', 'ebixa', 'alzheimer', 'demência', 'antagonista nmda'],
    categoria: 'neurologico',
    classe: 'Antagonista do Receptor NMDA — Antidemencial',
    indicacoes_principais: ['Doença de Alzheimer moderada a grave', 'Demência Vascular moderada a grave'],
    dose_adulto: {
      habitual: '20', min: '5', max: '20 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Titular: semana 1: 5 mg/dia; semana 2: 10 mg/dia; semana 3: 15 mg/dia; semana 4 em diante: 20 mg 1x/dia.',
    },
    esquemas: [
      { rotulo: 'Alzheimer — semana 1', via: 'VO', habitual: '5 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-heimer-profissional.txt' },
      { rotulo: 'Alzheimer — semana 2', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-heimer-profissional.txt' },
      { rotulo: 'Alzheimer — semana 3', via: 'VO', habitual: '15 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-heimer-profissional.txt' },
      { rotulo: 'Alzheimer — semana 4 em diante', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'ClCr 5–29: 10 mg/dia.', fonte: 'bula-heimer-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '20 mg/dia', tfg_60_30: 'ClCr 30–49: 10 mg/dia; se tolerado por 7 dias ou mais, até 20 mg/dia', tfg_30_15: '10 mg/dia', tfg_lt_15: 'ClCr 5–14: 10 mg/dia. ClCr < 5: sem dados', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: ['TFG < 5 mL/min', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Amantadina/quetamina', severidade: 'moderada', descricao: 'Risco de psicose por antagonismo NMDA aditivo' },
    ],
    alertas_especiais: ['Frequentemente combinado com donepezila (sinérgico)', 'Benefício modesto — avaliar junto com família/cuidadores'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Ebix®', laboratorio: 'Lundbeck', concentracoes: ['10 mg', '20 mg', '10 mg/mL solução'], formas: ['Comprimido', 'Solução Oral'] },
      { nome: 'Memantina EMS', laboratorio: 'EMS', concentracoes: ['10 mg', '20 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'donepezila',
    guidelines_referencia: ['Diretriz de demencia — anticolinesterasico na doenca de Alzheimer'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Cloridrato de Donepezila',
    nome_generico: 'Cloridrato de Donepezila',
    sinonimos: ['aricept', 'donepezila', 'alzheimer', 'demência', 'inibidor colinesterase'],
    categoria: 'neurologico',
    classe: 'Inibidor da Acetilcolinesterase — Antidemencial',
    indicacoes_principais: ['Doença de Alzheimer leve, moderada e grave', 'Demência na Doença de Parkinson'],
    dose_adulto: {
      habitual: '10', min: '5', max: '10', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Iniciar 5 mg/dia por 4–6 semanas, depois 10 mg/dia. Tomar à noite (reduz insônia).',
    },
    esquemas: [
      { rotulo: 'Alzheimer — início', via: 'VO', habitual: '5 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia (à noite)'], instrucoes: 'Manter por 4 a 6 semanas antes de aumentar.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=98e451e1-e4d7-4439-a675-c5457ba20975' },
      { rotulo: 'Alzheimer — manutenção', via: 'VO', habitual: '10 mg', max: '10 mg/dia', unidade: 'mg', frequencias: ['1x/dia (à noite)'], instrucoes: 'Só após 4 a 6 semanas com 5 mg.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=98e451e1-e4d7-4439-a675-c5457ba20975' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: ['Hipersensibilidade a piperidinas', 'Bradicardia sintomática', 'Úlcera péptica ativa'],
    interacoes_importantes: [
      { com: 'Anticolinérgicos', severidade: 'moderada', descricao: 'Antagonismo farmacológico — evitar combinação' },
      { com: 'Betabloqueadores/antiarrítmicos', severidade: 'moderada', descricao: 'Risco de bradicardia' },
    ],
    alertas_especiais: ['Efeitos colinérgicos: náuseas, diarreia, cãibras, bradicardia', 'Não modifica a progressão da doença — melhora sintomática', 'SUS (PCDT 2025): doença de Alzheimer leve, moderada e grave; 5 mg/dia e, após 4 a 6 semanas, 10 mg/dia.'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Eranz®', laboratorio: 'Pfizer', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'] },
      { nome: 'Aricept®', laboratorio: 'Eisai', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'] },
      { nome: 'Donepezila EMS', laboratorio: 'EMS', concentracoes: ['5 mg', '10 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'levetiracetam',
    guidelines_referencia: ['ILAE/AAN — antiepileptico de amplo espectro'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    molecula: 'Levetiracetam',
    nome_generico: 'Levetiracetam',
    sinonimos: ['keppra', 'levetiracetam', 'anticonvulsivante', 'epilepsia', 'convulsão', 'dae'],
    categoria: 'neurologico',
    classe: 'Anticonvulsivante — Ligante da Proteína SV2A da Vesícula Sináptica',
    indicacoes_principais: ['Epilepsia focal (com ou sem generalização)', 'Epilepsia mioclônica juvenil', 'Crises tônico-clônicas generalizadas'],
    dose_adulto: {
      habitual: '1000', min: '500', max: '3000 mg/dia', unidade: 'mg/dia', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: 'Iniciar 500 mg 2x/dia. Aumentar 500 mg/dose a cada 2 semanas conforme resposta.',
    },
    esquemas: [
      { rotulo: 'Monoterapia ≥ 16 anos — início', via: 'VO', habitual: '250 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Após 2 semanas, 500 mg 2x/dia.', fonte: 'bula-antara-profissional.txt' },
      { rotulo: 'Monoterapia ≥ 16 anos — dose terapêutica inicial', via: 'VO', habitual: '500 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Aumentar conforme resposta até 1500 mg 2x/dia.', fonte: 'bula-antara-profissional.txt' },
      { rotulo: 'Terapia adjuvante (≥ 50 kg)', via: 'VO', habitual: '500 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Aumentar conforme resposta até 1500 mg 2x/dia.', fonte: 'bula-antara-profissional.txt' },
      { rotulo: 'XR em monoterapia ≥ 16 anos — início', via: 'VO', habitual: '500 mg', max: '3000 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Só liberação prolongada. Após 2 semanas, 1000 mg 1x/dia.', fonte: 'bula-antara-xr-profissional.txt' },
    ],
    dose_pediatrica: { calculo: 'mg/kg/dose', dose_por_kg: 10, unidade: 'mg', frequencia_divisoes: 2, max_dose_dia: 60, max_dose_dia_unidade: 'mg/kg/dia', faixa_etaria: '6 a 17 anos: < 50 kg, terapia adjuvante, 10 mg/kg 2x/dia', observacao: 'Pode subir até 30 mg/kg 2x/dia. ≥ 50 kg: dose de adulto. Bula Antara.' },
    ajuste_renal: {
      normal: '500–1500 mg 2x/dia', tfg_60_30: '250–750 mg 2x/dia', tfg_30_15: '250–500 mg 2x/dia', tfg_lt_15: '500–1000 mg/dia', dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Reduzir 50% da dose diária de manutenção se ClCr < 60 mL/min' },
    contraindicacoes_rapidas: ['Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Carbamazepina e outros indutores enzimáticos', severidade: 'leve', descricao: 'Podem ↑clearance do levetiracetam (↓nível ~20–30% via glicuronidação) — monitorar controle de crises' },
      { com: 'Depressores do SNC (álcool, benzodiazepínicos, opioides)', severidade: 'moderada', descricao: 'Sedação aditiva — o levetiracetam em si não induz/inibe CYP' },
    ],
    alertas_especiais: ['Pouquíssimas interações medicamentosas — vantagem em politerapia', 'Efeito adverso principal: irritabilidade/alterações de humor (10–15%)', 'Monitorar humor especialmente em pacientes com histórico psiquiátrico'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Keppra®', laboratorio: 'UCB', concentracoes: ['250 mg', '750 mg', '100 mg/mL sol oral'], formas: ['Comprimido', 'Solução Oral'] },
      { nome: 'Levetiracetam EMS', laboratorio: 'EMS', concentracoes: ['250 mg', '500 mg', '750 mg', '1000 mg'], formas: ['Comprimido'] },
      { nome: 'Keppra® XR', laboratorio: 'UCB', concentracoes: ['500 mg LP', '750 mg LP'], formas: ['Comprimido liberação prolongada'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // RESPIRATÓRIO — MOMETASONA NASAL (VENTUS®)
  // ══════════════════════════════════════════════════════════

  {
    id: 'mometasona-nasal',
    molecula: 'Furoato de Mometasona',
    nome_generico: 'Furoato de Mometasona',
    sinonimos: ['ventus', 'nasonex', 'mometasona', 'corticoide nasal', 'rinite', 'spray nasal', 'polipo nasal'],
    categoria: 'respiratory',
    classe: 'Corticosteroide Nasal Tópico',
    indicacoes_principais: ['Rinite alérgica sazonal e perene', 'Profilaxia de rinite alérgica', 'Pólipos nasais', 'Rinossinusite aguda (adjuvante)'],
    dose_adulto: {
      habitual: '200', min: '100', max: '400 mcg/dia', unidade: 'mcg', via: 'spray nasal',
      frequencias: ['1x/dia'],
      instrucoes: '2 jatos em cada narina 1x/dia (200 mcg/dia). Profilaxia: iniciar 2–4 semanas antes da temporada.',
    },
    esquemas: [
      { rotulo: 'Rinite alérgica (≥ 12 anos)', via: 'spray nasal', habitual: '200 mcg/dia', max: '400 mcg/dia', unidade: 'mcg/dia', frequencias: ['1x/dia'], instrucoes: '2 jatos de 50 mcg em cada narina. Manutenção: 1 jato em cada narina (100 mcg/dia).', fonte: 'bula-ventus-profissional.txt' },
      { rotulo: 'Pólipo nasal (≥ 18 anos)', via: 'spray nasal', habitual: '400 mcg/dia', max: '400 mcg/dia', unidade: 'mcg/dia', frequencias: ['2x/dia'], instrucoes: '2 jatos de 50 mcg em cada narina por tomada. Com controle, reduzir para 200 mcg/dia.', fonte: 'bula-ventus-profissional.txt' },
      { rotulo: 'Rinossinusite aguda (≥ 12 anos)', via: 'spray nasal', habitual: '400 mcg/dia', max: '400 mcg/dia', unidade: 'mcg/dia', frequencias: ['2x/dia'], instrucoes: '2 jatos de 50 mcg em cada narina por tomada.', fonte: 'bula-ventus-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['< 2 anos', 'Cirurgia nasal recente (até cicatrização)', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Inibidores CYP3A4 fortes (cetoconazol)', severidade: 'moderada', descricao: 'Pode aumentar exposição sistêmica ao corticoide' },
    ],
    alertas_especiais: ['Mínima biodisponibilidade sistêmica (< 1%) — seguro em uso prolongado', 'Monitorar velocidade de crescimento em crianças no uso crônico'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Ventus®', laboratorio: 'Eurofarma', concentracoes: ['50 mcg/jato'], formas: ['Spray nasal'], lab_id: 'eurofarma', produto_id: 'euro-ventus', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DIABETES — GLICAZIDA E GLIBENCLAMIDA
  // ══════════════════════════════════════════════════════════

  {
    id: 'glicazida',
    guidelines_referencia: ['ADA 2024 — sulfonilureia (menor risco de hipoglicemia na classe)'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'IIa',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Glicazida',
    nome_generico: 'Glicazida',
    sinonimos: ['diamicron', 'glicazida', 'sulfonilureia', 'antidiabético', 'dm2', 'hipoglicemiante'],
    categoria: 'antidiabético',
    classe: 'Sulfonilureia de 2ª Geração',
    indicacoes_principais: ['Diabetes Mellitus tipo 2 (DM2)'],
    dose_adulto: {
      habitual: '60', min: '30', max: '120', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'MR: 30–120 mg/dia com o café da manhã. Iniciar 30 mg/dia e ajustar a cada 4 semanas.',
    },
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Cautela — monitorar glicemia', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'DM1',
      'Cetoacidose diabética',
      'IR/IH grave',
      'Uso de miconazol (hipoglicemia grave)',
      'Gestação',
      'Aleitamento',
      '< 18 anos',
      'Alergia a sulfonamidas',
    ],
    interacoes_importantes: [
      { com: 'Fluconazol/miconazol', severidade: 'grave', descricao: 'Hipoglicemia grave — inibem metabolismo da glicazida' },
      { com: 'AINEs/salicilatos', severidade: 'moderada', descricao: 'Potencializam hipoglicemia' },
    ],
    alertas_especiais: ['Hipoglicemia: principal risco — orientar paciente sobre sinais e tratamento', 'MR (liberação modificada) permite dose única diária — melhor adesão', 'Segura no idoso (menor risco de hipoglicemia que glibenclamida)'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    atc_code: 'A10BB09',
    monitoramento: ['Glicemia em jejum', 'HbA1c trimestral', 'Hipoglicemia (sintomas)', 'Peso', 'TFGe (suspender se < 30)'],
    marcas: [
      { nome: 'Diamicron MR®', laboratorio: 'Servier', concentracoes: ['30 mg', '60 mg'], formas: ['Comprimido MR'] },
      { nome: 'Glicazida EMS', laboratorio: 'EMS', concentracoes: ['30 mg', '80 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'glibenclamida',
    guidelines_referencia: ['ADA 2024 — sulfonilureia (evitar em idosos/DRC — hipoglicemia)'],
    nivel_evidencia: 'B',
    grau_recomendacao: 'IIb',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Glibenclamida',
    nome_generico: 'Glibenclamida',
    sinonimos: ['daonil', 'glibenclamida', 'sulfonilureia', 'antidiabético', 'dm2', 'hipoglicemiante'],
    categoria: 'antidiabético',
    classe: 'Sulfonilureia de 2ª Geração',
    indicacoes_principais: ['Diabetes Mellitus tipo 2 (DM2)'],
    dose_adulto: {
      habitual: '5', min: '2.5', max: '20 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Iniciar 2,5–5 mg/dia com refeição. Aumentar 2,5 mg a cada 1–2 semanas. Máx: 20 mg/dia.',
    },
    esquemas: [
      { rotulo: 'DM2 — início', via: 'VO', habitual: '2,5–5 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'No café da manhã ou 1ª refeição. Aumentar no máximo 2,5 mg por semana.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7e661288-2d24-4403-86a1-754afa1d04ff' },
      { rotulo: 'DM2, paciente sensível à hipoglicemia — início', via: 'VO', habitual: '1,25 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7e661288-2d24-4403-86a1-754afa1d04ff' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste', tfg_60_30: 'Evitar', tfg_30_15: 'Contraindicado', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['DM1', 'IR (TFG < 60)', 'Idosos > 65 anos (critérios Beers)', 'Cetoacidose', 'Gestação'],
    interacoes_importantes: [
      { com: 'Fluconazol', severidade: 'grave', descricao: 'Hipoglicemia grave' },
      { com: 'Álcool', severidade: 'moderada', descricao: 'Potencializa hipoglicemia e efeito antabuse (raro)' },
    ],
    alertas_especiais: ['⚠ Critérios Beers: EVITAR em idosos — hipoglicemia prolongada grave', 'Mecanismo: fecha canal K+-ATP → insulinossecretagogo independente de glicose', 'Preferir glicazida MR ou glimepirida no idoso'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    atc_code: 'A10BB01',
    beers_criteria: 'EVITAR em idosos ≥ 65 anos — hipoglicemia prolongada e grave (Beers 2023)',
    monitoramento: ['Glicemia em jejum', 'HbA1c', 'TFGe (descontinuar se < 60)', 'Hipoglicemia (sintomas)'],
    marcas: [
      { nome: 'Daonil®', laboratorio: 'Sanofi', concentracoes: ['5 mg'], formas: ['Comprimido'] },
      { nome: 'Euglucon®', laboratorio: 'Sanofi', concentracoes: ['5 mg'], formas: ['Comprimido'] },
      { nome: 'Glibenclamida EMS', laboratorio: 'EMS', concentracoes: ['5 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // REUMATOLOGIA
  // ══════════════════════════════════════════════════════════

  {
    id: 'hidroxicloroquina',
    molecula: 'Hidroxicloroquina',
    nome_generico: 'Sulfato de Hidroxicloroquina',
    sinonimos: ['reuplaq', 'plaquinol', 'hidroxicloroquina', 'dmard', 'lupus', 'artrite'],
    categoria: 'imunossupressor',
    classe: 'DMARD Convencional — Antimalárico',
    indicacoes_principais: ['Artrite Reumatoide (moderada)', 'Lúpus Eritematoso Sistêmico (LES)', 'Artrite Psoriásica'],
    dose_adulto: {
      habitual: '400', min: '200', max: '400 mg/dia na manutenção (respeitar também 5 mg/kg/dia)', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Dose máxima: 5 mg/kg de peso ideal. Tomar com alimento para reduzir dispepsia.',
    },
    esquemas: [
      { rotulo: 'Lúpus — manutenção', via: 'VO', habitual: '200–400 mg/dia', max: '400 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Bula: fase inicial de 400 a 800 mg/dia. Respeitar 5 mg/kg/dia no uso crônico (retinopatia).', fonte: 'bula-reuplaq-profissional.txt' },
      { rotulo: 'Artrite reumatoide — manutenção', via: 'VO', habitual: '200–400 mg/dia', max: '400 mg/dia', unidade: 'mg/dia', frequencias: ['1x/dia'], instrucoes: 'Bula: fase inicial de 400 a 600 mg/dia. Respeitar 5 mg/kg/dia no uso crônico (retinopatia).', fonte: 'bula-reuplaq-profissional.txt' },
      { rotulo: 'Malária — tratamento supressivo', via: 'VO', habitual: '400 mg', max: '400 mg/semana', unidade: 'mg', frequencias: ['1x/semana'], instrucoes: 'Sempre no mesmo dia da semana.', fonte: 'bula-reuplaq-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '400 mg/dia', tfg_60_30: 'Reduzir dose/frequência', tfg_30_15: 'Cautela significativa', tfg_lt_15: 'Evitar', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['Retinopatia preexistente', 'Hipersensibilidade', 'QT longo congênito'],
    interacoes_importantes: [
      { com: 'Amiodarona/QT-prolongadores', severidade: 'grave', descricao: 'Prolongamento QT combinado — monitorar ECG' },
      { com: 'Antidiabéticos', severidade: 'moderada', descricao: 'Potencializa hipoglicemia' },
    ],
    alertas_especiais: ['⚠ Retinopatia irreversível: exame de base logo após iniciar (fundo de olho, OCT e autofluorescência); depois anual com OCT e autofluorescência. Só adiar o anual nos 5 primeiros anos se não houver fator de risco (dose > 5 mg/kg/dia, doença renal, tamoxifeno, início em idade avançada)', 'Deficiência de G6PD: hemólise', 'Cat. D — apesar de geralmente permitida no LES gestacional'],
    uso_gestante: 'avaliar', uso_lactante: 'risco',
    marcas: [
      { nome: 'Reuplaq®', laboratorio: 'Eurofarma', concentracoes: ['400 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-reuplaq', verificado: true },
      { nome: 'Plaquinol', laboratorio: 'Sanofi', concentracoes: ['400 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // CARDIOVASCULAR — TRIMETAZIDINA
  // ══════════════════════════════════════════════════════════

  {
    id: 'trimetazidina',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Trimetazidina',
    nome_generico: 'Dicloridrato de Trimetazidina',
    sinonimos: ['vascor mr', 'trimetazidina', 'angina', 'cardioprotecao', 'ischemia'],
    categoria: 'cardiovascular',
    classe: 'Antiisquêmico Metabólico — Inibidor Parcial da Beta-Oxidação de Ácidos Graxos',
    indicacoes_principais: ['Angina estável (tratamento adjuvante)', 'Cardiopatia isquêmica crônica'],
    dose_adulto: {
      habitual: '35', min: '35', max: '70 mg/dia (35 mg 2x/dia)', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: 'Vascor MR® 35 mg LP: 1 cp 2x/dia (manhã e noite, com refeição).',
    },
    ajuste_renal: {
      normal: '35 mg 2x/dia', tfg_60_30: 'Reduzir para 35 mg 1x/dia', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem dados', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: [
      'TFG < 30 mL/min',
      'Doença de Parkinson ou sintomas parkinsonianos',
      'Tremores, síndrome das pernas inquietas e outros distúrbios do movimento',
      '< 18 anos',
      'Hipersensibilidade',
    ],
    interacoes_importantes: [
      { com: '(sem interação medicamentosa relevante documentada)', severidade: 'leve', descricao: 'Bula/EMA não referem interações relevantes; uso concomitante permitido com betabloqueadores, BCC, nitratos, anticoagulantes, digitálicos e hipolipemiantes. Risco principal é contraindicação (Parkinson/distúrbios do movimento), não interação.' },
    ],
    alertas_especiais: ['Pode causar/agravar sintomas parkinsonianos e distúrbios do movimento', 'Não é antianginal de primeira linha — usar como adjuvante a betabloqueadores/nitratos', 'Uso exclusivamente VO com alimento'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Vascor MR®', laboratorio: 'Eurofarma', concentracoes: ['35 mg LP'], formas: ['Comprimido LP'], lab_id: 'eurofarma', produto_id: 'euro-vascor-mr', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DERMATOLOGIA — ISOTRETINOÍNA
  // ══════════════════════════════════════════════════════════

  {
    id: 'isotretinoia',
    molecula: 'Isotretinoína',
    nome_generico: 'Isotretinoína',
    sinonimos: ['amalfi', 'isotretinoina', 'acne', 'acne grave', 'retinóide'],
    categoria: 'outro',
    classe: 'Retinóide Sistêmico — Derivado da Vitamina A',
    indicacoes_principais: ['Acne vulgar grave (nódulo-cística)', 'Acne moderada resistente a antibióticos', 'Rosácea grave (off-label)'],
    dose_adulto: {
      habitual: '0.5-1', min: '0.1', max: '1 mg/kg/dia (até 2 mg/kg/dia em doença muito grave ou de tronco)', unidade: 'mg/kg/dia', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Dose cumulativa alvo: 120–150 mg/kg. Iniciar com 0,5 mg/kg/dia. Tomar com refeição gordurosa.',
    },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: 'Iniciar com dose menor (a bula não define valor) e subir conforme a tolerância, até 1 mg/kg/dia', tfg_lt_15: 'Iniciar com dose menor (a bula não define valor) e subir conforme a tolerância, até 1 mg/kg/dia', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Contraindicado', child_b: 'Contraindicado', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'GESTAÇÃO (Cat. X — teratogênico grave)',
      'Lactação',
      'Insuficiência hepática',
      'Hiperlipidemia acentuada',
      'Hipervitaminose A',
      'Alergia a soja ou parabenos (cápsula Amalfi®)',
      'Uso concomitante de tetraciclinas (hipertensão intracraniana)',
    ],
    interacoes_importantes: [
      { com: 'Tetraciclinas', severidade: 'grave', descricao: 'Pseudotumor cerebri — contraindicado combinação' },
      { com: 'Vitamina A suplementar', severidade: 'grave', descricao: 'Hipervitaminose A aditiva' },
    ],
    alertas_especiais: [
      '🚨 TERATOGÊNICO — CATEGORIA X: 2 métodos contraceptivos por 1 mês antes, durante e 1 mês após tratamento',
      '⚠ Programa de Prevenção de Gravidez (PPG) obrigatório no Brasil — notificar ANVISA',
      'Teste de gravidez negativo antes e durante tratamento (mensal)',
      'Monitorar lipídios e transaminases mensalmente',
      'Receita especial com retenção (notificação de receita)',
    ],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Amalfi®', laboratorio: 'Eurofarma', concentracoes: ['20 mg'], formas: ['Cápsula Mole'], lab_id: 'eurofarma', produto_id: 'euro-amalfi', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DOR — IBUPROFENO + PARACETAMOL (COMBINAÇÃO)
  // ══════════════════════════════════════════════════════════

  {
    id: 'ibuprofeno-paracetamol',
    molecula: 'Ibuprofeno + Paracetamol',
    nome_generico: 'Ibuprofeno + Paracetamol',
    sinonimos: ['dualgi', 'ibuprofeno paracetamol', 'combinacao analgesica', 'dor aguda'],
    categoria: 'analgesico',
    classe: 'AINE + Analgésico não opioide — Combinação Fixa',
    indicacoes_principais: ['Dor aguda moderada', 'Cefaleia', 'Dor dentária', 'Dor musculoesquelética aguda', 'Dismenorreia'],
    dose_adulto: {
      habitual: '200+500', min: '200+500', max: '1200 mg/dia de ibuprofeno + 3000 mg/dia de paracetamol (6 comprimidos)', unidade: 'mg', via: 'VO',
      frequencias: ['3x/dia'],
      instrucoes: 'Dualgi®: 1 cp (ibuprofeno 200 mg + paracetamol 500 mg) até 3x/dia, intervalo mínimo de 6h. Se insuficiente, 2 cp por tomada. Máximo: 6 cp/dia. Tomar com alimento.',
    },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Reduzir dose ibuprofeno', tfg_30_15: 'Evitar ibuprofeno', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela (paracetamol)', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Alergia a AAS, AINEs ou paracetamol',
      'Úlcera péptica ativa',
      'Hemorragia ou perfuração GI, atual ou prévia',
      'Distúrbio de coagulação',
      'IC, IR ou IH grave',
      'Uso com outros AINEs ou outros produtos com paracetamol',
      'Suspeita de dengue',
      'Gestação 3º trimestre',
      '< 16 anos',
    ],
    interacoes_importantes: [
      { com: 'Anticoagulantes', severidade: 'moderada', descricao: 'Ibuprofeno aumenta risco hemorrágico' },
      { com: 'Álcool (paracetamol)', severidade: 'grave', descricao: 'Hepatotoxicidade por paracetamol com álcool' },
    ],
    alertas_especiais: ['Associação sinérgica analgésica — evidência de superioridade à monoterapia', 'Não combinar com outros AINEs ou paracetamol isolado (risco de sobredose)'],
    uso_gestante: 'risco', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Dualgi®', laboratorio: 'Eurofarma', concentracoes: ['200 mg + 500 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-dualgi', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // DOR — CETOPROFENO LP
  // ══════════════════════════════════════════════════════════

  {
    id: 'cetoprofeno',
    molecula: 'Cetoprofeno',
    nome_generico: 'Cetoprofeno',
    sinonimos: ['bicerto', 'cetoprofeno', 'aine', 'anti-inflamatorio', 'artrite', 'dor aguda'],
    categoria: 'antiinflamatorio',
    classe: 'AINE — Inibidor COX não seletivo (derivado do ácido propiônico)',
    indicacoes_principais: ['Artrite Reumatoide', 'Osteoartrite', 'Espondilite Anquilosante', 'Dor aguda musculoesquelética', 'Dismenorreia'],
    dose_adulto: {
      habitual: '150', min: '100', max: '300 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia', '2x/dia'],
      instrucoes: 'Bicerto® LP 150 mg: 1 cp 1x/dia (preferir LP para maior tolerabilidade GI). Tomar com alimento.',
    },
    esquemas: [
      { rotulo: 'Ataque (LP 150 mg)', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], fonte: 'bula-bicerto-profissional.txt' },
      { rotulo: 'Manutenção (LP 150 mg)', via: 'VO', habitual: '150 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'bula-bicerto-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: 'Evitar', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: ['Úlcera péptica ativa', 'Alergia a AINEs', 'IRC/IC grave', 'Gestação 3º trimestre'],
    interacoes_importantes: [
      { com: 'Anticoagulantes', severidade: 'grave', descricao: 'Risco hemorrágico aumentado' },
      { com: 'Metotrexato', severidade: 'grave', descricao: 'Reduz clearance — toxicidade do MTX' },
    ],
    alertas_especiais: ['Formulação LP (liberação prolongada) melhora tolerabilidade GI vs formulação imediata', 'Fotossensibilidade — usar protetor solar'],
    uso_gestante: 'risco', uso_lactante: 'risco',
    marcas: [
      { nome: 'Bicerto®', laboratorio: 'Eurofarma', concentracoes: ['150 mg LP'], formas: ['Comprimido LP'], lab_id: 'eurofarma', produto_id: 'euro-bicerto', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // ORTOPEDIA — RISEDRONATO
  // ══════════════════════════════════════════════════════════

  {
    id: 'risedronato',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Risedronato',
    nome_generico: 'Sódio de Risedronato',
    sinonimos: ['dorto', 'risedronato', 'osteoporose', 'bifosfonato', 'bisfosfonato'],
    categoria: 'outro',
    classe: 'Bifosfonato — Antirreabsortivo Ósseo',
    indicacoes_principais: ['Osteoporose pós-menopáusica', 'Osteoporose induzida por corticóide', 'Doença de Paget óssea'],
    dose_adulto: {
      habitual: '150', min: '35', max: '150', unidade: 'mg', via: 'VO',
      frequencias: ['1x/mês'],
      instrucoes: 'D\'Orto® 150 mg: 1 cp 1x/mês. Em jejum, 30 min antes da primeira refeição, com copo cheio d\'água. Permanecer em pé por 30 min após.',
    },
    ajuste_renal: {
      normal: 'Dose habitual', tfg_60_30: 'Cautela', tfg_30_15: 'Não recomendado', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste necessário', child_b: 'Sem ajuste', child_c: 'Sem dados' },
    contraindicacoes_rapidas: ['Hipocalcemia não corrigida', 'TFG < 30 mL/min', 'Disfagia/esofagite ativa', 'Incapacidade de permanecer sentado/em pé'],
    interacoes_importantes: [
      { com: 'Antiácidos/cálcio/ferro oral', severidade: 'moderada', descricao: 'Quelam risedronato — separar por ≥ 2h' },
    ],
    alertas_especiais: ['⚠ Osteonecroses de maxila (raro — especialmente com uso IV prolongado ou oncológico)', 'Fratura atípica de fêmur (uso prolongado > 5 anos — reavaliar benefício/risco)', 'Administração mensal melhora adesão vs semanal', 'Suplementação de cálcio e vitamina D recomendada'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'D\'Orto®', laboratorio: 'Eurofarma', concentracoes: ['150 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-dorto', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // INFECTOLOGIA — NITAZOXANIDA
  // ══════════════════════════════════════════════════════════

  {
    id: 'nitazoxanida',
    molecula: 'Nitazoxanida',
    nome_generico: 'Nitazoxanida',
    sinonimos: ['azox', 'nitazoxanida', 'antiparasitario', 'giardíase', 'criptosporidiose', 'diarreia'],
    categoria: 'antiparasitario',
    classe: 'Antiprotozoário — Nitrotiazolil-Salicilamida',
    indicacoes_principais: ['Giardíase', 'Criptosporidiose', 'Amebíase intestinal', 'Diarreia por Clostridioides difficile (adjuvante)'],
    dose_adulto: {
      habitual: '500', min: '500', max: '1000 mg/dia', unidade: 'mg', via: 'VO',
      frequencias: ['2x/dia'],
      instrucoes: '500 mg 2x/dia por 3 dias (giardíase/amebíase). Tomar com alimento.',
    },
    esquemas: [
      { rotulo: 'Gastroenterite viral, helmintíase, amebíase ou giardíase', via: 'VO', habitual: '500 mg', max: '1000 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 3 dias, com alimento.', fonte: 'bula-azox-profissional.txt' },
      { rotulo: 'Criptosporidíase no imunodeprimido', via: 'VO', habitual: '500–1000 mg', max: '2000 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 14 dias ou por 8 semanas ou mais, conforme a imunidade (ver bula).', fonte: 'bula-azox-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '500 mg 2x/dia', tfg_60_30: 'Contraindicado em doença renal (bula Azox)', tfg_30_15: 'Contraindicado', tfg_lt_15: 'Contraindicado', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Evitar', child_c: 'Contraindicado' },
    contraindicacoes_rapidas: [
      'Hipersensibilidade',
      'Doença hepática (qualquer grau)',
      'Doença renal (qualquer grau)',
      'Comprimido: < 12 anos',
      'Suspensão: < 1 ano',
    ],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Alta ligação proteica — pode deslocar varfarina; monitorar INR' },
    ],
    alertas_especiais: ['Coloração amarelada da urina (sem toxicidade)', 'Eficácia contra vírus influenza e outros vírus (uso off-label)'],
    uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Azox®', laboratorio: 'Eurofarma', concentracoes: ['500 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-azox', verificado: true },
      { nome: 'Azox® Suspensão', laboratorio: 'Eurofarma', concentracoes: ['20 mg/mL'], formas: ['Pó para suspensão oral'], lab_id: 'eurofarma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════
  // INFECTOLOGIA — MOXIFLOXACINO
  // ══════════════════════════════════════════════════════════

  {
    id: 'moxifloxacino',
    molecula: 'Moxifloxacino',
    nome_generico: 'Cloridrato de Moxifloxacino',
    sinonimos: ['praiva', 'moxifloxacino', 'fluoroquinolona', 'pneumonia', 'sinusite', 'antibiotico'],
    categoria: 'antibiotico',
    classe: 'Fluoroquinolona de 4ª Geração — Inibidor DNA Girase e Topoisomerase IV',
    indicacoes_principais: ['Pneumonia Adquirida na Comunidade (PAC)', 'Sinusite bacteriana aguda', 'Exacerbação aguda de DPOC', 'Infecções de pele e partes moles'],
    dose_adulto: {
      habitual: '400', min: '400', max: '400', unidade: 'mg', via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: '400 mg 1x/dia. PAC: 5–10 dias. Sinusite: 7 dias. DPOC: 5 dias.',
    },
    ajuste_renal: {
      normal: '400 mg 1x/dia', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste (cautela)', tfg_lt_15: 'Cautela', dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Evitar' },
    contraindicacoes_rapidas: ['QT prolongado', 'Uso com outros QT-prolongadores', 'Hipocalemia/Hipomagnasemia não corrigida', '< 18 anos', 'Gestação/Lactação'],
    interacoes_importantes: [
      { com: 'Antiarrítmicos IA/III (amiodarona)', severidade: 'grave', descricao: 'QT sinérgico — risco de torsades de pointes' },
      { com: 'Antiácidos com Al/Mg/Ca', severidade: 'moderada', descricao: 'Reduz absorção — separar por ≥ 4h' },
    ],
    alertas_especiais: ['⚠ Risco de tendinopatia/ruptura tendínea (especialmente em idosos e com corticóides)', 'Boa cobertura de pneumococo resistente e atípicos (Legionella, Mycoplasma)', 'Não cobre Pseudomonas — em PAC grave, considerar combinação'],
    uso_gestante: 'contraindicado', uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'PraIVA®', laboratorio: 'Eurofarma', concentracoes: ['400 mg'], formas: ['Comprimido'], lab_id: 'eurofarma', produto_id: 'euro-praiva-comp', verificado: true },
    ],
  },

  // ─── LAMA — Anticolinérgicos de Longa Ação ────────────────────

  {
    id: 'tiotropio',
    guidelines_referencia: ['PCDT DPOC 2025 / GOLD 2027 — LAMA+LABA nos grupos B e E; LAMA isolado no grupo A'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste (inalatório)' },
    molecula: 'Tiotrópio',
    nome_generico: 'Brometo de Tiotrópio',
    sinonimos: ['tiotropio', 'tiotrópio', 'tiotropium', 'spiriva'],
    categoria: 'respiratory',
    classe: 'LAMA',
    subclasse: 'Anticolinérgico inalatório de longa ação',
    indicacoes_principais: ['DPOC — manutenção: isolado no grupo A; grupos B e E em associação com LABA (GOLD 2027)', 'Asma — terapia adicional em GINA step 4–5'],
    dose_adulto: {
      habitual: '18 mcg (HandiHaler) ou 5 mcg (Respimat: 2 jatos de 2,5 mcg)',
      max: '18 mcg/dia (HandiHaler) ou 5 mcg/dia (Respimat)',
      unidade: 'mcg',
      via: 'Inalatório',
      frequencias: ['1x/dia (manhã)'],
      instrucoes: 'Inalar cápsula perfurada pelo HandiHaler ou 2 jatos do Respimat. Técnica correta essencial.',
    },
    esquemas: [
      { rotulo: 'DPOC — Respimat (2 jatos de 2,5 mcg)', via: 'Inalatório', habitual: '5 mcg', max: '5 mcg/dia', unidade: 'mcg', frequencias: ['1x/dia'], instrucoes: '2 jatos seguidos, sempre no mesmo horário. Não repetir em 24 h.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7b656b14-fcaa-2741-f6f0-e0be48971c02' },
      { rotulo: 'DPOC — HandiHaler (1 cápsula de 18 mcg)', via: 'Inalatório', habitual: '18 mcg', max: '18 mcg/dia', unidade: 'mcg', frequencias: ['1x/dia'], instrucoes: 'Conteúdo de 1 cápsula em 2 inalações. Não engolir a cápsula.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=820839ef-e53d-47e8-a3b9-d911ff92e6a9' },
    ],
    ajuste_renal: { normal: 'Dose padrão', tfg_60_30: 'Dose padrão com monitoramento', tfg_30_15: 'Monitorar efeitos anticolinérgicos', tfg_lt_15: 'Usar com cautela — clearance reduzido', dialisavel: false },
    contraindicacoes_rapidas: ['Hipersensibilidade a tiotrópio, ipratrópio ou atropina', 'Glaucoma de ângulo fechado (precaução)', 'Retenção urinária grave (precaução)'],
    interacoes_importantes: [
      { com: 'ipratropio', severidade: 'moderada', descricao: 'Duplicidade de anticolinérgicos inalatórios — potencializa efeitos adversos anticolinérgicos (boca seca, retenção urinária)' },
    ],
    alertas_especiais: ['Boca seca em 10–15% dos pacientes', 'Não usar para broncoespasmo agudo — não é SABA', 'HBP: monitorar retenção urinária'],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Spiriva® Respimat', laboratorio: 'Boehringer Ingelheim', concentracoes: ['2,5 mcg/jato'], formas: ['Solução inalatória'], lab_id: 'boehringer' },
    ],
  },

  {
    id: 'umeclidinio',
    guidelines_referencia: ['PCDT DPOC 2025 / GOLD 2027 — LAMA+LABA nos grupos B e E; LAMA isolado no grupo A'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    uso_pediatrico: 'nao_aplicavel',
    ajuste_renal: { normal: 'Dose padrão', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste (inalatório)', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste (inalatório)' },
    molecula: 'Umeclidínio',
    nome_generico: 'Brometo de Umeclidínio',
    sinonimos: ['umeclidinio', 'umeclidínio', 'umeclidinium', 'incruse'],
    categoria: 'respiratory',
    classe: 'LAMA',
    subclasse: 'Anticolinérgico inalatório de longa ação',
    indicacoes_principais: ['DPOC — manutenção: isolado no grupo A; grupos B e E em associação com LABA (GOLD 2027)'],
    dose_adulto: {
      habitual: '62,5 mcg',
      max: '62,5 mcg/dia',
      unidade: 'mcg',
      via: 'Inalatório',
      frequencias: ['1x/dia'],
      instrucoes: 'Usar pelo inalador Ellipta. 1 inalação por dia, preferencialmente no mesmo horário.',
    },
    contraindicacoes_rapidas: [
      'Hipersensibilidade',
      'Hipersensibilidade grave à proteína do leite',
      'Glaucoma de ângulo fechado agudo (precaução)',
      'Retenção urinária grave (precaução)',
    ],
    interacoes_importantes: [
      { com: 'tiotropio', severidade: 'moderada', descricao: 'Duplicidade de LAMA — não combinar dois anticolinérgicos inalatórios de longa ação' },
    ],
    alertas_especiais: ['Não substituição emergencial de SABA', 'Disponível também como combinação LABA/LAMA (Anoro® vilanterol/umeclidínio)'],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Vanisto®', laboratorio: 'GSK', concentracoes: ['62,5 mcg/dose'], formas: ['Pó inalatório'], lab_id: 'gsk', verificado: true },
    ],
  },

  // ─── LABA — Beta-2 agonistas de Longa Ação ───────────────────

  {
    id: 'formoterol',
    guidelines_referencia: ['PCDT Asma 2026 — LABA sempre associado a ICS'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    ajuste_renal: { normal: 'Dose padrão', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste (inalatório)', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela' },
    molecula: 'Formoterol',
    nome_generico: 'Fumarato de Formoterol',
    sinonimos: ['formoterol', 'formoteroldihidratado', 'foradil', 'oxis'],
    categoria: 'respiratory',
    classe: 'LABA',
    subclasse: 'Beta-2 agonista inalatório de longa ação',
    indicacoes_principais: ['Asma — broncodilatador de manutenção em combinação com ICS (GINA 2025)', 'DPOC — em associação com LAMA; isolado só em casos selecionados (PCDT 2025)'],
    dose_adulto: {
      habitual: '12 mcg',
      max: '24 mcg/dia',
      unidade: 'mcg',
      via: 'Inalatório',
      frequencias: ['2x/dia (manhã e noite)'],
      instrucoes: 'Sempre associar a corticoide inalatório na asma. Não usar LABA isolado em asma sem ICS.',
    },
    contraindicacoes_rapidas: ['LABA isolado em asma (risco SMART trial — obrigatório associar ICS)', 'Hipersensibilidade', 'Taquiarritmias não controladas'],
    interacoes_importantes: [
      { com: 'teofilina', severidade: 'moderada', descricao: 'Risco aditivo de taquicardia e hipocalemia' },
      { com: 'beta-bloqueador', severidade: 'grave', descricao: 'Antagonismo farmacológico — beta-bloqueadores não seletivos bloqueiam efeito broncodilatador' },
    ],
    alertas_especiais: ['⚠ NUNCA usar LABA isolado em asma — aumenta mortalidade (FDA Black Box)', 'Monitorar K+ e glicemia em doses altas', 'Início de ação mais rápido que salmeterol (3–5 min) — pode ser usado como resgate em alguns protocolos'],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Oxis® Turbuhaler', laboratorio: 'AstraZeneca', concentracoes: ['6 mcg/dose', '12 mcg/dose'], formas: ['Pó inalatório'], lab_id: 'astrazeneca' },
    ],
  },

  {
    id: 'salmeterol',
    guidelines_referencia: ['PCDT Asma 2026 — LABA sempre associado a ICS'],
    nivel_evidencia: 'A',
    grau_recomendacao: 'I',
    ajuste_renal: { normal: 'Dose padrão', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Sem ajuste (inalatório)', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela' },
    molecula: 'Salmeterol',
    nome_generico: 'Xinafoato de Salmeterol',
    sinonimos: ['salmeterol', 'serevent', 'xinafoato de salmeterol'],
    categoria: 'respiratory',
    classe: 'LABA',
    subclasse: 'Beta-2 agonista inalatório de longa ação',
    indicacoes_principais: ['Asma — broncodilatador de manutenção em combinação com ICS (GINA 2025)', 'DPOC — em associação com LAMA; isolado só em casos selecionados (PCDT 2025)'],
    dose_adulto: {
      habitual: '50 mcg',
      max: '100 mcg/dia',
      unidade: 'mcg',
      via: 'Inalatório',
      frequencias: ['2x/dia (manhã e noite)'],
      instrucoes: 'Sempre associar a ICS em asma. Nunca usar isolado em asma. Início de ação mais lento (10–20 min) — não usar como resgate.',
    },
    contraindicacoes_rapidas: [
      'LABA isolado em asma (FDA Black Box Warning)',
      'Crise aguda de asma ou DPOC',
      'Hipersensibilidade',
      'Hipersensibilidade grave à proteína do leite',
      'Taquiarritmias',
    ],
    interacoes_importantes: [
      { com: 'beta-bloqueador', severidade: 'grave', descricao: 'Antagonismo farmacológico — beta-bloqueadores não seletivos bloqueiam broncodilatação' },
      { com: 'cetoconazol', severidade: 'moderada', descricao: 'CYP3A4 — aumento da exposição ao salmeterol, risco cardiovascular' },
    ],
    alertas_especiais: ['⚠ FDA Black Box: LABA isolado em asma aumenta risco de morte (SMART Trial)', 'Não usar como broncodilatador de resgate — início lento', 'Disponível como combinação fixa: Salmeterol/Fluticasona (Seretide®)'],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Serevent® Diskus', laboratorio: 'GSK', concentracoes: ['50 mcg/dose'], formas: ['Pó inalatório'], lab_id: 'gsk', verificado: true },
    ],
  },
];

// ─── FUNÇÕES DE BUSCA ─────────────────────────────────────────

/**
 * RM-63: dobra acentos (NFD + remove marcas diacríticas) para permitir busca
 * insensível a acento — "acido" deve encontrar "Ácido Acetilsalicílico",
 * "ácido fólico" etc. Achado real desta auditoria: antes desta função,
 * `searchDrugs('acido')` (sem acento — digitação comum em formulários web)
 * não encontrava NENHUMA das ~10 moléculas cujo nome começa com "Ácido"/
 * possui acentos, mesmo elas existindo corretamente em `getAllDrugs()`.
 */
function dobrarAcentos(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function normalizarBusca(s: string): string {
  return dobrarAcentos(s.toLowerCase());
}

const compactar = (t: string) => normalizarBusca(t).replace(/[^a-z0-9]/g, '');
const COMPACTOS = new WeakMap<QuickDrug, string[]>();
/** Molécula e marcas só com letras e números, calculadas uma vez por ficha (a busca roda a cada tecla). */
function nomesCompactos(d: QuickDrug): string[] {
  let n = COMPACTOS.get(d);
  if (!n) COMPACTOS.set(d, n = [d.molecula, ...d.marcas.map(b => b.nome)].map(compactar));
  return n;
}

export function searchDrugs(query: string, labPreference?: string): QuickDrug[] {
  if (!query || query.length < 2) return [];
  const q = normalizarBusca(query.trim());
  const compacta = compactar(q.replace(/\s+(?:com|e)\s+/g, ' '));

  // Match apenas no início de palavras (após espaço, hífen, parêntese, + ou início de string).
  // Evita que "astro" retorne "Gastroparesia" ou "Antagonista".
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`(?:^|[\\s\\-\\/+®,(\\[])${esc}`, 'i');
  const wordMatch = (text: string) => wordRe.test(normalizarBusca(text));

  // RM-58: buscava só em PHARMA_DB (80 moléculas — a base "core"), nunca em
  // getAllDrugs() (367 moléculas — base + as 16 extensões por especialidade:
  // cardio, endo, infectologia, pulmo, neuro, gastro, nefro, pediatria,
  // gineco, onco, icu, palliative, rm54-gaps). 287 moléculas (78% de todo o
  // catálogo — Atenolol, Ramipril, Telmisartana, Nifedipino, Diltiazem,
  // Verapamil, e toda marca cadastrada só nessas extensões) eram
  // estruturalmente invisíveis para qualquer busca no motor de prescrição,
  // mesmo aparecendo corretamente nos gates RM-23/RM-24 e nos dashboards
  // (que já usam getAllDrugs()).
  const results = getAllDrugs().filter(drug => {
    // Molécula e nome genérico — substring livre (nomes técnicos longos)
    if (normalizarBusca(drug.molecula).includes(q)) return true;
    if (normalizarBusca(drug.nome_generico).includes(q)) return true;
    // "sinotclav", "sinot-clav", "amoxicilina+clavulanato", "amoxicilina com clavulanato" e marcas com ® no meio do nome
    if (compacta.length >= 4 && nomesCompactos(drug).some(n => n.includes(compacta))) return true;
    // Sinonimos — word-start (evita falsos positivos entre sinônimos similares)
    if (drug.sinonimos.some(s => wordMatch(s) || normalizarBusca(s) === q)) return true;
    // Classe — word-start (impede "astro" → "Antagonista")
    if (wordMatch(drug.classe)) return true;
    // Marcas — substring livre (nomes comerciais podem ser partes de palavras)
    if (drug.marcas.some(b =>
      normalizarBusca(b.nome).includes(q) ||
      normalizarBusca(b.laboratorio).includes(q)
    )) return true;
    // Indicações — word-start (impede "astro" → "Gastroparesia")
    if (drug.indicacoes_principais.some(i => wordMatch(i))) return true;
    return false;
  });

  // Ordenar: correspondência na molécula > marca > sinonimo > lab preference
  const scored = results.map(drug => {
    let score = 0;
    if (normalizarBusca(drug.molecula).startsWith(q)) score += 100;
    else if (normalizarBusca(drug.molecula).includes(q)) score += 60;
    if (drug.marcas.some(b => normalizarBusca(b.nome).startsWith(q))) score += 80;
    if (drug.sinonimos.some(s => normalizarBusca(s).startsWith(q))) score += 50;
    // "losartana" traz primeiro a losartana isolada; a associação só vem antes quando foi ela a procurada
    if (/[+/]/.test(drug.molecula) && !/[+/]|\scom\s/.test(q)) score -= 120;
    if (labPreference && labPreference !== 'sem_preferencia') {
      if (drug.marcas.some(m => m.lab_id === labPreference)) score += 30;
    }
    return { drug, score };
  });

  return scored.sort((a, b) => b.score - a.score).map(s => s.drug);
}

/** RM-110: fichas fundidas. O id antigo segue resolvendo (receitas salvas o guardam), sem aparecer na busca. */
export const IDS_UNIFICADOS: Readonly<Record<string, string>> = {
  prednisolona_asma: 'prednisolona',
  azitromicina_dpoc: 'azitromicina',
};

/** Id vigente da ficha: traduz o id antigo de uma ficha fundida; os demais voltam como vieram. */
export function idVigente(id: string): string {
  return Object.hasOwn(IDS_UNIFICADOS, id) ? IDS_UNIFICADOS[id] : id;
}

export function getDrugById(id: string): QuickDrug | undefined {
  const vigente = idVigente(id);
  return getAllDrugs().find(d => d.id === vigente);
}

// ─── BANCO UNIFICADO (PHARMA_DB + CARDIO + ENDO) ──────────────
// getAllDrugs() agrega todas as extensões temáticas.
// Use esta função em vez de PHARMA_DB diretamente nas engines de
// safety-rules e knowledge-graph.
let _allDrugs: QuickDrug[] | null = null;
export function getAllDrugs(): QuickDrug[] {
  if (_allDrugs) return _allDrugs;
  // RM-108: as extensões também recebem o catálogo (antes só a base recebia, e nas 300 moléculas restantes valia o texto digitado à mão).
  const extensoes = [...PHARMA_DB_CARDIO, ...PHARMA_DB_ENDO, ...PHARMA_DB_INFECTOLOGY_AB, ...PHARMA_DB_INFECTOLOGY_AF, ...PHARMA_DB_PULMO_A, ...PHARMA_DB_PULMO_B, ...PHARMA_DB_NEURO_A, ...PHARMA_DB_NEURO_B, ...PHARMA_DB_GASTRO_A, ...PHARMA_DB_NEFRO, ...PHARMA_DB_PEDIATRIA, ...PHARMA_DB_GINECO, ...PHARMA_DB_ONCO, ...PHARMA_DB_ICU, ...PHARMA_DB_PALLIATIVE, ...PHARMA_DB_RM54_GAPS, ...PHARMA_DB_RM69_COMBOS, ...RM108_ESSENCIAIS, ...RM110_GINECO, ...RM110_INFECTO];
  const raw = [...PHARMA_DB, ...extensoes.map(d => ({ ...d, marcas: comCatalogoEurofarma(d) }))];
  // Deduplicate brands within each molecule: same nome (case-insensitive) → keep verificado:true or first
  _allDrugs = raw.map(drug => {
    const seen = new Map<string, QuickBrand>();
    for (const m of (drug.marcas ?? [])) {
      const key = m.nome.toLowerCase().trim();
      if (!seen.has(key) || m.verificado) seen.set(key, m);
    }
    return { ...drug, marcas: [...seen.values()] };
  });
  return _allDrugs;
}

export function searchAllDrugs(query: string, labPreference?: string): QuickDrug[] {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase().trim();
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`(?:^|[\\s\\-\\/+®,(\\[])${esc}`, 'i');
  const wordMatch = (text: string) => wordRe.test(text);

  const results = getAllDrugs().filter(drug => {
    if (drug.molecula.toLowerCase().includes(q)) return true;
    if (drug.nome_generico.toLowerCase().includes(q)) return true;
    if (drug.sinonimos.some(s => wordMatch(s) || s.toLowerCase() === q)) return true;
    if (wordMatch(drug.classe)) return true;
    if (drug.marcas.some(b =>
      b.nome.toLowerCase().includes(q) ||
      b.laboratorio.toLowerCase().includes(q)
    )) return true;
    if (drug.indicacoes_principais.some(i => wordMatch(i))) return true;
    return false;
  });

  const scored = results.map(drug => {
    let score = 0;
    if (drug.molecula.toLowerCase().startsWith(q)) score += 100;
    else if (drug.molecula.toLowerCase().includes(q)) score += 60;
    if (drug.marcas.some(b => b.nome.toLowerCase().startsWith(q))) score += 80;
    if (drug.sinonimos.some(s => s.toLowerCase().startsWith(q))) score += 50;
    if (labPreference && labPreference !== 'sem_preferencia') {
      if (drug.marcas.some(m => m.lab_id === labPreference)) score += 30;
    }
    return { drug, score };
  });
  return scored.sort((a, b) => b.score - a.score).map(s => s.drug);
}

export function getBrandsForLab(drug: QuickDrug, labId: string): QuickBrand[] {
  if (!labId || labId === 'sem_preferencia') return drug.marcas;
  const preferred = drug.marcas.filter(m => m.lab_id === labId || m.laboratorio.toLowerCase() === labId.toLowerCase());
  const others = drug.marcas.filter(m => m.lab_id !== labId && m.laboratorio.toLowerCase() !== labId.toLowerCase());
  return [...preferred, ...others];
}

// Inclui variantes sem acento pois produtoToQuickBrand() gera 'Solucao oral', 'Suspensao oral'
const FORMAS_LIQUIDAS = ['solução', 'solucao', 'suspensão', 'suspensao', 'gotas', 'xarope', 'líquido', 'liquido', 'elixir'];

export function isFormaLiquida(brand: QuickBrand): boolean {
  return (
    brand.formas.some(f => FORMAS_LIQUIDAS.some(liq => f.toLowerCase().includes(liq))) ||
    brand.concentracoes.some(c => /mg\/ml|mg\/gota|mg\/5\s*ml|mcg\/ml/i.test(c))
  );
}

/**
 * RM-108: forma farmacêutica coerente com a concentração escolhida. Antes usava sempre `formas[0]` da marca, e uma suspensão podia ser prescrita como
 * "Comprimido". Sem correspondência inequívoca ⇒ '' (a receita não afirma uma forma que não se sabe).
 */
export function formaParaConcentracao(brand: QuickBrand | null | undefined, conc: string): string {
  const formas = brand?.formas ?? [];
  if (formas.length === 1) return formas[0];
  const liquida = isConcLiquida(conc);
  const ehLiq = (f: string) => /solu|suspens|gota|xarope|l[íi]quid|elixir|injet|ampola|frasco/i.test(f);
  const cand = formas.filter(f => ehLiq(f) === liquida);
  return cand.length === 1 ? cand[0] : '';
}

const CONC_LIQUIDA_RE = /\/\s*ml|\/\s*gota|mg\/5\s*ml|mcg\/ml|xarope|solução|suspensão/i;

/** Retorna true se a string de concentração representa uma forma líquida */
export function isConcLiquida(conc: string): boolean {
  return CONC_LIQUIDA_RE.test(conc);
}

/**
 * Retorna a concentração preferida da marca:
 * - Para pediátricos (< 12 anos com dose_pediatrica), prefere a primeira concentração líquida
 * - Caso contrário, retorna a primeira concentração
 */
export function getPreferredConcentration(
  brand: QuickBrand,
  drug: QuickDrug,
  idadeAnos?: number,
): string {
  if (idadeAnos !== undefined && idadeAnos < 12 && drug.dose_pediatrica) {
    const liquida = brand.concentracoes.find(isConcLiquida);
    if (liquida) return liquida;
  }
  // Adulto: a primeira da lista podia ser a suspensão (Sinot Clav abria em 400/57 mg/5 mL). Havendo sólida, ela vem antes.
  if (idadeAnos === undefined || idadeAnos >= 18) return brand.concentracoes.find(c => !isConcLiquida(c)) ?? brand.concentracoes[0] ?? '';
  return brand.concentracoes[0] ?? '';
}

/**
 * Retorna a marca preferida considerando:
 * 1. Preferência de laboratório
 * 2. Para pacientes pediátricos (< 12 anos com dose_pediatrica), preferir formas líquidas
 */
export function getPreferredBrandForPatient(
  drug: QuickDrug,
  labId: string,
  idadeAnos?: number,
): QuickBrand | null {
  const brands = getBrandsForLab(drug, labId);
  if (!brands.length) return null;

  if (idadeAnos !== undefined && idadeAnos < 12 && drug.dose_pediatrica) {
    // Padrão A: marca separada com forma líquida
    const liquidas = brands.filter(isFormaLiquida);
    if (liquidas.length > 0) return liquidas[0];
    // Padrão B: marca mista com concentração líquida → retorna a mesma marca
    // (a concentração será selecionada por getPreferredConcentration)
    const marcaComLiquido = brands.find(b => b.concentracoes.some(isConcLiquida));
    if (marcaComLiquido) return marcaComLiquido;
  }

  return brands[0];
}

export const CATEGORIA_LABELS: Record<DrugCategory, string> = {
  cardiovascular: 'Cardiovascular',
  antihipertensivo: 'Anti-hipertensivo',
  antidiabético: 'Antidiabético',
  respiratory: 'Respiratório',
  antibiotico: 'Antibiótico',
  antifungico: 'Antifúngico',
  antiviral: 'Antiviral',
  antiparasitario: 'Antiparasitário',
  psiquiatria: 'Psiquiatria',
  neurologico: 'Neurológico',
  gastroenterologia: 'Gastroenterologia',
  analgesico: 'Analgésico',
  antiinflamatorio: 'Anti-inflamatório',
  hormonio: 'Hormônio',
  oncologia: 'Oncologia',
  imunossupressor: 'Imunossupressor',
  pediatria: 'Pediatria',
  neonatologia: 'Neonatologia',
  uti: 'UTI / Terapia Intensiva',
  emergencia: 'Emergência / PCR',
  paliativo: 'Cuidados Paliativos',
  outro: 'Outro',
};

// ─── ENRIQUECIMENTO COM CATÁLOGO DE LABORATÓRIOS VERIFICADOS ─
// Passo 1: Eurofarma — substitui marcas hardcoded pelos dados do catálogo.
// normMol() compara o conjunto de componentes: associação nunca casa com monodroga.
type ViaGrupo = 'injetavel' | 'inalatoria' | 'nasal' | 'topica' | 'oral';

function gruposDaVia(via: string): Set<ViaGrupo> {
  const g = new Set<ViaGrupo>();
  if (/\b(?:IV|EV|IM|SC)\b|intraven|intramus|subcut|infus|injet/i.test(via)) g.add('injetavel');
  if (/inal|nebuliz/i.test(via)) g.add('inalatoria');
  if (/nasal/i.test(via)) g.add('nasal');
  if (/t[oó]pic|vagin|cut[aâ]ne|orabase/i.test(via.replace(/subcut\S*/gi, ''))) g.add('topica');
  if (/\b(?:VO|SL|SNG)\b|oral|sublingual/i.test(via)) g.add('oral');
  return g;
}

function grupoDaForma(forma: string): ViaGrupo {
  if (/injetavel/.test(forma)) return 'injetavel';
  if (forma === 'inalatorio') return 'inalatoria';
  if (forma === 'spray') return 'nasal';
  if (/^(?:creme|pomada|gel|adesivo|supositorio)$/.test(forma)) return 'topica';
  return 'oral';
}

/**
 * RM-108: a marca só entra na ficha se tiver apresentação na via da dose exibida (spray nasal não aparece na ficha da budesonida inalatória,
 * nem frasco-ampola numa ficha só oral). Via não reconhecida ⇒ não filtra.
 */
export function apresentacoesNaVia(p: ProdutoComercial, via: string | undefined): ProdutoComercial['apresentacoes'] {
  const grupos = gruposDaVia(via ?? '');
  if (grupos.size === 0) return p.apresentacoes;
  return p.apresentacoes.filter(a => grupos.has(grupoDaForma(a.forma_farmaceutica)));
}

const NOMES_DO_CATALOGO = new Set(EUROFARMA_CATALOG.map(p => p.nome_comercial.toLowerCase()));

// Etinilestradiol + desogestrel tem duas fichas (gineco e rm69-combos). As marcas Primera ficam só na de rm69-combos, para a mesma marca não
// aparecer em duas entidades. Ao unificar as fichas, remova esta exceção.
const FICHAS_DUPLICADAS_SEM_CATALOGO = new Set(['etinilestradiol-desogestrel']);

function comCatalogoEurofarma(drug: QuickDrug): QuickBrand[] {
  if (FICHAS_DUPLICADAS_SEM_CATALOGO.has(drug.id)) return drug.marcas ?? [];
  const dn = normMol(drug.molecula);
  const daMolecula = EUROFARMA_CATALOG.filter(p => normMol(p.molecula) === dn);
  const doCatalogo = daMolecula.filter(p => apresentacoesNaVia(p, drug.dose_adulto?.via).length > 0);
  // Marca Eurofarma digitada à mão só permanece se o catálogo não a conhece: com esse nome no catálogo, quem decide é o catálogo
  // (o produto é de outra molécula ou de outra via, e não pode ficar nesta ficha).
  const outras = (drug.marcas ?? []).filter(m => {
    const eurofarma = m.lab_id === 'eurofarma' || m.laboratorio.toLowerCase() === 'eurofarma';
    if (!eurofarma) return true;
    return doCatalogo.length === 0 && !NOMES_DO_CATALOGO.has(m.nome.toLowerCase());
  });
  return [...doCatalogo.map(produtoToQuickBrand), ...outras];
}

(function enrichWithEurofarma() {
  for (const drug of PHARMA_DB) drug.marcas = comCatalogoEurofarma(drug);
})();

// Passo 2: Multi-lab — adiciona marcas dos demais laboratórios ativos.
// Executado após o enriquecimento Eurofarma para não sobrescrever dados verificados.
(function enrichWithAllLabs() {
  try {
    const allProducts = getAllLabProducts();
    for (const drug of PHARMA_DB) {
      const dn = normMol(drug.molecula);
      const existingLabIds = new Set(drug.marcas.map(m => m.lab_id).filter(Boolean));
      // RM-108: a mesma marca pode já estar na ficha sem lab_id; sem isto ela aparecia duas vezes.
      const semMarca = (n: string) => n.replace(/®/g, '').trim().toLowerCase();
      const nomes = new Set(drug.marcas.map(m => semMarca(m.nome)));
      const newProducts = allProducts.filter(p =>
        normMol(p.molecula) === dn && !existingLabIds.has(p.lab_id) && !nomes.has(semMarca(p.nome_comercial))
      );
      if (newProducts.length === 0) continue;
      drug.marcas = [...drug.marcas, ...newProducts.map(produtoToQuickBrand)];
    }
  } catch {
    // lab-catalog não disponível no SSR estático — sem efeito
  }
})();

export const GESTANTE_LABELS: Record<string, { label: string; color: string }> = {
  seguro: { label: 'Geralmente seguro', color: 'text-green-600' },
  avaliar: { label: 'Avaliar risco-benefício', color: 'text-yellow-600' },
  risco: { label: 'Risco potencial', color: 'text-orange-600' },
  contraindicado: { label: 'Contraindicado', color: 'text-red-600' },
};

// ══════════════════════════════════════════════════════════════════
// TABELA ATC — Códigos WHO ATC para as moléculas do PHARMA_DB
// Referência: WHO Collaborating Centre for Drug Statistics Methodology
// ══════════════════════════════════════════════════════════════════
export const PHARMA_ATC_CODES: Record<string, string> = {
  // RM-108: sem código, a ficha ficava fora de TODAS as regras de interação por classe (ex.: losartana+HCTZ não contava como BRA). ATC/OMS.
  'losartana_hidroclorotiazida': 'C09DA01',
  'olmesartana_hidroclorotiazida': 'C09DA08',
  'levocetirizina': 'R06AE09',
  'divalproato-sodio': 'N03AG01',
  'acido-ibandronico': 'M05BA06',
  'trimebutina': 'A03AA05',
  'colecalciferol': 'A11CC05',
  'hidroxocobalamina': 'B03BA03',
  'nitrato-fenticonazol': 'G01AF12',
  'promestrieno': 'G03CA09',
  'canabidiol': 'N03AX24',
  'formoterol_fluticasona': 'R03AK11',
  'montelucaste_levocetirizina': 'R03DC53',
  'doxazosina_finasterida': 'G04CA55',
  'tramadol_paracetamol': 'N02AJ13',
  'diosmina_hesperidina': 'C05CA53',
  'betametasona_dipropionato_fosfato': 'H02AB01',
  'etinilestradiol_ciproterona': 'G03HB01',
  'clormadinona_etinilestradiol': 'G03AA15',
  'desogestrel_etinilestradiol': 'G03AA09',
  // RM-110
  'nistatina-suspensao-oral': 'A07AA02',
  'nistatina-creme-vaginal': 'G01AA01',
  'clotrimazol-creme-dermatologico': 'D01AC01',
  'clotrimazol-vaginal': 'G01AF02',
  'isoconazol-dermatologico': 'D01AC05',
  'isoconazol-vaginal': 'G01AF07',
  'simeticona': 'A03AX13',
  'nirsevimabe': 'J06BD08',
  'fosfomicina': 'J01XX01',
  'norfloxacino': 'J01MA06',
  'cetoconazol_betametasona': 'D01AC20',
  'betametasona_gentamicina': 'D07CC01',
  'cetoconazol_betametasona_neomicina': 'D01AC20',
  'tinidazol_miconazol': 'G01AF20',
  'propranolol': 'C07AA05',
  'benzilpenicilina_benzatina': 'J01CE08',
  'rhze': 'J04AM06',
  'dolutegravir': 'J05AJ03',
  'tenofovir_lamivudina': 'J05AR12',
  'metotrexato_semanal_baixa_dose': 'L04AX03',
  'colchicina': 'M04AC01',
  'sumatriptana': 'N02CC01',
  'alopurinol_gota': 'M04AA01',
  'dexametasona_sistemica': 'H02AB02',
  'hidrocortisona_sistemica': 'H02AB09',
  'gentamicina_sistemica': 'J01GB03',
  'amicacina': 'J01GB06',
  'nitrofurantoina': 'J01XE01',
  'lidocaina_sem_vaso': 'N01BB02',
  'bupivacaina_sem_vaso': 'N01BB01',
  'timolol_colirio': 'S01ED01',
  'latanoprosta_colirio': 'S01EE01',
  'permetrina': 'P03AC04',
  'loratadina': 'R06AX13',
  'sais_reidratacao_oral': 'A07CA',
  'sulfato_ferroso': 'B03AA07',
  'ciclofosfamida_oral': 'L01AA01',
  'tamoxifeno': 'L02BA01',
  'anastrozol': 'L02BG03',
  'leflunomida': 'L04AK01',
  'adalimumabe': 'L04AB04',
  'mesalazina': 'A07EC02',
  'hidroxiureia': 'L01XX05',
  'fator_viii': 'B02BD02',
  'biperideno': 'N04AA02',
  'clorpromazina': 'N05AA01',
  // Cardiovascular — C
  enalapril: 'C09AA02', lisinopril: 'C09AA03', ramipril: 'C09AA05',
  perindopril: 'C09AA04', captopril: 'C09AA01',
  valsartana: 'C09CA03', losartana: 'C09CA01', irbesartana: 'C09CA04',
  candesartana: 'C09CA06', olmesartana: 'C09CA08', telmisartana: 'C09CA07',
  anlodipino: 'C08CA01', nifedipino: 'C08CA05', diltiazem: 'C08DB01',
  verapamil: 'C08DA01', hidroclorotiazida: 'C03AA03', furosemida: 'C03CA01',
  clortalidona: 'C03BA04', indapamida: 'C03BA11',
  espironolactona: 'C03DA01', eplerenona: 'C03DA04', finerenona: 'C03DA05',
  atenolol: 'C07AB03', metoprolol: 'C07AB02', carvedilol: 'C07AG02',
  bisoprolol: 'C07AB07', nebivolol: 'C07AB12',
  atorvastatina: 'C10AA05', rosuvastatina: 'C10AA07', sinvastatina: 'C10AA01',
  ezetimiba: 'C10AX09', evolocumabe: 'C10AX13', alirocumabe: 'C10AX14',
  fenofibrato: 'C10AB05',
  digoxina: 'C01AA05', amiodarona: 'C01BD01',
  isossorbida_mononitrato: 'C01DA14', nitroglicerina: 'C01DA02',
  varfarina: 'B01AA03', rivaroxabana: 'B01AF01', apixabana: 'B01AF02',
  dabigatrana: 'B01AE07', edoxabana: 'B01AF03', enoxaparina: 'B01AB05', heparina: 'B01AB01',
  aspirina: 'B01AC06', clopidogrel: 'B01AC04', ticagrelor: 'B01AC24',
  prasugrel: 'B01AC22',
  ivabradina: 'C01EB17', sacubitril_valsartana: 'C09DX04',
  // Endocrinologia — A10, H
  metformina: 'A10BA02', empagliflozina: 'A10BK03', dapagliflozina: 'A10BK01',
  canagliflozina: 'A10BK02', semaglutida: 'A10BJ06', liraglutida: 'A10BJ02',
  dulaglutida: 'A10BJ05', sitagliptina: 'A10BH01', saxagliptina: 'A10BH03',
  alogliptina: 'A10BH04', glicazida: 'A10BB09', glibenclamida: 'A10BB01',
  glimepirida: 'A10BB12', insulina_glargina: 'A10AE04', insulina_degludeca: 'A10AE06',
  insulina_lispro: 'A10AB04', insulina_aspart: 'A10AB05', insulina_regular: 'A10AB01',
  levotiroxina: 'H03AA01', metimazol: 'H03BB02',
  // Neurologia/Psiquiatria — N
  levodopa_carbidopa: 'N04BA02', pramipexol: 'N04BC05', ropinirol: 'N04BC04',
  amantadina: 'N04BB01', selegilina: 'N04BD01', rasagilina: 'N04BD02',
  donepezila: 'N06DA02', rivastigmina: 'N06DA03', galantamina: 'N06DA04',
  memantina: 'N06DX01', quetiapina: 'N05AH04', olanzapina: 'N05AH03',
  risperidona: 'N05AX08', aripiprazol: 'N05AX12', haloperidol: 'N05AD01',
  sertralina: 'N06AB06', fluoxetina: 'N06AB03', escitalopram: 'N06AB10',
  paroxetina: 'N06AB05', venlafaxina: 'N06AX16', duloxetina: 'N06AX21',
  nortriptilina: 'N06AA10', amitriptilina: 'N06AA09', imipramina: 'N06AA02',
  litio: 'N05AN01', valproato: 'N03AG01', carbamazepina: 'N03AF01',
  lamotrigina: 'N03AX09', topiramato: 'N03AX11', levetiracetam: 'N03AX14',
  fenitoina: 'N03AB02', clonazepam: 'N03AE01', alprazolam: 'N05BA12',
  lorazepam: 'N05BA06', diazepam: 'N05BA01', midazolam: 'N05CD08',
  zolpidem: 'N05CF02', gabapentina: 'N03AX12', pregabalina: 'N03AX16',
  // Pneumologia — R
  salbutamol: 'R03AC02', formoterol: 'R03AC13', salmeterol: 'R03AC12',
  budesonida: 'R03BA02', fluticasona: 'R03BA05', beclometasona: 'R03BA01',
  tiotropio: 'R03BB04', ipratropio: 'R03BB01', brometo_umeclidinio: 'R03BB07',
  glicopirronio: 'R03BB06', vilanterol: 'R03AC30',
  montelucaste: 'R03DC03', teofilina: 'R03DA04', benralizumabe: 'R03DX10',
  mepolizumabe: 'R03DX09', dupilumabe: 'D04AA34', roflumilaste: 'R03DX07',
  omalizumabe: 'R03DX05',
  // Gastroenterologia — A02, A03
  omeprazol: 'A02BC01', pantoprazol: 'A02BC02', esomeprazol: 'A02BC05',
  lansoprazol: 'A02BC03', rabeprazol: 'A02BC04', ranitidina: 'A02BA02',
  domperidona: 'A03FA03', metoclopramida: 'A03FA01', ondansetrona: 'A04AA01',
  // Infectologia — J01, J02, J05
  amoxicilina: 'J01CA04', ampicilina: 'J01CA01', amoxicilina_clavulanato: 'J01CR02',
  piperacilina_tazobactam: 'J01CR05', cefazolina: 'J01DB04', cefalexina: 'J01DB01',
  cefuroxima: 'J01DC02', ceftriaxona: 'J01DD04', cefepima: 'J01DE01',
  meropenem: 'J01DH02', ertapenem: 'J01DH03', imipenem: 'J01DH51',
  ciprofloxacino: 'J01MA02', levofloxacino: 'J01MA12', moxifloxacino: 'J01MA14',
  azitromicina: 'J01FA10', claritromicina: 'J01FA09', eritromicina: 'J01FA01',
  doxiciclina: 'J01AA02', tetraciclina: 'J01AA07', clindamicina: 'J01FF01',
  metronidazol: 'J01XD01', vancomicina: 'J01XA01', linezolida: 'J01XX08',
  colistina: 'J01XB01', rifampicina: 'J04AB02', isoniazida: 'J04AC01',
  fluconazol: 'J02AC01', voriconazol: 'J02AC03', anfotericina_b: 'J02AA01',
  aciclovir: 'J05AB01', oseltamivir: 'J05AH02',
  // Nefrologia — V03
  allopurinol: 'M04AA01', febuxostate: 'M04AA03',
  // Osteometabolismo — M05
  alendronato: 'M05BA04', acido_zoledronico: 'M05BA08', risedronato: 'M05BA07',
  denosumabe: 'M05BX04', teriparatida: 'H05AA02',
  // Antidepressivos adicionais — N06
  bupropiona: 'N06AX12', desvenlafaxina: 'N06AX23', mirtazapina: 'N06AX11',
  // Analgesia — N02, M01
  paracetamol: 'N02BE01', dipirona: 'N02BB02', ibuprofeno: 'M01AE01',
  naproxeno: 'M01AE02', diclofenaco: 'M01AB05', celecoxibe: 'M01AH01',
  morfina: 'N02AA01', tramadol: 'N02AX02', codeina: 'N02AA59',
  // Oncologia — L01
  capecitabina: 'L01BC06', oxaliplatina: 'L01XA03', carboplatina: 'L01XA02',
  cisplatina: 'L01XA01',
  // Outros
  prednisona: 'H02AB07', prednisolona: 'H02AB06', dexametasona: 'H02AB02',
  hidrocortisona: 'H02AB09', budesonida_oral: 'A07EA06',

  // ── RM-01 MED-02: ATC (classificação WHO) das moléculas antes sem código ──
  // Cardiovascular / anti-hipertensivos
  hctz: 'C03AA03', aas: 'B01AC06', doxazosina: 'C02CA04', trimetazidina: 'C01EB15',
  metildopa: 'C02AB01', hidralazina: 'C02DB02',
  // Antidiabéticos / obesidade
  insulina_nph: 'A10AC01', insulina_asparte: 'A10AB05', tirzepatida: 'A10BX16',
  pioglitazona: 'A10BG03', acarbose: 'A10BF01', semaglutida_obesidade: 'A10BJ06',
  orlistate: 'A08AB01', naltrexona_bupropiona: 'A08AA62',
  // Endócrino / hormônios
  propiltiouracil: 'H03BA02', fludrocortisona: 'H02AA02', cabergolina: 'G02CB03',
  ocitocina: 'H01BB02', misoprostol: 'A02BB01', 'betametasona-antenatal': 'H02AB01',
  'etinilestradiol-levonorgestrel': 'G03AA07', 'etinilestradiol-desogestrel': 'G03AA09',
  'desogestrel-75mcg': 'G03AC09', 'levonorgestrel-emergencia': 'G03AD01',
  'medroxiprogesterona-injetavel': 'G03AC06', 'estradiol-transdermico': 'G03CA03',
  'progesterona-micronizada': 'G03DA04', tibolona: 'G03CX01',
  // Vitaminas / minerais / suplementos
  'acido-folico': 'B03BB01', 'sulfato-ferroso-gestacao': 'B03AA07', 'ferro-iv': 'B03AC',
  'vitamina-k1-neonatal': 'B02BA01', calcitriol: 'A11CC04', paricalcitol: 'H05BX02',
  cinacalcete: 'H05BX01',
  // Analgésicos / AINE
  cetorolaco: 'M01AB15', meloxicam: 'M01AC06', aceclofenaco: 'M01AB16',
  cetoprofeno: 'M01AE03', 'ibuprofeno-paracetamol': 'M01AE51',
  // Anti-histamínicos / respiratório
  fexofenadina: 'R06AX26', ebastina: 'R06AX22', betaistina: 'N07CA01',
  'mometasona-nasal': 'R01AD09', fenoterol: 'R03AC04', fenoterol_ipratropio: 'R03AL01',
  indacaterol: 'R03AC18', olodaterol: 'R03AC19', aclidinio: 'R03BB05',
  umeclidinio: 'R03BB07', fluticasona_propionato: 'R03BA05', fluticasona_furoato: 'R03BA09',
  ciclesonida: 'R03BA08', budesonida_formoterol: 'R03AK07', fluticasona_salmeterol: 'R03AK06',
  fluticasona_ff_vilanterol: 'R03AK10', beclometasona_formoterol: 'R03AK08',
  indacaterol_glicopirronio: 'R03AL04', vilanterol_umeclidinio: 'R03AL03',
  olodaterol_tiotropio: 'R03AL06', fluticasona_ff_vilanterol_umeclidinio: 'R03AL08',
  budesonida_formoterol_glicopirronio: 'R03AL11', tezepelumabe: 'R03DX11',
  acetilcisteina: 'R05CB01', ambroxol: 'R05CB06', carbocisteina: 'R05CB03',
  dornase_alfa: 'R05CB13', zafirlucaste: 'R03DC01', zileutona: 'R03DC03',
  oxigenio_suplementar: 'V03AN01', heliox: 'V03AN03',
  // Antimicrobianos / antivirais / antifúngicos / antiparasitários
  valaciclovir: 'J05AB11', nitazoxanida: 'P01AX11', ampicilina_sulbactam: 'J01CR01',
  oxacilina: 'J01CF04', smz_tmp: 'J01EE01', caspofungina: 'J02AX04',
  albendazol: 'P02CA03', ivermectina: 'P02CF01', hidroxicloroquina: 'P01BA02',
  // Psiquiatria / neurologia
  vortioxetina: 'N06AX26', eszopiclona: 'N05CF04', metilfenidato: 'N06BA04',
  citalopram: 'N06AB04', fluvoxamina: 'N06AB08', levomilnaciprano: 'N06AX28',
  agomelatina: 'N06AX22', clomipramina: 'N06AA04', tranilcipromina: 'N06AF04',
  moclobemida: 'N06AG02', clozapina: 'N05AH02', ziprasidona: 'N05AE04',
  paliperidona: 'N05AX13', 'acido-valproico': 'N03AG01', oxcarbazepina: 'N03AF02',
  fenobarbital: 'N03AA02', 'fenobarbital-neonatal': 'N03AA02', 'fenobarbital-paliativo': 'N03AA02',
  zopiclona: 'N05CF01', buspirona: 'N05BE01', hidroxizina: 'N05BB01', lurasidona: 'N05AE05',
  isotretinoia: 'D10BA01', tadalafila: 'G04BE08',
  // Gastroenterologia
  famotidina: 'A02BA03', cimetidina: 'A02BA01', granisetrona: 'A04AA02',
  palonossetrona: 'A04AA05', aprepitanto: 'A04AD12', lactulose: 'A06AD11',
  bisacodil: 'A06AB02', polietilenoglicol: 'A06AD15', 'picossulfato-sodio': 'A06AB08',
  loperamida: 'A07DA03', racecadotrila: 'A07XA04', 'hidroxido-aluminio': 'A02AB01',
  // Imunossupressores
  azatioprina: 'L04AX01', ciclosporina: 'L04AD01', tacrolimo: 'L04AD02',
  'micofenolato-mofetil': 'L04AA06',
  // Nefrologia / quelantes / ESA
  sevelamer: 'V03AE02', 'carbonato-calcio-quelante': 'A12AA04', 'carbonato-lantanio': 'V03AE03',
  patiromer: 'V03AE09', 'poliestireno-sulfonato-calcio': 'V03AE01', 'eritropoetina-alfa': 'B03XA01',
  'darbepoetina-alfa': 'B03XA02', 'bicarbonato-sodio-oral': 'B05XA02',
  // Neonatologia
  'cafeina-citrato': 'N06BC01', 'poractant-alfa': 'R07AA02', palivizumabe: 'J06BD01',
  'sildenafil-neonatal': 'G04BE03',
  // Obstetrícia / outros
  'sulfato-magnesio': 'A12CC02',
  // Oncologia — L01
  paclitaxel: 'L01CD01', docetaxel: 'L01CD02', fluorouracil: 'L01BC02',
  gencitabina: 'L01BC05', pemetrexede: 'L01BA04', 'metotrexato-onco': 'L01BA01',
  doxorrubicina: 'L01DB01', pembrolizumabe: 'L01FF02', nivolumabe: 'L01FF01',
  ipilimumabe: 'L01FX04', rituximabe: 'L01FA01', imatinibe: 'L01EA01',
  trastuzumabe: 'L01FD01', bevacizumabe: 'L01FG01', osimertinibe: 'L01EB04',
  palbociclibe: 'L01EF01', filgrastim: 'L03AA02', pegfilgrastim: 'L03AA13',
  mesna: 'V03AF01', 'alopurinol-onco': 'M04AA01', leucovorin: 'V03AF03',
  rasburicase: 'V03AF07',
  // UTI / emergência
  norepinefrina: 'C01CA03', 'epinefrina-uti': 'C01CA24', vasopressina: 'H01BA01',
  dobutamina: 'C01CA07', dopamina: 'C01CA04', milrinona: 'C01CE02',
  'propofol-uti': 'N01AX10', dexmedetomidina: 'N05CM18', 'midazolam-uti': 'N05CD08',
  'ketamina-uti': 'N01AX03', etomidato: 'N01AX07', 'fentanil-uti': 'N02AB03',
  remifentanil: 'N01AH06', succinilcolina: 'M03AB01', 'rocurônio': 'M03AC09',
  'cisatracúrio': 'M03AC11', sugamadex: 'V03AB35', 'hidrocortisona-choque': 'H02AB09',
  'acido-tranexamico': 'B02AA02', 'amiodarona-pcr': 'C01BD01', adenosina: 'C01EB10',
  'bicarbonato-sodio-pcr': 'B05XA02', 'gluconato-calcio': 'A12AA03', atropina: 'A03BA01',
  'alteplase-tep': 'B01AD02', naloxona: 'V03AB15', flumazenil: 'V03AB25',
  // Cuidados paliativos
  'tramadol-paliativo': 'N02AX02', 'morfina-paliativa': 'N02AA01', 'oxicodona-paliativa': 'N02AA05',
  'fentanil-transdermico': 'N02AB03', 'buprenorfina-transdermico': 'N02AE01', hidromorfona: 'N02AA03',
  'metadona-paliativa': 'N07BC02', 'midazolam-paliativo': 'N05CD08', 'haloperidol-paliativo': 'N05AD01',
  levomepromazina: 'N05AA02', 'lorazepam-paliativo': 'N05BA06', 'metoclopramida-paliativa': 'A03FA01',
  'ondansetrona-paliativa': 'A04AA01', 'hioscina-butilbrometo': 'A03BB01', 'glicopirronio-sc': 'A03AB02',
  metilnaltrexona: 'A06AH01', 'dexametasona-paliativa': 'H02AB02', 'gabapentina-paliativa': 'N03AX12',
  'amitriptilina-paliativa': 'N06AA09', 'octreotida-paliativa': 'H01CB02',
  'naloxona-antidoto-opioide': 'V03AB15',
};

// ══════════════════════════════════════════════════════════════════
// TABELA MONITORAMENTO — Parâmetros de monitorização por molécula
// Referência: diretrizes SBC, SBD, SBMF, ESC, AHA/ACC
// ══════════════════════════════════════════════════════════════════
export const PHARMA_MONITORAMENTO: Record<string, string[]> = {
  // IECA / BRA
  enalapril: ['Creatinina', 'K+ sérico', 'PA', 'Tosse seca (IECA)'],
  lisinopril: ['Creatinina', 'K+ sérico', 'PA', 'Tosse seca (IECA)'],
  ramipril: ['Creatinina', 'K+ sérico', 'PA', 'Tosse seca (IECA)'],
  valsartana: ['Creatinina', 'K+ sérico', 'PA'],
  losartana: ['Creatinina', 'K+ sérico', 'PA', 'Ácido úrico'],
  // Diuréticos
  espironolactona: ['K+ sérico (hipercalemia)', 'Creatinina', 'PA', 'Ginecomastia'],
  eplerenona: ['K+ sérico', 'Creatinina', 'PA'],
  finerenona: ['K+ sérico', 'TFGe', 'PA'],
  furosemida: ['K+ sérico (hipocalemia)', 'Na+', 'Creatinina', 'PA'],
  hidroclorotiazida: ['K+ sérico', 'Na+', 'Ácido úrico', 'Glicemia'],
  // Betabloqueadores
  metoprolol: ['FC', 'PA', 'Broncoespasmo'],
  bisoprolol: ['FC', 'PA', 'ECG (bloqueios)'],
  carvedilol: ['FC', 'PA', 'Peso (IC)'],
  // Estatinas
  atorvastatina: ['CPK (miopatia)', 'TGO/TGP anual', 'LDL-c meta'],
  rosuvastatina: ['CPK', 'TGO/TGP anual', 'LDL-c meta', 'Proteinúria (altas doses)'],
  // Antidiabéticos
  metformina: ['TFGe (ajuste/suspensão)', 'Vitamina B12 anual', 'HbA1c trimestral'],
  empagliflozina: ['TFGe', 'K+', 'PA', 'Infecções geniturinárias', 'Cetoacidose'],
  dapagliflozina: ['TFGe', 'K+', 'PA', 'Infecções geniturinárias'],
  semaglutida: ['HbA1c', 'Peso', 'TGI (náuseas)', 'FC'],
  liraglutida: ['HbA1c', 'Peso', 'TGI', 'Lipase (pancreatite)'],
  insulina_glargina: ['Glicemia em jejum', 'HbA1c', 'Hipoglicemia'],
  // Anticoagulantes
  varfarina: ['INR (meta 2-3 na FA; 2,5-3,5 prótese mecânica)', 'Sangramento'],
  rivaroxabana: ['TFGe semestral', 'Sangramento', 'Hemoglobina'],
  apixabana: ['TFGe semestral', 'Sangramento', 'Hemoglobina'],
  dabigatrana: ['TFGe (mínimo anual)', 'Sangramento', 'Hemoglobina'],
  // Neurologia/Psiquiatria
  litio: ['Litemía (0,6–1,2 mEq/L)', 'TSH anual', 'Creatinina semestral', 'ECG'],
  valproato: ['TGO/TGP', 'Hemograma', 'Amônia (encefalopatia)', 'Peso'],
  carbamazepina: ['Hemograma (aplasia)', 'Na+ (SIADH)', 'TGO/TGP', 'Nível sérico'],
  lamotrigina: ['Nível sérico (gravidez)', 'Rash/SJS-TEN'],
  fenitoina: ['Nível sérico (10–20 µg/mL)', 'Hemograma', 'TGO/TGP'],
  quetiapina: ['Glicemia', 'Perfil lipídico', 'ECG (QTc)', 'Peso'],
  olanzapina: ['Glicemia', 'Perfil lipídico', 'Peso (síndrome metabólica)'],
  clozapina: ['Hemograma semanal 18 sem → mensal 1 ano → trimestral (agranulocitose)', 'Glicemia', 'ECG'],
  // Pneumologia
  montelucaste: ['Sintomas neuropsiquiátricos (depressão, ideação suicida)'],
  teofilina: ['Nível sérico (10–20 µg/mL)', 'FC', 'Arritmias'],
  // Reumatologia/outros
  allopurinol: ['Ácido úrico alvo < 6 mg/dL', 'Creatinina', 'Rash (HLA-B*58:01 asiáticos)'],
  metotrexato: ['Hemograma mensal', 'TGO/TGP', 'Creatinina', 'Mucosites'],
  // Antifúngicos
  voriconazol: ['TGO/TGP', 'Nível sérico', 'Visão (fotofobia)', 'QTc'],
  anfotericina_b: ['Creatinina diária', 'K+', 'Mg2+', 'Hemograma'],
  // Antibióticos
  vancomicina: ['Nível sérico (vale 15–20 µg/mL ou AUC/MIC)', 'Creatinina', 'Audiometria (ototoxicidade)'],
  gentamicina: ['Nível sérico', 'Creatinina', 'Audiometria'],
  linezolida: ['Hemograma semanal (mielossupressão)', 'Acidose lática', 'Neuropatia óptica (> 28 dias)'],
};

// ══════════════════════════════════════════════════════════════════
// FUNÇÕES UTILITÁRIAS — ATC / Monitoramento / Evidência
// ══════════════════════════════════════════════════════════════════

/** Retorna o código ATC da molécula, priorizando campo inline; fallback para tabela. */
export function getATCCode(id: string): string | undefined {
  // RM-58: só olhava PHARMA_DB (base) — mesma lacuna de searchDrugs, aqui
  // fazia o código ATC de moléculas das extensões cair silenciosamente
  // no fallback da tabela (ou undefined) mesmo quando a entidade real
  // tinha o campo inline preenchido.
  const drug = getAllDrugs().find(d => d.id === id);
  return drug?.atc_code ?? PHARMA_ATC_CODES[id];
}

/** Retorna parâmetros de monitoramento da molécula, priorizando campo inline; fallback para tabela. */
export function getMonitoramento(id: string): string[] {
  const drug = getAllDrugs().find(d => d.id === id);
  if (drug?.monitoramento && drug.monitoramento.length > 0) return drug.monitoramento;
  return PHARMA_MONITORAMENTO[id] ?? [];
}

/** Busca DOI/PMID/nível de evidência no EVIDENCE_DB para uma molécula, via bridge. */
export function getEvidenciaLink(moleculaId: string): { doi?: string; pmid?: string; nivel?: string } | null {
  try {
    for (const diag of EVIDENCE_DB) {
      for (const dir of diag.diretrizes) {
        for (const ter of dir.terapias) {
          const nomeTer = ter.nome.toLowerCase().replace(/[^a-z]/g, '');
          const nomeMol = moleculaId.toLowerCase().replace(/[^a-z]/g, '');
          if (nomeTer.includes(nomeMol) || nomeMol.includes(nomeTer)) {
            const estudo = ter.estudos?.[0];
            if (estudo) return { doi: estudo.doi, pmid: estudo.pmid, nivel: String(estudo.nivel ?? '') };
          }
        }
      }
    }
  } catch { /* evidence-engine não disponível — sem efeito */ }
  return null;
}
