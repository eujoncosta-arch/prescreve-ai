// ============================================================
// PRESCREVE-AI — Explainable AI 2.0 (Phase 14)
// Motores: WHY · WHY NOT · WHAT IF · ALTERNATIVES
// Explainability Score 0–100
// CDSS — Suporte à decisão clínica. Decisão médica soberana.
// ============================================================

import type { Anamnesis, TherapeuticSuggestion } from './types';

// ══════════════════════════════════════════════════════════════
// TIPOS PRINCIPAIS
// ══════════════════════════════════════════════════════════════

export type ForcaEvidencia = 'A' | 'B' | 'C' | 'D';
export type NivelRisco = 'baixo' | 'moderado' | 'alto' | 'muito_alto';

// ── WHY ───────────────────────────────────────────────────────

export interface JustificativaDiretriz {
  diretriz: string;
  sociedade: string;
  ano: number;
  classe_recomendacao: string;   // "I", "IIa", "IIb", "III"
  nivel_evidencia: ForcaEvidencia;
  doi?: string;
  resumo_recomendacao: string;
}

export interface EstudoPivotal {
  nome: string;
  doi?: string;
  n_pacientes?: number;         // omitido quando a fonte (ex.: meta-análise) não informa o total
  desfecho_primario: string;
  resultado: string;
  nnt?: number;
  rrr?: number;   // Redução de risco relativo (%)
  rar?: number;   // Redução de risco absoluto (%)
}

export interface BeneficioRisco {
  beneficio_absoluto: string;   // ex: "Reduz morte CV em 3,2% ao ano"
  nnt?: number;                 // omitido quando não há NNT verificável em fonte primária
  nnh?: number;
  horizonte_tempo: string;      // ex: "5 anos"
  forca_evidencia: ForcaEvidencia;
}

export interface RespostaWHY {
  indicacao_principal: string;
  justificativas_diretriz: JustificativaDiretriz[];
  estudos_pivotais: EstudoPivotal[];
  beneficio_risco: BeneficioRisco;
  mecanismo_acao: string;
  por_que_esta_classe: string;
  por_que_esta_molecula: string;
  score_evidencia: number;      // 0–100 baseado em nível de evidência + NNT
}

// ── WHY NOT ───────────────────────────────────────────────────

export type TipoRestricao = 'contraindicacao_absoluta' | 'contraindicacao_relativa' | 'interacao_grave' | 'interacao_moderada' | 'ajuste_dose' | 'monitoramento_especial' | 'guideline';

export interface RestricaoClinica {
  tipo: TipoRestricao;
  descricao: string;
  criterio_ativado: string;     // O dado clínico que ativou (ex: "TFG 28 mL/min")
  fonte: string;                // "FDA", "ESC 2024", "ANVISA"
  acao_recomendada: string;
  gravidade: 'leve' | 'moderada' | 'grave' | 'absoluta';
}

export interface RespostaWHYNOT {
  restricoes: RestricaoClinica[];
  tem_contraindicacao_absoluta: boolean;
  score_seguranca: number;      // 0–100, quanto maior mais seguro
  resumo: string;
  alternativa_sugerida?: string;
}

// ── WHAT IF ───────────────────────────────────────────────────

export interface CenarioClinco {
  nome: string;                 // ex: "Enalapril 10mg/dia"
  molecula: string;
  classe: string;
  mortalidade_relativa: string; // ex: "↓ 16% mortalidade CV"
  nnt: number;
  nnh?: number;
  custo_mensal_brl: number;
  disponivel_sus: boolean;
  trust_score?: number;         // 0–100; omitido quando não há método publicado para a nota
  forca_evidencia: ForcaEvidencia;
  vantagens: string[];
  desvantagens: string[];
  perfil_ideal: string;
  estudos: string[];            // nomes dos estudos principais
}

export interface RespostaWHATIF {
  pergunta: string;
  cenarios: CenarioClinco[];
  recomendacao_analise: string;
  melhor_custo_efetividade: string;    // nome do cenário
  melhor_evidencia: string;           // nome do cenário
  melhor_perfil_paciente?: string;    // nome do cenário mais adequado para este paciente
  disclaimer: string;
}

// ── ALTERNATIVES ─────────────────────────────────────────────

export type LinhaAlternativa = '1a_linha' | '2a_linha' | '3a_linha' | 'resgate' | 'off_label';

export interface AlternativaClinica {
  linha: LinhaAlternativa;
  molecula: string;
  classe: string;
  indicacao: string;
  nnt?: number;
  forca_evidencia: ForcaEvidencia;
  diretriz: string;
  marca_preferencial?: string;         // comercial SEM influenciar indicação
  disponivel_sus: boolean;
  custo_estimado_mes: number;
  vantagem_principal: string;
  desvantagem_principal: string;
  contraindicacoes_principais: string[];
  quando_preferir: string;
}

export interface RespostaALTERNATIVAS {
  cid: string;
  condicao: string;
  alternativas: AlternativaClinica[];
  nota_clinica: string;
  disclaimer: string;
}

// ── EXPLAINABILITY SCORE ──────────────────────────────────────

export interface ComponenteScore {
  nome: string;
  peso: number;     // peso do componente no score total
  valor: number;    // 0–100
  descricao: string;
}

export interface ExplainabilityScore {
  score_total: number;          // 0–100
  nivel: 'muito_baixo' | 'baixo' | 'moderado' | 'alto' | 'muito_alto';
  cor: 'red' | 'orange' | 'yellow' | 'green' | 'emerald';
  componentes: ComponenteScore[];
  interpretacao: string;
  confiavel_para_prescricao: boolean;
}

// ── RESULTADO COMPLETO ────────────────────────────────────────

export interface ExplainableAIv2Result {
  why: RespostaWHY;
  why_not: RespostaWHYNOT;
  what_if: RespostaWHATIF;
  alternatives: RespostaALTERNATIVAS;
  explainability_score: ExplainabilityScore;
  gerado_em: string;
  disclaimer: string;
}

// ══════════════════════════════════════════════════════════════
// BASE DE CONHECIMENTO CLÍNICO
// ══════════════════════════════════════════════════════════════

interface DadosEvidencia {
  diretriz: string;
  sociedade: string;
  ano: number;
  classe: string;
  nivel: ForcaEvidencia;
  doi?: string;
  resumo: string;
  mecanismo: string;
  por_que_classe: string;
  por_que_molecula: string;
  estudos: EstudoPivotal[];
  beneficio: BeneficioRisco;
}

