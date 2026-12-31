// ============================================================
// PRESCREVE-AI — Guideline Conflict Engine (CAMADA 3)
// Detecta divergências entre as 10 principais diretrizes
// SBC · ESC · AHA · ACC · ADA · KDIGO · GOLD · GINA · APA · CANMAT
// ============================================================

'use client';

export type GrauConflito = 'concordancia' | 'divergencia_leve' | 'divergencia_moderada' | 'conflito_direto';

export interface PosicaoDiretriz {
  sigla: string;
  sociedade: string;
  ano: number;
  posicao: string;
  // RM-110: diretrizes que usam GRADE entram com os termos próprios, sem conversão para A–C e I–III.
  nivel: 'A' | 'B' | 'C' | 'certeza alta (GRADE)' | 'certeza moderada (GRADE)' | 'certeza baixa (GRADE)';
  grau: 'I' | 'IIa' | 'IIb' | 'III' | 'forte (GRADE)' | 'fraca (GRADE)';
}

export interface ConflitoGuideline {
  id: string;
  topico: string;
  diagnostico_id: string;
  classe_terapeutica?: string;
  molecula?: string;
  grau_conflito: GrauConflito;
  resumo: string;
  diretrizes: PosicaoDiretriz[];
  guideline_preferida: string;         // sigla da diretriz preferida para BR
  justificativa_preferencia: string;
  impacto_clinico: string;
  recomendacao_pratica: string;
}

// ──────────────────────────────────────────────────────────────
// Banco de conflitos entre diretrizes
// ──────────────────────────────────────────────────────────────

