// ============================================================
// PRESCREVE-AI — Guideline Update Center
// Atualizações científicas 2025–2026 com impacto clínico
// ============================================================

export type ImpactoClinico = 'baixo' | 'moderado' | 'alto' | 'pratica_mudada';
export type NivelEvidencia = 'A' | 'B' | 'C';
export type GrauRecomendacao = 'I' | 'IIa' | 'IIb' | 'III';
export type AreaEspecialidade =
  | 'cardiologia'
  | 'endocrinologia'
  | 'nefrologia'
  | 'pneumologia'
  | 'psiquiatria'
  | 'infectologia'
  | 'reumatologia';

// ─── Tipos ───────────────────────────────────────────────────

export interface EvidenciaUpdate {
  estudo: string;
  tipo: 'ecr' | 'meta_analise' | 'revisao_sistematica' | 'observacional' | 'consenso';
  n_pacientes?: number;
  ano: number;
  revista?: string;
  doi?: string;
  nivel: NivelEvidencia;
  grau: GrauRecomendacao;
  desfecho: string;
  resultado: string;
}

export interface MudancaRecomendacao {
  id: string;
  topico: string;
  anterior: string | null;        // null = recomendação nova
  novo: string;
  impacto: ImpactoClinico;
  justificativa: string;
  populacao_alvo: string;
  acao_clinica: string;           // O que o médico precisa fazer
  evidencias: EvidenciaUpdate[];
  tags: string[];
}

export interface GuidelineUpdate {
  id: string;
  sigla: string;                  // 'ESC 2025'
  titulo: string;
  sociedade: string;
  area: AreaEspecialidade;
  versao_anterior?: string;
  versao_nova: string;
  data_publicacao: string;
  data_insercao: string;          // quando entrou no sistema
  resumo_executivo: string;
  link_oficial?: string;
  mudancas: MudancaRecomendacao[];
  tags: string[];
  destaque: boolean;              // exibir como featured
}

// ─── Dados ───────────────────────────────────────────────────