// RM-101: NENHUM nnh (number needed to harm) numérico — os valores anteriores (500, 400, 200, 50, 10000, 80)
// não tinham fonte nem desfecho de dano definido (NNH de quê?). Os resumos dos ensaios pivotais
// no PubMed não trazem taxas de eventos adversos; sem uma taxa verificável o NNH fica indefinido.
// Quando houver fonte, registre o desfecho de dano junto do número.
const EVIDENCIA_DB: Record<string, DadosEvidencia> = {
  // ── IECA ────────────────────────────────────────────────────
  enalapril: {
    diretriz: '2024 ESC Guidelines for the management of elevated blood pressure and hypertension',
    sociedade: 'European Society of Cardiology (ESC)',
    ano: 2024,
    classe: 'I',
    nivel: 'A',
    doi: '10.1093/eurheartj/ehae178',
    resumo: 'IECA é recomendado como primeira linha em HAS, especialmente em pacientes com DM, nefropatia, IC ou pós-IAM. Efeito nefroprotetor demonstrado em múltiplos estudos.',
    mecanismo: 'Inibição da enzima conversora de angiotensina → redução de angiotensina II → vasodilatação + natriurese + redução do remodelamento cardíaco.',
    por_que_classe: 'IECAs são a única classe com benefício simultâneo em PA, função renal, remodelamento cardíaco e mortalidade cardiovascular — indicados em quase todos os fenótipos de alto risco.',
    por_que_molecula: 'Enalapril é o IECA com maior número de estudos randomizados em IC (CONSENSUS, SOLVD) e o mais acessível no SUS. Referência histórica da classe.',
    estudos: [
      { nome: 'CONSENSUS', n_pacientes: 253, doi: '10.1056/NEJM198706043162301', desfecho_primario: 'Mortalidade em 6 meses (IC NYHA IV)', resultado: 'Mortalidade 26% com enalapril vs 44% com placebo (redução relativa de 40%; p=0,002)', nnt: 6, rrr: 40, rar: 18 },
      { nome: 'SOLVD-Treatment', doi: '10.1056/NEJM199108013250501', n_pacientes: 2569, desfecho_primario: 'Mortalidade por qualquer causa (FE ≤ 35%)', resultado: 'Mortalidade 35,2% vs 39,7% com placebo (redução de risco de 16%; IC 95% 5–26%); morte ou hospitalização por IC reduzida em 26%', nnt: 23, rrr: 16, rar: 4.5 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz a mortalidade por qualquer causa em 16% (35,2% vs 39,7%) e morte ou hospitalização por IC em 26% (SOLVD)', nnt: 23, horizonte_tempo: '3,5 anos', forca_evidencia: 'A' },
  },
  ramipril: {
    diretriz: '2024 ESC Guidelines for the management of elevated blood pressure and hypertension',
    sociedade: 'European Society of Cardiology (ESC)',
    ano: 2024,
    classe: 'I',
    nivel: 'A',
    doi: '10.1093/eurheartj/ehae178',
    resumo: 'Ramipril demonstrou redução de eventos cardiovasculares maiores em pacientes de alto risco (HOPE). Indicado em HAS, pós-IAM, nefropatia diabética.',
    mecanismo: 'Inibição da enzima conversora de angiotensina → redução de angiotensina II → vasodilatação + natriurese + redução do remodelamento cardíaco.',
    por_que_classe: 'IECAs têm benefício simultâneo em PA, função renal, remodelamento cardíaco e mortalidade cardiovascular.',
    por_que_molecula: 'Ramipril é o IECA com melhor evidência em prevenção primária e secundária de alto risco cardiovascular (HOPE: redução de 22% no desfecho composto de morte CV, IAM ou AVC).',
    estudos: [
      { nome: 'HOPE', doi: '10.1056/NEJM200001203420301', n_pacientes: 9297, desfecho_primario: 'Morte CV + IAM + AVC', resultado: 'Desfecho composto em 14,0% com ramipril vs 17,8% com placebo (RR 0,78; IC 95% 0,70–0,86; p<0,001)', nnt: 27, rrr: 22, rar: 3.8 },
      { nome: 'MICRO-HOPE', doi: '10.1016/S0140-6736(99)12323-7', n_pacientes: 3577, desfecho_primario: 'Nefropatia manifesta (substudo em diabéticos)', resultado: 'Redução de 24% no risco de nefropatia manifesta (IC 95% 3–40; p=0,027); desfecho composto CV reduzido em 25%', rrr: 24 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz morte CV + IAM + AVC em 22% (14,0% vs 17,8%) em pacientes de alto risco sem disfunção ventricular (HOPE)', nnt: 27, horizonte_tempo: '5 anos', forca_evidencia: 'A' },
  },
  // ── iSGLT2 ─────────────────────────────────────────────────
  empagliflozina: {
    // RM-110: classe I, nível A da Diretriz SBD 2026 (manejo do DM2, R8); a ADA não usa classes.
    diretriz: 'Diretriz SBD 2026 — Manejo do DM2',
    sociedade: 'SBD',
    ano: 2026,
    classe: 'I',
    nivel: 'A',
    resumo: 'iSGLT2 com cardioproteção e nefroproteção demonstradas. Indicado em DM2 com DCV aterosclerótica, IC ou DRC independentemente da HbA1c. Efeito glicosúrico independente de insulina.',
    mecanismo: 'Inibe o cotransportador SGLT2 no túbulo proximal → glicosúria + natriurese + redução da pré e pós-carga cardíaca + efeito cetogênico leve.',
    por_que_classe: 'iSGLT2 são os únicos antidiabéticos com benefício cardiorrenal demonstrado em desfechos duros (morte CV, hospitalização por IC, progressão de DRC) além do controle glicêmico.',
    por_que_molecula: 'Empagliflozina foi o primeiro iSGLT2 a demonstrar redução de mortalidade CV (EMPA-REG OUTCOME: 38% redução de morte CV). Classe I indicação para DM2 + DCV estabelecida.',
    estudos: [
      { nome: 'EMPA-REG OUTCOME', doi: '10.1056/NEJMoa1504720', n_pacientes: 7020, desfecho_primario: 'Morte CV + IAM não fatal + AVC não fatal', resultado: 'Redução de 14% no desfecho primário; 38% redução morte CV', nnt: 39, rrr: 14, rar: 1.6 },
      { nome: 'EMPEROR-Reduced', doi: '10.1056/NEJMoa2022190', n_pacientes: 3730, desfecho_primario: 'Morte CV + hospitalização IC', resultado: 'Redução de 25% no desfecho primário', nnt: 19, rrr: 25, rar: 5 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz morte CV em 38%, hospitalização por IC em 30-35%', nnt: 39, horizonte_tempo: '3,1 anos', forca_evidencia: 'A' },
  },
  dapagliflozina: {
    // RM-110: classe I, nível A da Diretriz SBD 2026 (doença renal do diabetes, R9).
    diretriz: 'Diretriz SBD 2026 / KDIGO 2024',
    sociedade: 'SBD / KDIGO',
    ano: 2026,
    classe: 'I',
    nivel: 'A',
    resumo: 'Dapagliflozina demonstrou benefício em IC com FEr e FEp e em DRC. Aprovada para IC independentemente de DM2.',
    mecanismo: 'Inibe SGLT2 → glicosúria + natriurese + redução de pressão intraglomerular + efeito cardioprotetor indireto.',
    por_que_classe: 'iSGLT2 têm benefício cardiorrenal demonstrado em desfechos duros.',
    por_que_molecula: 'Dapagliflozina tem o espectro mais amplo de indicações aprovadas: DM2, IC-FEr, IC-FEp e DRC (DAPA-HF, DELIVER, DAPA-CKD).',
    estudos: [
      { nome: 'DAPA-HF', doi: '10.1056/NEJMoa1911303', n_pacientes: 4744, desfecho_primario: 'Piora IC + morte CV', resultado: 'Redução de 26% no desfecho primário', nnt: 21, rrr: 26, rar: 5 },
      { nome: 'DAPA-CKD', doi: '10.1056/NEJMoa2024816', n_pacientes: 4304, desfecho_primario: 'Queda ≥50% TFG + IRTS + morte renal + morte CV', resultado: 'Redução de 39% no desfecho primário', nnt: 19, rrr: 39, rar: 5 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz progressão de DRC em 39% e hospitalização por IC em 30%', nnt: 21, horizonte_tempo: '2,4 anos', forca_evidencia: 'A' },
  },
  // ── Metformina ──────────────────────────────────────────────
  metformina: {
    // RM-110: classe I, nível A da Diretriz SBD 2026 (manejo do DM2, R5).
    diretriz: 'Diretriz SBD 2026 — Manejo do DM2',
    sociedade: 'SBD',
    ano: 2026,
    classe: 'I',
    nivel: 'A',
    resumo: 'Metformina desde o diagnóstico se TFGe ≥ 30, sem adiar iSGLT2 no risco cardiorrenal nem AR GLP-1 ou tirzepatida se IMC ≥ 30 (SBD 2026). A ADA 2027 a coloca, em geral, como terceira linha. Reduz HbA1c 1–2%, neutro no peso, baixo risco hipoglicemia, custo mínimo.',
    mecanismo: 'Ativação de AMPK hepática → redução da gliconeogênese hepática. Efeito secundário: melhora da sensibilidade à insulina periférica.',
    por_que_classe: 'Biguanidas são a classe com melhor relação custo-efetividade e segurança em longo prazo em DM2.',
    por_que_molecula: 'Metformina é o único antidiabético oral com dados de 60 anos de uso e redução de mortalidade geral demonstrada no UKPDS.',
    estudos: [
      { nome: 'UKPDS 34', doi: '10.1016/S0140-6736(98)07037-8', n_pacientes: 1704, desfecho_primario: 'Eventos relacionados ao DM', resultado: 'Redução de 32% em eventos relacionados ao DM em obesos; 42% AVC', nnt: 14, rrr: 32, rar: 6.7 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz eventos relacionados ao DM em 32% em pacientes obesos; redução HbA1c 1–2%', nnt: 14, horizonte_tempo: '10 anos', forca_evidencia: 'A' },
  },
  // ── Sacubitril/Valsartana ───────────────────────────────────
  'sacubitril/valsartana': {
    diretriz: 'ESC Heart Failure Guidelines 2023',
    sociedade: 'ESC / SBC',
    ano: 2023,
    classe: 'I',
    nivel: 'B',
    doi: '10.1093/eurheartj/ehad195',
    resumo: 'ARNI superior ao IECA em IC-FEr. Indicado para substituir IECA/BRA em pacientes tolerantes, FEVE ≤ 40%, sintomáticos apesar de tratamento otimizado.',
    mecanismo: 'Sacubitril inibe a neprilisina (degrada peptídeos natriuréticos) → aumento de BNP e ANP → natriurese + vasodilatação. Valsartana bloqueia AT1 → redução remodelamento.',
    por_que_classe: 'ARNI são a evolução dos IECAs com duplo mecanismo — mais potentes no remodelamento reverso e redução de mortalidade em IC-FEr.',
    por_que_molecula: 'Único ARNI disponível com dados sólidos (PARADIGM-HF: 20% redução morte CV + hospitalização vs. enalapril).',
    estudos: [
      { nome: 'PARADIGM-HF', doi: '10.1056/NEJMoa1409077', n_pacientes: 8442, desfecho_primario: 'Morte CV + hospitalização IC', resultado: 'Redução de 20% vs. enalapril; 16% redução morte CV', nnt: 21, rrr: 20, rar: 4.7 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz morte CV + hospitalização IC em 20% vs. enalapril em IC-FEr', nnt: 21, horizonte_tempo: '27 meses', forca_evidencia: 'B' },
  },
  // ── Estatina ────────────────────────────────────────────────
  rosuvastatina: {
    diretriz: 'ESC/EAS Guidelines for the management of dyslipidaemias: lipid modification to reduce cardiovascular risk (2019)',
    sociedade: 'European Society of Cardiology (ESC) / European Atherosclerosis Society (EAS)',
    ano: 2019,
    classe: 'I',
    nivel: 'A',
    doi: '10.1093/eurheartj/ehz455',
    resumo: 'Estatina de alta potência. Indicada em alto e muito alto risco cardiovascular. Meta LDL-c pela diretriz brasileira de 2025: < 40 mg/dL (risco extremo), < 50 mg/dL (muito alto risco) ou < 70 mg/dL (alto risco).',
    mecanismo: 'Inibição da HMG-CoA redutase → redução síntese hepática de colesterol → upregulation receptores LDL → clearance aumentado de LDL-c.',
    por_que_classe: 'Estatinas são os fármacos com maior corpo de evidência em prevenção cardiovascular. A relação redução de LDL-c com redução de eventos é linear.',
    por_que_molecula: 'Rosuvastatina tem a maior potência de redução de LDL-c por mg (50% com 10mg, 55-60% com 20-40mg). Hidrofílica — menor risco de miopatia.',
    estudos: [
      { nome: 'JUPITER', doi: '10.1056/NEJMoa0807646', n_pacientes: 17802, desfecho_primario: 'IAM + AVC + morte CV + angina + revascularização', resultado: 'Redução de 44% no desfecho primário em prevenção primária', nnt: 95, rrr: 44, rar: 0.9 },
      { nome: 'CTT Meta-analysis', doi: '10.1016/S0140-6736(10)61350-5', n_pacientes: 170000, desfecho_primario: 'Eventos CV maiores', resultado: 'Cada 1 mmol/L redução LDL → 22% redução eventos', nnt: 50, rrr: 22 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz eventos CV maiores em 22% por mmol/L de redução de LDL-c', nnt: 50, horizonte_tempo: '5 anos', forca_evidencia: 'A' },
  },
  // ── Budesonida/Formoterol ────────────────────────────────────
  'budesonida/formoterol': {
    diretriz: 'GINA 2026',
    sociedade: 'Global Initiative for Asthma (GINA)',
    ano: 2026,
    classe: 'I',
    nivel: 'A',
    resumo: 'CI+LABA é o tratamento de manutenção preferido em asma moderada-grave. Budesonida/Formoterol pode ser usado como terapia MART (manutenção + alívio).',
    mecanismo: 'Budesonida (CI): reduz inflamação eosinofílica via receptores GR. Formoterol (LABA): broncodilatação rápida e prolongada via β2-AR.',
    por_que_classe: 'Combinação CI+LABA é superior ao CI isolado em controle de sintomas e prevenção de exacerbações graves (GOAL, FACET studies).',
    por_que_molecula: 'Budesonida/formoterol tem início de ação rápido do formoterol, permitindo uso como alívio e manutenção (MART/SMART) — a revisão Cochrane (13 ECRs) mostrou menos exacerbações que exigem corticoide oral vs. melhor prática (OR 0,83) e vs. CI em dose maior (OR 0,54).',
    estudos: [
      { nome: 'SYGMA 2', doi: '10.1056/NEJMoa1715275', n_pacientes: 4215, desfecho_primario: 'Taxa anualizada de exacerbações graves', resultado: 'Budesonida-formoterol conforme necessidade não inferior à budesonida de manutenção + terbutalina: 0,11 vs 0,12 exacerbações/ano (razão de taxas 0,97; limite superior unilateral 1,16); controle de sintomas inferior (ACQ-5 0,11 a favor da manutenção)' },
      { nome: 'SYGMA 1', doi: '10.1056/NEJMoa1715274', n_pacientes: 3836, desfecho_primario: 'Semanas com asma bem controlada', resultado: 'Exacerbações graves 0,07/ano vs 0,20 com terbutalina SOS (razão de taxas 0,36; IC 95% 0,27–0,49); semelhantes à budesonida de manutenção (0,09/ano)', rrr: 64 },
    ],
    beneficio: { beneficio_absoluto: 'Reduz exacerbações graves em 64% vs. terbutalina isolada (SYGMA 1) e é não inferior à budesonida de manutenção com cerca de um quarto da dose de CI (SYGMA 2)', horizonte_tempo: '1 ano', forca_evidencia: 'A' },
  },
  // ── Colchicina — RM-93 ────────────────────────────────────────
  colchicina: {
    diretriz: '2020 American College of Rheumatology Guideline for the Management of Gout',
    sociedade: 'American College of Rheumatology (ACR)',
    ano: 2020,
    classe: 'I',
    nivel: 'A',
    doi: '10.1002/acr.24180',
    resumo: 'Colchicina em esquema de baixa dose é 1ª linha para crise aguda de gota, com eficácia equivalente ao esquema de alta dose historicamente usado, mas com muito menos efeitos adversos gastrointestinais.',
    mecanismo: 'Liga-se à tubulina e inibe sua polimerização em microtúbulos → inibe quimiotaxia, fagocitose e ativação do inflamassoma NLRP3 em neutrófilos, bloqueando a resposta inflamatória aos cristais de urato.',
    por_que_classe: 'Inibidores de microtúbulos são uma via anti-inflamatória independente de AINE/corticoide, úteis quando há contraindicação a essas classes.',
    por_que_molecula: 'Colchicina é a única molécula da classe disponível, com mais de um século de uso clínico — o esquema de baixa dose (AGREE Trial, 2010) substituiu o esquema antigo de alta dose por ter eficácia equivalente com muito menos diarreia.',
    estudos: [
      { nome: 'AGREE Trial', doi: '10.1002/art.27327', n_pacientes: 185, desfecho_primario: 'Resposta ≥50% de redução da dor em 24h', resultado: '37,8% (baixa dose) vs. 32,7% (alta dose) vs. 15,5% (placebo) — eficácia equivalente entre doses; diarreia 23% (baixa dose) vs. 76,9% (alta dose)', nnt: 5, rar: 22.3 },
    ],
    beneficio: { beneficio_absoluto: 'Aumenta em ~22 pontos percentuais a chance de resposta (≥50% redução da dor) vs. placebo, no esquema de baixa dose', nnt: 5, horizonte_tempo: '24h (crise aguda)', forca_evidencia: 'A' },
  },
  // ── Topiramato — RM-94 ────────────────────────────────────────
  // Números confirmados em fonte primária (PubMed) para os DOIS ensaios
  // pivotais independentes. NNT computado, nunca inventado:
  //   MIGR-002 (100 mg): ARR = 49% − 23%   = 26,0 pp → NNT 3,85
  //   MIGR-001 (100 mg): ARR = 54,0% − 22,6% = 31,4 pp → NNT 3,18
  // Adotado NNT 4 (arredondado para cima, convenção conservadora).
  // RM-98: a diretriz de referência passou a ser a AAN/AHS 2026 (Potrebic, Neurology,
  // doi 10.1212/WNL.0000000000214881), que substitui a de 2012: topiramato = Nível B,
  // evidência de confiança moderada na revisão sistemática (Pringsheim 2026).
  topiramato: {
    diretriz: 'Pharmacologic Treatment for Migraine Prevention in Adults Practice Guideline Recommendations',
    sociedade: 'American Academy of Neurology (AAN) / American Headache Society (AHS)',
    ano: 2026,
    classe: 'I',
    nivel: 'B',
    doi: '10.1212/WNL.0000000000214881',
    resumo: 'A diretriz AAN/AHS 2026 recomenda oferecer topiramato na enxaqueca episódica e crônica (Nível B; evidência de confiança moderada na revisão sistemática) a quem prioriza eficácia ou teme danos de longo prazo, e especificamente se o IMC está elevado. É teratogênico (evitar se possível em pessoas com potencial de engravidar; Nível A) e pode reduzir a eficácia de contraceptivo hormonal acima de 200 mg/dia (Nível A). Dose-alvo 100 mg/dia, com titulação lenta.',
    mecanismo: 'Múltiplos mecanismos: bloqueio de canais de sódio voltagem-dependentes, potenciação GABAérgica (GABA-A), antagonismo de receptores glutamatérgicos AMPA/kainato e inibição da anidrase carbônica.',
    por_que_classe: 'Anticonvulsivantes com ação moduladora da excitabilidade neuronal reduzem a frequência de crises de enxaqueca; na revisão sistemática AAN/AHS 2026, topiramato e valproato têm evidência de confiança moderada na enxaqueca episódica.',
    por_que_molecula: 'Topiramato tem dois ECRs pivotais independentes de grande porte (MIGR-001 e MIGR-002), ambos com taxa de resposta ≥50% de aproximadamente o dobro do placebo na dose de 100 mg/dia.',
    estudos: [
      { nome: 'MIGR-002', doi: '10.1001/jama.291.8.965', n_pacientes: 483, desfecho_primario: 'Redução ≥50% na frequência mensal de crises de enxaqueca', resultado: 'Taxa de resposta 49% (100 mg/dia) vs. 23% (placebo); 39% com 50 mg/dia e 47% com 200 mg/dia', nnt: 4, rar: 26 },
      { nome: 'MIGR-001', doi: '10.1001/archneur.61.4.490', n_pacientes: 487, desfecho_primario: 'Redução ≥50% na frequência mensal de crises de enxaqueca', resultado: 'Taxa de resposta 54,0% (100 mg/dia) vs. 22,6% (placebo); 35,9% com 50 mg/dia e 52,3% com 200 mg/dia', nnt: 4, rar: 31.4 },
      { nome: 'Pringsheim 2026 (Neurology) — revisão sistemática AAN/AHS, 217 estudos', doi: '10.1212/WNL.0000000000218112', desfecho_primario: 'Dias de cefaleia/mês, resposta ≥50% e qualidade de vida', resultado: 'Topiramato: evidência de confiança moderada de benefício na enxaqueca episódica e na crônica; melhora de qualidade de vida em instrumentos validados. Comparações entre ativos: evidência de confiança baixa ou muito baixa' },
    ],
    beneficio: { beneficio_absoluto: 'Aproximadamente dobra a chance de resposta (≥50% de redução na frequência mensal de crises): 49–54% vs. 23% com placebo, na dose de 100 mg/dia', nnt: 4, horizonte_tempo: '26 semanas (MIGR-002)', forca_evidencia: 'B' },
  },
  // ── Sumatriptano — RM-97 ──────────────────────────────────────
  // Fontes de alta relevância, conferidas no PubMed/Crossref:
  //   Cochrane CD008615 (Derry 2012): 61 estudos, 37.250 participantes.
  //     NNT vs placebo para "livre de dor em 2 h": 6,1 (50 mg) e 4,7 (100 mg);
  //     alívio da cefaleia em 2 h: 4,0 (50 mg) e 3,5 (100 mg).
  //   Cochrane CD009108 (Derry 2014, overview): 50 mg → 28% vs 11% (placebo),
  //     NNT 6,1 (IC 95% 5,5–6,9; 6.447 participantes) — dá as taxas absolutas.
  //   Ferrari 2001 (Lancet): meta-análise independente de 53 ECRs (24.089
  //     pacientes); 100 mg → 29% livres de dor em 2 h. O resumo não traz a taxa
  //     do placebo, então NENHUM NNT é derivado dela.
  //   Karlsson 2024 (BMJ): rede de 137 ECRs; todas as intervenções ativas
  //     superaram o placebo. Só odds ratio, sem NNT.
  // NNT adotado = ceil(6,1) = 7 (50 mg, dose inicial do protocolo; mesma
  // convenção conservadora de arredondar para cima usada nas demais entradas).
  sumatriptano: {
    diretriz: 'The American Headache Society Consensus Statement: Update on integrating new migraine treatments into clinical practice',
    sociedade: 'American Headache Society (AHS)',
    ano: 2021,
    classe: 'Consenso',
    nivel: 'A',
    doi: '10.1111/head.14153',
    resumo: 'O consenso da AHS (2021) — publicado, nas palavras do próprio documento, "na ausência de uma diretriz formal" — afirma que as bases do tratamento agudo da enxaqueca não mudaram. O nível A refere-se à evidência de revisões Cochrane e meta-análises de ECRs para o triptano, não à classificação do consenso.',
    mecanismo: 'Agonista seletivo dos receptores serotoninérgicos 5-HT1B/1D: vasoconstrição craniana e inibição da liberação de neuropeptídeos pró-inflamatórios trigeminais.',
    por_que_classe: 'Triptanos são agonistas 5-HT1B/1D com fundamento científico bem estabelecido e eficácia comprovada no tratamento agudo da enxaqueca (Ferrari 2001); na rede de 137 ECRs do BMJ 2024, eletriptano, rizatriptano, sumatriptano e zolmitriptano tiveram o melhor perfil global.',
    por_que_molecula: 'O sumatriptano oral tem a maior base de evidência do grupo (61 ECRs, 37.250 participantes, Cochrane) e é o único triptano na Lista de Medicamentos Essenciais da OMS segundo o BMJ 2024; a dose de 100 mg é superior à de 50 mg, às custas de mais eventos adversos.',
    estudos: [
      { nome: 'Cochrane — sumatriptano oral (Derry 2012)', doi: '10.1002/14651858.CD008615.pub2', n_pacientes: 37250, desfecho_primario: 'Livre de dor em 2 h e alívio da cefaleia em 2 h (vs placebo)', resultado: 'NNT para livre de dor em 2 h: 6,1 (50 mg) e 4,7 (100 mg); para alívio da cefaleia em 2 h: 4,0 (50 mg) e 3,5 (100 mg). 100 mg superior a 50 mg; tratar com dor ainda leve melhora o resultado; eventos adversos mais frequentes que com placebo, com relação dose-resposta', nnt: 7 },
      { nome: 'Cochrane — overview de sumatriptano (Derry 2014)', doi: '10.1002/14651858.CD009108.pub2', n_pacientes: 6447, desfecho_primario: 'Livre de dor em 2 h (50 mg oral)', resultado: '28% com sumatriptano 50 mg vs 11% com placebo (NNT 6,1; IC 95% 5,5–6,9); alívio da cefaleia em 2 h com 100 mg: NNT 3,5 (IC 95% 3,2–3,7; 7.811 participantes)', nnt: 7 },
      { nome: 'Ferrari 2001 (Lancet) — meta-análise de 53 ECRs', doi: '10.1016/S0140-6736(01)06711-3', n_pacientes: 24089, desfecho_primario: 'Livre de dor e resposta da cefaleia em 2 h (sumatriptano 100 mg)', resultado: '29% livres de dor em 2 h (IC 95% 27–30) e 59% com resposta da cefaleia (IC 95% 57–60); resposta consistente em 2 de 3 crises: 67%; excesso de eventos adversos de 13% sobre o placebo' },
      { nome: 'Karlsson 2024 (BMJ) — rede de 137 ECRs', doi: '10.1136/bmj-2024-080107', n_pacientes: 89445, desfecho_primario: 'Livre de dor em 2 h e dor livre sustentada de 2 a 24 h', resultado: 'Todas as intervenções ativas superaram o placebo para livre de dor em 2 h (odds ratio de 1,73 a 5,19); sumatriptano entre os 4 triptanos de melhor perfil, mais eficaz que lasmiditana, rimegepante e ubrogepante' },
    ],
    beneficio: { beneficio_absoluto: 'Em crise moderada a grave, 28% ficam livres de dor em 2 h com 50 mg vs 11% com placebo (≈17 pontos percentuais); com 100 mg o NNT é 4,7', nnt: 7, horizonte_tempo: '2 horas (crise aguda)', forca_evidencia: 'A' },
  },
  // ── Propranolol — RM-97 ───────────────────────────────────────
  // Fontes de alta relevância, conferidas no PubMed/Crossref:
  //   AAN/AHS 2026 (Potrebic, Neurology, doi 10.1212/WNL.0000000000214881) —
  //     substitui a de 2012 (Silberstein, Nível A): propranolol = Nível B para
  //     quem prioriza eficácia ou teme danos de longo prazo; Nível C na gestação
  //     se o nifedipino não servir. Revisão sistemática (Pringsheim 2026, doi
  //     10.1212/WNL.0000000000218112): propranolol com confiança MODERADA.
  //     Texto completo bloqueado (403); níveis conferidos em Guideline Central e
  //     NeurologyLive, que concordam entre si.
  //   Jackson 2019 (PLoS One): 108 ECRs; propranolol vs placebo em enxaqueca
  //     episódica: −1,5 crises/mês em 8 semanas (IC 95% −2,3 a −0,65) e redução
  //     ≥50% mais provável (RR 1,4; IC 95% 1,1–1,7), evidência de alta qualidade.
  //     NNT 5,3 (IC 95% 3,4–11,4) na Tabela 3. O texto do mesmo artigo cita NNT
  //     4,5 (IC 2,8–12,9) em 12 semanas — inconsistência interna; adotado o
  //     maior (5,3), que arredondado para cima dá NNT 6 (convenção conservadora).
  //   Diener 2004 (MIGR-003, J Neurol): 575 pacientes; propranolol 160 mg como
  //     controle ativo, eficácia similar à do topiramato 100 mg. O resumo não traz
  //     as taxas de resposta, então nenhum número é extraído dele.
  // A Cochrane do propranolol (Linde, CD003225) foi RETIRADA em 2017 e não é usada.
  propranolol: {
    diretriz: 'Pharmacologic Treatment for Migraine Prevention in Adults Practice Guideline Recommendations',
    sociedade: 'American Academy of Neurology (AAN) / American Headache Society (AHS)',
    ano: 2026,
    classe: 'I',
    nivel: 'B',
    doi: '10.1212/WNL.0000000000214881',
    resumo: 'A diretriz AAN/AHS 2026 recomenda oferecer propranolol na enxaqueca episódica (Nível B; evidência de confiança moderada na revisão sistemática) a quem prioriza eficácia ou teme danos de longo prazo (fármaco de uso prolongado, observando as contraindicações). Na gestação, se o nifedipino não for opção ou for ineficaz, pode-se oferecer propranolol ou metoprolol (Nível C), pesando riscos e benefícios.',
    mecanismo: 'Betabloqueador não seletivo; o mecanismo da ação antienxaqueca não está totalmente esclarecido (possível modulação central noradrenérgica/serotoninérgica e redução da excitabilidade cortical).',
    por_que_classe: 'Betabloqueadores têm benefício documentado na profilaxia da enxaqueca episódica (AAN/AHS 2026: propranolol com confiança moderada, metoprolol com confiança baixa); a rede de meta-análise de 108 ECRs sugere que o benefício pode ser um efeito de classe (atenolol, metoprolol, timolol e propranolol).',
    por_que_molecula: 'Propranolol é o betabloqueador mais estudado, com evidência de alta qualidade vs placebo na enxaqueca episódica e eficácia similar à do topiramato 100 mg na comparação direta (MIGR-003). Custo baixo e disponível no SUS.',
    estudos: [
      { nome: 'Jackson 2019 (PLoS One) — meta-análise de 108 ECRs', doi: '10.1371/journal.pone.0212785', desfecho_primario: 'Frequência mensal de crises e redução ≥50% (propranolol vs placebo, enxaqueca episódica)', resultado: 'Redução de 1,5 crises/mês em 8 semanas (IC 95% −2,3 a −0,65); redução ≥50% mais provável (RR 1,4; IC 95% 1,1–1,7); NNT 5,3 (IC 95% 3,4–11,4); evidência de alta qualidade segundo os autores (a revisão AAN/AHS 2026 classifica a confiança como moderada)', nnt: 6 },
      { nome: 'MIGR-003 (Diener 2004)', doi: '10.1007/s00415-004-0464-6', n_pacientes: 575, desfecho_primario: 'Variação da frequência mensal de crises (topiramato 100 e 200 mg vs placebo, com propranolol 160 mg como controle ativo)', resultado: 'Topiramato 100 mg superior ao placebo; topiramato 100 mg e propranolol 160 mg tiveram eficácia similar (frequência de crises, taxa de resposta ≥50%, dias de enxaqueca e uso de resgate) e tolerabilidade geralmente comparável' },
      { nome: 'Pringsheim 2026 (Neurology) — revisão sistemática AAN/AHS, 217 estudos', doi: '10.1212/WNL.0000000000218112', desfecho_primario: 'Dias de cefaleia/mês, resposta ≥50% e qualidade de vida', resultado: 'Propranolol: evidência de confiança moderada de benefício na enxaqueca episódica; metoprolol, bisoprolol e outros orais com confiança baixa. Comparações entre ativos: evidência de confiança baixa ou muito baixa' },
    ],
    beneficio: { beneficio_absoluto: 'Aumenta a chance de redução ≥50% na frequência de crises (RR 1,4 vs placebo) e reduz cerca de 1,5 crises/mês em 8 semanas; NNT ≈ 5 (IC 95% 3,4–11,4)', nnt: 6, horizonte_tempo: '8–12 semanas', forca_evidencia: 'B' },
  },
};

// RM-88: chaves de combinação em EVIDENCIA_DB usam "/" (ex.:
// "sacubitril/valsartana", "budesonida/formoterol"), mas o motor real de
// terapêutica (`clinical-therapeutics.ts`) grava `molecula` com "+" (ex.:
// "Sacubitril + Valsartana", "Budesonida + Formoterol") — a normalização
// anterior de `gerarWHY` só removia espaços, nunca casando "+" com "/".
// Resultado: as entradas curadas dessas 2 combinações eram inatingíveis
// para qualquer `TherapeuticSuggestion` real, caindo sempre no fallback
// genérico. Exposto ao escrever os testes dedicados desta RM. Corrigido
// normalizando os dois lados para o mesmo formato (só letras/dígitos),
// em vez de comparar strings com pontuação diferente.
function normalizeMolecula(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const EVIDENCIA_DB_NORMALIZADO: Record<string, DadosEvidencia> = Object.fromEntries(
  Object.entries(EVIDENCIA_DB).map(([chave, dados]) => [normalizeMolecula(chave), dados]),
);

// ── Alternativas clínicas por CID ─────────────────────────────

interface AlternativasDB {
  condicao: string;
  alternativas: AlternativaClinica[];
  nota: string;
}

const ALTERNATIVAS_DB: Record<string, AlternativasDB> = {
  I10: {
    condicao: 'Hipertensão Arterial Sistêmica',
    nota: 'A escolha da classe deve considerar comorbidades: DM (IECA/BRA), IC (IECA+betabloqueador+iSGLT2), DRC (IECA/BRA). Meta PA < 130/80 mmHg para maioria dos pacientes.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Enalapril 10–20mg', classe: 'IECA', indicacao: 'HAS com DM, IC, nefropatia, pós-IAM', nnt: 14, forca_evidencia: 'A', diretriz: 'SBC 2024', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'Nefroproteção, cardioproteção, custo mínimo', desvantagem_principal: 'Tosse (10–15%)', contraindicacoes_principais: ['Angioedema prévio', 'Gravidez', 'Hiperpotassemia'], quando_preferir: 'DM2, IC-FEr, nefropatia, pós-IAM' },
      { linha: '1a_linha', molecula: 'Losartana 50–100mg', classe: 'BRA', indicacao: 'HAS com intolerância a IECA, DM, nefropatia', nnt: 16, forca_evidencia: 'A', diretriz: 'SBC 2024', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Sem tosse, nefroproteção equivalente ao IECA', desvantagem_principal: 'Menos estudos que IECA em IC', contraindicacoes_principais: ['Gravidez', 'Hiperpotassemia', 'Estenose bilateral de artéria renal'], quando_preferir: 'Tosse por IECA, DM2 com nefropatia' },
      { linha: '1a_linha', molecula: 'Anlodipino 5–10mg', classe: 'BCC', indicacao: 'HAS, angina, idosos, negros', nnt: 20, forca_evidencia: 'A', diretriz: 'SBC 2024 / JNC8', disponivel_sus: true, custo_estimado_mes: 18, vantagem_principal: 'Boa tolerabilidade, sem contraindicação renal, efeito em negros', desvantagem_principal: 'Edema maleolar (10%), taquicardia reflexa', contraindicacoes_principais: ['Hipotensão grave'], quando_preferir: 'HAS sem IC, angina, idosos, negros, monoterapia inicial' },
      { linha: '1a_linha', molecula: 'Hidroclorotiazida 12,5–25mg', classe: 'Tiazídico', indicacao: 'HAS, em combinação', nnt: 25, forca_evidencia: 'A', diretriz: 'SBC 2024', disponivel_sus: true, custo_estimado_mes: 5, vantagem_principal: 'Baixo custo, reduz PA isolado, benefício CV demonstrado (ALLHAT)', desvantagem_principal: 'Hipocalemia, hiperuricemia, piora DM', contraindicacoes_principais: ['Gota ativa', 'Hipocalemia', 'DRC G4-G5'], quando_preferir: 'Combinação com IECA/BRA, idosos, HAS sistólica isolada' },
      { linha: '2a_linha', molecula: 'Carvedilol 12,5–50mg', classe: 'Betabloqueador', indicacao: 'HAS com IC ou pós-IAM ou FA', nnt: 18, forca_evidencia: 'A', diretriz: 'ESC 2024', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'Indicação mandatória em IC-FEr, pós-IAM, FA com alta resposta ventricular', desvantagem_principal: 'Broncoespasmo, bradicardia, mascaramento hipoglicemia', contraindicacoes_principais: ['Asma', 'BAV 2-3º', 'Bradicardia'], quando_preferir: 'IC-FEr + HAS, pós-IAM, FA crônica' },
      { linha: '2a_linha', molecula: 'Espironolactona 25–50mg', classe: 'Antagonista aldosterona', indicacao: 'HAS resistente, IC-FEr, hiperaldosteronismo', nnt: 12, forca_evidencia: 'A', diretriz: 'ESC 2024', disponivel_sus: true, custo_estimado_mes: 30, vantagem_principal: 'Eficaz em HAS resistente, benefício em IC classe I', desvantagem_principal: 'Hiperpotassemia, ginecomastia (masculino)', contraindicacoes_principais: ['TFG < 30', 'Hiperpotassemia K+ > 5,0'], quando_preferir: 'HAS resistente, IC-FEr já em IECA+BB, aldosteronismo' },
      { linha: '3a_linha', molecula: 'Clonidina 0,1–0,3mg', classe: 'Simpaticolítico central', indicacao: 'HAS refratária, crise hipertensiva', forca_evidencia: 'C', diretriz: 'SBC 2024', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Efeito rápido em crise hipertensiva', desvantagem_principal: 'Efeito rebote ao suspender, sedação, boca seca', contraindicacoes_principais: ['Síndrome do nó sinusal', 'Depressão grave'], quando_preferir: 'HAS refratária após 3 classes, crise hipertensiva' },
    ],
  },
  E11: {
    condicao: 'Diabetes Mellitus Tipo 2',
    nota: 'Escolha do antidiabético deve considerar: DCV aterosclerótica (iSGLT2/GLP-1Ra), IC (iSGLT2), DRC (iSGLT2/GLP-1Ra). Metformina permanece base exceto contraindicação.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Metformina 500–2000mg', classe: 'Biguanida', indicacao: 'DM2 sem contraindicação', nnt: 14, forca_evidencia: 'A', diretriz: 'SBD 2026', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: 'Custo mínimo, neutro no peso, 60 anos de evidência', desvantagem_principal: 'Intolerância GI, contraindicada TFG < 30', contraindicacoes_principais: ['TFG < 30', 'Exame com contraste iodado (suspender e reavaliar a TFGe 48 h depois)', 'Hepatopatia grave', 'Acidose'], quando_preferir: 'DM2 desde o diagnóstico, com TFGe ≥ 30; associar iSGLT2 se DCV, IC ou DRC' },
      { linha: '1a_linha', molecula: 'Empagliflozina 10–25mg', classe: 'iSGLT2', indicacao: 'DM2 + DCV aterosclerótica, IC ou DRC', nnt: 39, forca_evidencia: 'A', diretriz: 'SBD 2026', disponivel_sus: false, custo_estimado_mes: 280, vantagem_principal: '38% redução morte CV (EMPA-REG), cardioproteção + nefroproteção', desvantagem_principal: 'Custo elevado, ITU/candidíase, cetoacidose (raro)', contraindicacoes_principais: ['TFG < 20 (para iniciar)', 'DM1', 'Jejum prolongado', 'Cetoacidose'], quando_preferir: 'DM2 + DCV estabelecida, IC-FEr, DRC G2-G4' },
      { linha: '1a_linha', molecula: 'Semaglutida 0,5–2mg sc', classe: 'GLP-1Ra', indicacao: 'DM2 + DCV aterosclerótica ou obesidade', nnt: 45, forca_evidencia: 'A', diretriz: 'SBD 2026', disponivel_sus: false, custo_estimado_mes: 800, vantagem_principal: '26% redução eventos CV (SUSTAIN-6), perda de peso 6–15%', desvantagem_principal: 'Custo muito elevado, náusea/vômito inicial, injetável', contraindicacoes_principais: ['CMT familiar/MEN2', 'Pancreatite ativa', 'TFG < 15'], quando_preferir: 'DM2 + DCV + obesidade ou quando perda de peso é prioridade' },
      { linha: '2a_linha', molecula: 'Glibenclamida 5–20mg', classe: 'Sulfonilureia', indicacao: 'DM2 sem DCV/IC/DRC, sem seguro de saúde', nnt: 15, forca_evidencia: 'B', diretriz: 'SBD 2024', disponivel_sus: true, custo_estimado_mes: 8, vantagem_principal: 'Baixo custo, boa redução HbA1c (1–2%)', desvantagem_principal: 'Hipoglicemia (maior risco da classe), ganho de peso 2–4 kg', contraindicacoes_principais: ['TFGe < 60 (SBD 2026, classe III)', 'Insuficiência hepática grave', 'Idosos fragilizados'], quando_preferir: 'DM2 sem comorbidade cardiorrenal, quando custo é limitante' },
      { linha: '2a_linha', molecula: 'Sitagliptina 100mg', classe: 'DPP-4i', indicacao: 'DM2 especialmente idosos ou com risco hipoglicemia', forca_evidencia: 'B', diretriz: 'ADA 2025', disponivel_sus: false, custo_estimado_mes: 140, vantagem_principal: 'Sem hipoglicemia, neutro no peso, bem tolerado em idosos', desvantagem_principal: 'Modesta redução HbA1c (0,5–1%), sem benefício CV duro', contraindicacoes_principais: ['TFG < 15 sem ajuste'], quando_preferir: 'Idosos, pacientes com risco hipoglicemia, combinação com iSGLT2' },
      { linha: '3a_linha', molecula: 'Insulina NPH + Regular', classe: 'Insulina', indicacao: 'DM2 descompensado (HbA1c > 10%), falha de 2+ antidiabéticos', forca_evidencia: 'A', diretriz: 'SBD 2024 / ADA 2025', disponivel_sus: true, custo_estimado_mes: 30, vantagem_principal: 'Único fármaco sem teto de eficácia. Disponível no SUS', desvantagem_principal: 'Hipoglicemia, ganho de peso, múltiplas aplicações', contraindicacoes_principais: ['Contraindicação relativa: hipoglicemia não percebida'], quando_preferir: 'HbA1c > 10%, DM2 descompensado, falha de múltiplos antidiabéticos' },
    ],
  },
  I50: {
    condicao: 'Insuficiência Cardíaca',
    nota: 'Pilares da IC-FEr (FEVE ≤ 40%): IECA/ARNI + Betabloqueador + ARM + iSGLT2. Dose máxima tolerada. Meta: reduzir hospitalização e morte CV.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Sacubitril/Valsartana 24/26–97/103mg', classe: 'ARNI', indicacao: 'IC-FEr NYHA II-IV, substitui IECA', nnt: 21, forca_evidencia: 'B', diretriz: 'ESC 2023 / SBC 2024', disponivel_sus: false, custo_estimado_mes: 420, vantagem_principal: '20% redução morte CV + hospitalização vs. enalapril (PARADIGM-HF)', desvantagem_principal: 'Custo, contraindicado com IECA (washout 36h), angioedema', contraindicacoes_principais: ['Uso concomitante de IECA (washout 36h)', 'Angioedema prévio', 'TFG < 30', 'Gravidez'], quando_preferir: 'IC-FEr NYHA II-IV estável, PA tolerável, sem angioedema, pode pagar' },
      { linha: '1a_linha', molecula: 'Carvedilol 3,125–50mg', classe: 'Betabloqueador', indicacao: 'IC-FEr, pós-IAM, HAS com IC', nnt: 18, forca_evidencia: 'A', diretriz: 'ESC 2023', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'Redução mortalidade 34% (COPERNICUS). Sem custo. Alpha-1 bloqueio adicional', desvantagem_principal: 'Bradicardia, hipotensão, broncoespasmo, iniciar dose mínima', contraindicacoes_principais: ['Asma', 'BAV 2-3º', 'Bradicardia < 60', 'Descompensação hemodinâmica'], quando_preferir: 'Todo IC-FEr estável. Mandatório salvo contraindicação' },
      { linha: '1a_linha', molecula: 'Espironolactona 25–50mg', classe: 'ARM', indicacao: 'IC-FEr NYHA II-IV + TFG ≥ 30 + K+ ≤ 5,0', nnt: 9, forca_evidencia: 'A', diretriz: 'ESC 2023', disponivel_sus: true, custo_estimado_mes: 30, vantagem_principal: '30% redução morte CV (RALES). Baixo custo', desvantagem_principal: 'Hiperpotassemia, ginecomastia (masculino), monitoramento K+/Cr', contraindicacoes_principais: ['TFG < 30', 'K+ > 5,0', 'Uso de AINE'], quando_preferir: 'IC-FEr em IECA+BB + sintomático ou pós-IAM com disfunção' },
      { linha: '1a_linha', molecula: 'Dapagliflozina 10mg', classe: 'iSGLT2', indicacao: 'IC-FEr independente de DM2', nnt: 21, forca_evidencia: 'A', diretriz: 'ESC 2023 / ADA 2025', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: '26% redução morte CV + hospitalização (DAPA-HF). IC-FEr e IC-FEp', desvantagem_principal: 'Custo, ITU/candidíase, cetoacidose (raro)', contraindicacoes_principais: ['TFG < 20', 'DM1'], quando_preferir: 'IC-FEr: 4º pilar da terapia padrão. IC-FEp com congestão' },
      { linha: '2a_linha', molecula: 'Furosemida 20–240mg', classe: 'Diurético de alça', indicacao: 'IC com congestão/sobrecarga de volume', forca_evidencia: 'B', diretriz: 'ESC 2023', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: 'Alívio rápido da congestão — sintomático', desvantagem_principal: 'Hipocalemia, hipovolemia, ativação neuro-humoral crônica', contraindicacoes_principais: ['Hipovolemia', 'Hipocalemia grave', 'Anúria'], quando_preferir: 'IC com sinais de congestão: edema, ortopneia, B3, estase jugular' },
      { linha: '2a_linha', molecula: 'Ivabradina 5–7,5mg', classe: 'Inibidor If', indicacao: 'IC-FEr + FC ≥ 70 em ritmo sinusal apesar de betabloqueador máximo', nnt: 28, forca_evidencia: 'B', diretriz: 'ESC 2023', disponivel_sus: false, custo_estimado_mes: 200, vantagem_principal: '18% redução hospitalização IC (SHIFT). Sem efeito inotrópico negativo', desvantagem_principal: 'Fosfenos, bradicardia, sem benefício em FA', contraindicacoes_principais: ['Fibrilação atrial', 'BAV 2-3º', 'FC < 60', 'Hipotensão'], quando_preferir: 'IC-FEr em ritmo sinusal com FC ≥ 70 em dose máxima tolerada de betabloqueador' },
    ],
  },
  J45: {
    condicao: 'Asma',
    nota: 'PCDT da Asma 2026 e GINA 2026: corticoide inalatório em todas as etapas. Nunca SABA isolado (mais exacerbação grave e morte). Adultos e adolescentes: CI+formoterol só quando necessário nas etapas 1–2 e como manutenção e alívio (MART) nas etapas 3–5.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Budesonida/Formoterol 160/4,5mcg', classe: 'CI+LABA (alívio e MART)', indicacao: 'Asma: só alívio nas etapas 1–2; manutenção e alívio (MART) nas etapas 3–5', nnt: 8, forca_evidencia: 'A', diretriz: 'PCDT Asma 2026 / GINA 2026', disponivel_sus: true, custo_estimado_mes: 80, vantagem_principal: 'Esquema MART: manutenção + alívio no mesmo dispositivo. 45-64% redução exacerbações', desvantagem_principal: 'Requer educação para uso correto do dispositivo', contraindicacoes_principais: ['< 6 anos', 'Intolerância ao formoterol'], quando_preferir: 'Adultos e adolescentes com asma, em todas as etapas' },
      { linha: '2a_linha', molecula: 'Budesonida 200–400mcg', classe: 'CI diário + SABA se necessário', indicacao: 'Etapa 2, regime alternativo: quando CI+formoterol não for viável', forca_evidencia: 'A', diretriz: 'PCDT Asma 2026', disponivel_sus: true, custo_estimado_mes: 60, vantagem_principal: 'Controle da inflamação eosinofílica. Base de todo tratamento', desvantagem_principal: 'Candidíase oral (usar espaçador, bochechar)', contraindicacoes_principais: ['Nenhuma absoluta em dose inalatória'], quando_preferir: 'Etapa 2 com boa adesão ao corticoide diário' },
      { linha: '2a_linha', molecula: 'Salmeterol/Fluticasona 25/125mcg', classe: 'CI+LABA fixo', indicacao: 'Asma moderada-grave não controlada', forca_evidencia: 'A', diretriz: 'GINA 2025', disponivel_sus: false, custo_estimado_mes: 120, vantagem_principal: 'Controle superior ao CI isolado, 1-2x/dia', desvantagem_principal: 'Não pode ser usado como MART (salmeterol de início lento)', contraindicacoes_principais: ['< 4 anos', 'Asma controlada com CI isolado'], quando_preferir: 'Asma moderada-grave controlada com Step 3-4 sem preferência MART' },
      { linha: '3a_linha', molecula: 'Montelucaste 10mg', classe: 'Antileucotrieno', indicacao: 'Asma leve + rinite alérgica; adjuvante', forca_evidencia: 'B', diretriz: 'GINA 2025', disponivel_sus: false, custo_estimado_mes: 50, vantagem_principal: 'Oral, útil em rinite associada, pode reduzir dose de CI', desvantagem_principal: 'Risco neuropsiquiátrico (monitorar pesadelos, comportamento), não é primeira linha', contraindicacoes_principais: ['Hipersensibilidade', 'Monitorar distúrbios neuropsiquiátricos (FDA warning)'], quando_preferir: 'Asma + rinite alérgica. Paciente que recusa inalatório' },
      { linha: '3a_linha', molecula: 'Omalizumabe 150–375mg sc', classe: 'Anti-IgE', indicacao: 'Asma grave persistente alérgica IgE-mediada', forca_evidencia: 'A', diretriz: 'PCDT Asma 2026', disponivel_sus: true, custo_estimado_mes: 3500, vantagem_principal: 'Reduz exacerbações 50% em asma alérgica grave. Uso em centros especializados', desvantagem_principal: 'Custo muito elevado, injetável a cada 2-4 semanas', contraindicacoes_principais: ['Asma não alérgica', 'IgE total < 30 ou > 1500 UI/mL', 'Parasitoses ativas'], quando_preferir: 'Asma grave persistente alérgica não controlada com Step 4-5 + IgE total 30-1500 + teste cutâneo positivo' },
    ],
  },
  'E78.5': {
    condicao: 'Dislipidemia / Hipercolesterolemia',
    nota: 'Meta LDL-c (SBC 2025): < 40 mg/dL em risco extremo, < 50 mg/dL em muito alto risco CV, < 70 mg/dL em alto risco, < 100 mg/dL em risco intermediário. "Lower is better" — cada 1 mmol/L de redução de LDL reduz MACE em 22% (CTT). Estatina de alta intensidade é base de toda terapia.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Atorvastatina 40–80mg', classe: 'Estatina alta intensidade', indicacao: 'Alto/muito alto risco CV, pós-SCA, dislipidemia com DCV', nnt: 20, forca_evidencia: 'A', diretriz: 'SBC 2025 / ESC/EAS 2019', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'Redução LDL-c 40–55%. Melhor custo-benefício. NNT 19–25 em prevenção secundária (HPS)', desvantagem_principal: 'Mialgia 5–10%. Diabetes novo-início (alta dose)', contraindicacoes_principais: ['Hepatopatia ativa', 'Gravidez', 'Rabdomiólise prévia'], quando_preferir: 'Prevenção CV secundária, pós-SCA, muito alto risco CV (meta LDL < 50; risco extremo < 40)' },
      { linha: '1a_linha', molecula: 'Rosuvastatina 20–40mg', classe: 'Estatina alta intensidade', indicacao: 'Alto risco CV, LDL muito elevado, prevenção primária com PCR-us alta (JUPITER)', nnt: 25, forca_evidencia: 'A', diretriz: 'ESC/EAS 2019', disponivel_sus: false, custo_estimado_mes: 60, vantagem_principal: 'Maior potência por mg (7× sinvastatina). Menor metabolismo CYP3A4 (menos interações)', desvantagem_principal: 'Menor genérico acessível que atorvastatina', contraindicacoes_principais: ['Hepatopatia ativa', 'Miopatia', 'Gravidez'], quando_preferir: 'Prevenção primária + PCR-us ≥ 2 mg/L, LDL > 190 mg/dL, hipersensibilidade a atorvastatina' },
      { linha: '2a_linha', molecula: 'Ezetimiba 10mg', classe: 'Inibidor absorção de colesterol', indicacao: 'LDL-c não controlado em estatina máxima tolerada', nnt: 50, forca_evidencia: 'A', diretriz: 'SBC 2025 / ESC/EAS 2019', disponivel_sus: false, custo_estimado_mes: 80, vantagem_principal: 'Redução adicional LDL-c 15–20%. Excelente tolerabilidade (IMPROVE-IT — 18.144 pacientes)', desvantagem_principal: 'Benefício absoluto modesto isolado. Custo moderado.', contraindicacoes_principais: ['Gravidez', 'Hepatopatia ativa'], quando_preferir: 'Adição à estatina quando LDL-c > meta. Intolerância à estatina de alta dose' },
      { linha: '3a_linha', molecula: 'Evolocumabe 140mg sc / Alirocumabe 75–150mg sc', classe: 'Inibidor PCSK9', indicacao: 'LDL-c acima da meta apesar de estatina + ezetimiba. Hipercolesterolemia familiar.', nnt: 67, forca_evidencia: 'A', diretriz: 'ESC/EAS 2019', disponivel_sus: false, custo_estimado_mes: 3800, vantagem_principal: 'Redução LDL-c 50–60% adicional. FOURIER/ODYSSEY: 15% RRR MACE. Seguro e bem tolerado', desvantagem_principal: 'Custo muito elevado (~R$3.500–5.000/mês). Injetável a cada 2–4 semanas', contraindicacoes_principais: ['Hipersensibilidade ao anticorpo', 'Gravidez (segurança não estabelecida)'], quando_preferir: 'Hipercolesterolemia familiar, muito alto risco com LDL acima da meta apesar de estatina + ezetimiba' },
    ],
  },
  I48: {
    condicao: 'Fibrilação Atrial Não Valvular',
    nota: 'Anticoagulação indicada com CHA₂DS₂-VA ≥ 2; com 1 ponto, considerar caso a caso (SBC 2025). NOACs preferíveis à varfarina em FA não-valvular. Avaliar risco de sangramento (HAS-BLED). Controle de FC alvo < 110 bpm (leniente) ou < 80 bpm (estrito, se sintomático).',
    alternativas: [
      { linha: '1a_linha', molecula: 'Apixabana 5mg 2×/dia', classe: 'NOAC — inibidor Xa', indicacao: 'FA não-valvular + CHA₂DS₂-VA ≥ 2', nnt: 171, forca_evidencia: 'A', diretriz: 'SBC 2025', disponivel_sus: false, custo_estimado_mes: 200, vantagem_principal: 'Único NOAC com redução simultânea de AVC + sangramento maior + mortalidade (ARISTOTLE). Menor hemorragia intracraniana', desvantagem_principal: '2 comprimidos 2×/dia. Custo. Contraindicado TFG < 15', contraindicacoes_principais: ['Valvopatia mitral moderada-grave', 'Prótese mecânica', 'TFG < 15'], quando_preferir: 'FA não-valvular + CHA₂DS₂-VA ≥ 2. Idosos. DRC moderada.' },
      { linha: '1a_linha', molecula: 'Rivaroxabana 20mg/dia', classe: 'NOAC — inibidor Xa', indicacao: 'FA não-valvular + CHA₂DS₂-VA ≥ 2', forca_evidencia: 'A', diretriz: 'SBC 2025', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: 'Dose única diária — melhor aderência. Estudado em pacientes de muito alto risco (ROCKET AF CHADS₂ médio 3,5)', desvantagem_principal: 'Sangramento GI aumentado vs. varfarina. Tomado com jantar (absorção)', contraindicacoes_principais: ['Valvopatia mitral', 'Prótese mecânica', 'TFG < 15'], quando_preferir: 'Paciente com risco de baixa aderência a 2×/dia. Alto risco trombótico.' },
      { linha: '1a_linha', molecula: 'Dabigatrana 150mg 2×/dia', classe: 'NOAC — inibidor trombina', indicacao: 'FA não-valvular, especialmente < 75 anos', nnt: 156, forca_evidencia: 'A', diretriz: 'SBC 2025', disponivel_sus: false, custo_estimado_mes: 185, vantagem_principal: 'Maior redução de AVC isquêmico que varfarina (150 mg). Antídoto disponível (idarucizumabe)', desvantagem_principal: 'Dispepsia 11%. Contraindicado TFG < 30. Sangramento GI aumentado', contraindicacoes_principais: ['TFG < 30', 'Prótese mecânica', 'Valvopatia mitral'], quando_preferir: 'FA + CHA₂DS₂-VA ≥ 2 + < 75 anos sem DRC moderada-grave' },
      { linha: '2a_linha', molecula: 'Varfarina 2,5–10mg (INR 2,0–3,0)', classe: 'Antagonista vitamina K', indicacao: 'FA valvular (estenose mitral) ou prótese mecânica — NOACs contraindicados', forca_evidencia: 'A', diretriz: 'SBC 2025', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'Única opção em valvopatia mitral + prótese mecânica. Baixo custo', desvantagem_principal: 'Monitoramento INR obrigatório. Múltiplas interações. Janela terapêutica estreita.', contraindicacoes_principais: ['Gravidez (1º e 3º trimestres)', 'HAS não controlada', 'Sangramento ativo'], quando_preferir: 'Valvopatia mitral, prótese mecânica, TFG < 15 (onde NOACs contraindicados)' },
      { linha: '2a_linha', molecula: 'Metoprolol succinato 25–200mg / Carvedilol 12,5–50mg', classe: 'Betabloqueador — controle de FC', indicacao: 'FA + controle de FC. Especialmente FA + IC-FEr', forca_evidencia: 'A', diretriz: 'SBC 2025', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'Controle FC eficaz + benefício em IC-FEr. Custo mínimo', desvantagem_principal: 'Bradicardia, BAV, broncoespasmo', contraindicacoes_principais: ['Asma grave', 'BAV 2–3º', 'Bradicardia sintomática'], quando_preferir: 'FA + IC-FEr (carvedilol). FA + HAS + sem IC (metoprolol). Alvo FC < 110 bpm' },
    ],
  },
  I21: {
    condicao: 'Síndrome Coronariana Aguda / IAM',
    nota: 'Iniciar DAPT imediatamente (AAS 300 mg + P2Y12i). Ticagrelor 90 mg 2×/dia preferível ao clopidogrel em IAM-CSST e IAMSSST de alto risco. Estatina de alta intensidade nas primeiras 24–96h. IECA + betabloqueador se FEVE ≤ 40%. Manter DAPT por 12 meses.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Ticagrelor 90mg 2×/dia + AAS 100mg', classe: 'DAPT — P2Y12i de ação direta', indicacao: 'SCA (IAM-CSST, IAMSSST de alto risco)', nnt: 52, forca_evidencia: 'A', diretriz: 'ESC 2023 / SBC 2024', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: 'Superior ao clopidogrel: RRR 16% MACE + redução mortalidade 22% (PLATO). Não pró-droga (inibição mais rápida)', desvantagem_principal: 'Dispneia transitória 13%. Custo. 2×/dia', contraindicacoes_principais: ['AVC hemorrágico prévio', 'Sangramento ativo', 'Usar AAS ≤ 100 mg (AAS alta dose reduz benefício do ticagrelor)'], quando_preferir: 'IAM-CSST / IAMSSST de alto risco. Padrão recomendado pelas diretrizes.' },
      { linha: '1a_linha', molecula: 'Clopidogrel 75mg + AAS 100mg', classe: 'DAPT — P2Y12i pró-droga', indicacao: 'SCA quando ticagrelor/prasugrel contraindicados ou indisponíveis', nnt: 48, forca_evidencia: 'A', diretriz: 'ESC 2023', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Custo mínimo. SUS. Ampla experiência clínica. Estabeleceu DAPT (CURE)', desvantagem_principal: 'Inferior a ticagrelor/prasugrel. Variabilidade genética (CYP2C19). Resposta em 6–8h', contraindicacoes_principais: ['Sangramento ativo'], quando_preferir: 'Quando ticagrelor contraindicado ou indisponível. Alto risco de sangramento. Pós-AVC recente.' },
      { linha: '1a_linha', molecula: 'Atorvastatina 80mg', classe: 'Estatina alta intensidade', indicacao: 'Todo paciente com SCA — iniciar nas primeiras 24–96h', nnt: 26, forca_evidencia: 'A', diretriz: 'ESC 2023 / SBC 2024', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'PROVE IT: RRR 16% vs. pravastatina 40 mg. Efeitos pleiotrópicos (estabilização de placa). Meta LDL < 50 mg/dL; risco extremo < 40 mg/dL (SBC 2025)', desvantagem_principal: 'Mialgia (raro em doses altas). Elevação TGO/TGP em 3% em doses altas', contraindicacoes_principais: ['Hepatopatia ativa', 'Gravidez'], quando_preferir: 'Todo paciente com SCA — iniciar imediatamente, independente do LDL basal' },
      { linha: '2a_linha', molecula: 'Bisoprolol 2,5–10mg / Carvedilol 12,5–50mg', classe: 'Betabloqueador', indicacao: 'Pós-IAM com FEVE ≤ 40% ou IC', nnt: 18, forca_evidencia: 'A', diretriz: 'ESC 2023', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'Redução mortalidade 34% em IC-FEr pós-IAM (COPERNICUS). Antiisquêmico, antiarrítmico', desvantagem_principal: 'Bradicardia, BAV, broncoespasmo. Iniciar com dose mínima.', contraindicacoes_principais: ['Asma grave', 'BAV 2–3º', 'Choque cardiogênico ativo'], quando_preferir: 'FEVE ≤ 40% pós-IAM, IC, FA associada, hipertensão' },
    ],
  },
  J44: {
    condicao: 'Doença Pulmonar Obstrutiva Crônica (DPOC)',
    nota: 'LAMA+LABA é a 1ª linha nos grupos B e E. Grupo E com eosinófilos ≥ 300 cél/µL: considerar LAMA+LABA+ICS. LABA+ICS não é recomendado de forma geral na DPOC sem asma; com asma associada, o ICS é obrigatório. Cessar tabagismo: maior impacto modificável na progressão.',
    alternativas: [
      // RM-110: custo 0 = fornecido pelo SUS (PCDT da DPOC 2025); o preço de farmácia não foi pesquisado.
      { linha: '1a_linha', molecula: 'Umeclidínio/Vilanterol 62,5/25mcg 1×/dia', classe: 'LAMA+LABA', indicacao: 'DPOC grupos B e E: tratamento inicial', forca_evidencia: 'A', diretriz: 'PCDT DPOC 2025 / GOLD 2027', disponivel_sus: true, custo_estimado_mes: 0, vantagem_principal: 'Dupla broncodilatação preferida ao broncodilatador isolado. 1 inalação por dia. Incorporado ao SUS', desvantagem_principal: 'Efeitos anticolinérgicos: cautela em glaucoma de ângulo fechado e retenção urinária', contraindicacoes_principais: ['Alergia grave à proteína do leite', 'Hipersensibilidade'], quando_preferir: 'Início do tratamento nos grupos B e E, sem asma associada' },
      { linha: '2a_linha', molecula: 'Tiotrópio 18mcg/dia (Spiriva)', classe: 'LAMA', indicacao: 'Grupo A, ou quando LAMA+LABA não estiver disponível ou não for tolerada', nnt: 8, forca_evidencia: 'A', diretriz: 'PCDT DPOC 2025 / GOLD 2027', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: 'Redução exacerbações 14%, hospitalização 14% (UPLIFT). Dose única diária. Referência na classe', desvantagem_principal: 'Boca seca 14%. Custo (sem genérico acessível no Brasil)', contraindicacoes_principais: ['Glaucoma ângulo fechado', 'HPB com retenção urinária', 'Hipersensibilidade a atropina'], quando_preferir: 'Grupo A, ou grupos B e E sem acesso ou tolerância a LAMA+LABA' },
      { linha: '3a_linha', molecula: 'Formoterol/Budesonida 6/200mcg 2×/dia', classe: 'LABA+ICS', indicacao: 'DPOC com asma associada. Na DPOC sem asma não é recomendado de forma geral', forca_evidencia: 'A', diretriz: 'PCDT DPOC 2025 / GOLD 2027', disponivel_sus: true, custo_estimado_mes: 90, vantagem_principal: 'Redução exacerbações 25–30% vs. LABA isolado em eosinofílicos. Budesonida: menor risco de pneumonia que fluticasona', desvantagem_principal: 'Pneumonia aumentada vs. LAMA+LABA. Não indicado sem eosinofilia', contraindicacoes_principais: ['DPOC sem eosinofilia < 100/µL', 'TBC ativa'], quando_preferir: 'DPOC com asma associada; sem asma e com indicação de ICS, preferir a terapia tripla' },
      { linha: '2a_linha', molecula: 'Fluticasona/Umeclidínio/Vilanterol 92/55/22mcg', classe: 'LAMA+LABA+ICS (tripla fixo)', indicacao: 'Exacerbação em uso de LAMA+LABA com eosinófilos ≥ 100 cél/µL; considerar já no início do grupo E com ≥ 300', nnt: 7, forca_evidencia: 'A', diretriz: 'PCDT DPOC 2025 / GOLD 2027', disponivel_sus: true, custo_estimado_mes: 350, vantagem_principal: 'IMPACT: maior redução de exacerbações entre todas as estratégias. Redução mortalidade 28% vs. LABA+ICS (exploratório)', desvantagem_principal: 'Custo elevado. Pneumonia 8% vs. 5% (sem ICS)', contraindicacoes_principais: ['DPOC sem eosinofilia (risco de pneumonia sem benefício)', 'TBC ativa'], quando_preferir: 'Grupo E com eosinófilos ≥ 300, ou exacerbação em uso de LAMA+LABA com eosinófilos ≥ 100' },
      { linha: '3a_linha', molecula: 'Roflumilaste 500mcg/dia', classe: 'Inibidor PDE4', indicacao: 'DPOC grave (VEF1 < 50%) + bronquite crônica + exacerbação grave prévia', forca_evidencia: 'B', diretriz: 'GOLD 2027', disponivel_sus: false, custo_estimado_mes: 220, vantagem_principal: 'Redução adicional de exacerbações 17% em fenótipo bronquite crônica grave (REACT)', desvantagem_principal: 'Náusea, diarreia, perda de peso, insônia. Oral (não inalado). Sem efeito broncodilatador', contraindicacoes_principais: ['Depressão grave', 'Hepatopatia moderada-grave', 'Peso < 60 kg (risco de perda ponderal)'], quando_preferir: 'DPOC grave + bronquite crônica + exacerbações frequentes apesar de tripla inalatória' },
    ],
  },
  N18: {
    condicao: 'Doença Renal Crônica',
    nota: 'Controle de PA < 130/80 mmHg. IECA/BRA em proteinúria (suspender se K+ > 5,5 ou creatinina ↑ > 30%). iSGLT2 indicado em DM2+DRC TFG ≥ 20 (DAPA-CKD/CREDENCE). Finerenona em DM2+DRC com K+ < 5,0. Evitar AINEs, contraste iodado sem hidratação.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Enalapril 10–20mg / Losartana 50–100mg', classe: 'IECA / BRA', indicacao: 'DRC + proteinúria (UACR > 30 mg/g). Redução da progressão renal', nnt: 24, forca_evidencia: 'A', diretriz: 'KDIGO 2024', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'Nefroproteção (RENAAL: redução 16% desfecho renal). Controle de PA + redução de proteinúria. Custo mínimo', desvantagem_principal: 'Monitorar K+ + creatinina. Tosse (IECA). Contraindicado gestação', contraindicacoes_principais: ['K+ > 5,5', 'TFG < 15 (relativa)', 'Gravidez', 'Estenose bilateral AR'], quando_preferir: 'Toda DRC com proteinúria ≥ 300 mg/g. DM2 + nefropatia. DRC + HAS.' },
      { linha: '1a_linha', molecula: 'Dapagliflozina 10mg', classe: 'iSGLT2', indicacao: 'DRC com TFGe ≥ 25 para iniciar + proteinúria (DAPA-CKD — independente de DM2)', nnt: 19, forca_evidencia: 'A', diretriz: 'KDIGO 2024', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: 'DAPA-CKD: 39% redução desfecho renal composto. Benefício independente de DM2. Redução CV e mortalidade', desvantagem_principal: 'Custo. Queda transitória de TFGe (esperada). ITU genital', contraindicacoes_principais: ['TFG < 25 (para iniciar; se já usa, manter até a diálise)', 'Diálise', 'DM1', 'Cetoacidose'], quando_preferir: 'DRC com TFGe ≥ 25 + proteinúria, com ou sem DM2 (KDIGO 1ª linha com iSGLT2)' },
      { linha: '2a_linha', molecula: 'Finerenona 10–20mg', classe: 'Antagonista mineralocorticoide não esteroidal', indicacao: 'DM2 + DRC + K+ < 5,0 + em IECA/BRA ± iSGLT2', nnt: 29, forca_evidencia: 'A', diretriz: 'KDIGO 2024', disponivel_sus: false, custo_estimado_mes: 320, vantagem_principal: 'FIDELIO/FIGARO: 18–23% redução renal + 13–14% CV. Sem ginecomastia. Benefício em DRC 1–4', desvantagem_principal: 'Hiperpotassemia (9,5%). Custo elevado. Monitorar K+ em 4 semanas', contraindicacoes_principais: ['K+ > 5,0 no início', 'TFG < 25', 'Insuficiência adrenal', 'IECA+BRA concomitante'], quando_preferir: 'DM2 + DRC + K+ < 5,0 + em IECA/BRA + iSGLT2 ou quando iSGLT2 contraindicado' },
      { linha: '3a_linha', molecula: 'Bicarbonato de sódio 650–1950mg/dia', classe: 'Alcalinizante', indicacao: 'DRC G3–G5 + acidose metabólica (bicarbonato < 22 mEq/L)', forca_evidencia: 'B', diretriz: 'KDIGO 2024', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Retarda progressão renal e reduz hipercatabolismo muscular em DRC com acidose', desvantagem_principal: 'Expansão de volume (HAS). Edema. Retenção de Na+.', contraindicacoes_principais: ['Edema / congestão', 'Hipernatremia'], quando_preferir: 'DRC G3b–G5 + HCO3- < 22 mEq/L persistente, sem sobrecarga volêmica' },
    ],
  },
  F32: {
    condicao: 'Transtorno Depressivo Maior',
    nota: 'ISRS são 1ª linha universais (menor efeitos adversos). Escitalopram e sertralina: bom equilíbrio entre resposta e abandono (Cipriani 2018). Avaliar resposta em 4 semanas: se melhora < 20%, aumentar a dose ou trocar. Manutenção de 6 a 12 meses após remissão; 2 anos ou mais se houver fatores de risco de recorrência (CANMAT 2023). Associar TCC quando disponível (superior à monoterapia em moderada-grave).',
    alternativas: [
      { linha: '1a_linha', molecula: 'Sertralina 50–200mg', classe: 'ISRS', indicacao: 'Depressão moderada-grave, TAG, pânico, TOC, TEPT', nnt: 6, forca_evidencia: 'A', diretriz: 'ABP 2026 / CANMAT 2023', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Bom equilíbrio entre resposta e abandono (Cipriani 2018, OR 1,67 vs. placebo). Custo mínimo. SUS. Segura em gestação (menor risco fetal)', desvantagem_principal: 'Disfunção sexual 20–30%. Insônia, náusea inicial. Síndrome de descontinuação moderada', contraindicacoes_principais: ['IMAOs (14 dias)', 'Tramadol (síndrome serotoninérgica)', 'Pimozida'], quando_preferir: 'Depressão maior — 1ª escolha universal. Gestante. Idosos. Depressão + ansiedade.' },
      { linha: '1a_linha', molecula: 'Escitalopram 10–20mg', classe: 'ISRS', indicacao: 'Depressão, TAG', nnt: 7, forca_evidencia: 'A', diretriz: 'ABP 2026 / CANMAT 2023', disponivel_sus: false, custo_estimado_mes: 50, vantagem_principal: 'Bom equilíbrio entre resposta e abandono (Cipriani 2018, OR 1,68 vs. placebo). Interações mínimas (menos inibição CYP)', desvantagem_principal: 'Custo moderado. Prolongamento QT em dose máxima + idoso', contraindicacoes_principais: ['IMAOs', 'Citalopram concomitante', 'Prolongamento QT + dose máxima (> 65 anos: máx 10 mg)'], quando_preferir: 'Depressão maior — quando mínimas interações são prioritárias. Comorbidade GAD.' },
      { linha: '2a_linha', molecula: 'Venlafaxina XR 75–225mg', classe: 'SNRI', indicacao: 'Falha a ISRS, depressão + dor crônica, depressão com sintomas ansiosos graves, TAG', forca_evidencia: 'A', diretriz: 'ABP 2026 / CANMAT 2023', disponivel_sus: false, custo_estimado_mes: 90, vantagem_principal: 'Resposta superior ao placebo (Cipriani 2018, OR 1,78). Efeito dual (5-HT + NA). Útil em dor crônica', desvantagem_principal: 'Síndrome de descontinuação grave. Elevação de PA em alta dose. Náusea inicial', contraindicacoes_principais: ['IMAOs', 'HAS não controlada', 'Glaucoma ângulo fechado'], quando_preferir: 'Falha a 1 ou 2 ISRS. Depressão + dor neuropática. TAG moderado-grave com componente somático.' },
      { linha: '2a_linha', molecula: 'Bupropiona XL 150–300mg', classe: 'NDRI (inibidor NA+DA)', indicacao: 'Depressão + cessação tabágica, depressão com hipersônia/fadiga, depressão sem disfunção sexual', forca_evidencia: 'A', diretriz: 'ABP 2026 / CANMAT 2023', disponivel_sus: false, custo_estimado_mes: 120, vantagem_principal: 'Única opção sem disfunção sexual (até melhora). Perda de peso leve. Eficaz na cessação tabágica', desvantagem_principal: 'Reduz o limiar convulsivo (risco de crise). Insônia. Não usar em bulimia', contraindicacoes_principais: ['Convulsão / epilepsia', 'Bulimia/anorexia', 'Retirada abrupta de BZD ou álcool', 'IMAOs'], quando_preferir: 'Disfunção sexual por ISRS. Depressão + sonolência/fadiga. Paciente fumante.' },
      { linha: '3a_linha', molecula: 'Amitriptilina 25–150mg', classe: 'Antidepressivo tricíclico', indicacao: 'Depressão refratária, dor neuropática, enxaqueca profilaxia, fibromialgia', forca_evidencia: 'A', diretriz: 'ABP 2026 / CANMAT 2023', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: 'Maior OR de resposta da meta-análise (Cipriani 2018, OR 2,13 vs. placebo). Custo mínimo. Dupla indicação (dor + depressão)', desvantagem_principal: 'Anticolinérgico (boca seca, obstipação, retenção urinária). Sedação intensa. Cardiotóxico em superdosagem', contraindicacoes_principais: ['Idosos (Beers 2023 — evitar)', 'IAM recente', 'BAV', 'Glaucoma ângulo fechado', 'Risco suicídio (cardiotóxico)'], quando_preferir: 'Depressão + dor neuropática/fibromialgia. Depressão refratária. Adultos jovens sem comorbidades cardíacas.' },
    ],
  },
  M81: {
    condicao: 'Osteoporose',
    nota: 'Indicar tratamento farmacológico: T-score ≤ -2,5 (coluna/fêmur) OU fratura por fragilidade prévia OU alto risco FRAX (≥ 20% risco de fratura maior em 10 anos). Calcio (1000–1200 mg/dia) + vitamina D3 (800–2000 UI/dia) como adjuvante universal. Alendronato: 1ª linha oral (SUS).',
    alternativas: [
      { linha: '1a_linha', molecula: 'Alendronato 70mg/semana', classe: 'Bisfosfonato oral', indicacao: 'Osteoporose confirmada (T-score ≤ -2,5) ou fratura por fragilidade', nnt: 20, forca_evidencia: 'A', diretriz: 'SBEM 2022 / NOF 2023', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'FIT: redução 51% fraturas de quadril e 55% vertebrais. Custo mínimo. SUS. 40+ anos de evidência', desvantagem_principal: 'Esofagite (tomar em jejum + 30 min em pé). Contraindicado TFG < 35', contraindicacoes_principais: ['TFG < 35 mL/min', 'Acalasia/esofagite ativa', 'Hipocalcemia', 'Gravidez'], quando_preferir: 'Osteoporose pós-menopáusica, homens > 50 anos com osteoporose, 1ª linha universal' },
      { linha: '1a_linha', molecula: 'Ácido zoledrônico 5mg IV/ano', classe: 'Bisfosfonato IV', indicacao: 'Osteoporose com intolerância oral, pós-fratura quadril, má-aderência oral', nnt: 14, forca_evidencia: 'A', diretriz: 'SBEM 2022', disponivel_sus: false, custo_estimado_mes: 180, vantagem_principal: 'HORIZON-PFT: redução 70% fraturas vertebrais, 41% quadril. Único a reduzir mortalidade geral (28%). Dose anual IV — máxima aderência', desvantagem_principal: 'Reação de fase aguda 32% (febre, mialgia 24–72h após 1ª infusão). Infraestrutura IV necessária', contraindicacoes_principais: ['TFG < 30 mL/min', 'Hipocalcemia', 'Gravidez'], quando_preferir: 'Intolerância a oral, má aderência, pós-fratura de quadril, TFG 30–60' },
      { linha: '2a_linha', molecula: 'Denosumabe 60mg SC a cada 6 meses', classe: 'Anticorpo anti-RANKL', indicacao: 'TFG < 35 (bisfosfonatos contraindicados), intolerância ou falha a bisfosfonatos', nnt: 16, forca_evidencia: 'A', diretriz: 'SBEM 2022', disponivel_sus: false, custo_estimado_mes: 600, vantagem_principal: 'FREEDOM: redução 68% vertebral, 40% quadril. Eficaz em TFG < 35. SC 2×/ano', desvantagem_principal: 'Rebote de fratura vertebral múltipla ao descontinuar sem transição (RISCO GRAVE). Hipocalcemia em DRC.', contraindicacoes_principais: ['Hipocalcemia não corrigida', 'Infecção ativa grave', 'Gravidez'], quando_preferir: 'DRC TFG < 35 (bisfosfonatos contraindicados). Intolerância a bisfosfonatos. Alto risco FRAX + aderência difícil' },
    ],
  },
  I63: {
    condicao: 'AVC Isquêmico — Prevenção Secundária',
    nota: 'AIT/AVC pequeno vaso: DAPT (AAS+clopidogrel) por 21–90 dias, depois antiplaquetário único. AVC cardioembólico (FA): NOAC (iniciar após 2–14 dias). AVC aterosclerótico: estatina alta intensidade + antiplaquetário. Controle intensivo da PA (< 130/80 mmHg) para prevenção secundária.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Clopidogrel 75mg + AAS 100mg (21 dias)', classe: 'DAPT', indicacao: 'AIT alto risco (ABCD2 ≥ 4) ou AVC leve (NIHSS ≤ 3) — iniciar ≤ 24h', nnt: 29, forca_evidencia: 'A', diretriz: 'AHA/ASA 2021', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'CHANCE + POINT: RRR 25–32% AVC recorrente. Benefício nas primeiras 2 semanas. Custo mínimo', desvantagem_principal: 'Apenas 21 dias (risco sangramento após). Não usar em AVC grave ou cardioembólico', contraindicacoes_principais: ['AVC hemorrágico', 'NIHSS > 5 (AVC grave)', 'Anticoagulação indicada (FA)'], quando_preferir: 'AIT de alto risco ou AVC isquêmico leve — iniciar em ≤ 24h. Parar DAPT após 21 dias' },
      { linha: '1a_linha', molecula: 'Apixabana 5mg 2×/dia (se FA)', classe: 'NOAC', indicacao: 'AVC/AIT isquêmico + FA não-valvular confirmada', nnt: 171, forca_evidencia: 'A', diretriz: 'ESC 2020 / AHA/ASA 2021', disponivel_sus: false, custo_estimado_mes: 200, vantagem_principal: 'ARISTOTLE: menor HIC + menor AVC + menor mortalidade vs. varfarina. Iniciar 7–14 dias pós-AVC moderado', desvantagem_principal: 'Custo. Contraindica bisfosfonatos/AAS concomitante em alto risco hemorrágico', contraindicacoes_principais: ['Valvopatia mitral', 'Prótese mecânica', 'TFG < 15'], quando_preferir: 'AVC isquêmico/AIT + FA não-valvular. Iniciar após 2–14 dias conforme tamanho do infarto' },
      { linha: '1a_linha', molecula: 'Atorvastatina 40–80mg', classe: 'Estatina alta intensidade', indicacao: 'Todo AVC isquêmico aterosclerótico — independente do LDL', forca_evidencia: 'A', diretriz: 'AHA/ASA 2021', disponivel_sus: true, custo_estimado_mes: 25, vantagem_principal: 'SPARCL (2006): atorvastatina 80 mg reduziu AVC recorrente em 16%. Meta LDL < 70 mg/dL em AVC aterosclerótico', desvantagem_principal: 'Mialgia. Ligeiro aumento de AVC hemorrágico (SPARCL — contexto específico)', contraindicacoes_principais: ['Hepatopatia ativa', 'Gravidez'], quando_preferir: 'AVC isquêmico aterosclerótico (LAA, lacunar) — estatina de alta intensidade imediatamente' },
      { linha: '2a_linha', molecula: 'Clopidogrel 75mg (monoterapia longa)', classe: 'Antiplaquetário P2Y12', indicacao: 'AVC isquêmico não cardioembólico — manutenção após DAPT curta (21 dias)', forca_evidencia: 'A', diretriz: 'AHA/ASA 2021', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'CAPRIE: levemente superior ao AAS em prevenção AVC/IAM/morte vascular. Custo baixo. Sem ulcero-gastrolesão', desvantagem_principal: 'Variabilidade genética CYP2C19 (metabolizadores lentos — menor efeito)', contraindicacoes_principais: ['Sangramento ativo'], quando_preferir: 'Manutenção após DAPT curta. AVC + alto risco GI (substituto ao AAS). Preferível se tiver intolerância ao AAS' },
    ],
  },
  J18: {
    condicao: 'Pneumonia Adquirida na Comunidade (PAC)',
    nota: 'Estratificação por gravidade (PSI/PORT ou CURB-65) define local de tratamento (ambulatorial / internação / UTI). Ambulatorial: amoxicilina ± macrolídeo. Internação: beta-lactâmico + macrolídeo ou monoterapia com fluoroquinolona respiratória. UTI: beta-lactâmico IV + azitromicina IV (ou fluoroquinolona IV).',
    alternativas: [
      { linha: '1a_linha', molecula: 'Amoxicilina 500–1000mg 3×/dia (5–7 dias)', classe: 'Betalactâmico — Aminopenicilina', indicacao: 'PAC leve ambulatorial sem comorbidades', forca_evidencia: 'A', diretriz: 'SBPT/ATS/IDSA 2019', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Cobertura S. pneumoniae (principal patógeno). Custo mínimo. SUS. BEA seguro em gestação', desvantagem_principal: 'Não cobre atípicos (Mycoplasma, Chlamydophila). Resistência crescente', contraindicacoes_principais: ['Alergia a penicilinas', 'Suspeita de Legionella', 'Falha prévia'], quando_preferir: 'PAC leve, sem fatores de risco para resistência, ambulatorial CURB-65 = 0–1' },
      { linha: '1a_linha', molecula: 'Amoxicilina-Clavulanato 875/125mg 2×/dia + Azitromicina 500mg/dia (5 dias)', classe: 'Betalactâmico + Macrolídeo', indicacao: 'PAC ambulatorial com comorbidades (DPOC, DM, IC, DRC, imunossupressão)', forca_evidencia: 'A', diretriz: 'ATS/IDSA 2019', disponivel_sus: true, custo_estimado_mes: 50, vantagem_principal: 'Cobertura ampla: S. pneumoniae + H. influenzae + atípicos. Padrão para PAC com comorbidades', desvantagem_principal: 'Diarreia 10–15%. Náusea. Custo moderado', contraindicacoes_principais: ['Hepatotoxicidade por amoxicilina-clavulanato prévia', 'Prolongamento QT (azitromicina)'], quando_preferir: 'PAC ambulatorial com comorbidades (DPOC, DM, IC) ou suspeita de atípicos' },
      { linha: '2a_linha', molecula: 'Levofloxacino 500mg/dia ou Moxifloxacino 400mg/dia (5 dias)', classe: 'Fluoroquinolona respiratória', indicacao: 'PAC ambulatorial com falha a betalactâmico ou alergia, internação moderada', forca_evidencia: 'A', diretriz: 'ATS/IDSA 2019', disponivel_sus: false, custo_estimado_mes: 80, vantagem_principal: 'Monoterapia que cobre S. pneumoniae + atípicos + anaeróbios. Dose única diária', desvantagem_principal: 'Risco de tendinite/ruptura tendão. Prolongamento QT. Seleciona resistência. Custo', contraindicacoes_principais: ['< 18 anos', 'Gravidez', 'Prolongamento QT congênito', 'Uso prévio de quinolona nos últimos 3 meses (resistência)'], quando_preferir: 'Falha a betalactâmico, alergia a penicilina grave, PAC com comorbidades sem acesso a combinação' },
    ],
  },
  // RM-92: diferente das entradas acima (que citam trials específicos com
  // resultado quantificado, ex. SPARCL/CAPRIE), as 3 condições abaixo
  // (Enxaqueca, Gota, DRGE) evitam citar nome de trial + número específico
  // sem confiança verificada — mesmo limite já aplicado em
  // `clinical-therapeutics.ts` e `second-opinion.ts` (RM-90/91/92).
  G43: {
    condicao: 'Enxaqueca (Migrânea)',
    nota: 'Tratamento agudo por intensidade da crise (AINE para leve-moderada, triptano para moderada-grave). Profilaxia indicada se ≥ 4 dias de crise/mês ou crises incapacitantes — propranolol e topiramato são ambos recomendados (AAN/AHS 2026, Nível B).',
    alternativas: [
      { linha: '1a_linha', molecula: 'Naproxeno 500mg', classe: 'AINE', indicacao: 'Crise aguda leve-moderada', forca_evidencia: 'A', diretriz: 'Consenso AHS 2021 (Ailani, doi:10.1111/head.14153); Cochrane CD009455 (NNT 11, livre de dor em 2 h)', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'Indicado pelo consenso AHS 2021 para crise leve-moderada; eficácia modesta (Cochrane: NNT 11 para livre de dor em 2 h). Baixo custo', desvantagem_principal: 'Risco cardiovascular da classe dos AINEs. Risco de MOH se usado > 2–3 dias/semana. Risco GI com uso frequente', contraindicacoes_principais: ['Úlcera péptica ativa', 'DRC avançada', 'Hipersensibilidade a AINEs'], quando_preferir: 'Crise leve-moderada, sem contraindicação a AINE' },
      { linha: '1a_linha', molecula: 'Sumatriptano 50–100mg', classe: 'Triptano', indicacao: 'Crise moderada-grave ou falha a AINE', forca_evidencia: 'A', diretriz: 'Consenso AHS 2021 (Ailani, doi:10.1111/head.14153); Cochrane CD008615 (NNT 6,1)', disponivel_sus: false, custo_estimado_mes: 60, vantagem_principal: 'Tratamento específico (agonista 5-HT1B/1D), eficaz mesmo em crises intensas', desvantagem_principal: 'Contraindicado em doença cardiovascular. Risco de MOH se uso frequente', contraindicacoes_principais: ['Doença coronariana', 'AVC/AIT prévio', 'HAS não controlada', 'Enxaqueca hemiplégica/basilar'], quando_preferir: 'Crise moderada-grave, sem risco cardiovascular' },
      { linha: '2a_linha', molecula: 'Propranolol 40–160mg/dia', classe: 'Betabloqueador', indicacao: 'Profilaxia — crises frequentes (≥ 4 dias/mês)', forca_evidencia: 'B', diretriz: 'AAN/AHS 2026 (Potrebic, doi:10.1212/WNL.0000000000214881)', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: 'Recomendado pela AAN/AHS 2026 (Nível B), décadas de uso. Baixo custo. Útil se HAS associada', desvantagem_principal: 'Resposta plena só após 2–3 meses. Fadiga, hipotensão', contraindicacoes_principais: ['Asma/DPOC grave', 'Bradicardia/BAV', 'ICC descompensada'], quando_preferir: 'Profilaxia com HAS associada, sem contraindicação a betabloqueador' },
      { linha: '2a_linha', molecula: 'Topiramato 25–100mg/dia', classe: 'Anticonvulsivante', indicacao: 'Profilaxia — alternativa de 1ª linha', forca_evidencia: 'B', diretriz: 'AAN/AHS 2026 (Potrebic, doi:10.1212/WNL.0000000000214881)', disponivel_sus: false, custo_estimado_mes: 40, vantagem_principal: 'Recomendado pela AAN/AHS 2026 (Nível B), inclusive com IMC elevado. Perda de peso associada (útil se obesidade)', desvantagem_principal: 'Parestesias, lentificação cognitiva. Teratogênico; reduz a eficácia de contraceptivo hormonal acima de 200 mg/dia', contraindicacoes_principais: ['Gravidez', 'Quem pode engravidar sem contracepção altamente eficaz', 'Nefrolitíase recorrente', 'Glaucoma de ângulo estreito'], quando_preferir: 'Profilaxia com obesidade associada ou contraindicação a betabloqueador' },
    ],
  },
  M10: {
    condicao: 'Gota (Artrite Gotosa)',
    nota: 'Crise aguda: colchicina (baixa dose) ou AINE como 1ª linha. Terapia hipouricemiante (ULT, ex. alopurinol) indicada após crises recorrentes/tofos/nefrolitíase. Preferir iniciar após a crise; o ACR 2020 admite iniciar durante a crise, em dose baixa e com anti-inflamatório associado. Quem já usa não deve suspender na crise.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Colchicina 1mg + 0,5mg (esquema baixa dose)', classe: 'Inibidor de microtúbulos', indicacao: 'Crise aguda, iniciada idealmente nas primeiras 36h', forca_evidencia: 'A', diretriz: 'ACR 2020 (FitzGerald, doi:10.1002/acr.24180)', disponivel_sus: true, custo_estimado_mes: 20, vantagem_principal: 'Estudo AGREE: esquema de baixa dose tão eficaz quanto alta dose, com muito menos efeitos GI', desvantagem_principal: 'Interação grave com inibidores de CYP3A4. Diarreia dose-dependente', contraindicacoes_principais: ['TFG < 15 ou diálise', 'Hepatopatia grave', 'Uso de claritromicina/itraconazol/ciclosporina'], quando_preferir: 'Crise iniciada há < 36h, sem interação medicamentosa relevante' },
      { linha: '1a_linha', molecula: 'Naproxeno 750mg, depois 250mg 8/8h', classe: 'AINE', indicacao: 'Crise aguda sem contraindicação a AINE', forca_evidencia: 'A', diretriz: 'ACR 2020 (FitzGerald, doi:10.1002/acr.24180)', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: '1ª linha junto com colchicina. Baixo custo', desvantagem_principal: 'Risco GI e renal com uso frequente', contraindicacoes_principais: ['Úlcera péptica ativa', 'DRC avançada', 'ICC descompensada'], quando_preferir: 'Crise aguda sem DRC, úlcera péptica ou uso de anticoagulante' },
      { linha: '2a_linha', molecula: 'Alopurinol 100–800mg/dia', classe: 'Inibidor da xantina oxidase', indicacao: 'Terapia hipouricemiante (ULT) — profilaxia de crises recorrentes', forca_evidencia: 'A', diretriz: 'ACR 2020 (FitzGerald, doi:10.1002/acr.24180)', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: '1ª linha de ULT, décadas de uso. Reduz frequência de crises e regride tofos a longo prazo', desvantagem_principal: 'Crises podem ocorrer no início: associar profilaxia anti-inflamatória. Raro: DRESS', contraindicacoes_principais: ['Hipersensibilidade prévia'], quando_preferir: 'Crises recorrentes (≥ 2/ano), tofos, nefrolitíase úrica — de preferência após a crise' },
    ],
  },
  K21: {
    condicao: 'Doença do Refluxo Gastroesofágico (DRGE)',
    nota: 'IBP é a base do tratamento clínico. Sinais de alarme (disfagia, perda de peso, sangramento) exigem investigação endoscópica antes de escalar o tratamento empírico.',
    alternativas: [
      { linha: '1a_linha', molecula: 'Omeprazol 20mg/dia', classe: 'IBP', indicacao: 'Tratamento de DRGE — 1ª linha', forca_evidencia: 'A', diretriz: 'ACG 2022 (Katz, doi:10.14309/ajg.0000000000001538)', disponivel_sus: true, custo_estimado_mes: 10, vantagem_principal: '1ª linha estabelecida, décadas de evidência. Alta eficácia em controle sintomático e cicatrização de esofagite', desvantagem_principal: 'Uso prolongado (> 1 ano): risco de fratura, deficiência de B12/magnésio', contraindicacoes_principais: ['Hipersensibilidade a IBP', 'Uso concomitante de nelfinavir/rilpivirina'], quando_preferir: 'Quadro típico, sem sinais de alarme — tratamento empírico inicial' },
      { linha: '2a_linha', molecula: 'Famotidina 20–40mg à noite', classe: 'Antagonista H2', indicacao: 'Alternativa de curto prazo ou adjuvante noturno em sintomas refratários ao IBP', forca_evidencia: 'B', diretriz: 'ACG 2022 (Katz, doi:10.14309/ajg.0000000000001538)', disponivel_sus: true, custo_estimado_mes: 15, vantagem_principal: 'Início de ação mais rápido que IBP. Opção se IBP não tolerado', desvantagem_principal: 'Eficácia inferior ao IBP para cicatrização de esofagite. Taquifilaxia com uso contínuo', contraindicacoes_principais: ['Hipersensibilidade a antagonistas H2'], quando_preferir: 'Sintomas leves intermitentes, intolerância a IBP, ou adjuvante noturno' },
    ],
  },
};

// ── Cenários WHAT IF por CID ──────────────────────────────────

const WHATIF_DB: Record<string, CenarioClinco[]> = {
  I10: [
    { nome: 'Enalapril 10mg', molecula: 'Enalapril', classe: 'IECA', mortalidade_relativa: '↓ 16% morte CV', nnt: 14, custo_mensal_brl: 15, disponivel_sus: true, trust_score: 92, forca_evidencia: 'A', vantagens: ['Custo mínimo', 'Nefroproteção', 'SUS'], desvantagens: ['Tosse 10-15%'], perfil_ideal: 'DM, IC, nefropatia, pós-IAM', estudos: ['CONSENSUS', 'SOLVD', 'HOPE-pilot'] },
    { nome: 'ARNI (Sacubitril/Valsartana)', molecula: 'Sacubitril/Valsartana', classe: 'ARNI', mortalidade_relativa: '↓ 16% morte CV vs enalapril', nnt: 21, custo_mensal_brl: 420, disponivel_sus: false, trust_score: 88, forca_evidencia: 'B', vantagens: ['Superior ao IECA em IC-FEr', 'Remodelamento reverso'], desvantagens: ['Custo elevado', 'Washout 36h se IECA'], perfil_ideal: 'IC-FEr NYHA II-IV em IECA tolerante', estudos: ['PARADIGM-HF'] },
    { nome: 'ARNI + iSGLT2', molecula: 'Sacubitril/Valsartana + Dapagliflozina', classe: 'ARNI + iSGLT2', mortalidade_relativa: '↓ ~30% morte CV + hospitalização IC (estimativa combinada)', nnt: 12, custo_mensal_brl: 600, disponivel_sus: false, trust_score: 85, forca_evidencia: 'B', vantagens: ['Maior redução de desfechos combinados', 'Quatro pilares IC-FEr simultâneos'], desvantagens: ['Custo muito elevado', 'Complexidade de combinação'], perfil_ideal: 'IC-FEr + DM2 ou DRC, alto risco', estudos: ['PARADIGM-HF', 'DAPA-HF', 'análises combinadas'] },
  ],
  E11: [
    { nome: 'Metformina', molecula: 'Metformina', classe: 'Biguanida', mortalidade_relativa: '↓ 32% eventos DM (obesos)', nnt: 14, custo_mensal_brl: 10, disponivel_sus: true, trust_score: 95, forca_evidencia: 'A', vantagens: ['Custo mínimo', 'Sem hipoglicemia', 'UKPDS'], desvantagens: ['GI intolerância', 'TFG < 30 CI'], perfil_ideal: 'DM2 sem DCV/IC/DRC', estudos: ['UKPDS 34'] },
    { nome: 'Empagliflozina', molecula: 'Empagliflozina', classe: 'iSGLT2', mortalidade_relativa: '↓ 38% morte CV + ↓ 35% progressão DRC', nnt: 39, custo_mensal_brl: 280, disponivel_sus: false, trust_score: 92, forca_evidencia: 'A', vantagens: ['Cardioproteção', 'Nefroproteção', 'Perda de peso 2-4kg'], desvantagens: ['Custo elevado', 'ITU/candidíase'], perfil_ideal: 'DM2 + DCV estabelecida ou IC ou DRC', estudos: ['EMPA-REG OUTCOME', 'EMPEROR-Reduced', 'EMPA-KIDNEY'] },
    { nome: 'Metformina + Empagliflozina', molecula: 'Metformina + Empagliflozina', classe: 'Biguanida + iSGLT2', mortalidade_relativa: '↓ HbA1c adicional + efeitos cardiorrenais iSGLT2', nnt: 20, custo_mensal_brl: 290, disponivel_sus: false, trust_score: 90, forca_evidencia: 'A', vantagens: ['Sinergismo glicêmico', 'Cardioproteção + custo baixo da metformina'], desvantagens: ['Custo da empagliflozina'], perfil_ideal: 'DM2 + DCV/IC/DRC sem contraindicação a metformina', estudos: ['EMPA-REG OUTCOME', 'UKPDS'] },
  ],
  I50: [
    { nome: 'Enalapril (sem ARNI)', molecula: 'Enalapril', classe: 'IECA', mortalidade_relativa: '↓ 16% morte + hospitalização IC', nnt: 14, custo_mensal_brl: 15, disponivel_sus: true, trust_score: 90, forca_evidencia: 'A', vantagens: ['Custo mínimo', 'SUS', '30 anos evidência'], desvantagens: ['Inferior ao ARNI', 'Tosse'], perfil_ideal: 'IC-FEr sem acesso a ARNI', estudos: ['CONSENSUS', 'SOLVD'] },
    { nome: 'Sacubitril/Valsartana (ARNI)', molecula: 'Sacubitril/Valsartana', classe: 'ARNI', mortalidade_relativa: '↓ 20% vs enalapril + ↓ 16% morte CV', nnt: 21, custo_mensal_brl: 420, disponivel_sus: false, trust_score: 92, forca_evidencia: 'B', vantagens: ['Superior ao IECA', 'Remodelamento reverso', 'PARADIGM-HF'], desvantagens: ['Custo', 'Washout IECA'], perfil_ideal: 'IC-FEr estável já em IECA, tolerante', estudos: ['PARADIGM-HF'] },
    { nome: 'ARNI + iSGLT2 + ARM + BB (4 pilares)', molecula: 'Combinação 4 pilares', classe: 'ARNI + iSGLT2 + ARM + BB', mortalidade_relativa: 'Estimativa: ↓ 40-50% mortalidade vs nenhum tratamento', nnt: 7, custo_mensal_brl: 680, disponivel_sus: false, trust_score: 88, forca_evidencia: 'A', vantagens: ['4 pilares: máxima redução de mortalidade e hospitalização', 'Alvo terapêutico completo ESC 2023'], desvantagens: ['Custo elevado', 'Complexidade', 'Monitoramento K+/Cr/PA'], perfil_ideal: 'IC-FEr NYHA II-III estável, alto risco, sem contraindicação', estudos: ['PARADIGM-HF', 'DAPA-HF', 'RALES', 'COPERNICUS'] },
  ],
  // RM-97: só 2 cenários, ambos de PROFILAXIA (agudo × preventivo não se compara). NNT,
  // custo e disponibilidade no SUS vêm das mesmas bases do projeto (EVIDENCIA_DB e
  // ALTERNATIVAS_DB). `trust_score` é omitido de propósito: é uma nota editorial sem
  // método publicado e não será atribuída sem base.
  G43: [
    { nome: 'Topiramato 100mg/dia', molecula: 'Topiramato', classe: 'Anticonvulsivante', mortalidade_relativa: 'Resposta ≥50% nas crises: 49–54% vs 23% com placebo (MIGR-002 e MIGR-001)', nnt: 4, custo_mensal_brl: 40, disponivel_sus: false, forca_evidencia: 'A', vantagens: ['Dois ECRs pivotais independentes', 'Perda de peso associada (útil se obesidade)'], desvantagens: ['Parestesias e lentificação cognitiva', 'Teratogênico', 'NNT menor que o do propranolol vem de comparação indireta entre ensaios; na comparação direta (MIGR-003) as eficácias foram similares'], perfil_ideal: 'Profilaxia com obesidade associada ou contraindicação a betabloqueador', estudos: ['MIGR-002', 'MIGR-001', 'MIGR-003'] },
    { nome: 'Propranolol 40–160mg/dia', molecula: 'Propranolol', classe: 'Betabloqueador', mortalidade_relativa: 'Redução ≥50% das crises: RR 1,4 vs placebo (meta-análise de 108 ECRs)', nnt: 6, custo_mensal_brl: 10, disponivel_sus: true, forca_evidencia: 'A', vantagens: ['Baixo custo e disponível no SUS', 'Útil se HAS associada', 'Eficácia similar à do topiramato 100 mg na comparação direta (MIGR-003)'], desvantagens: ['Resposta plena só após 2–3 meses', 'Fadiga, hipotensão e bradicardia', 'Contraindicado em asma/DPOC grave e bradicardia'], perfil_ideal: 'Profilaxia com HAS associada, sem contraindicação a betabloqueador', estudos: ['Jackson 2019 (meta-análise)', 'MIGR-003'] },
  ],
};

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════

function labNum(anamnese: Anamnesis | undefined, ...chaves: string[]): number | undefined {
  for (const k of chaves) {
    const val = anamnese?.laboratorio?.[k];
    if (val !== undefined && val !== '') {
      const n = parseFloat(val as string);
      if (!isNaN(n)) return n;
    }
  }
  return undefined;
}

function temComorbidade(anamnese: Anamnesis | undefined, ...termos: string[]): boolean {
  return termos.some(t => anamnese?.comorbidades?.some(c => c.toLowerCase().includes(t.toLowerCase())));
}

function cidPrincipal(cid: string): string {
  return cid.split('.')[0].toUpperCase();
}

// ══════════════════════════════════════════════════════════════
// MOTOR WHY
// ══════════════════════════════════════════════════════════════

export function gerarWHY(
  med: TherapeuticSuggestion,
  _anamnese?: Anamnesis,
): RespostaWHY {
  const base = EVIDENCIA_DB_NORMALIZADO[normalizeMolecula(med.molecula)] ?? null;

  const diretrizLib: JustificativaDiretriz = {
    diretriz: base?.diretriz ?? med.evidencia.diretriz,
    sociedade: base?.sociedade ?? med.evidencia.sociedade,
    ano: base?.ano ?? med.evidencia.ano,
    classe_recomendacao: base?.classe ?? med.evidencia.nivel_evidencia.nivel ?? 'I',
    nivel_evidencia: (base?.nivel ?? med.evidencia.nivel_evidencia.nivel?.charAt(0) ?? 'B') as ForcaEvidencia,
    doi: base?.doi,
    resumo_recomendacao: base?.resumo ?? med.indicacao,
  };

  const estudos = base?.estudos ?? [];
  const beneficio = base?.beneficio ?? {
    beneficio_absoluto: `${med.molecula} demonstrou benefício clínico em ${med.indicacao}`,
    nnt: 25,
    horizonte_tempo: 'Variável',
    forca_evidencia: (med.evidencia.nivel_evidencia.nivel?.charAt(0) ?? 'B') as ForcaEvidencia,
  };

  const nivelMap: Record<string, number> = { A: 95, B: 75, C: 50, D: 25 };
  const nntPenalty = estudos.length > 0 ? Math.max(0, 30 - (beneficio.nnt ?? 30)) : 0;
  const score_evidencia = Math.min(100, (nivelMap[diretrizLib.nivel_evidencia] ?? 60) + nntPenalty / 2);

  return {
    indicacao_principal: med.indicacao,
    justificativas_diretriz: [diretrizLib],
    estudos_pivotais: estudos,
    beneficio_risco: beneficio,
    mecanismo_acao: base?.mecanismo ?? `${med.molecula} atua como ${med.classe_terapeutica} com efeitos farmacológicos específicos na via terapêutica alvo.`,
    por_que_esta_classe: base?.por_que_classe ?? `A classe ${med.classe_terapeutica} é recomendada por ${med.evidencia.sociedade} para esta indicação com base em evidências de nível ${diretrizLib.nivel_evidencia}.`,
    por_que_esta_molecula: base?.por_que_molecula ?? `${med.molecula} é a opção de referência na classe ${med.classe_terapeutica} com melhor relação evidência/disponibilidade.`,
    score_evidencia: Math.round(score_evidencia),
  };
}

// ══════════════════════════════════════════════════════════════
// MOTOR WHY NOT
// ══════════════════════════════════════════════════════════════

export function gerarWHYNOT(
  med: TherapeuticSuggestion,
  anamnese?: Anamnesis,
): RespostaWHYNOT {
  const restricoes: RestricaoClinica[] = [];

  const tfg = anamnese?.funcao_renal?.tfg;
  const creatinina = anamnese?.funcao_renal?.creatinina ?? labNum(anamnese, 'creatinina', 'Cr');
  const childPugh = anamnese?.funcao_hepatica?.child_pugh;
  const albumina = anamnese?.funcao_hepatica?.albumina;
  const pa = anamnese?.sinais_vitais?.pa_sistolica;
  const fc = anamnese?.sinais_vitais?.fc;
  const potassio = labNum(anamnese, 'potassio', 'K+', 'k');
  const medicamentos: string[] = (anamnese?.medicamentos_em_uso ?? []).map(m => (typeof m === 'string' ? m : (m as { nome?: string }).nome ?? ''));

  // ── Contraindicações da ficha do medicamento ─────────────────
  for (const ci of med.contraindicacoes ?? []) {
    const ciLower = ci.toLowerCase();

    // Gestação
    if ((ciLower.includes('gravidez') || ciLower.includes('gestação') || ciLower.includes('gestante')) && anamnese?.gestante) {
      restricoes.push({ tipo: 'contraindicacao_absoluta', descricao: ci, criterio_ativado: 'Gestação confirmada na anamnese', fonte: 'ANVISA / FDA', acao_recomendada: 'Substituir antes de iniciar. Consultar obstetra.', gravidade: 'absoluta' });
    }
    // Bradicardia
    if (ciLower.includes('bradicard') && fc !== undefined && fc < 55) {
      restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: `FC ${fc} bpm`, fonte: 'Bula / ESC', acao_recomendada: 'Avaliar ECG antes de iniciar. Considerar alternativa.', gravidade: 'grave' });
    }
    // TFG / renal
    if ((ciLower.includes('tfg') || ciLower.includes('renal') || ciLower.includes('creatinina'))) {
      if (tfg !== undefined && tfg < 30) {
        restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: `TFG ${tfg} mL/min — DRC G4/G5`, fonte: 'KDIGO / Bula', acao_recomendada: med.dose.ajuste_renal ?? 'Avaliar ajuste de dose ou alternativa.', gravidade: tfg < 15 ? 'absoluta' : 'grave' });
      } else if (creatinina !== undefined && creatinina > 2.5) {
        restricoes.push({ tipo: 'ajuste_dose', descricao: 'Disfunção renal significativa', criterio_ativado: `Creatinina ${creatinina} mg/dL`, fonte: 'Bula', acao_recomendada: med.dose.ajuste_renal ?? 'Ajuste de dose conforme TFG estimada.', gravidade: 'moderada' });
      }
    }
    // Hiperpotassemia
    if (ciLower.includes('hiperpotass') || ciLower.includes('potassio')) {
      if (potassio !== undefined && potassio > 5.0) {
        restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: `K+ ${potassio} mEq/L`, fonte: 'Bula / ESC', acao_recomendada: 'Corrigir hiperpotassemia antes de iniciar. Dietética + resina se necessário.', gravidade: potassio > 5.5 ? 'grave' : 'moderada' });
      }
    }
    // Hepatopatia
    if ((ciLower.includes('hepat') || ciLower.includes('child')) && childPugh === 'C') {
      restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: 'Child-Pugh C', fonte: 'Bula / AASLD', acao_recomendada: med.dose.ajuste_hepatico ?? 'Avaliar com hepatologista. Risco de acúmulo.', gravidade: 'grave' });
    }
    // Hipotensão
    if (ciLower.includes('hipotens') && pa !== undefined && pa < 90) {
      restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: `PA sistólica ${pa} mmHg`, fonte: 'Bula', acao_recomendada: 'Corrigir hipovolemia antes. Iniciar com dose mínima. Monitorar PA.', gravidade: 'grave' });
    }
    // Asma
    if (ciLower.includes('asma') && temComorbidade(anamnese, 'asma')) {
      restricoes.push({ tipo: 'contraindicacao_absoluta', descricao: ci, criterio_ativado: 'Asma na anamnese', fonte: 'Bula / GINA', acao_recomendada: 'Contraindicado em asma ativa. Usar alternativa (ex: BCC, IECA).', gravidade: 'absoluta' });
    }
    // DPOC
    if (ciLower.includes('dpoc') && temComorbidade(anamnese, 'dpoc', 'doença pulmonar obstrutiva')) {
      restricoes.push({ tipo: 'contraindicacao_relativa', descricao: ci, criterio_ativado: 'DPOC na anamnese', fonte: 'Bula / GOLD', acao_recomendada: 'Evitar betabloqueadores não seletivos. Preferir cardioseletivos se necessário.', gravidade: 'moderada' });
    }
  }

  // ── Interações farmacológicas ────────────────────────────────
  for (const med_uso of medicamentos) {
    const m = med_uso.toLowerCase();
    const molLower = med.molecula.toLowerCase();

    // IECA + ARM → hiperpotassemia
    if ((molLower.includes('enalap') || molLower.includes('ramip') || molLower.includes('losart')) &&
        (m.includes('espironolact') || m.includes('eplerenona'))) {
      restricoes.push({ tipo: 'interacao_moderada', descricao: 'IECA/BRA + Antagonista de aldosterona → risco de hiperpotassemia', criterio_ativado: `Uso concomitante de ${med_uso}`, fonte: 'Micromedex / PAIR', acao_recomendada: 'Monitorar K+ e Cr após 1 semana de combinação. Suspender se K+ > 5,5.', gravidade: 'moderada' });
    }
    // IECA + ARNI → contraindicação
    if ((molLower.includes('sacubitril') || molLower.includes('arni')) && (m.includes('enalap') || m.includes('ramip') || m.includes('captop'))) {
      restricoes.push({ tipo: 'contraindicacao_absoluta', descricao: 'ARNI + IECA concomitante → risco de angioedema grave', criterio_ativado: `Uso de ${med_uso} (IECA) concomitante`, fonte: 'FDA / ESC 2023', acao_recomendada: 'Washout obrigatório de 36h do IECA antes de iniciar ARNI.', gravidade: 'absoluta' });
    }
    // Estatina + Fibratos
    if ((molLower.includes('statina') || molLower.includes('rosuva') || molLower.includes('atorva')) && m.includes('fibratos')) {
      restricoes.push({ tipo: 'interacao_moderada', descricao: 'Estatina + Fibrato → risco aumentado de miopatia/rabdomiólise', criterio_ativado: `Uso concomitante de ${med_uso}`, fonte: 'FDA / ESC', acao_recomendada: 'Monitorar CPK. Evitar combinação estatina de alta potência + gemfibrozila.', gravidade: 'moderada' });
    }
  }

  // RM-88: removido o bloco "Trust score baixo" que lia
  // `(med as unknown as Record<string, unknown>).trust_score` — o mesmo
  // antipadrão corrigido no componente "Adequação ao Paciente" pelo RM-86,
  // só que nesta função (`gerarWHYNOT`) em vez de
  // `calcularExplainabilityScore`, e não detectado naquela RM.
  // `TherapeuticSuggestion` nunca teve campo `trust_score`, então
  // `trustScore` era sempre `undefined` — este bloco era código morto
  // desde sempre, nunca executou em produção. Confirmado via escrita dos
  // testes dedicados desta RM (cobertura completa de `gerarWHYNOT` expôs
  // o branch como inatingível). Removido em vez de corrigido: não existe
  // hoje um "trust score" real por sugestão terapêutica para substituir —
  // inventar um fabricaria um dado inexistente. Comportamento observável
  // é idêntico ao de antes (o branch nunca disparava).

  // ── Ajuste de dose renal/hepático se indicado ────────────────
  if (med.dose.ajuste_renal && tfg !== undefined && tfg < 60 && !restricoes.some(r => r.tipo === 'ajuste_dose')) {
    restricoes.push({ tipo: 'ajuste_dose', descricao: `TFG ${tfg} mL/min — ajuste de dose necessário`, criterio_ativado: `TFG ${tfg} mL/min`, fonte: 'Bula / KDIGO', acao_recomendada: med.dose.ajuste_renal, gravidade: 'leve' });
  }
  if (med.dose.ajuste_hepatico && albumina !== undefined && albumina < 3.0 && !restricoes.some(r => r.criterio_ativado.includes('Child'))) {
    restricoes.push({ tipo: 'ajuste_dose', descricao: `Albumina ${albumina} g/dL — possível ajuste hepático`, criterio_ativado: `Albumina ${albumina} g/dL`, fonte: 'Bula', acao_recomendada: med.dose.ajuste_hepatico, gravidade: 'leve' });
  }

  const tem_absoluta = restricoes.some(r => r.gravidade === 'absoluta');
  const n_graves = restricoes.filter(r => r.gravidade === 'grave' || r.gravidade === 'absoluta').length;
  const score_seguranca = Math.max(0, 100 - (tem_absoluta ? 60 : 0) - (n_graves * 15) - (restricoes.filter(r => r.gravidade === 'moderada').length * 8));

  const resumo = tem_absoluta
    ? `⛔ Contraindicação absoluta identificada — substituir ${med.molecula}.`
    : n_graves > 0
    ? `⚠ ${n_graves} restrição(ões) grave(s) — iniciar com cautela ou considerar alternativa.`
    : restricoes.length > 0
    ? `ℹ ${restricoes.length} ajuste(s) necessário(s) — prescrever com monitoramento.`
    : `✓ Nenhuma contraindicação ativa identificada para ${med.molecula} neste perfil.`;

  return {
    restricoes,
    tem_contraindicacao_absoluta: tem_absoluta,
    score_seguranca: Math.round(score_seguranca),
    resumo,
    alternativa_sugerida: tem_absoluta ? 'Consultar aba ALTERNATIVAS para substitutos' : undefined,
  };
}