export const CONFLITOS_DIRETRIZES: ConflitoGuideline[] = [

  // ── HAS ───────────────────────────────────────────────────

  {
    id: 'has-meta-pas',
    topico: 'Meta pressórica: PAS alvo em adultos sem DM2',
    diagnostico_id: 'has',
    grau_conflito: 'divergencia_moderada',
    resumo: 'A DBHA 2025 e a ESH 2023 usam meta < 130/80 mmHg para a maioria. A ESC 2024 busca PAS de 120 a 129 mmHg, se tolerada. O PCDT/MS 2025 usa < 140/90 como meta inicial e 130/80, se tolerado, abaixo de 65 anos. A ISH 2026 separa cuidado essencial (< 140/90) e ideal (< 130/80).',
    diretrizes: [
      { sigla: 'DBHA 2025', sociedade: 'SBC / SBN / SBH', ano: 2025, posicao: 'Meta < 130/80 mmHg para a maioria, incluindo idosos; no idoso frágil, o menor valor tolerado', nivel: 'certeza alta (GRADE)', grau: 'forte (GRADE)' },
      { sigla: 'ESC 2024', sociedade: 'European Society of Cardiology', ano: 2024, posicao: 'PAS 120–129 mmHg, se tolerada; individualizar em ≥ 85 anos, fragilidade e hipotensão ortostática', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'DBHA 2025',
    justificativa_preferencia: 'Diretriz brasileira vigente (SBC, SBN e SBH).',
    impacto_clinico: 'Pacientes em tratamento com PA entre 130–139/80–89 mmHg ficam fora da meta.',
    recomendacao_pratica: 'Usar < 130/80 mmHg na maioria, se tolerado; no idoso frágil ou muito idoso, o menor valor tolerado. Gestante tem meta própria.',
  },

  {
    id: 'has-inicio-tratamento',
    topico: 'Limiar para início de tratamento farmacológico',
    diagnostico_id: 'has',
    grau_conflito: 'conflito_direto',
    resumo: 'O ACC/AHA 2017 define hipertensão a partir de 130/80 mmHg. DBHA 2025 e ESC 2024 mantêm o diagnóstico em ≥ 140/90 mmHg, mas aceitam medicamento em 130–139/80–89 com risco alto.',
    diretrizes: [
      { sigla: 'DBHA 2025', sociedade: 'SBC / SBN / SBH', ano: 2025, posicao: 'Medicamento com PA ≥ 140/90 mmHg; em 130–139/80–89 com alto risco, após 3 meses de medidas não medicamentosas (pré-hipertensão: 120–139 e/ou 80–89)', nivel: 'certeza alta (GRADE)', grau: 'forte (GRADE)' },
      { sigla: 'ESC 2024', sociedade: 'European Society of Cardiology', ano: 2024, posicao: 'Medicamento com PA ≥ 140/90 mmHg, qualquer que seja o risco; com PA ≥ 130/80 e risco alto, após 3 meses de medidas de estilo de vida (PA elevada: 120–139/70–89)', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'DBHA 2025',
    justificativa_preferencia: 'Diretriz brasileira vigente (SBC, SBN e SBH).',
    impacto_clinico: 'Pacientes com PA 130–139/80–89 mmHg: intervenção farmacológica vs. não-farmacológica.',
    recomendacao_pratica: 'PA ≥ 140/90 mmHg: medidas de estilo de vida e medicamento. PA 130–139/80–89 com risco alto: medicamento se as medidas de estilo de vida não bastarem.',
  },

  // ── DM2 ───────────────────────────────────────────────────

  {
    id: 'dm2-primeira-linha',
    topico: 'Primeira linha farmacológica em DM2 sem DCV/ICC/DRC',
    diagnostico_id: 'dm2',
    classe_terapeutica: 'Biguanida / GLP-1 RA / iSGLT2',
    grau_conflito: 'divergencia_moderada',
    resumo: 'O Summary of Revisions da ADA 2026 (doi 10.2337/dc26-SREV) não registra GLP-1 RA como primeira linha em DM2 + obesidade independente da HbA1c (a versão anterior deste item atribuía isso à ADA sem fonte). SBD e ESC/EASD mantêm metformina como base, adicionando GLP-1/iSGLT2 conforme perfil de risco.',
    diretrizes: [
      { sigla: 'ADA 2026', sociedade: 'American Diabetes Association', ano: 2026, posicao: 'Escolha individualizada conforme comorbidades (ICFEp, MASH, DRC) e metas de peso; as revisões de 2026 tratam de GLP-1 RA/dual GIP–GLP-1 RA em ICFEp (Rec. 9.9a/b) e MASH (Rec. 9.12, 9.13a) e de dose individualizada na obesidade (Rec. 8.20). Sem recomendação registrada de GLP-1 RA como 1ª linha independente da HbA1c', nivel: 'A', grau: 'I' },
      { sigla: 'ESC/EASD 2023', sociedade: 'European Society of Cardiology', ano: 2023, posicao: 'Metformina + iSGLT2 ou GLP-1 RA como 1ª linha em DM2 + DCV estabelecida ou alto risco CV', nivel: 'A', grau: 'I' },
      { sigla: 'SBD 2026', sociedade: 'Sociedade Brasileira de Diabetes', ano: 2026, posicao: 'Metformina desde o início se TFGe ≥ 30, com iSGLT2 no risco cardiorrenal e AR GLP-1 ou tirzepatida se IMC ≥ 30, independente da HbA1c; terapia dupla se HbA1c ≥ 7,5%', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'SBD 2026',
    justificativa_preferencia: 'No contexto do SUS e farmacoeconomia brasileira, metformina permanece como base pelo custo/benefício superior. GLP-1 e iSGLT2 têm cobertura restrita — recomendar quando há DCV/ICC/DRC ou na saúde suplementar.',
    impacto_clinico: 'Pacientes com DM2 + obesidade sem DCV: início com GLP-1 RA vs. metformina com titulação.',
    recomendacao_pratica: 'Iniciar metformina em todos os pacientes sem contraindicação. Adicionar iSGLT2 ou GLP-1 RA se DCV, ICC ou DRC, sem esperar a HbA1c. Em DM2 com IMC ≥ 30, a SBD 2026 recomenda associar AR GLP-1 ou tirzepatida desde o início, conforme acesso. Na ADA 2027, a metformina em geral fica como terceira linha. Não há, no resumo de revisões da ADA 2026, recomendação de GLP-1 RA como 1ª linha independente da HbA1c.',
  },

  {
    id: 'dm2-meta-hba1c',
    topico: 'Meta de HbA1c em idosos e pacientes frágeis',
    diagnostico_id: 'dm2',
    grau_conflito: 'concordancia',
    resumo: 'Todas as diretrizes convergem: meta de HbA1c deve ser individualizada em idosos frágeis. As metas da SBD 2026 foram conferidas; as da EASD, não; da ADA 2026 só foi conferido que as metas são individualizadas (Figura 6.1) e que o Summary of Revisions não registra mudança nos alvos de HbA1c.',
    diretrizes: [
      { sigla: 'ADA 2026', sociedade: 'American Diabetes Association', ano: 2026, posicao: 'Metas individualizadas (Figura 6.1); o Summary of Revisions de 2026 não registra mudança nos alvos de HbA1c e acrescenta metas individualizadas de métricas de MCG', nivel: 'A', grau: 'I' },
      { sigla: 'EASD 2023', sociedade: 'European Association for the Study of Diabetes', ano: 2023, posicao: 'Individualizar: 6,5–7% em jovens saudáveis; 7,5–8% em idosos; 8–9% em frágeis com alto risco de hipoglicemia', nivel: 'B', grau: 'I' },
      { sigla: 'SBD 2026', sociedade: 'Sociedade Brasileira de Diabetes', ano: 2026, posicao: 'Meta < 7,0% na maioria dos adultos; 7,0–7,5% no idoso com boa saúde; < 8,5% no idoso frágil', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'SBD 2026',
    justificativa_preferencia: 'Consenso entre as três principais diretrizes. SBD alinhada à realidade brasileira.',
    impacto_clinico: 'Prevenção de hipoglicemia grave em idosos — principal causa de hospitalização por DM2 no Brasil.',
    recomendacao_pratica: 'Avaliar fragilidade (Clinical Frailty Scale) em todo paciente ≥ 65 anos. Definir meta individualmente antes de intensificar tratamento.',
  },

  // ── ICC ───────────────────────────────────────────────────

  {
    id: 'icc-arni-vs-ieca',
    topico: 'ARNI vs. IECA como pilar na ICFEr',
    diagnostico_id: 'icc',
    classe_terapeutica: 'ARNI / IECA',
    molecula: 'Sacubitril/Valsartana vs. Enalapril',
    grau_conflito: 'divergencia_moderada',
    resumo: 'A ACC/AHA HF 2022 recomenda ARNI (sacubitril/valsartana) no lugar do IECA na ICFEr. A Diretriz Brasileira de 2026 recomenda trocar IECA/BRA por ARNI em quem segue sintomático e é mais cautelosa com o início direto por ARNI.',
    diretrizes: [
      { sigla: 'ACC/AHA HF 2022', sociedade: 'American College of Cardiology / AHA', ano: 2022, posicao: 'ARNI substitui IECA/BRA em pacientes com ICFEr tolerante — Classe I', nivel: 'A', grau: 'I' },
      { sigla: 'IC/SBC 2026', sociedade: 'Sociedade Brasileira de Cardiologia', ano: 2026, posicao: 'Trocar IECA/BRA por ARNI se o paciente seguir sintomático (forte, certeza moderada). Início direto por ARNI: recomendação fraca, certeza baixa. FEVE < 50%.', nivel: 'B', grau: 'I' },
    ],
    guideline_preferida: 'IC/SBC 2026',
    justificativa_preferencia: 'Sacubitril/valsartana não está disponível no SUS. No sistema suplementar, preferir ARNI se PA > 110/70, sem histórico de angioedema por IECA e com capacidade aquisitiva.',
    impacto_clinico: 'ARNI vs. IECA: redução adicional de 20% em mortalidade CV (PARADIGM-HF). Custo ~10× maior que enalapril.',
    recomendacao_pratica: 'SUS: iniciar com IECA e titular. Saúde suplementar: considerar upgrade para ARNI após 3–6 meses se tolerado (washout 36h do IECA antes de iniciar).',
  },

  {
    id: 'icc-sglt2-icfep',
    topico: 'iSGLT2 na ICFEp (FEVE ≥ 50%)',
    diagnostico_id: 'icc',
    classe_terapeutica: 'iSGLT2',
    grau_conflito: 'divergencia_leve',
    resumo: 'A Diretriz Brasileira de 2026 recomenda iSGLT2 na ICFEp sintomática (forte, certeza alta). A ACC/AHA 2022 dava Classe IIa.',
    diretrizes: [
      { sigla: 'ACC/AHA HF 2022', sociedade: 'American College of Cardiology', ano: 2022, posicao: 'Classe IIa — Pode ser benéfico em ICFEp para reduzir hospitalizações por IC', nivel: 'B', grau: 'IIa' },
      { sigla: 'IC/SBC 2026', sociedade: 'Sociedade Brasileira de Cardiologia', ano: 2026, posicao: 'Empagliflozina ou dapagliflozina na ICFEp sintomática para reduzir morte cardiovascular ou piora da IC (forte, certeza alta)', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'IC/SBC 2026',
    justificativa_preferencia: 'Diretriz brasileira mais recente, apoiada em EMPEROR-Preserved e DELIVER.',
    impacto_clinico: 'Redução de 18–21% em hospitalização por IC — benefício independente da FEVE e do diagnóstico de DM2.',
    recomendacao_pratica: 'Prescrever iSGLT2 em toda ICFEp sintomática com TFG ≥ 20 mL/min. Não exigir diagnóstico de DM2 para indicação.',
  },

  // ── DPOC ──────────────────────────────────────────────────

  {
    id: 'dpoc-ics-indicacao',
    topico: 'ICS em DPOC: indicação guiada por eosinófilos',
    diagnostico_id: 'dpoc',
    classe_terapeutica: 'Corticosteroide Inalatório (ICS)',
    grau_conflito: 'concordancia',
    resumo: 'GOLD 2027, SBPT e ERS convergem: ICS em DPOC guiado por eosinófilos — grupo E com ≥ 300/μL, ou exacerbação em uso de LAMA+LABA com ≥ 100/μL —, sempre em terapia tripla. Uso sem critério aumenta risco de pneumonia.',
    diretrizes: [
      { sigla: 'GOLD 2027', sociedade: 'Global Initiative for Chronic Obstructive Lung Disease', ano: 2026, posicao: 'Considerar tripla no início do grupo E se eosinófilos ≥ 300 células/μL; escalar para tripla se exacerbação em LAMA+LABA com eosinófilos ≥ 100. LABA+ICS não é encorajado', nivel: 'A', grau: 'I' },
      { sigla: 'ERS 2023', sociedade: 'European Respiratory Society', ano: 2023, posicao: 'Biomarker-guided ICS: eosinófilos ≥ 300 como limiar preferencial; descontinuar se < 100', nivel: 'A', grau: 'I' },
      { sigla: 'SBPT 2022', sociedade: 'Sociedade Brasileira de Pneumologia e Tisiologia', ano: 2022, posicao: 'ICS em DPOC: exacerbações + eosinófilos ≥ 300/μL; avaliar risco de pneumonia', nivel: 'B', grau: 'I' },
    ],
    guideline_preferida: 'GOLD 2027',
    justificativa_preferencia: 'Evidência mais atualizada e reconhecida mundialmente. SBPT alinhada.',
    impacto_clinico: 'Uso de ICS sem indicação: aumento de pneumonia em 50% sem benefício em exacerbações.',
    recomendacao_pratica: 'Solicitar eosinófilos em sangue antes de iniciar ICS em DPOC. Descontinuar ICS se eosinófilos < 100 células/μL.',
  },

  // ── ASMA ──────────────────────────────────────────────────

  {
    id: 'asma-saba-on-demand',
    topico: 'Uso de SABA como monoterapia de resgate em asma',
    diagnostico_id: 'asma',
    classe_terapeutica: 'Beta-2 agonista de curta ação (SABA)',
    molecula: 'Salbutamol',
    grau_conflito: 'conflito_direto',
    resumo: 'PCDT da Asma 2026 e GINA 2026 não recomendam tratar asma só com SABA; o alívio preferido é ICS+formoterol. Diretrizes anteriores (pré-2019) recomendavam SABA como 1ª linha isolado.',
    diretrizes: [
      { sigla: 'PCDT Asma 2026', sociedade: 'Ministério da Saúde', ano: 2026, posicao: 'Não recomenda tratar a asma só com SABA; budesonida-formoterol como alívio, máximo de 12 inalações por dia', nivel: 'A', grau: 'I' },
      { sigla: 'GINA 2026', sociedade: 'Global Initiative for Asthma', ano: 2026, posicao: 'Contra tratamento só com SABA. Alívio preferido: ICS-formoterol em dose baixa (etapas 1–5)', nivel: 'A', grau: 'I' },
      { sigla: 'SBPT 2020', sociedade: 'Sociedade Brasileira de Pneumologia', ano: 2020, posicao: 'SABA isolado como resgate em asma leve ainda aceitável; ICS-LABA preferencial em moderada-grave', nivel: 'B', grau: 'IIa' },
    ],
    guideline_preferida: 'PCDT Asma 2026',
    justificativa_preferencia: 'SYGMA 1 e 2, PRACTICAL, TREXA: ICS-formoterol como resgate superior ao SABA isolado — redução de 64–89% em exacerbações graves. Evidência definitiva contra SABA monoterapia.',
    impacto_clinico: 'SABA isolado sem ICS = remodelamento não tratado. Cada exacerbação evitável aumenta risco de asma fatal.',
    recomendacao_pratica: 'Não prescrever SABA como monoterapia para asma. Usar budesonida-formoterol 160/4,5 mcg (200/6 no rótulo brasileiro) como alívio em todas as etapas a partir de 12 anos; não usar 320/9 mcg (400/12) como alívio.',
  },

  // ── DRC / KDIGO ───────────────────────────────────────────

  {
    id: 'drc-raas-isglt2',
    topico: 'Nefroproteção: RAAS vs. iSGLT2 como 1ª linha em DRC + DM2',
    diagnostico_id: 'drc',
    classe_terapeutica: 'IECA/BRA vs. iSGLT2',
    grau_conflito: 'divergencia_leve',
    resumo: 'KDIGO 2024 recomenda iSGLT2 + IECA/BRA como combinação padrão em DRC + DM2, com iSGLT2 iniciando já com TFG ≥ 20. Diretrizes anteriores baseavam-se apenas em IECA/BRA.',
    diretrizes: [
      { sigla: 'KDIGO 2024', sociedade: 'Kidney Disease Improving Global Outcomes', ano: 2024, posicao: 'Combinação IECA/BRA + iSGLT2 como padrão em DRC G2–G4 + DM2. Iniciar iSGLT2 com TFG ≥ 20 mL/min', nivel: 'A', grau: 'I' },
      { sigla: 'ADA 2027', sociedade: 'American Diabetes Association', ano: 2027, posicao: 'iSGLT2 para reduzir a progressão da DRC; Rec. 11.11 e 11.14: iSGLT2 e finerenona juntos se RAC ≥ 100 mg/g e TFGe 30–90', nivel: 'A', grau: 'I' },
      { sigla: 'SBD 2026', sociedade: 'Sociedade Brasileira de Diabetes', ano: 2026, posicao: 'IECA/BRA se RAC > 30 ou TFG < 60; iSGLT2 com TFG ≥ 20, independente da HbA1c', nivel: 'A', grau: 'I' },
    ],
    guideline_preferida: 'SBD 2026',
    justificativa_preferencia: 'Diretriz brasileira vigente, com o mesmo limite de TFGe da KDIGO 2024.',
    impacto_clinico: 'iSGLT2 reduz progressão de DRC em 39% (DAPA-CKD) e hospitalização renal em 29%.',
    recomendacao_pratica: 'Todo paciente com DRC G2–G4 + DM2: IECA/BRA + iSGLT2 (TFG ≥ 20). Monitorar TFG na primeira semana (queda de até 15%: esperada e reversível).',
  },

];

// ──────────────────────────────────────────────────────────────
// Funções de acesso
// ──────────────────────────────────────────────────────────────

export function detectarConflitos(diagnosticoId: string): ConflitoGuideline[] {
  return CONFLITOS_DIRETRIZES.filter(c => c.diagnostico_id === diagnosticoId);
}

export function buscarConflitoClasse(classeOuMolecula: string): ConflitoGuideline[] {
  const q = classeOuMolecula.toLowerCase();
  return CONFLITOS_DIRETRIZES.filter(c =>
    c.classe_terapeutica?.toLowerCase().includes(q) ||
    c.molecula?.toLowerCase().includes(q) ||
    c.topico.toLowerCase().includes(q)
  );
}

export function resumoConflitos(diagnosticoId: string): {
  total: number;
  conflitos_diretos: number;
  divergencias: number;
  concordancias: number;
  guideline_principal: string;
} {
  const lista = detectarConflitos(diagnosticoId);
  return {
    total: lista.length,
    conflitos_diretos: lista.filter(c => c.grau_conflito === 'conflito_direto').length,
    divergencias: lista.filter(c => c.grau_conflito.startsWith('divergencia')).length,
    concordancias: lista.filter(c => c.grau_conflito === 'concordancia').length,
    guideline_principal: lista[0]?.guideline_preferida ?? 'SBC/SBD/SBPT',
  };
}