export const GUIDELINE_UPDATES: GuidelineUpdate[] = [

  // ════════════════════════════════════════════════════
  // SBC 2026 — Insuficiência Cardíaca (data = mês do fascículo 123(10))
  // ════════════════════════════════════════════════════
  {
    id: 'sbc-ic-2026',
    sigla: 'SBC 2026',
    titulo: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026',
    sociedade: 'Sociedade Brasileira de Cardiologia (SBC)',
    area: 'cardiologia',
    versao_nova: '2026',
    data_publicacao: '2026-10-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Divide a IC em FE reduzida (< 50%) e preservada (≥ 50%). Na reduzida, quatro pilares: IECA/BRA ou ARNI, betabloqueador, antagonista mineralocorticoide e iSGLT2, buscados em até 8 semanas. Na preservada, recomenda iSGLT2 e antagonista mineralocorticoide. Desaconselha restrição intensa de sal e de água no paciente estável. A ESC também tem diretriz de IC publicada em 2026, consultada só em resumo.',
    link_oficial: 'https://doi.org/10.36660/abc.20260830',
    destaque: true,
    tags: ['IC', 'ICC', 'ICFEr', 'ICFEp', 'SGLT-2', 'quarteto', 'BNP'],
    mudancas: [
      {
        id: 'sbcic26-1',
        topico: 'SGLT-2 na ICFEp (FEVE ≥ 50%)',
        anterior: null,
        novo: 'Recomendação forte, certeza alta — iSGLT2 para reduzir morte cardiovascular ou piora da IC',
        impacto: 'pratica_mudada',
        justificativa: 'EMPEROR-Preserved (2021) e DELIVER (2022) demonstraram redução consistente de hospitalização por IC independente de FEVE e presença de DM2.',
        populacao_alvo: 'Pacientes com ICFEp (FEVE ≥ 50%) sintomáticos (NYHA II–III)',
        acao_clinica: 'Iniciar empagliflozina 10 mg/dia ou dapagliflozina 10 mg/dia em todos os pacientes com ICFEp sintomática, independente de DM2',
        evidencias: [
          {
            estudo: 'EMPEROR-Preserved',
            tipo: 'ecr',
            n_pacientes: 5988,
            ano: 2021,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2107038',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Morte CV + hospitalização por IC',
            resultado: 'Redução de 21% no desfecho primário (HR 0,79; IC 0,69–0,90)',
          },
          {
            estudo: 'DELIVER',
            tipo: 'ecr',
            n_pacientes: 6263,
            ano: 2022,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2206286',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Morte CV + hospitalização por IC',
            resultado: 'Redução de 18% no desfecho primário com dapagliflozina (HR 0,82; p<0,001)',
          },
        ],
        tags: ['ICFEp', 'SGLT-2', 'empagliflozina', 'dapagliflozina'],
      },
      {
        id: 'sbcic26-2',
        topico: 'Quatro pilares na IC com FE reduzida (< 50%)',
        anterior: null,
        novo: 'Recomendação forte, certeza alta — IECA/BRA, betabloqueador, antagonista mineralocorticoide e iSGLT2. ARNI no lugar do IECA/BRA se ainda sintomático (forte, certeza moderada)',
        impacto: 'pratica_mudada',
        justificativa: 'Os quatro grupos reduzem morbimortalidade e modificam o curso da doença.',
        populacao_alvo: 'IC sintomática com FEVE < 50%',
        acao_clinica: 'Buscar os quatro pilares em até 8 semanas e reavaliar 7 a 14 dias após alta. Não iniciar antagonista mineralocorticoide com TFG ≤ 30 ou K+ alto',
        evidencias: [],
        tags: ['ICFEr', 'quarteto', 'ARNI', 'SGLT-2'],
      },
      {
        id: 'sbcic26-3',
        topico: 'Antagonista mineralocorticoide na ICFEp',
        anterior: null,
        novo: 'Recomendação forte, certeza alta — espironolactona ou finerenona se TFG > 25 e K+ < 5,0',
        impacto: 'alto',
        justificativa: 'Reduz hospitalizações e eventos de piora da IC.',
        populacao_alvo: 'ICFEp (FEVE ≥ 50%) sintomática, TFG > 25 mL/min/1,73 m² e K+ < 5,0 mEq/L',
        acao_clinica: 'Considerar após conferir TFG e K+, e repetir os dois no seguimento',
        evidencias: [],
        tags: ['ICFEp', 'finerenona', 'espironolactona'],
      },
      {
        id: 'sbcic26-4',
        topico: 'Sal e líquidos na IC estável',
        anterior: null,
        novo: 'Contra restringir a menos de 2 g de sal/dia ou a menos de 1.500 mL/dia de líquidos; evitar excesso (> 7 g de sal/dia)',
        impacto: 'moderado',
        justificativa: 'A diretriz desaconselha a restrição intensa como rotina no paciente estável.',
        populacao_alvo: 'IC crônica estável',
        acao_clinica: 'Orientar a evitar excesso de sal; individualizar líquidos na congestão',
        evidencias: [],
        tags: ['sal', 'restrição hídrica', 'IC'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // SBD 2026, PCDT DM2 2026 e ADA 2027 — diabetes tipo 2 (RM-110)
  // ════════════════════════════════════════════════════
  {
    id: 'sbd-2026',
    sigla: 'SBD 2026',
    titulo: 'Diretriz da Sociedade Brasileira de Diabetes, Ed. 2026',
    sociedade: 'Sociedade Brasileira de Diabetes (SBD)',
    area: 'endocrinologia',
    versao_anterior: '2024',
    versao_nova: '2026',
    data_publicacao: '2026-08-07',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Metformina na base do tratamento se TFGe ≥ 30, com iSGLT2 no risco cardiorrenal e AR GLP-1 ou tirzepatida se IMC ≥ 30, sem depender da HbA1c. iSGLT2 a partir de TFGe 20 e finerenona na doença renal do diabetes. A data de publicação é a da última revisão do capítulo de manejo do DM2.',
    link_oficial: 'https://diretriz.diabetes.org.br/manejo-do-dm2/',
    destaque: true,
    tags: ['DM2', 'metformina', 'iSGLT2', 'GLP-1', 'finerenona', 'HbA1c'],
    mudancas: [
      {
        id: 'sbd26-1',
        topico: 'Escolha do tratamento do DM2',
        anterior: null,
        novo: 'Metformina desde o início se TFGe ≥ 30; iSGLT2 no risco cardiorrenal e AR GLP-1 ou tirzepatida se IMC ≥ 30, independentemente da HbA1c; terapia dupla se HbA1c ≥ 7,5%',
        impacto: 'pratica_mudada',
        justificativa: 'Capítulo de manejo do DM2 (R5, R7, R8 e R9). Difere da ADA 2027, que coloca a metformina, em geral, como terceira linha.',
        populacao_alvo: 'Adultos com DM2',
        acao_clinica: 'Avaliar risco cardiorrenal, IMC e TFGe já na primeira consulta. Metformina: no máximo 1000 mg/dia com TFGe 30–44 e contraindicada abaixo de 30.',
        evidencias: [],
        tags: ['metformina', 'iSGLT2', 'GLP-1', 'tirzepatida'],
      },
      {
        id: 'sbd26-2',
        topico: 'Doença renal do diabetes',
        anterior: null,
        novo: 'iSGLT2 com TFGe ≥ 20 (classe I), mantido abaixo disso até o início da diálise; finerenona com RAC ≥ 30, TFGe ≥ 25 e potássio ≤ 4,8 (classe I); semaglutida com TFGe ≥ 25 e RAC > 100',
        impacto: 'alto',
        justificativa: 'Capítulo de doença renal do diabetes (R9, R11, R12 e R15). Limites por bula: dapagliflozina 25, empagliflozina 20, canagliflozina 45.',
        populacao_alvo: 'DM2 com doença renal crônica',
        acao_clinica: 'Dosar RAC em amostra de urina e TFGe ao menos uma vez por ano, desde o diagnóstico.',
        evidencias: [],
        tags: ['DRC', 'iSGLT2', 'finerenona', 'semaglutida'],
      },
      {
        id: 'sbd26-3',
        topico: 'Metas de HbA1c',
        anterior: null,
        novo: '< 7,0% na maioria dos adultos; 7,0–7,5% no idoso com boa saúde; < 8,5% no idoso frágil',
        impacto: 'moderado',
        justificativa: 'Capítulo de metas de controle glicêmico, Ed. 2026.',
        populacao_alvo: 'Adultos e idosos com DM2',
        acao_clinica: 'Definir a meta pela fragilidade e pelo risco de hipoglicemia.',
        evidencias: [],
        tags: ['HbA1c', 'idoso'],
      },
    ],
  },
  {
    id: 'pcdt-dm2-2026',
    sigla: 'PCDT DM2 2026',
    titulo: 'Protocolo Clínico e Diretrizes Terapêuticas do Diabete Melito Tipo 2',
    sociedade: 'Ministério da Saúde (Conitec)',
    area: 'endocrinologia',
    versao_anterior: '2024',
    versao_nova: '2026',
    data_publicacao: '2026-02-21',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Protocolo do SUS (Portaria SCTIE/MS nº 13, de 21/02/2026). Substitui a portaria de 2024.',
    link_oficial: 'https://www.gov.br/conitec/pt-br/midias/protocolos/2026/pcdt-diabete-melito-tipo-2',
    destaque: false,
    tags: ['DM2', 'SUS', 'metformina', 'contraste iodado'],
    mudancas: [
      {
        id: 'pcdt-dm2-26-1',
        topico: 'Limites da metformina no SUS',
        anterior: null,
        novo: 'No máximo 1 g/dia com TFGe de 30 a 45; contraindicada abaixo de 30 e em quem fará exame com contraste',
        impacto: 'moderado',
        justificativa: 'FDA e ADA não recomendam iniciar abaixo de 45 e pedem a suspensão para contraste só em situações de risco; o ACR não exige suspender por via venosa com TFGe ≥ 30.',
        populacao_alvo: 'DM2 em uso de metformina',
        acao_clinica: 'Suspender antes do exame com contraste e reiniciar após reavaliar a TFGe 48 h depois.',
        evidencias: [],
        tags: ['metformina', 'contraste iodado', 'DRC'],
      },
    ],
  },
  {
    id: 'ada-2027',
    sigla: 'ADA 2027',
    titulo: 'Standards of Care in Diabetes—2027',
    sociedade: 'American Diabetes Association (ADA)',
    area: 'endocrinologia',
    versao_anterior: '2026',
    versao_nova: '2027',
    data_publicacao: '2026-12-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'iSGLT2 e/ou AR GLP-1 precoces no DM2; a metformina passa, em geral, a terceira linha. Seções 2, 4, 8, 9 e 11 conferidas em parte.',
    link_oficial: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13875149/',
    destaque: false,
    tags: ['DM2', 'iSGLT2', 'GLP-1', 'metformina', 'finerenona'],
    mudancas: [
      {
        id: 'ada27-1',
        topico: 'Lugar da metformina no DM2',
        anterior: null,
        novo: 'Em geral, terceira linha, depois de iSGLT2 e/ou AR GLP-1',
        impacto: 'pratica_mudada',
        justificativa: 'Seção 9 da ADA 2027. No Brasil, a SBD 2026 mantém a metformina na base do tratamento se TFGe ≥ 30.',
        populacao_alvo: 'Adultos com DM2',
        acao_clinica: 'No Brasil, seguir a SBD 2026. As duas concordam em não esperar a HbA1c para proteger coração e rim.',
        evidencias: [],
        tags: ['metformina', 'iSGLT2', 'GLP-1'],
      },
      {
        id: 'ada27-2',
        topico: 'iSGLT2 e finerenona juntos',
        anterior: 'ADA 2026: o início simultâneo podia ser considerado (Rec. 11.9)',
        novo: 'Rec. 11.11 e 11.14: iSGLT2 e finerenona juntos se RAC ≥ 100 mg/g e TFGe 30–90',
        impacto: 'moderado',
        justificativa: 'Seção 11 da ADA 2027, lida em parte.',
        populacao_alvo: 'DM2 com DRC e albuminúria',
        acao_clinica: 'Conferir potássio e TFGe antes e 4 semanas depois da finerenona.',
        evidencias: [],
        tags: ['finerenona', 'iSGLT2', 'DRC'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // ABESO 2026, PCDT Osteoporose 2025, ATA gestação 2026 e KDIGO anemia 2026 (RM-110)
  // ════════════════════════════════════════════════════
  {
    id: 'abeso-obesidade-2026',
    sigla: 'ABESO 2026',
    titulo: 'Diretriz Brasileira de Tratamento Farmacológico da Obesidade 2026',
    sociedade: 'Associação Brasileira para o Estudo da Obesidade e da Síndrome Metabólica (ABESO)',
    area: 'endocrinologia',
    versao_nova: '2026',
    data_publicacao: '2026-03-20',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Tratamento com medicamento se IMC ≥ 30, ou ≥ 27 com complicação relacionada à adiposidade. Preferir fármacos de alta potência. Sibutramina não deve ser usada em doença cardiovascular.',
    link_oficial: 'https://abeso.org.br/wp-content/uploads/2026/03/Diretrizes-ABESO_completo_20260320.pdf',
    destaque: false,
    tags: ['obesidade', 'semaglutida', 'tirzepatida', 'sibutramina'],
    mudancas: [
      {
        id: 'abeso26-1',
        topico: 'Quando tratar com medicamento',
        anterior: null,
        novo: 'IMC ≥ 30, ou ≥ 27 com complicação relacionada à adiposidade (classe I, nível A). Com doença cardiovascular, sem diabetes e IMC ≥ 27: semaglutida (classe I, nível B)',
        impacto: 'alto',
        justificativa: 'Recomendações R4 e R13.',
        populacao_alvo: 'Adultos com obesidade ou sobrepeso com complicação',
        acao_clinica: 'Escolher o medicamento pela complicação e pela perda de peso esperada.',
        evidencias: [],
        tags: ['obesidade', 'IMC', 'semaglutida'],
      },
    ],
  },
  {
    id: 'pcdt-osteoporose-2025',
    sigla: 'PCDT Osteoporose 2025',
    titulo: 'Protocolo Clínico e Diretrizes Terapêuticas da Osteoporose',
    sociedade: 'Ministério da Saúde',
    area: 'endocrinologia',
    versao_anterior: '2023',
    versao_nova: '2025',
    data_publicacao: '2025-10-22',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Portaria Conjunta SAES/SECTICS nº 22, de 22/10/2025. Amplia o uso do romosozumabe e exclui a teriparatida no SUS.',
    link_oficial: 'https://www.gov.br/saude/pt-br/assuntos/pcdt/o/osteoporose',
    destaque: false,
    tags: ['osteoporose', 'alendronato', 'ácido zoledrônico', 'romosozumabe', 'SUS'],
    mudancas: [
      {
        id: 'pcdt-osteo25-1',
        topico: 'Romosozumabe na osteoporose grave',
        anterior: null,
        novo: '210 mg SC uma vez por mês, por no máximo 12 meses, para mulher na pós-menopausa com osteoporose grave e falha terapêutica; depois, manter outro tratamento',
        impacto: 'alto',
        justificativa: 'Não usar com hipocalcemia nem com infarto ou AVC no último ano.',
        populacao_alvo: 'Mulher na pós-menopausa com osteoporose grave e falha terapêutica',
        acao_clinica: 'Conferir cálcio e história de infarto ou AVC antes de iniciar.',
        evidencias: [],
        tags: ['romosozumabe', 'osteoporose grave'],
      },
    ],
  },
  {
    id: 'ata-gestacao-2026',
    sigla: 'ATA 2026',
    titulo: 'American Thyroid Association 2026 Guidelines for Thyroid Disease in Preconception, Pregnancy, and Postpartum',
    sociedade: 'American Thyroid Association (ATA)',
    area: 'endocrinologia',
    versao_anterior: '2017',
    versao_nova: '2026',
    data_publicacao: '2026-01-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Substitui a edição de 2017. Só o resumo foi lido e ele não traz números de TSH: consulte o texto completo antes de mudar a conduta. O mês de publicação não foi confirmado.',
    link_oficial: 'https://pubmed.ncbi.nlm.nih.gov/42219800/',
    destaque: false,
    tags: ['tireoide', 'gestação', 'levotiroxina'],
    mudancas: [],
  },
  {
    id: 'kdigo-anemia-2026',
    sigla: 'KDIGO 2026',
    titulo: 'KDIGO 2026 Clinical Practice Guideline for Anemia in CKD',
    sociedade: 'Kidney Disease: Improving Global Outcomes (KDIGO)',
    area: 'nefrologia',
    versao_anterior: '2012',
    versao_nova: '2026',
    data_publicacao: '2026-01-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Novos limiares para iniciar ferro e alvo de hemoglobina abaixo de 11,5 g/dL com agente estimulador da eritropoese.',
    link_oficial: 'https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2026-Anemia-in-CKD-Guideline.pdf',
    destaque: false,
    tags: ['anemia', 'DRC', 'ferro', 'eritropoetina', 'darbepoetina'],
    mudancas: [
      {
        id: 'kdigo-anemia26-1',
        topico: 'Quando iniciar e suspender o ferro',
        anterior: null,
        novo: 'Hemodiálise: iniciar se ferritina ≤ 500 ng/mL e IST ≤ 30% (2D). Sem diálise ou em diálise peritoneal: ferritina < 100 com IST < 40%, ou ferritina 100–299 com IST < 25%. Suspender a rotina se ferritina > 700 ng/mL ou IST ≥ 40%',
        impacto: 'alto',
        justificativa: 'Recomendações 2.1 e 2.3 e pontos de prática do capítulo 2.',
        populacao_alvo: 'Anemia na DRC',
        acao_clinica: 'Dosar ferritina e saturação de transferrina antes de iniciar ferro ou eritropoetina.',
        evidencias: [],
        tags: ['ferro', 'ferritina', 'IST'],
      },
      {
        id: 'kdigo-anemia26-2',
        topico: 'Alvo de hemoglobina com eritropoetina',
        anterior: null,
        novo: 'Manter a hemoglobina abaixo de 11,5 g/dL (1D). Em diálise, iniciar com hemoglobina ≤ 9,0–10,0 g/dL; sem diálise, individualizar',
        impacto: 'alto',
        justificativa: 'Capítulo de agentes estimuladores da eritropoese.',
        populacao_alvo: 'DRC em uso de eritropoetina ou darbepoetina',
        acao_clinica: 'Reduzir a dose se a hemoglobina subir mais de 1 g/dL em 2 a 4 semanas.',
        evidencias: [],
        tags: ['eritropoetina', 'darbepoetina', 'hemoglobina'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // ADA 2026 — Standards of Medical Care in Diabetes (substituída pela ADA 2027)
  // ════════════════════════════════════════════════════
  {
    id: 'ada-2026',
    sigla: 'ADA 2026',
    titulo: 'Standards of Medical Care in Diabetes 2026',
    sociedade: 'American Diabetes Association (ADA)',
    area: 'endocrinologia',
    versao_anterior: '2025',
    versao_nova: '2026',
    data_publicacao: '2026-01-01',
    data_insercao: '2026-01-10',
    resumo_executivo: 'SUBSTITUÍDA pela ADA 2027. Principais revisões do ADA 2026 conferidas no Summary of Revisions (doi 10.2337/dc26-SREV): MCG recomendada desde o diagnóstico em adultos com diabetes em insulina, em terapias não insulínicas que causam hipoglicemia ou em qualquer tratamento em que ajude (Rec. 9.25); sistemas de insulina automatizada (AID) devem ser oferecidos a todos os adultos com DM1 ou DM2 em insulina (Rec. 9.27); dual GIP/GLP-1 RA ou GLP-1 RA com benefício demonstrado em DM2 com ICFEp (Rec. 9.9a/9.9b) e GLP-1 RA com benefício em MASH preferido em DM2 com MASLD/MASH (Rec. 9.12 e 9.13a); início simultâneo de iSGLT2 e nsMRA pode ser considerado em DM2 com RAC ≥ 100 mg/g e TFGe 30–90 sob inibidor do SRAA (Rec. 11.9).',
    destaque: false,
    tags: ['DM2', 'GLP-1', 'tirzepatida', 'MCG', 'AID', 'obesidade', 'ICFEp', 'MASH'],
    mudancas: [
      {
        id: 'ada26-1',
        topico: 'GLP-1 RA e dual GIP/GLP-1 RA em DM2: ICFEp, MASH e dose individualizada na obesidade',
        anterior: 'Texto anterior não transcrito: a Rec. 9.9a é nova em 2026; as Rec. 9.9b, 9.12 e 9.13a foram revisadas e a Rec. 8.20 foi adicionada',
        novo: 'Rec. 9.9a (nova): em DM2 com ICFEp sintomática, usar dual GIP/GLP-1 RA com benefício demonstrado em sintomas e em eventos de IC. Rec. 9.9b: GLP-1 RA com benefício demonstrado em sintomas e/ou eventos de IC. Rec. 9.12 e 9.13a: em DM2 com MASLD/MASH, GLP-1 RA com benefício em MASH é preferido para o manejo glicêmico (dual GIP/GLP-1 RA ou pioglitazona com benefício potencial podem ser considerados). Rec. 8.20 (nova): dose e titulação individualizadas da farmacoterapia da obesidade, equilibrando eficácia, benefícios e tolerabilidade',
        impacto: 'pratica_mudada',
        justificativa: 'Fonte das revisões: ADA, Summary of Revisions: Standards of Care in Diabetes—2026 (doi 10.2337/dc26-SREV). O resumo não estabelece GLP-1 RA como 1ª linha em DM2 com obesidade independente da HbA1c, e a ADA usa a escala de graus A/B/C/E (não "Classe I"). Os ensaios abaixo são evidência de contexto sobre GLP-1 RA/tirzepatida — o resumo não os cita como base destas revisões. SELECT: semaglutida 2,4 mg reduziu MACE em 20% em adultos com obesidade e DCV estabelecida, sem diabetes (população do estudo). SURMOUNT-2: tirzepatida reduziu o peso em 12,8–14,7% (vs 3,2% com placebo) em obesidade + DM2. SURPASS-CVOT: tirzepatida não inferior à dulaglutida em MACE em DM2 + DCV aterosclerótica.',
        populacao_alvo: 'DM2 com ICFEp sintomática; DM2 com MASLD/MASH; DM2 com obesidade em tratamento farmacológico do peso',
        acao_clinica: 'Individualizar a escolha entre GLP-1 RA e dual GIP/GLP-1 RA conforme comorbidades (ICFEp, MASH, DRC), metas de peso e tolerabilidade, e ajustar dose e titulação de forma individualizada (Rec. 8.20)',
        evidencias: [
          {
            estudo: 'SELECT',
            tipo: 'ecr',
            n_pacientes: 17604,
            ano: 2023,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2307563',
            nivel: 'A',
            grau: 'I',
            desfecho: 'MACE (morte CV + IAM + AVC)',
            resultado: 'Redução de 20% em MACE com semaglutida vs. placebo (HR 0,80; IC 0,72–0,90; p<0,001)',
          },
          {
            estudo: 'SURMOUNT-2',
            tipo: 'ecr',
            n_pacientes: 938,
            ano: 2023,
            revista: 'The Lancet',
            doi: '10.1016/S0140-6736(23)01200-X',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Variação percentual do peso corporal em 72 semanas (obesidade + DM2)',
            resultado: 'Tirzepatida 10 mg e 15 mg: −12,8% e −14,7% vs −3,2% com placebo (diferenças −9,6 e −11,6 pontos percentuais; p<0,0001)',
          },
          {
            estudo: 'SURPASS-CVOT',
            tipo: 'ecr',
            n_pacientes: 13165,
            ano: 2025,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2505928',
            nivel: 'A',
            grau: 'I',
            desfecho: 'MACE (morte CV, IAM ou AVC) em DM2 + DCV aterosclerótica, vs dulaglutida',
            resultado: 'Tirzepatida não inferior à dulaglutida: 12,2% vs 13,1% (HR 0,92; IC 95,3% 0,83–1,01; p=0,003 para não inferioridade; p=0,09 para superioridade)',
          },
        ],
        tags: ['GLP-1', 'semaglutida', 'tirzepatida', 'obesidade', 'DM2', 'ICFEp', 'MASH'],
      },
      {
        id: 'ada26-2',
        topico: 'Monitorização Contínua de Glicose (MCG) e insulina automatizada (AID)',
        anterior: 'Texto anterior da Rec. 9.25 não transcrito: foi atualizada em 2026; a Rec. 9.27 foi modificada',
        novo: 'Rec. 9.25: usar MCG desde o início do diabetes e a qualquer momento depois, em adultos com diabetes em insulina, em terapias não insulínicas que possam causar hipoglicemia e em qualquer tratamento em que a MCG auxilie o manejo. Rec. 9.27: sistemas AID devem ser oferecidos a todos os adultos com DM1 ou DM2 em insulina',
        impacto: 'alto',
        justificativa: 'Fonte das revisões: ADA, Summary of Revisions: Standards of Care in Diabetes—2026 (doi 10.2337/dc26-SREV). Evidência de contexto (o resumo não a cita): meta-análise de 12 ECRs (Diabetologia 2024, n=1.248): MCG vs automonitorização reduziu a HbA1c em 0,31% e aumentou o tempo no alvo em 6,4 pontos percentuais; no ECR MOBILE (insulina basal, atenção primária) a HbA1c caiu 0,4% adicional e o tempo no alvo (70–180 mg/dL) subiu 15 pontos percentuais.',
        populacao_alvo: 'Adultos com diabetes (DM1 ou DM2) em insulina, em terapias não insulínicas que possam causar hipoglicemia ou em qualquer tratamento em que a MCG auxilie',
        acao_clinica: 'Oferecer MCG desde o diagnóstico e ao longo do acompanhamento nessas situações; oferecer sistemas AID a todos os adultos em insulina; definir metas de métricas de MCG individualizadas pela condição de saúde (Figura 6.1, 2026)',
        evidencias: [
          {
            estudo: 'Meta-análise de CGM em DM2 (Jancev et al.)',
            tipo: 'meta_analise',
            n_pacientes: 1248,
            ano: 2024,
            revista: 'Diabetologia',
            doi: '10.1007/s00125-024-06107-6',
            nivel: 'A',
            grau: 'I',
            desfecho: 'HbA1c, tempo no alvo (TIR) e tempo abaixo do alvo (TBR)',
            resultado: 'MCG vs automonitorização (12 ECRs): HbA1c −0,31% (IC 95% −0,43 a −0,19); TIR +6,36 pontos percentuais; TBR −0,66; hipoglicemia grave sem diferença significativa (RR 0,66; IC 0,15–3,00)',
          },
          {
            estudo: 'MOBILE',
            tipo: 'ecr',
            n_pacientes: 175,
            ano: 2021,
            revista: 'JAMA',
            doi: '10.1001/jama.2021.7444',
            nivel: 'B',
            grau: 'I',
            desfecho: 'HbA1c em 8 meses (DM2 em insulina basal, sem insulina prandial)',
            resultado: 'MCG vs glicemia capilar: diferença ajustada de HbA1c −0,4% (IC 95% −0,8 a −0,1; p=0,02); tempo no alvo 59% vs 43%',
          },
        ],
        tags: ['MCG', 'CGM', 'AID', 'insulina', 'hipoglicemia'],
      },
      {
        id: 'ada26-3',
        topico: 'Figura 6.1: metas individualizadas passam a incluir métricas de MCG',
        anterior: 'Figura 6.1 apresentava a abordagem individualizada de metas glicêmicas, sem metas individualizadas de métricas de MCG',
        novo: 'Figura 6.1 ampliada para incluir metas individualizadas de métricas de MCG conforme o estado de saúde e outros fatores da pessoa e do tratamento. O Summary of Revisions não registra alteração dos alvos de HbA1c',
        impacto: 'moderado',
        justificativa: 'Fonte: ADA, Summary of Revisions: Standards of Care in Diabetes—2026 (doi 10.2337/dc26-SREV). A versão anterior deste item atribuía à ADA 2026 metas de HbA1c de 6,5–7%, 7–8% e < 6,5% "não tratar" em frágeis; nada disso consta no resumo de revisões, e por isso foi removido. O ACCORD abaixo é evidência histórica de contexto sobre metas intensivas, não uma mudança de 2026.',
        populacao_alvo: 'Todos os pacientes com diabetes — estratificar por idade, fragilidade, comorbidades, expectativa de vida e preferências',
        acao_clinica: 'Definir metas glicêmicas (HbA1c e métricas de MCG, quando em uso) individualmente em cada consulta, conforme a Figura 6.1',
        evidencias: [
          {
            estudo: 'ACCORD',
            tipo: 'ecr',
            n_pacientes: 10251,
            ano: 2008,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa0802743',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Mortalidade em tratamento intensivo vs. padrão',
            resultado: 'Tratamento intensivo (HbA1c < 6%) aumentou mortalidade em 22% — estudo interrompido precocemente',
          },
        ],
        tags: ['HbA1c', 'meta', 'MCG', 'individualização'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // GOLD 2027 — DPOC (RM-110). Data da versão 1.1, a que foi aberta.
  // ════════════════════════════════════════════════════
  {
    id: 'gold-2027',
    sigla: 'GOLD 2027',
    titulo: 'Global Strategy for COPD 2027',
    sociedade: 'Global Initiative for Chronic Obstructive Lung Disease (GOLD)',
    area: 'pneumologia',
    versao_anterior: '2026',
    versao_nova: '2027',
    data_publicacao: '2026-11-20',
    data_insercao: '2026-12-31',
    resumo_executivo: 'Grupos B e E iniciam com LAMA+LABA; no grupo E, considerar terapia tripla se eosinófilos ≥ 300/μL. LABA+ICS não é encorajado na DPOC sem asma. Exacerbação em terapia tripla com eosinófilos ≥ 300/μL: considerar dupilumabe (com bronquite crônica) ou mepolizumabe. Exacerbação: 40 mg de prednisona ou equivalente por 5 dias.',
    link_oficial: 'https://goldcopd.org/wp-content/uploads/2026/11/GOLD-Report-2027-FINAL-v1.1-20Nov2026_WMV.pdf',
    destaque: true,
    tags: ['DPOC', 'GOLD', 'LAMA', 'LABA', 'ICS', 'eosinófilos', 'exacerbação'],
    mudancas: [
      {
        id: 'gold27-1',
        topico: 'Tratamento inicial por grupo',
        anterior: null,
        novo: 'Grupo A: broncodilatador (LAMA). Grupos B e E: LAMA+LABA. Grupo E com eosinófilos ≥ 300/μL: considerar LAMA+LABA+ICS',
        impacto: 'alto',
        justificativa: 'O PCDT da DPOC de 2025 também inicia os grupos B e E com LAMA+LABA. O corte do grupo E diverge: PCDT, ≥ 2 exacerbações moderadas ou ≥ 1 grave; GOLD, ≥ 1 moderada ou grave.',
        populacao_alvo: 'Pacientes com DPOC em início de tratamento',
        acao_clinica: 'Classificar em A, B ou E e pedir eosinófilos antes de considerar corticoide inalatório.',
        evidencias: [],
        tags: ['GOLD grupos', 'LAMA', 'LABA', 'eosinófilos'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // GOLD 2026 — DPOC
  // ════════════════════════════════════════════════════
  {
    id: 'gold-2026',
    sigla: 'GOLD 2026',
    titulo: 'Global Strategy for COPD 2026',
    sociedade: 'Global Initiative for Chronic Obstructive Lung Disease (GOLD)',
    area: 'pneumologia',
    versao_anterior: '2025',
    versao_nova: '2026',
    data_publicacao: '2025-11-01',
    data_insercao: '2025-11-15',
    resumo_executivo: 'O grupo E passou a incluir quem teve 1 exacerbação moderada no ano anterior (antes, 2 moderadas ou 1 hospitalização). A classificação A/B/E existe desde a GOLD 2023. O PCDT brasileiro de 2025 mantém 2 moderadas ou 1 grave. Dupla broncodilatação LAMA+LABA nos grupos B e E. Já existe a edição 2027.',
    destaque: false,
    tags: ['DPOC', 'GOLD', 'LAMA', 'LABA', 'ICS', 'eosinófilos', 'exacerbação'],
    mudancas: [
      {
        id: 'gold26-1',
        topico: 'Grupo E: corte de exacerbações mais baixo',
        anterior: 'Grupo E com ≥ 2 exacerbações moderadas ou ≥ 1 hospitalização no ano anterior',
        novo: 'Grupo E com ≥ 1 exacerbação moderada ou grave no ano anterior',
        impacto: 'pratica_mudada',
        justificativa: 'O PCDT brasileiro da DPOC (2025) mantém ≥ 2 moderadas ou ≥ 1 grave em 12 meses: os dois critérios convivem.',
        populacao_alvo: 'Todos os pacientes com DPOC ao diagnóstico e em reavaliações anuais',
        acao_clinica: 'Classificar pelo PCDT 2025 (≥ 2 moderadas ou ≥ 1 grave) e reconsiderar quem teve 1 moderada (GOLD 2026). Grupo E → iniciar LAMA+LABA, com ICS conforme eosinófilos',
        evidencias: [
          {
            estudo: 'IMPACT',
            tipo: 'ecr',
            n_pacientes: 10355,
            ano: 2018,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa1713901',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Exacerbações moderadas-graves',
            resultado: 'Tríplice (FF/UMEC/VI) x LABA+ICS: 0,91 x 1,07 exacerbação moderada ou grave por ano (RR 0,85; redução de 15%). Também houve menos exacerbações que com LAMA+LABA',
          },
        ],
        tags: ['GOLD grupos', 'classificação', 'exacerbador', 'algoritmo'],
      },
      {
        id: 'gold26-2',
        topico: 'ICS: uso guiado por eosinófilos no sangue',
        anterior: 'ICS em grupo C/D independente de eosinófilos',
        novo: 'ICS indicado apenas se eosinófilos ≥ 300 células/μL (OU ≥ 100 + exacerbações repetidas). Descontinuar se < 100 células/μL',
        impacto: 'alto',
        justificativa: 'Análises pooladas confirmam que benefício do ICS está restrito a inflamação eosinofílica. Uso sem indicação aumenta risco de pneumonia sem benefício em exacerbações.',
        populacao_alvo: 'Grupo GOLD E em consideração para ICS na tríplice terapia',
        acao_clinica: 'Solicitar eosinófilos no hemograma antes de adicionar ICS. Manter ICS se ≥ 300/μL. Revisar e suspender ICS se < 100/μL',
        evidencias: [
          {
            estudo: 'SUNSET',
            tipo: 'ecr',
            n_pacientes: 1053,
            ano: 2018,
            revista: 'Am J Resp Crit Care Med',
            doi: '10.1164/rccm.201803-0405OC',
            nivel: 'A',
            grau: 'I',
            desfecho: 'VEF1 pré-broncodilatador e exacerbações após retirada de ICS (DPOC sem exacerbações frequentes em terapia tripla)',
            resultado: 'Retirada do ICS: queda de 26 mL no VEF1 (IC 95% −53 a 1 mL; margem de não inferioridade −50 mL não atendida) e exacerbações sem diferença (razão de taxas 1,08; IC 0,83–1,40); com eosinófilos ≥ 300/μL houve maior perda de função pulmonar e risco de exacerbação',
          },
        ],
        tags: ['ICS', 'eosinófilos', 'biomarcador', 'pneumonia', 'DPOC'],
      },
      {
        id: 'gold26-3',
        topico: 'Vareniclina para cessação do tabagismo — Grau atualizado',
        anterior: 'Recomendada com evidência moderada',
        novo: 'Classe I-A — Vareniclina é o tratamento farmacológico mais eficaz para cessação do tabagismo em DPOC',
        impacto: 'moderado',
        justificativa: 'Meta-análise 2024 de 61 ECRs: vareniclina aumenta taxa de abstinência em 2,5× vs. placebo e 1,5× vs. bupropiona em DPOC. Sem aumento confirmado de risco CV.',
        populacao_alvo: 'Todos os pacientes com DPOC que fumam atualmente',
        acao_clinica: 'Oferecer vareniclina a TODOS os pacientes tabagistas com DPOC. Iniciar 0,5 mg/dia × 3 dias → 0,5 mg 2×/dia × 4 dias → 1 mg 2×/dia × 12 semanas',
        evidencias: [
          {
            estudo: 'EAGLES',
            tipo: 'ecr',
            n_pacientes: 8144,
            ano: 2016,
            revista: 'Lancet',
            doi: '10.1016/S0140-6736(16)30272-0',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Abstinência em 9–12 semanas e eventos neuropsiquiátricos',
            resultado: 'Vareniclina superior a bupropiona e nicotina sem aumento de eventos neuropsiquiátricos graves',
          },
        ],
        tags: ['vareniclina', 'tabagismo', 'cessação', 'DPOC'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // KDIGO 2024 — DRC / Doença Renal Crônica
  // RM-110: "KDIGO 2025" de DRC não existe; a edição vigente é a de 2024. A KDIGO usa graus 1A a 2D, não classes I/IIa.
  // ════════════════════════════════════════════════════
  {
    id: 'kdigo-2024',
    sigla: 'KDIGO 2024',
    titulo: 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of CKD',
    sociedade: 'Kidney Disease: Improving Global Outcomes (KDIGO)',
    area: 'nefrologia',
    versao_anterior: '2012',
    versao_nova: '2024',
    data_publicacao: '2024-03-01',
    data_insercao: '2025-03-20',
    link_oficial: 'https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf',
    resumo_executivo: 'iSGLT2 na DRC com ou sem DM2, a partir de TFGe 20. Finerenona no DM2 com albuminúria persistente apesar de IECA ou BRA. Pressão sistólica abaixo de 120 mmHg, se tolerada, com medida padronizada.',
    destaque: false,
    tags: ['DRC', 'CKD', 'SGLT-2', 'finerenona', 'nefroproteção', 'albuminúria', 'TFG'],
    mudancas: [
      {
        id: 'kdigo24-1',
        topico: 'iSGLT2 na DRC com ou sem DM2',
        anterior: 'iSGLT2 indicado em DRC + DM2 com TFGe ≥ 20',
        novo: 'DM2 com DRC e TFGe ≥ 20 (1A). Sem DM2: TFGe ≥ 20 com RAC ≥ 200 mg/g ou insuficiência cardíaca (1A); TFGe 20–45 com RAC < 200 (2B). Não suspender só porque a TFGe caiu abaixo de 20',
        impacto: 'pratica_mudada',
        justificativa: 'DAPA-CKD (dapagliflozina) e EMPA-KIDNEY (empagliflozina): benefício renal demonstrado independente de diabetes. Desfecho primário: −39% no DAPA-CKD (HR 0,61) e −28% no EMPA-KIDNEY (HR 0,72).',
        populacao_alvo: 'DRC com TFGe ≥ 20 e DM2, RAC ≥ 200 mg/g ou insuficiência cardíaca',
        acao_clinica: 'Iniciar empagliflozina 10 mg/dia com TFGe ≥ 20 ou dapagliflozina 10 mg/dia com TFGe ≥ 25. Manter até o início da diálise, se tolerado',
        evidencias: [
          {
            estudo: 'DAPA-CKD',
            tipo: 'ecr',
            n_pacientes: 4304,
            ano: 2020,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2024816',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Declínio sustentado TFG ≥ 50%, DRT ou morte renal/CV',
            resultado: 'Redução de 39% no desfecho primário (HR 0,61; p<0,001). 33% sem DM2 — benefício similar',
          },
          {
            estudo: 'EMPA-KIDNEY',
            tipo: 'ecr',
            n_pacientes: 6609,
            ano: 2023,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2204233',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Progressão da DRC ou morte CV',
            resultado: 'Empagliflozina reduziu progressão em 28% (HR 0,72; p<0,001), incluindo TFG 20–45',
          },
        ],
        tags: ['SGLT-2', 'dapagliflozina', 'empagliflozina', 'DRC', 'sem-DM2', 'DAPA-CKD'],
      },
      {
        id: 'kdigo24-2',
        topico: 'Finerenona no algoritmo de DRC + DM2',
        anterior: 'Não incluída na edição de 2012',
        novo: 'Antagonista mineralocorticoide não esteroidal no DM2 com TFGe > 25, potássio normal e RAC > 30 mg/g apesar de IECA ou BRA na dose máxima tolerada (2A)',
        impacto: 'alto',
        justificativa: 'FIDELITY (análise conjunta de FIDELIO-DKD e FIGARO-DKD): finerenona reduziu progressão renal em 23% e eventos CV em 14%, sobre bloqueio do sistema renina-angiotensina.',
        populacao_alvo: 'DM2 com RAC ≥ 30 mg/g, TFGe ≥ 25 e potássio ≤ 4,8 mmol/L (4,8–5,0 só com monitoramento extra; > 5,0 não iniciar), em uso de IECA ou BRA',
        acao_clinica: 'Iniciar com 10 mg/dia se TFGe 25–59 ou 20 mg/dia se TFGe ≥ 60. Dosar potássio e TFGe em 4 semanas',
        evidencias: [
          {
            estudo: 'FIDELITY (pooled)',
            tipo: 'meta_analise',
            n_pacientes: 13026,
            ano: 2022,
            revista: 'Eur Heart J',
            doi: '10.1093/eurheartj/ehab777',
            nivel: 'A',
            grau: 'IIa',
            desfecho: 'Composto renal + composto CV',
            resultado: 'Finerenona: −23% eventos renais (HR 0,77) e −14% eventos CV (HR 0,86) vs. placebo',
          },
        ],
        tags: ['finerenona', 'MRA não-esteroide', 'DRC', 'DM2', 'hipercalemia'],
      },
      {
        id: 'kdigo24-3',
        topico: 'Meta de PA em DRC: < 120 mmHg sistólica',
        anterior: '< 130/80 mmHg como meta geral em DRC',
        novo: 'PAS < 120 mmHg, se tolerada, com medida padronizada (2B)',
        impacto: 'moderado',
        justificativa: 'Análise de subgrupo do SPRINT em DRC: meta < 120 mmHg reduziu eventos CV em 27% sem deterioração adicional da TFG em curto prazo. Benefício risco-dependente.',
        populacao_alvo: 'Adultos com DRC e pressão alta',
        acao_clinica: 'Titular anti-hipertensivos para PA sistólica < 120 mmHg se tolerado (sem hipotensão ortostática ou creatinina ↑ > 30% com IECA). Revisar em 4 semanas',
        evidencias: [
          {
            estudo: 'SPRINT CKD subgroup',
            tipo: 'observacional',
            n_pacientes: 2646,
            ano: 2017,
            revista: 'JASN',
            doi: '10.1681/ASN.2017020148',
            nivel: 'B',
            grau: 'IIa',
            desfecho: 'Eventos CV e progressão de DRC',
            resultado: 'Meta < 120 mmHg: −27% eventos CV (HR 0,73) sem aumento de DRT ou declínio de TFG ≥ 50%',
          },
        ],
        tags: ['PA', 'meta pressórica', 'DRC', 'SPRINT', '120 mmHg'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // DBHA 2025 — Hipertensão (RM-110; data = mês do fascículo 122(9); o dia 01 é preenchimento)
  // A DBHA gradua por GRADE (forte/fraca + certeza); a força vai no texto, sem converter para classe I–III.
  // ════════════════════════════════════════════════════
  {
    id: 'dbha-2025',
    sigla: 'DBHA 2025',
    titulo: 'Diretriz Brasileira de Hipertensão Arterial – 2025',
    sociedade: 'SBC / SBN / SBH',
    area: 'cardiologia',
    versao_anterior: '2020',
    versao_nova: '2025',
    data_publicacao: '2025-09-01',
    data_insercao: '2026-12-31',
    resumo_executivo: 'Meta de PA < 130/80 mmHg para os hipertensos em geral, qualquer que seja o risco cardiovascular. Pré-hipertensão passa a ser 120–139 e/ou 80–89 mmHg. A maioria começa com dois medicamentos em dose baixa, de preferência em um só comprimido.',
    link_oficial: 'https://doi.org/10.36660/abc.20250624',
    destaque: false,
    tags: ['hipertensão', 'meta pressórica', 'pré-hipertensão', 'terapia combinada'],
    mudancas: [
      {
        id: 'dbha25-1',
        topico: 'Classificação: pré-hipertensão ampliada',
        anterior: 'PA de 120–129 e/ou 80–84 mmHg era considerada normal (DBHA 2020)',
        novo: 'Pré-hipertensão: 120–139 e/ou 80–89 mmHg. Hipertensão continua em ≥ 140/90 mmHg',
        impacto: 'moderado',
        justificativa: 'Identificar cedo quem está em risco e agir antes da progressão para hipertensão.',
        populacao_alvo: 'Adultos',
        acao_clinica: 'PA ≥ 120/80: medidas não medicamentosas. PA 130–139/80–89 com alto risco: medicamento após 3 meses dessas medidas. PA ≥ 140/90: iniciar medicamento (recomendações fortes, certeza alta)',
        evidencias: [],
        tags: ['classificação', 'pré-hipertensão'],
      },
      {
        id: 'dbha25-2',
        topico: 'Meta de tratamento e início com dois medicamentos',
        anterior: null,
        novo: 'Meta < 130/80 mmHg em qualquer risco (forte, certeza alta); se não tolerar, o valor mais baixo tolerado (forte, certeza moderada). Início com associação dupla em dose baixa na maioria (forte, certeza moderada)',
        impacto: 'alto',
        justificativa: 'Recomendações dos capítulos 5 e 7 da DBHA 2025.',
        populacao_alvo: 'Adultos com hipertensão. Gestantes têm conduta própria',
        acao_clinica: 'Combinar IECA ou BRA com bloqueador de canal de cálcio ou tiazídico. Considerar um só medicamento em: 130–139/80–89 com alto risco, estágio 1 de baixo risco, frágeis, 80 anos ou mais e hipotensão ortostática sintomática (fraca, certeza baixa)',
        evidencias: [],
        tags: ['meta pressórica', 'terapia combinada'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // SBC 2025 — Dislipidemias (data = mês do fascículo 122(9))
  // ════════════════════════════════════════════════════
  {
    id: 'sbc-prev-2025',
    sigla: 'SBC 2025',
    titulo: 'Diretriz Brasileira de Dislipidemias e Prevenção da Aterosclerose – 2025',
    sociedade: 'Sociedade Brasileira de Cardiologia (SBC)',
    area: 'cardiologia',
    versao_anterior: '2017',
    versao_nova: '2025',
    data_publicacao: '2025-09-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Cria a categoria de risco extremo, com meta de LDL-c < 40 mg/dL, e mantém < 50 mg/dL no muito alto risco. Usa o escore PREVENT, recomenda estatina de alta intensidade com ezetimiba desde o início a partir do alto risco e ácido bempedoico para intolerantes a estatina fora da meta. O escore de cálcio (CAC) ajuda a reclassificar o risco intermediário.',
    link_oficial: 'https://doi.org/10.36660/abc.20250640',
    destaque: false,
    tags: ['prevenção CV', 'LDL', 'estatina', 'ácido bempedoico', 'CAC', 'risco CV'],
    mudancas: [
      {
        id: 'sbc25-1',
        topico: 'Metas de LDL-c por categoria de risco',
        anterior: 'Alto risco: < 70 mg/dL · Muito alto: < 50 mg/dL',
        novo: 'Baixo: < 115 mg/dL · Intermediário: < 100 mg/dL · Alto: < 70 mg/dL · Muito alto: < 50 mg/dL · Extremo: < 40 mg/dL',
        impacto: 'alto',
        justificativa: 'Dados do FOURIER (evolocumabe) e ODYSSEY OUTCOMES (alirocumabe) sustentam redução adicional de eventos CV com LDL-c < 40 mg/dL em pacientes com DCV + comorbidade de alto risco.',
        populacao_alvo: 'Risco extremo: múltiplos eventos cardiovasculares maiores, ou 1 evento maior com 2 ou mais condições de alto risco',
        acao_clinica: 'Identificar pacientes em risco extremo. Adicionar evolocumabe ou alirocumabe se LDL-c > 40 mg/dL apesar de estatina alta intensidade + ezetimiba',
        evidencias: [
          {
            estudo: 'FOURIER',
            tipo: 'ecr',
            n_pacientes: 27564,
            ano: 2017,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa1615664',
            nivel: 'A',
            grau: 'I',
            desfecho: 'MACE',
            resultado: 'Evolocumabe reduziu LDL-c em 59% (59→30 mg/dL) e MACE em 15% (HR 0,85; p<0,001)',
          },
        ],
        tags: ['LDL', 'meta', 'evolocumabe', 'alirocumabe', 'PCSK9', 'risco extremo'],
      },
      {
        id: 'sbc25-2',
        topico: 'Ácido bempedoico em intolerantes a estatina',
        anterior: 'Não incluído',
        novo: 'Recomendação forte, certeza alta — ácido bempedoico em intolerantes a estatina que não atingem a meta apesar da ezetimiba',
        impacto: 'moderado',
        justificativa: 'CLEAR Outcomes trial (2023): ácido bempedoico 180 mg/dia reduziu MACE em 13% (HR 0,87; p=0,004) em pacientes com intolerância a estatinas, com redução de LDL de 21%.',
        populacao_alvo: 'Pacientes de alto/muito alto risco CV com intolerância documentada a ≥ 2 estatinas',
        acao_clinica: 'Prescrever ácido bempedoico 180 mg/dia em substituição ou combinado com ezetimiba em intolerantes a estatinas. Monitorar ácido úrico (risco de gota)',
        evidencias: [
          {
            estudo: 'CLEAR Outcomes',
            tipo: 'ecr',
            n_pacientes: 13970,
            ano: 2023,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa2215024',
            nivel: 'A',
            grau: 'I',
            desfecho: 'MACE em intolerantes a estatinas',
            resultado: 'Bempedoico: −21% LDL-c e −13% MACE vs. placebo (HR 0,87; IC 0,79–0,96; p=0,004)',
          },
        ],
        tags: ['bempedoico', 'intolerância estatina', 'LDL', 'prevenção CV'],
      },
      {
        id: 'sbc25-3',
        topico: 'Escore de cálcio coronário (CAC) em risco intermediário',
        anterior: 'CAC mencionado como opcional',
        novo: 'CAC, quando disponível, no risco intermediário com mais de 40 anos e LDL-c de 70 a 159 mg/dL. CAC > 100 UA ou percentil > 75: alto risco. CAC > 300 UA: muito alto risco',
        impacto: 'moderado',
        justificativa: 'Multi-Ethnic Study of Atherosclerosis (MESA): o escore de cálcio coronário prediz eventos coronarianos de forma independente dos fatores de risco tradicionais e melhora a discriminação do risco em quatro grupos étnico-raciais; escores altos concentram o risco, apoiando restringir a estatina a quem tem CAC > 0.',
        populacao_alvo: 'Risco intermediário, idade > 40 anos, LDL-c de 70 a 159 mg/dL',
        acao_clinica: 'Solicitar CAC quando a decisão de iniciar estatina não for clara e reclassificar o risco pelo resultado; a meta de LDL segue a nova categoria',
        evidencias: [
          {
            estudo: 'MESA',
            tipo: 'observacional',
            n_pacientes: 6722,
            ano: 2008,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa072100',
            nivel: 'B',
            grau: 'IIa',
            desfecho: 'Eventos coronarianos incidentes por faixa de CAC (mediana de seguimento 3,8 anos)',
            resultado: 'Risco ajustado de evento coronariano 7,7× maior com CAC 101–300 e 9,7× maior com CAC > 300 vs CAC = 0 (p<0,001); o escore de cálcio acrescentou valor preditivo aos fatores de risco padrão',
          },
        ],
        tags: ['CAC', 'cálcio coronário', 'estratificação', 'estatina', 'risco intermediário'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // GINA 2026 — Asma (RM-110). Lido o resumo executivo publicado no Eur Respir J 2026;68.
  // Mês e dia da publicação não confirmados: 01/01 é preenchimento.
  // ════════════════════════════════════════════════════
  {
    id: 'gina-2026',
    sigla: 'GINA 2026',
    titulo: 'Global Strategy for Asthma Management 2026',
    sociedade: 'Global Initiative for Asthma (GINA)',
    area: 'pneumologia',
    versao_anterior: '2025',
    versao_nova: '2026',
    data_publicacao: '2026-01-01',
    data_insercao: '2026-12-31',
    resumo_executivo: 'Contra tratamento só com SABA. Corticoide inalatório-formoterol é o alívio preferido e passa a ser opção sob demanda também de 6 a 11 anos nas etapas 1–2. Procurar atendimento se > 12 inalações em 24 h (≥ 12 anos) ou > 8 (6 a 11 anos). Crise moderada ou grave: corticoide sistêmico na 1ª hora; oxigênio se SpO2 < 92%. O mês de publicação não foi confirmado.',
    link_oficial: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13852692/',
    destaque: true,
    tags: ['asma', 'ICS-formoterol', 'SABA', 'crise asmática'],
    mudancas: [
      {
        id: 'gina26-1',
        topico: 'Limite de inalações de alívio',
        anterior: 'Dose máxima diária de inalações',
        novo: 'Procurar atendimento se passar de 12 inalações em 24 h (≥ 12 anos) ou de 8 (6 a 11 anos)',
        impacto: 'alto',
        justificativa: 'O PCDT brasileiro da Asma (Portaria Conjunta SAES/SCTIE nº 43, de 24/03/2026) mantém o máximo de 12 inalações por dia.',
        populacao_alvo: 'Pacientes com asma em uso de budesonida-formoterol como alívio',
        acao_clinica: 'Orientar o máximo de 12 inalações por dia e a procura de atendimento se precisar de mais.',
        evidencias: [],
        tags: ['budesonida-formoterol', 'alívio', 'asma'],
      },
    ],
  },

  // ════════════════════════════════════════════════════
  // GINA 2025 — Asma
  // ════════════════════════════════════════════════════
  {
    id: 'gina-2025',
    sigla: 'GINA 2025',
    titulo: 'Global Strategy for Asthma Management 2025',
    sociedade: 'Global Initiative for Asthma (GINA)',
    area: 'pneumologia',
    versao_anterior: '2024',
    versao_nova: '2025',
    data_publicacao: '2025-05-01',
    data_insercao: '2025-05-15',
    resumo_executivo: 'GINA 2025 mantém ICS-formoterol como resgate em todos os passos. Novidade: dupixentabe (dupilumabe) incluído no passo 5 para asma eosinofílica grave não controlada. Atualização das metas de controle incluindo função pulmonar pós-broncodilatador. Precauções com SABA mais enfatizadas.',
    destaque: false,
    tags: ['asma', 'SMART', 'ICS-formoterol', 'dupilumabe', 'biológico', 'eosinofílica'],
    mudancas: [
      {
        id: 'gina25-1',
        topico: 'Dupilumabe (anti-IL4/IL13) no passo 5',
        anterior: 'Biológicos (omalizumabe, mepolizumabe) no passo 5 sem hierarquia clara',
        novo: 'Dupilumabe é uma das opções de biológico no passo 5; escolher conforme fenótipo, biomarcadores e comorbidades',
        impacto: 'alto',
        justificativa: 'LIBERTY ASTHMA QUEST: 47,7% menos exacerbações graves que com placebo; VEF₁ +0,32 L em relação ao início do estudo (+0,14 L contra placebo).',
        populacao_alvo: 'Asma grave não controlada (≥ 2 exacerbações/ano em uso de ICS alta dose + LABA) com eosinófilos ≥ 300/μL ou FeNO ≥ 25 ppb',
        acao_clinica: 'Encaminhar para especialista em asma grave. Dupilumabe 200 mg SC a cada 2 semanas. Monitorar eosinófilos — pode aumentar transitoriamente nas primeiras semanas',
        evidencias: [
          {
            estudo: 'LIBERTY ASTHMA QUEST',
            tipo: 'ecr',
            n_pacientes: 1902,
            ano: 2018,
            revista: 'NEJM',
            doi: '10.1056/NEJMoa1804092',
            nivel: 'A',
            grau: 'I',
            desfecho: 'Exacerbações graves anuais',
            resultado: 'Exacerbações graves: 0,46 x 0,87 por ano (47,7% menos que com placebo)',
          },
        ],
        tags: ['dupilumabe', 'biológico', 'asma grave', 'eosinofílica', 'IL-4', 'IL-13'],
      },
    ],
  },

  // ABP 2026 — Depressão maior
  {
    id: 'abp-tdm-2026',
    sigla: 'ABP 2026',
    titulo: 'Brazilian Psychiatric Association guidelines for pharmacological treatment of major depressive disorder',
    sociedade: 'Associação Brasileira de Psiquiatria',
    area: 'psiquiatria',
    versao_anterior: 'ABP 2009',
    versao_nova: 'ABP 2026',
    data_publicacao: '2026-05-01',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Primeira atualização brasileira desde 2009, com graduação GRADE a partir de 40 revisões. Trata só de medicamentos em adultos.',
    link_oficial: 'https://doi.org/10.47626/1516-4446-2026-4911',
    destaque: true,
    tags: ['depressão', 'ABP', 'Brasil'],
    mudancas: [
      {
        id: 'abp-agudo',
        topico: 'Fase aguda',
        anterior: null,
        novo: 'Melhor certeza no conjunto de desfechos: ISRS, mirtazapina e vortioxetina; venlafaxina com certeza alta para resposta',
        impacto: 'alto',
        justificativa: 'Tricíclicos tiveram certeza menor de tolerabilidade.',
        populacao_alvo: 'Adultos com depressão maior',
        acao_clinica: 'Começar por ISRS e escolher pelo perfil de efeitos adversos.',
        evidencias: [],
        tags: ['ISRS'],
      },
      {
        id: 'abp-adjuvante',
        topico: 'Adjuvantes',
        anterior: null,
        novo: 'Antipsicótico atípico com certeza moderada; benzodiazepínico só para ansiedade ou insônia por até 4 semanas',
        impacto: 'alto',
        justificativa: 'Certeza menor para hipnóticos Z, anti-inflamatórios e dopaminérgicos.',
        populacao_alvo: 'Resposta parcial',
        acao_clinica: 'Definir data de retirada do benzodiazepínico na prescrição.',
        evidencias: [],
        tags: ['adjuvante', 'benzodiazepínico'],
      },
      {
        id: 'abp-manutencao',
        topico: 'Manutenção',
        anterior: null,
        novo: 'ISRS e IRSN são as opções com apoio mais consistente',
        impacto: 'moderado',
        justificativa: 'Certeza moderada para prevenção de recaída e aceitabilidade.',
        populacao_alvo: 'Adultos em remissão',
        acao_clinica: 'Manter o fármaco que levou à remissão.',
        evidencias: [],
        tags: ['manutenção'],
      },
    ],
  },

  // CANMAT 2023 — Depressão maior (usa linhas e níveis 1 a 4, não classes I–III)
  {
    id: 'canmat-tdm-2023',
    sigla: 'CANMAT 2023',
    titulo: 'CANMAT 2023 Update on Clinical Guidelines for Management of Major Depressive Disorder in Adults',
    sociedade: 'Canadian Network for Mood and Anxiety Treatments',
    area: 'psiquiatria',
    versao_anterior: 'CANMAT 2016',
    versao_nova: 'CANMAT 2023 (publicada em 2024)',
    data_publicacao: '2024-05-06',
    data_insercao: '2026-12-30',
    resumo_executivo: 'Atualiza a edição de 2016. Psicoterapia preferida na depressão leve; psicoterapia estruturada ou antidepressivo na moderada; combinação na grave. A CANMAT usa linhas de tratamento e níveis 1 a 4, não classes I a III. Corrigendum publicado em 2025.',
    link_oficial: 'https://doi.org/10.1177/07067437241245384',
    destaque: true,
    tags: ['depressão', 'antidepressivo', 'CANMAT'],
    mudancas: [
      {
        id: 'canmat-manutencao',
        topico: 'Duração da manutenção',
        anterior: '6 a 9 meses após remissão',
        novo: '6 a 12 meses após remissão; 2 anos ou mais com fatores de risco de recorrência',
        impacto: 'moderado',
        justificativa: 'Meta-regressão mostrou benefício adicional em relação a parar antes de 6 meses.',
        populacao_alvo: 'Adultos em remissão com antidepressivo',
        acao_clinica: 'Combinar o prazo de manutenção já na remissão e rever fatores de risco.',
        evidencias: [],
        tags: ['manutenção'],
      },
      {
        id: 'canmat-resposta-precoce',
        topico: 'Sem melhora em 4 semanas',
        anterior: null,
        novo: 'Melhora menor que 20% em 4 semanas: aumentar a dose ou trocar o antidepressivo',
        impacto: 'alto',
        justificativa: 'Sem melhora precoce, a chance de resposta em 8 a 12 semanas é baixa.',
        populacao_alvo: 'Adultos em fase aguda',
        acao_clinica: 'Aplicar escala (ex.: PHQ-9) no início e em 4 semanas.',
        evidencias: [],
        tags: ['PHQ-9', 'ajuste de dose'],
      },
      {
        id: 'canmat-adjuvante',
        topico: 'Medicamento adjuvante',
        anterior: null,
        novo: '1ª linha: aripiprazol 2–10 mg ou brexpiprazol 0,5–2 mg. 2ª linha inclui quetiapina XR 150–300 mg, lítio (0,5–0,8 mmol/L), bupropiona, escetamina intranasal e cetamina IV',
        impacto: 'alto',
        justificativa: 'Lista revista em relação a 2016, com uso mais cedo após resposta limitada ao 1º ou 2º antidepressivo.',
        populacao_alvo: 'Resposta parcial a antidepressivo',
        acao_clinica: 'Considerar adjuvante em vez de trocas sucessivas quando houve resposta parcial.',
        evidencias: [],
        tags: ['adjuvante', 'depressão resistente'],
      },
      {
        id: 'canmat-exercicio',
        topico: 'Exercício supervisionado',
        anterior: null,
        novo: '1ª linha na depressão leve e adjuvante de 2ª linha na moderada (30–40 min, 3–4 vezes por semana, por 9 semanas ou mais)',
        impacto: 'moderado',
        justificativa: 'Recomendação da edição 2023; há crítica publicada em 2026 (Can J Psychiatry 71(10):755).',
        populacao_alvo: 'Depressão leve a moderada',
        acao_clinica: 'Prescrever dose e frequência de exercício, com supervisão.',
        evidencias: [],
        tags: ['exercício'],
      },
    ],
  },

];

// ─── Helpers ─────────────────────────────────────────────────

export const IMPACTO_META: Record<ImpactoClinico, {
  label: string;
  cls: string;
  dot: string;
  descricao: string;
}> = {
  baixo:          { label: 'Baixo impacto',       cls: 'bg-slate-100  text-slate-600',  dot: 'bg-slate-400',  descricao: 'Mudança de detalhe ou contexto' },
  moderado:       { label: 'Impacto moderado',     cls: 'bg-blue-100   text-blue-700',   dot: 'bg-blue-500',   descricao: 'Ajuste de dose, meta ou indicação secundária' },
  alto:           { label: 'Alto impacto',         cls: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500', descricao: 'Nova indicação ou contraindicação importante' },
  pratica_mudada: { label: 'Prática mudada',       cls: 'bg-red-100    text-red-700',    dot: 'bg-red-500',    descricao: 'Mudança fundamental no padrão de tratamento' },
};

export const AREA_META: Record<AreaEspecialidade, { label: string; cls: string }> = {
  cardiologia:   { label: 'Cardiologia',   cls: 'bg-slate-100  text-slate-700'    },
  endocrinologia:{ label: 'Endocrinologia',cls: 'bg-purple-100  text-purple-700' },
  nefrologia:    { label: 'Nefrologia',    cls: 'bg-cyan-100   text-cyan-700'   },
  pneumologia:   { label: 'Pneumologia',   cls: 'bg-sky-100    text-sky-700'    },
  psiquiatria:   { label: 'Psiquiatria',   cls: 'bg-indigo-100 text-indigo-700' },
  infectologia:  { label: 'Infectologia',  cls: 'bg-green-100  text-green-700'  },
  reumatologia:  { label: 'Reumatologia',  cls: 'bg-amber-100  text-amber-700'  },
};

export const NIVEL_COLOR: Record<string, string> = {
  A: 'bg-green-100 text-green-700 border-green-300',
  B: 'bg-blue-100  text-blue-700  border-blue-300',
  C: 'bg-slate-100 text-slate-600 border-slate-300',
};

export const GRAU_COLOR: Record<string, string> = {
  I:   'bg-indigo-100 text-indigo-700 border-indigo-300',
  IIa: 'bg-purple-100 text-purple-700 border-purple-300',
  IIb: 'bg-amber-100  text-amber-700  border-amber-300',
  III: 'bg-red-100    text-red-700    border-red-300',
};

export const NIVEL_DESC: Record<string, string> = {
  A: 'Múltiplos ECRs ou meta-análises',
  B: 'ECR único ou estudos observacionais',
  C: 'Consenso de especialistas',
};

export const GRAU_DESC: Record<string, string> = {
  I:   'Benefício muito superior ao risco — Recomendado',
  IIa: 'Benefício > risco — Razoável considerar',
  IIb: 'Benefício ≥ risco — Pode considerar',
  III: 'Sem benefício ou prejudicial — Não recomendado',
};

export function totalMudancasByImpacto(updates: GuidelineUpdate[], impacto: ImpactoClinico) {
  return updates.reduce((s, g) => s + g.mudancas.filter(m => m.impacto === impacto).length, 0);
}