// ══════════════════════════════════════════════════════════════
// MOTOR WHAT IF
// ══════════════════════════════════════════════════════════════

export function gerarWHATIF(
  cid: string,
  anamnese?: Anamnesis,
): RespostaWHATIF {
  const cid0 = cidPrincipal(cid);
  const cenarios = WHATIF_DB[cid0] ?? WHATIF_DB[cid] ?? [];

  // Score de adequação para ESTE paciente
  const cenariosScorados = cenarios.map(c => {
    let bonus = 0;
    const molLower = c.molecula.toLowerCase();
    if (molLower.includes('empagliflozina') || molLower.includes('dapagliflozina')) {
      if (temComorbidade(anamnese, 'diabetes', 'dm2') || temComorbidade(anamnese, 'insuficiência cardíaca', 'ic ')) bonus += 15;
      if (anamnese?.funcao_renal?.tfg !== undefined && anamnese.funcao_renal.tfg < 60) bonus += 10;
    }
    if (molLower.includes('metformina') && !temComorbidade(anamnese, 'diabetes', 'dm2')) bonus -= 20;
    if (c.disponivel_sus && bonus >= 0) bonus += 5;
    if (c.trust_score === undefined) return c;
    return { ...c, trust_score: Math.min(100, c.trust_score + bonus) };
  });

  const melhor_evidencia = cenariosScorados.reduce((a, b) => (b.nnt < a.nnt ? b : a), cenariosScorados[0])?.nome ?? '';
  const melhor_custo = cenariosScorados.reduce((a, b) => (b.custo_mensal_brl < a.custo_mensal_brl ? b : a), cenariosScorados[0])?.nome ?? '';
  const comNota = cenariosScorados.filter(c => c.trust_score !== undefined);
  const melhor_paciente = comNota.reduce((a, b) => ((b.trust_score ?? 0) > (a.trust_score ?? 0) ? b : a), comNota[0])?.nome ?? '';

  return {
    pergunta: `O que acontece se eu escolher diferentes tratamentos para ${cid0}?`,
    cenarios: cenariosScorados,
    recomendacao_analise: 'Compare NNT (menor = mais eficaz), custo e disponibilidade no SUS para adequar ao perfil do seu paciente.',
    melhor_custo_efetividade: melhor_custo,
    melhor_evidencia,
    melhor_perfil_paciente: melhor_paciente,
    disclaimer: 'Esta comparação é uma ferramenta de suporte. A decisão terapêutica final é do médico com base no contexto clínico completo.',
  };
}

// ══════════════════════════════════════════════════════════════
// MOTOR ALTERNATIVES
// ══════════════════════════════════════════════════════════════

export function gerarALTERNATIVAS(
  cid: string,
  _anamnese?: Anamnesis,
): RespostaALTERNATIVAS {
  const cid0 = cidPrincipal(cid);
  const db = ALTERNATIVAS_DB[cid0];

  if (!db) {
    return {
      cid: cid0,
      condicao: cid0,
      alternativas: [],
      nota_clinica: 'Base de alternativas não disponível para esta condição. Consulte as diretrizes específicas.',
      disclaimer: 'CDSS — Suporte à decisão. Decisão médica soberana.',
    };
  }

  return {
    cid: cid0,
    condicao: db.condicao,
    alternativas: db.alternativas,
    nota_clinica: db.nota,
    disclaimer: 'A escolha terapêutica segue: Diretriz → Classe → Molécula. A marca comercial NUNCA influencia a recomendação clínica baseada em evidências. Decisão final: médico.',
  };
}

// ══════════════════════════════════════════════════════════════
// EXPLAINABILITY SCORE
// ══════════════════════════════════════════════════════════════

export function calcularExplainabilityScore(
  why: RespostaWHY,
  whyNot: RespostaWHYNOT,
  med: TherapeuticSuggestion,
  anamnese?: Anamnesis,
): ExplainabilityScore {
  // Componentes do score
  const c_evidencia: ComponenteScore = {
    nome: 'Força da Evidência',
    peso: 30,
    valor: why.score_evidencia,
    descricao: `Nível ${why.justificativas_diretriz[0]?.nivel_evidencia ?? 'B'} — ${why.estudos_pivotais.length} estudo(s) pivotal(is)`,
  };

  const c_seguranca: ComponenteScore = {
    nome: 'Segurança / Contraindicações',
    peso: 25,
    valor: whyNot.score_seguranca,
    descricao: whyNot.tem_contraindicacao_absoluta
      ? 'Contraindicação absoluta ativa — avaliar substituição'
      : `${whyNot.restricoes.length} restrição(ões) identificada(s)`,
  };

  // RM-86: `TherapeuticSuggestion` (types.ts) nunca teve campo `trust_score`
  // — o cast `as unknown as Record<string, unknown>` mascarava isso,
  // fazendo `medTrustScore` cair SEMPRE no fallback 70, para toda
  // sugestão, sempre, rotulado como "Trust Score do motor de evidência"
  // (texto que sugere um valor calculado por paciente, quando na verdade
  // era uma constante fixa nunca alimentada por dado real). Substituído
  // pela prioridade clínica real já calculada por paciente (RM-26,
  // `med.prioridade`) — sinal real, não fabricado, que efetivamente mede
  // "adequação ao paciente" (o que o nome do componente promete).
  const prioridadeTier = med.prioridade?.tier;
  const adequacaoScore = prioridadeTier === 'preferencial' ? 100
    : prioridadeTier === 'primeira_linha' ? 75
    : prioridadeTier === 'contextual' ? 55
    : 65; // não classificado para este contexto — neutro, nem penaliza nem beneficia
  const c_adequacao: ComponenteScore = {
    nome: 'Adequação ao Paciente',
    peso: 20,
    valor: adequacaoScore,
    descricao: med.prioridade
      ? `Prioridade clínica (RM-26): ${prioridadeTier} — ${med.prioridade.motivo}`
      : 'Prioridade clínica não classificada para este contexto',
  };

  // Dados clínicos preenchidos → mais confiança
  const camposPreenchidos = [
    anamnese?.sinais_vitais?.pa_sistolica,
    anamnese?.sinais_vitais?.fc,
    anamnese?.funcao_renal?.creatinina ?? labNum(anamnese, 'creatinina'),
    anamnese?.funcao_renal?.tfg,
    anamnese?.comorbidades?.length,
    labNum(anamnese, 'hba1c'),
    labNum(anamnese, 'ldl'),
  ].filter(v => v !== undefined && v !== null).length;

  const c_dados_clinicos: ComponenteScore = {
    nome: 'Completude dos Dados Clínicos',
    peso: 15,
    valor: Math.min(100, Math.round((camposPreenchidos / 7) * 100)),
    descricao: `${camposPreenchidos}/7 parâmetros clínicos informados`,
  };

  const nnt = why.beneficio_risco.nnt;
  // NNT ausente (sem valor verificável em fonte primária): pontuação neutra, nunca um valor presumido favorável
  const nntScore = nnt === undefined ? 50 : nnt <= 10 ? 100 : nnt <= 25 ? 80 : nnt <= 50 ? 60 : 40;
  const c_nnt: ComponenteScore = {
    nome: 'Custo-Efetividade (NNT)',
    peso: 10,
    valor: nntScore,
    descricao: nnt === undefined ? 'NNT não disponível em fonte verificada — pontuação neutra' : `NNT ${nnt} — ${why.beneficio_risco.horizonte_tempo}`,
  };

  const componentes = [c_evidencia, c_seguranca, c_adequacao, c_dados_clinicos, c_nnt];
  const score_total = Math.round(
    componentes.reduce((acc, c) => acc + (c.valor * c.peso) / 100, 0)
  );

  let nivel: ExplainabilityScore['nivel'];
  let cor: ExplainabilityScore['cor'];
  let interpretacao: string;

  if (score_total >= 85) { nivel = 'muito_alto'; cor = 'emerald'; interpretacao = 'Recomendação com alta explicabilidade clínica. Evidência sólida, sem contraindicações e dados completos.'; }
  else if (score_total >= 70) { nivel = 'alto'; cor = 'green'; interpretacao = 'Boa explicabilidade. Evidência consistente com ajustes menores necessários.'; }
  else if (score_total >= 55) { nivel = 'moderado'; cor = 'yellow'; interpretacao = 'Explicabilidade moderada. Revisar dados clínicos incompletos ou restrições identificadas.'; }
  else if (score_total >= 40) { nivel = 'baixo'; cor = 'orange'; interpretacao = 'Explicabilidade baixa. Evidência limitada ou contraindicações relevantes. Considerar alternativa.'; }
  else { nivel = 'muito_baixo'; cor = 'red'; interpretacao = 'Explicabilidade muito baixa. Contraindicação ativa ou ausência de dados suficientes. Revisar indicação.'; }

  return {
    score_total,
    nivel,
    cor,
    componentes,
    interpretacao,
    confiavel_para_prescricao: score_total >= 55 && !whyNot.tem_contraindicacao_absoluta,
  };
}

// ══════════════════════════════════════════════════════════════
// ORQUESTRADOR PRINCIPAL
// ══════════════════════════════════════════════════════════════

export function gerarExplainableAIv2(
  med: TherapeuticSuggestion,
  cid: string,
  anamnese?: Anamnesis,
): ExplainableAIv2Result {
  const why         = gerarWHY(med, anamnese);
  const why_not     = gerarWHYNOT(med, anamnese);
  const what_if     = gerarWHATIF(cid, anamnese);
  const alternatives = gerarALTERNATIVAS(cid, anamnese);
  const explainability_score = calcularExplainabilityScore(why, why_not, med, anamnese);

  return {
    why,
    why_not,
    what_if,
    alternatives,
    explainability_score,
    gerado_em: new Date().toISOString(),
    disclaimer: 'Sistema de Suporte à Decisão Clínica (CDSS). Todas as informações são apresentadas como suporte ao raciocínio médico. A decisão clínica final é exclusivamente do médico. Não realizar diagnóstico ou prescrição autônoma.',
  };
}
