// ============================================================
// PRESCREVE-AI — Extensão Farmacológica: NEFROLOGIA (Phase 21.8) — Parte B
// Quelantes de Fósforo · Agentes de Diálise · Nefroproteção · Eritropoetina · Mineral-ósseo
// ============================================================

import type { QuickDrug } from './pharma-database';

export const PHARMA_DB_NEFRO: QuickDrug[] = [

  // ══════════════════════════════════════════════════════════════
  // QUELANTES DE FÓSFORO
  // ══════════════════════════════════════════════════════════════

  {
    id: 'sevelamer',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Sevelamer',
    nome_generico: 'Carbonato de Sevelamer / Cloridrato de Sevelamer',
    sinonimos: ['renvela', 'renagel', 'sevelamer', 'quelante fosforo', 'hiperfosfatemia dialise', 'sevelamer carbonato'],
    categoria: 'outro',
    classe: 'Quelante de Fósforo',
    subclasse: 'Polímero catiônico não absorvível — quelante de fósforo SEM cálcio e SEM alumínio — 1ª linha em diálise',
    indicacoes_principais: [
      'Hiperfosfatemia em DRC em diálise (hemodiálise e diálise peritoneal) — 1ª linha',
      'Hiperfosfatemia em DRC não dialítica (estágios 3–5)',
    ],
    dose_adulto: {
      habitual: '800–1600 mg',
      min: '800 mg 3×/dia',
      max: '14 g/dia (em casos refratários)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['3x/dia'],
      instrucoes: 'OBRIGATORIAMENTE COM AS REFEIÇÕES (quelação ocorre no intestino). Início pela bula: fósforo > 5,5 e < 7,5 mg/dL → 800 mg 3×/dia; ≥ 7,5 mg/dL → 1600 mg 3×/dia. Titular 800 mg por refeição a cada 2 semanas. Titular conforme fósforo (alvo P: 3,5–5,5 mg/dL em diálise). Carbonato (Renvela) preferível ao cloridrato (Renagel) em acidose metabólica. NÃO TRITURAR (ação local).',
    },
    esquemas: [
      { rotulo: 'Hiperfosfatemia — início com fósforo > 5,5 e < 7,5 mg/dL', via: 'VO', habitual: '800 mg', max: '14000 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Com as refeições. Titular 800 mg por refeição a cada 2 semanas conforme fósforo.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c3cf4807-ae5f-528e-e053-2a95a90ac640' },
      { rotulo: 'Hiperfosfatemia — início com fósforo ≥ 7,5 mg/dL', via: 'VO', habitual: '1600 mg', max: '14000 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Com as refeições. Titular 800 mg por refeição a cada 2 semanas conforme fósforo.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c3cf4807-ae5f-528e-e053-2a95a90ac640' },
    ],
    ajuste_renal: { normal: 'Uso principal é em DRC', tfg_60_30: 'Pode ser necessário', tfg_30_15: 'Dose conforme P sérico', tfg_lt_15: 'Uso primário — guiar por fósforo sérico', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste (não absorvido)', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipofosfatemia', 'Obstrução intestinal', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Levotiroxina / ciprofloxacino / tacrolimo / micofenolato', severidade: 'moderada', descricao: 'Reduz a absorção desses medicamentos. Ciprofloxacino: 2 h antes ou 6 h depois do sevelamer. Micofenolato: 2 h antes. Levotiroxina e tacrolimo: separar os horários e acompanhar TSH ou nível sérico (rótulo FDA)' },
      { com: 'Varfarina', severidade: 'leve', descricao: 'Pode reduzir absorção de vitamina K — monitorar INR' },
    ],
    alertas_especiais: [
      'VANTAGEM vs quelantes com cálcio: sem hipercalcemia, sem calcificação vascular adicional (KDIGO)',
      'CARBONATO vs CLORIDRATO: Renvela (carbonato) não piora acidose; Renagel (cloridrato) pode agravar acidose metabólica — preferir carbonato',
      'INTESTINO: há relatos de obstrução, úlcera com sangramento, necrose e perfuração; cautela em distúrbio de deglutição, constipação grave ou cirurgia digestiva de grande porte (rótulo FDA)',
      'COMPRIMIDOS: difíceis de engolir (grandes) — sachê em água é alternativa',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Renvela®', laboratorio: 'Genzyme/Sanofi', concentracoes: ['800 mg comprimido', '2,4 g sachê'], formas: ['Comprimido', 'Sachê'] },
      { nome: 'Renagel®', laboratorio: 'Sanofi', concentracoes: ['800 mg'], formas: ['Comprimido (cloridrato)'] },
      { nome: 'Sevelamer EMS', laboratorio: 'EMS', concentracoes: ['800 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'carbonato-calcio-quelante',
    molecula: 'Carbonato de Cálcio (quelante)',
    nome_generico: 'Carbonato de Cálcio',
    sinonimos: ['calcionate', 'tums', 'carbonato calcio quelante fosforo', 'quelante fosforo calcio', 'hiperfosfatemia calcio'],
    categoria: 'outro',
    classe: 'Quelante de Fósforo',
    subclasse: 'Quelante de fósforo com cálcio — baixo custo, amplamente disponível — limitar em hipercalcemia e calcificação vascular',
    indicacoes_principais: [
      'Hiperfosfatemia em DRC (quando sevelamer não disponível ou intolerância)',
      'Suplementação de cálcio (em conjunto com quelação)',
    ],
    dose_adulto: {
      habitual: '500–1500 mg de cálcio elementar (CaCO3 1250 mg = 500 mg Ca elementar) com as refeições',
      min: '500 mg/dia de Ca elementar',
      max: '1500 mg/dia de Ca elementar (KDIGO: < 2000 mg Ca total, incluindo dieta)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['3×/dia com refeições (quelação) | 2×/dia (suplementação)'],
      instrucoes: 'QUELAÇÃO: tomar COM a refeição (quelação de fósforo no intestino). SUPLEMENTAÇÃO DE Ca: tomar ENTRE as refeições (melhor absorção do cálcio). KDIGO: limitar cálcio elementar total a 2000 mg/dia. Evitar em hipercalcemia (Ca > 10,5 mg/dL).',
    },
    ajuste_renal: { normal: 'Monitorar Ca e P', tfg_60_30: 'Monitorar Ca, P, PTH', tfg_30_15: 'Monitorar rigorosamente', tfg_lt_15: 'Uso com cautela — hipercalcemia frequente em diálise', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipercalcemia (Ca > 10,5 mg/dL)', 'Calcificação vascular grave', 'Nefrolitíase de cálcio', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Levotiroxina / fluorquinolonas / bisfosfonatos / ferro', severidade: 'moderada', descricao: 'Reduz absorção desses medicamentos — separar por 2–4h' },
      { com: 'Digoxina', severidade: 'moderada', descricao: 'Hipercalcemia potencializa toxicidade da digoxina' },
      { com: 'Diuréticos tiazídicos', severidade: 'moderada', descricao: 'Aumentam absorção de cálcio → hipercalcemia' },
    ],
    alertas_especiais: [
      'KDIGO 2017: preferir quelantes SEM cálcio (sevelamer, carbonato de lantânio) em pacientes com hipercalcemia, calcificação vascular ou PTH baixo',
      'CARGA DE CÁLCIO: monitorar Ca total da dieta + medicamento. Excesso → calcificação de coronárias e valvas',
      'MILKSYNDROME: uso excessivo → hipercalcemia, alcalose metabólica, IRA',
    ],
    uso_gestante: 'seguro',
    uso_lactante: 'seguro',
    marcas: [
      { nome: 'Calcionate®', laboratorio: 'Prati-Donaduzzi', concentracoes: ['1250 mg (= 500 mg Ca elem)'], formas: ['Comprimido'] },
      { nome: 'Carbonato de Cálcio EMS', laboratorio: 'EMS', concentracoes: ['500 mg', '1000 mg', '1250 mg'], formas: ['Comprimido', 'Sachê'] },
    ],
  },

  {
    id: 'carbonato-lantanio',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Carbonato de Lantânio',
    nome_generico: 'Carbonato de Lantânio',
    sinonimos: ['fosrenol', 'lanthanum carbonate', 'carbonato lantanio', 'quelante fosforo lantanio', 'hiperfosfatemia sem calcio'],
    categoria: 'outro',
    classe: 'Quelante de Fósforo',
    subclasse: 'Terra-rara não absorvível — quelante de fósforo SEM cálcio — comprimido mastigável',
    indicacoes_principais: [
      'Hiperfosfatemia em DRC dialítica — alternativa ao sevelamer quando intolerância GI',
    ],
    dose_adulto: {
      habitual: '1500 mg/dia',
      min: '1500 mg/dia (dose inicial)',
      max: '3750 mg/dia',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['3x/dia'],
      instrucoes: 'Dose inicial TOTAL de 1500 mg/dia, fracionada COM as refeições; titular a cada 2–3 semanas conforme o fósforo. MASTIGAR completamente — não engolir inteiro. Eficácia similar ao sevelamer. Mínima absorção sistêmica (< 0,002%). Vantagem: não tem carga de cálcio. Desvantagem: custo elevado e necessidade de mastigar.',
    },
    ajuste_renal: { normal: 'Sem ajuste (não absorvido)', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Uso primário na DRC avançada', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipofosfatemia', 'Obstrução intestinal, íleo ou impactação fecal', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Fluorquinolonas / levotiroxina', severidade: 'moderada', descricao: 'Reduz a absorção. Fluorquinolona oral: 1 h antes ou 4 h depois do lantânio. Levotiroxina: 2 h antes ou 2 h depois, com controle do TSH (rótulo FDA)' },
    ],
    alertas_especiais: [
      'OBSTRUÇÃO INTESTINAL e íleo: há casos graves descritos no rótulo FDA; mastigar por completo reduz o risco de engolir o comprimido inteiro',
      'MASTIGAÇÃO OBRIGATÓRIA: ação local no intestino',
      'SEM CARGA DE CÁLCIO: preferível em hipercalcemia ou calcificação vascular',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Fosrenol®', laboratorio: 'Shire', concentracoes: ['500 mg', '750 mg', '1000 mg'], formas: ['Comprimido mastigável'] },
    ],
  },

  {
    id: 'hidroxido-aluminio',
    molecula: 'Hidróxido de Alumínio',
    nome_generico: 'Hidróxido de Alumínio',
    sinonimos: ['gel de alumina', 'hydroxide aluminium', 'hidroxido aluminio', 'quelante fosforo aluminio', 'antiácido aluminio'],
    categoria: 'gastroenterologia',
    classe: 'Quelante de Fósforo',
    subclasse: 'Antiácido / quelante de fósforo com alumínio — USO RESTRITO em DRC (neurotoxicidade com uso prolongado)',
    indicacoes_principais: [
      'Hiperfosfatemia grave refratária de curto prazo (máx 4–6 semanas)',
      'Antiácido (DRGE leve)',
    ],
    dose_adulto: {
      habitual: '300–600 mg VO com refeições (quelante) | 600 mg entre refeições (antiácido)',
      min: '300 mg/dia',
      max: '1800 mg/dia (curto prazo)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['3–4×/dia'],
      instrucoes: 'USO MÁXIMO 4–6 SEMANAS em DRC. Alumínio acumula em DRC → osteomalacia, encefalopatia por alumínio (demência dialítica), anemia. Reservar para hiperfosfatemia grave refratária por curto prazo.',
    },
    ajuste_renal: { normal: 'Sem ajuste (antiácido)', tfg_60_30: 'Usar < 4 semanas', tfg_30_15: 'EVITAR — acúmulo de alumínio', tfg_lt_15: 'CONTRAINDICADO crônico — uso emergencial < 4 semanas', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Doença renal (contraindicação da bula do antiácido)', 'DRC avançada (TFG < 30) — uso crônico', 'Dor abdominal aguda', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Fluorquinolonas / levotiroxina / ferro / bisfosfonatos', severidade: 'moderada', descricao: 'Quelação intestinal — reduz absorção. Separar por 2–4h' },
      { com: 'Citrato (incluindo sucos cítricos)', severidade: 'moderada', descricao: 'Citrato aumenta absorção de alumínio dramaticamente — EVITAR combinação em DRC' },
    ],
    alertas_especiais: [
      '⚠ A bula brasileira do antiácido CONTRAINDICA o uso em doença dos rins; não há posologia de quelante em bula. Não usar associações com MAGNÉSIO (ex.: Maalox) como quelante em DRC',
      'TOXICIDADE POR ALUMÍNIO em DRC: encefalopatia dialítica (demência, mioclonias, disartria), osteomalacia (fraturas por fragilidade), anemia microcítica resistente',
      'CITRATO: nunca associar em DRC (aumenta absorção de Al 3–6×)',
      'PREFERIR SEVELAMER: quelante de escolha em DRC. Alumínio apenas curto prazo em emergência',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Hidróxido de Alumínio EMS', laboratorio: 'EMS', concentracoes: ['61,5 mg/mL suspensão'], formas: ['Suspensão oral 240 mL'] },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ERITROPOETINAS / AGENTES ESTIMULADORES DA ERITROPOESE (AEE)
  // ══════════════════════════════════════════════════════════════

  {
    id: 'eritropoetina-alfa',
    molecula: 'Epoetina Alfa',
    nome_generico: 'Epoetina Alfa (EPO)',
    sinonimos: ['eprex', 'hemax', 'eritropoetina', 'epoetina', 'epoetin alpha', 'aee dialise', 'anemia renal'],
    categoria: 'outro',
    classe: 'Agente Estimulador da Eritropoese',
    subclasse: 'Eritropoetina recombinante humana — estimula proliferação de eritrócitos — análogo da EPO endógena',
    indicacoes_principais: [
      'Anemia da DRC: em diálise, iniciar com Hb ≤ 9,0–10,0 g/dL; sem diálise, individualizar (KDIGO 2026)',
      'Anemia em quimioterapia mielossupressora (selecionados)',
      'Anemia por zidovudina em HIV',
    ],
    dose_adulto: {
      habitual: '50–100 UI/kg SC ou IV 3×/semana (hemodiálise) | cerca de 50 UI/kg SC 1–2×/semana (sem diálise)',
      min: '50 UI/kg 1×/semana',
      max: 'Guiado por Hb — manter abaixo de 11,5 g/dL (KDIGO 2026)',
      unidade: 'UI/kg',
      via: 'SC',
      frequencias: ['3×/semana (HD, IV) | 2×/semana (diálise peritoneal, SC) | 1–2×/semana (sem diálise, SC)'],
      instrucoes: 'VIA: em hemodiálise com acesso venoso a via IV é a preferencial (bula Eprex); SC quando não há acesso IV (pré-diálise, diálise peritoneal). ALVO DE Hb: abaixo de 11,5 g/dL (KDIGO 2026). NÃO normalizar Hb (> 13 g/dL → aumento de mortalidade CV — CHOIR/TREAT). Ajustar no máximo a cada 4 semanas; reduzir 25–50% se a Hb subir > 1 g/dL em 2–4 semanas. Antes, corrigir o ferro (hemodiálise: ferritina ≤ 500 ng/mL e IST ≤ 30%). Monitorar PA (HAS em até 25%). Trombose AV fístula.',
    },
    esquemas: [
      { rotulo: 'Anemia da DRC em HEMODIÁLISE — fase de correção (adulto)', via: 'IV', habitual: '50 UI/kg', max: 'Ajustar pela Hb (alvo abaixo de 11,5 g/dL; não ultrapassar 12)', unidade: 'UI/kg', frequencias: ['3x/semana'], instrucoes: 'Ajustes de 25 UI/kg 3x/semana, em intervalos de pelo menos 4 semanas. Manutenção individualizada: total semanal de 75 a 300 UI/kg.', fonte: 'https://consultaremedios.com.br/eprex/bula' },
      { rotulo: 'Anemia da DRC em DIÁLISE PERITONEAL sem acesso IV — fase de correção (adulto)', via: 'SC', habitual: '50 UI/kg', max: 'Ajustar pela Hb (alvo abaixo de 11,5 g/dL; não ultrapassar 12)', unidade: 'UI/kg', frequencias: ['2x/semana'], instrucoes: 'Ajustes de 25 UI/kg 2x/semana, em intervalos de pelo menos 4 semanas. Manutenção usual 25 a 50 UI/kg 2x/semana.', fonte: 'https://consultaremedios.com.br/eprex/bula' },
    ],
    ajuste_renal: { normal: 'Uso primário em DRC', tfg_60_30: 'Dose conforme Hb alvo', tfg_30_15: 'Dose conforme Hb alvo', tfg_lt_15: 'Uso primário — conforme Hb', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['HAS não controlada', 'Hipersensibilidade à EPO', 'PRCA (aplasia eritroide pura por anticorpos anti-EPO)', 'Cirurgia ortopédica eletiva de grande porte (doação autóloga) com doença coronariana, arterial periférica, carotídea ou cerebrovascular grave, inclusive IAM ou AVC recente', 'Impossibilidade de receber profilaxia antitrombótica adequada (cirurgia)'],
    interacoes_importantes: [
      { com: 'Anti-hipertensivos', severidade: 'leve', descricao: 'EPO pode elevar PA — ajustar anti-hipertensivo' },
    ],
    alertas_especiais: [
      'HB ALVO abaixo de 11,5 g/dL (KDIGO 2026): normalizar Hb aumenta risco de AVC e IAM (estudos CHOIR, TREAT, CREATE)',
      'FERROPENIA: corrigir ANTES da EPO. Hemodiálise: ferritina ≤ 500 ng/mL e IST ≤ 30%. Sem hemodiálise: ferritina < 100 com IST < 40%, ou 100–299 com IST < 25% (KDIGO 2026). EPO ineficaz sem ferro adequado',
      'HAS: monitorar PA — efeito vasoconstritor direto da EPO. Tratar com IECA/BCC',
      'APLASIA ERITROIDE PURA (PRCA): anticorpos anti-EPO — suspender e não substituir por outra EPO',
      'VIA: em hemodiálise com acesso venoso, preferir IV (bula Eprex); SC em pré-diálise ou diálise peritoneal',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Eprex®', laboratorio: 'Janssen', concentracoes: ['1000 UI', '2000 UI', '3000 UI', '4000 UI', '10000 UI/mL'], formas: ['Seringa pré-cheia SC/IV'] },
      { nome: 'Hemax Eritron®', laboratorio: 'Aché', concentracoes: ['1000 UI', '3000 UI', '4000 UI', '10000 UI'], formas: ['Frasco SC/IV'] },
    ],
  },

  {
    id: 'darbepoetina-alfa',
    molecula: 'Darbepoetina Alfa',
    nome_generico: 'Darbepoetina Alfa',
    sinonimos: ['aranesp', 'darbepoetin', 'darbepoetina', 'aee vida longa', 'eritropoetina longa acao'],
    categoria: 'outro',
    classe: 'Agente Estimulador da Eritropoese',
    subclasse: 'EPO hiperglicosilada — meia-vida 3× maior que epoetina → dosagem semanal ou quinzenal',
    indicacoes_principais: [
      'Anemia da DRC (hemodiálise e pré-diálise) — maior comodidade (semanal/quinzenal)',
      'Anemia em quimioterapia mielossupressora',
    ],
    dose_adulto: {
      habitual: 'Diálise: 0,45 mcg/kg 1×/semana ou 0,75 mcg/kg a cada 2 semanas (IV em hemodiálise) | Pré-diálise: 0,45 mcg/kg a cada 4 semanas',
      min: '0,45 mcg/kg a cada 4 semanas (pré-diálise)',
      max: 'Guiado por Hb alvo (abaixo de 11,5 g/dL, KDIGO 2026)',
      unidade: 'mcg/kg',
      via: 'SC',
      frequencias: ['1×/semana ou a cada 2 semanas (diálise) | a cada 4 semanas (pré-diálise)'],
      instrucoes: 'CONVERSÃO DE EPOETINA: 200 UI epoetina/semana ≈ 1 mcg darbepoetina/semana. Sem diálise, a bula dos EUA inicia com 0,45 mcg/kg a cada 4 semanas; a KDIGO 2026 descreve 0,45 mcg/kg 1×/semana. Menor frequência de injeção = melhor adesão. Mesmos alvos de Hb e cautelas que epoetina alfa.',
    },
    esquemas: [
      { rotulo: 'Anemia da DRC em DIÁLISE — esquema semanal', via: 'IV', habitual: '0,45 mcg/kg', max: 'Ajustar pela Hb', unidade: 'mcg/kg', frequencias: ['1x/semana'], instrucoes: 'Dose inicial. IV é a via recomendada em hemodiálise.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fd36cb9-c4f6-4167-93c9-8530865db3f9' },
      { rotulo: 'Anemia da DRC em DIÁLISE — esquema quinzenal', via: 'IV', habitual: '0,75 mcg/kg', max: 'Ajustar pela Hb', unidade: 'mcg/kg', frequencias: ['A cada 2 semanas'], instrucoes: 'Dose inicial. IV é a via recomendada em hemodiálise.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fd36cb9-c4f6-4167-93c9-8530865db3f9' },
      { rotulo: 'Anemia da DRC SEM diálise', via: 'SC', habitual: '0,45 mcg/kg', max: 'Ajustar pela Hb', unidade: 'mcg/kg', frequencias: ['A cada 4 semanas'], instrucoes: 'Dose inicial (adulto).', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fd36cb9-c4f6-4167-93c9-8530865db3f9' },
    ],
    ajuste_renal: { normal: 'Uso primário em DRC', tfg_60_30: 'Dose conforme Hb', tfg_30_15: 'Dose conforme Hb', tfg_lt_15: 'Dose conforme Hb', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['HAS não controlada', 'Hipersensibilidade', 'PRCA'],
    interacoes_importantes: [
      { com: 'Ferro (suplementação)', severidade: 'leve', descricao: 'Não é interação farmacocinética, mas a resposta ao ESA depende de estoques de ferro adequados — corrigir ferropenia antes/durante o tratamento' },
    ],
    alertas_especiais: [
      'MESMAS CAUTELAS QUE EPOETINA: Hb alvo < 11,5 g/dL, corrigir ferropenia antes',
      'VANTAGEM: 1×/semana ou quinzenal (vs 3×/semana da epoetina alfa)',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Aranesp®', laboratorio: 'Amgen', concentracoes: ['10 mcg', '20 mcg', '30 mcg', '40 mcg', '60 mcg', '100 mcg', '150 mcg', '200 mcg', '300 mcg', '500 mcg'], formas: ['Seringa pré-cheia SC/IV'] },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // METABOLISMO MINERAL ÓSSEO NA DRC (CKD-MBD)
  // ══════════════════════════════════════════════════════════════

  {
    id: 'paricalcitol',
    molecula: 'Paricalcitol',
    nome_generico: 'Paricalcitol (19-nor-1,25-dihidroxivitamina D2)',
    sinonimos: ['zemplar', 'paricalcitol', 'vitamina d2 analogo', 'hiperparatireoidismo dialise', 'pth secundario paricalcitol'],
    categoria: 'outro',
    classe: 'Análogo da Vitamina D',
    subclasse: 'Agonista seletivo do receptor de vitamina D (VDR) — menor hipercalcemia e hiperfosfatemia que calcitriol',
    indicacoes_principais: [
      'Hiperparatireoidismo secundário em DRC em diálise (IV 3×/semana)',
      'Hiperparatireoidismo secundário em DRC pré-diálise (VO diário)',
    ],
    dose_adulto: {
      habitual: 'IV: 0,04–0,1 mcg/kg, no máximo em dias alternados, durante a hemodiálise | VO (DRC 3–4): PTH ≤ 500 pg/mL → 1 mcg/dia; PTH > 500 pg/mL → 2 mcg/dia',
      min: '1 mcg/dia (VO)',
      max: '0,24 mcg/kg/dose IV (ajuste por PTH)',
      unidade: 'mcg',
      via: 'IV',
      frequencias: ['IV: 3×/semana (após HD) | VO: 1×/dia ou 3×/semana'],
      instrucoes: 'ALVO PTH: 2–9× LSN para o estágio de DRC (KDIGO). Monitorar Ca, P e PTH mensalmente. Suspender ou reduzir se Ca > 10,5 mg/dL ou Ca × P > 55. IV: bolus ao final da HD. VO: tomar com ou sem alimento.',
    },
    esquemas: [
      { rotulo: 'HPT secundário em hemodiálise', via: 'IV', habitual: '0,04–0,1 mcg/kg', max: 'Ajustar por PTH, Ca e P', unidade: 'mcg/kg', frequencias: ['3x/semana'], instrucoes: 'Bolus durante a diálise; nunca mais frequente que em dias alternados.', fonte: 'https://consultaremedios.com.br/paricalcitol/pa' },
    ],
    ajuste_renal: { normal: 'Uso primário em DRC', tfg_60_30: 'Dose conforme PTH/Ca', tfg_30_15: 'Dose conforme PTH/Ca', tfg_lt_15: 'Uso primário — guiar por PTH e Ca', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste (rótulo FDA)', child_b: 'Sem ajuste (rótulo FDA)', child_c: 'Não estudado: sem dose definida; se usar, controlar cálcio e PTH de perto' },
    contraindicacoes_rapidas: ['Hipercalcemia', 'Intoxicação por vitamina D', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Colestiramina / sequestrantes biliares', severidade: 'moderada', descricao: 'Reduzem absorção de paricalcitol VO — tomar o paricalcitol 1 h antes ou 4 a 6 h depois (rótulo FDA)' },
      { com: 'Cetoconazol e outros inibidores fortes do CYP3A', severidade: 'moderada', descricao: 'Aumentam a exposição ao paricalcitol — controlar PTH e cálcio' },
      { com: 'Digitálicos', severidade: 'moderada', descricao: 'Hipercalcemia potencializa toxicidade da digoxina' },
    ],
    alertas_especiais: [
      'VANTAGEM vs calcitriol: menor hipercalcemia e hiperfosfatemia (seletividade VDR)',
      'MONITORAR Ca × P: calcificação extraóssea se produto > 55 mg²/dL²',
      'SUSPENDER se PTH < 2× LSN ou Ca > 10,5 mg/dL',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Zemplar®', laboratorio: 'AbbVie', concentracoes: ['5 mcg/mL'], formas: ['Ampola IV 1 mL e 2 mL'] },
      { nome: 'Syletyv®', laboratorio: 'Accord', concentracoes: ['5 mcg/mL'], formas: ['Ampola IV'] },
    ],
  },

  {
    id: 'cinacalcete',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Cinacalcete',
    nome_generico: 'Cloridrato de Cinacalcete',
    sinonimos: ['mimpara', 'sensipar', 'cinacalcet', 'cinacalcete', 'calcimimetico', 'pth secundario calcimimetico', 'hipercalcemia paratireoidea'],
    categoria: 'outro',
    classe: 'Calcimimético',
    subclasse: 'Agonista alostérico do receptor sensível ao cálcio (CaR) nas paratireoides — reduz PTH SEM elevar Ca e P',
    indicacoes_principais: [
      'Hiperparatireoidismo secundário grave em DRC dialítica (refratário a vitamina D)',
      'Hipercalcemia em carcinoma de paratireoide',
      'Hiperparatireoidismo primário inoperável',
    ],
    dose_adulto: {
      habitual: 'HPT secundário (diálise): 30 mg 1×/dia | Carcinoma de paratireoide e HPT primário: 30 mg 2×/dia',
      min: '30 mg/dia',
      max: '180 mg/dia (HPT secundário); 90 mg 4×/dia (carcinoma e HPT primário)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['1×/dia (HPT secundário) | 2×/dia (carcinoma, HPT primário)'],
      instrucoes: 'Iniciar 30 mg. Titular em 30 mg a cada 2–4 semanas conforme PTH. Alvo PTH: 2–9× LSN. MONITORAR CÁLCIO: hipocalcemia sintomática frequente (cãibras, parestesias) — suspender se Ca < 7,5 mg/dL. Tomar com alimento.',
    },
    esquemas: [
      { rotulo: 'Hiperparatireoidismo secundário em diálise — dose inicial', via: 'VO', habitual: '30 mg', max: '180 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Com alimento. Titular a cada 2–4 semanas pelo PTH; monitorar cálcio em 1 semana.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=45028573-13c4-4c8b-ae62-6c75bba97c81' },
      { rotulo: 'Carcinoma de paratireoide ou HPT primário — dose inicial', via: 'VO', habitual: '30 mg', max: '360 mg/dia', unidade: 'mg', frequencias: ['2x/dia'], instrucoes: 'Com alimento. Titular a cada 2–4 semanas conforme o cálcio sérico, até 90 mg 3–4×/dia.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=45028573-13c4-4c8b-ae62-6c75bba97c81' },
    ],
    ajuste_renal: { normal: 'HPT secundário: só em diálise', tfg_60_30: 'Não indicado no HPT secundário sem diálise (risco de hipocalcemia)', tfg_30_15: 'Não indicado no HPT secundário sem diálise (risco de hipocalcemia)', tfg_lt_15: 'Em diálise: sem ajuste. Sem diálise: não indicado', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Exposição cerca de 2,4 vezes maior: controlar cálcio, fósforo e PTH de perto', child_c: 'Exposição cerca de 4,2 vezes maior: controlar cálcio, fósforo e PTH de perto' },
    contraindicacoes_rapidas: ['Cálcio sérico abaixo do limite inferior do normal (não iniciar)', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'CYP2D6 — antipsicóticos, antidepressivos TCAs', severidade: 'moderada', descricao: 'Cinacalcete inibe CYP2D6 — aumenta nível de substratos (risperidona, flecainida, metoprolol, amitriptilina)' },
      { com: 'CYP3A4 inibidores (cetoconazol, itraconazol)', severidade: 'moderada', descricao: 'Aumentam cinacalcete — monitorar PTH e Ca' },
    ],
    alertas_especiais: [
      'HIPOCALCEMIA: principal efeito adverso — monitorar Ca dentro de 1 semana após início e ajuste. Sintomático: Ca IV',
      'DRC SEM DIÁLISE: não indicado, pelo maior risco de hipocalcemia (rótulo FDA)',
      'QT LONGO e arritmia ventricular: risco se houver hipocalcemia; controlar o cálcio em quem tem QT longo ou predisposição',
      'HEMORRAGIA DIGESTIVA ALTA: há casos descritos; vigiar sangramento em quem tem fator de risco',
      'INIBIDOR FORTE DO CYP2D6: revisar lista de medicamentos do paciente',
      'NÁUSEAS/VÔMITOS: frequentes (30%) — tomar com refeição volumosa reduz',
      'VANTAGEM vs vitamina D: reduz PTH SEM aumentar Ca e P (complementar)',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    pgx_genes: ['CYP2D6 (inibidor forte — afeta substratos)', 'CYP3A4 (metabolismo)'],
    marcas: [
      { nome: 'Mimpara®', laboratorio: 'Amgen', concentracoes: ['30 mg', '60 mg', '90 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'calcitriol',
    molecula: 'Calcitriol',
    nome_generico: 'Calcitriol (1,25-dihidroxicolecalciferol)',
    sinonimos: ['rocaltrol', 'calcijex', 'calcitriol', 'vitamina d ativa', 'vitamina d3 ativa', 'pth secundario calcitriol'],
    categoria: 'outro',
    classe: 'Análogo da Vitamina D',
    subclasse: 'Forma ativa da vitamina D3 — não requer ativação renal (útil em DRC)',
    indicacoes_principais: [
      'Hiperparatireoidismo secundário em DRC (pré-diálise e diálise)',
      'Hipoparatireoidismo',
      'Raquitismo dependente de vitamina D',
      'Osteodistrofia renal',
    ],
    dose_adulto: {
      habitual: '0,25–0,5 mcg/dia VO | IV: 0,5–4 mcg 3×/semana (após HD)',
      min: '0,25 mcg/dia',
      max: '2 mcg/dia (VO) | 4 mcg/dose IV',
      unidade: 'mcg',
      via: 'VO',
      frequencias: ['1×/dia (VO) | 3×/semana IV (após HD)'],
      instrucoes: 'Monitorar Ca e P (risco de hipercalcemia maior que paricalcitol). IV: bolus ao final da diálise. DIFERENÇA DO COLECALCIFEROL: calcitriol já é a forma ativa — não depende de ativação renal ou hepática.',
    },
    esquemas: [
      { rotulo: 'HPT secundário em hemodiálise — dose inicial IV', via: 'IV', habitual: '1–2 mcg', max: 'Titular 0,5–1 mcg a cada 2–4 semanas', unidade: 'mcg', frequencias: ['3x/semana'], instrucoes: 'Bolus ao final da diálise. Faixa usual 0,5–4 mcg por dose. Usar somente a apresentação injetável.', fonte: 'https://consultaremedios.com.br/calcijex/bula' },
    ],
    ajuste_renal: { normal: 'Uso primário em DRC', tfg_60_30: 'Dose conforme PTH/Ca', tfg_30_15: 'Dose conforme PTH/Ca', tfg_lt_15: 'Dose conforme PTH/Ca', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste (forma ativa)', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipercalcemia', 'Intoxicação por vitamina D', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'Digoxina', severidade: 'moderada', descricao: 'Hipercalcemia potencializa toxicidade' },
      { com: 'Tiazídicos', severidade: 'moderada', descricao: 'Hipercalcemia aditiva' },
      { com: 'Antiácidos com magnésio', severidade: 'grave', descricao: 'Não associar em diálise crônica: risco de hipermagnesemia (rótulo FDA)' },
      { com: 'Colestiramina', severidade: 'moderada', descricao: 'Pode reduzir a absorção do calcitriol oral' },
    ],
    alertas_especiais: [
      'RISCO DE HIPERCALCEMIA: maior que paricalcitol — monitorar Ca semanalmente no início',
      'FORMA ATIVA: não requer rins funcionantes para ativação (diferente de colecalciferol/ergocalciferol)',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Rocaltrol®', laboratorio: 'Belfar', concentracoes: ['0,25 mcg'], formas: ['Cápsula'] },
      { nome: 'Calcijex®', laboratorio: 'Abbott', concentracoes: ['1 mcg/mL IV'], formas: ['Ampola IV'] },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // NEFROPROTEÇÃO / EQUILÍBRIO ÁCIDO-BASE
  // ══════════════════════════════════════════════════════════════

  {
    id: 'bicarbonato-sodio-oral',
    molecula: 'Bicarbonato de Sódio Oral',
    nome_generico: 'Bicarbonato de Sódio',
    sinonimos: ['sodio bicarbonato', 'bicarbonato sodio oral', 'acidose metabolica cronica drc', 'nefroproteção bicarbonato'],
    categoria: 'outro',
    classe: 'Corretor de Acidose Metabólica',
    subclasse: 'Alcalinizante — tampão de base — retarda progressão da DRC em acidose metabólica crônica',
    indicacoes_principais: [
      'Acidose metabólica crônica na DRC: considerar tratamento para evitar bicarbonato < 18 mmol/L (KDIGO 2024)',
      'Acidose tubular renal',
      'Alcalinização urinária (uricosúria, cistinúria)',
      'Hipercalemia (adjuvante à resina trocadora de K)',
    ],
    dose_adulto: {
      habitual: '0,5–1 mEq/kg/dia VO em 2–3 tomadas (1 g NaHCO3 = 12 mEq HCO3)',
      min: '0,5 mEq/kg/dia',
      max: 'Guiado por HCO3 sérico (evitar < 18 mmol/L; não passar do limite superior do normal)',
      unidade: 'g',
      via: 'VO',
      frequencias: ['2–3×/dia com água'],
      instrucoes: 'DRC: considerar tratamento para evitar bicarbonato < 18 mmol/L e não passar do limite superior do normal (KDIGO 2024). Monitorar PA, potássio e volume. 1 comprimido de 500 mg = 6 mEq. Iniciar 1–2 g 2–3×/dia. Monitorar Na e edema (carga de Na).',
    },
    ajuste_renal: { normal: 'Sem ajuste (indicação em DRC)', tfg_60_30: 'Dose conforme HCO3', tfg_30_15: 'Dose conforme HCO3', tfg_lt_15: 'Dose conforme HCO3 — cuidado com sobrecarga de Na', dialisavel: true },
    ajuste_hepatico: { child_a: 'Cautela (ascite/edema)', child_b: 'Cautela', child_c: 'Contraindicado (retenção de sódio)' },
    contraindicacoes_rapidas: ['Alcalose metabólica', 'Hipocalcemia (tetania)', 'Insuficiência cardíaca descompensada (retenção de Na)', 'Hipernatremia'],
    interacoes_importantes: [
      { com: 'Lítio', severidade: 'moderada', descricao: 'Alcalinização aumenta excreção renal de lítio — reduz nível' },
      { com: 'Tetraciclinase / fluorquinolonas', severidade: 'leve', descricao: 'pH alcalino reduz absorção de antibióticos ácidos — separar 2h' },
    ],
    alertas_especiais: [
      'A KDIGO 2024 não fixa mais 22 mEq/L como limite para tratar: o objetivo é evitar bicarbonato < 18 mmol/L',
      'SOBRECARGA DE SÓDIO: cada grama de NaHCO3 = 12 mEq Na. Monitorar edema, PA e peso em ICC e cirróticos',
      'CÁLCULO DE DOSE: déficit de HCO3 = 0,5 × peso (kg) × (HCO3 desejado − HCO3 atual)',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'seguro',
    marcas: [
      { nome: 'Bicarbonato de Sódio EMS', laboratorio: 'EMS', concentracoes: ['500 mg', '1000 mg'], formas: ['Comprimido'] },
      { nome: 'Bicarbonato de Sódio Manipulado', laboratorio: 'Farmácia magistral', concentracoes: ['500 mg', '840 mg'], formas: ['Cápsula', 'Comprimido'] },
    ],
  },

  {
    id: 'patiromer',
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Patiromer Sórbitex Cálcio',
    nome_generico: 'Patiromer',
    sinonimos: ['veltassa', 'patiromer', 'quelante potassio', 'hipercalemia drc', 'hipercalemia ieca'],
    categoria: 'outro',
    classe: 'Quelante de Potássio',
    subclasse: 'Polímero trocador de cátions (K+ por Ca2+) não absorvível — nova geração, melhor tolerado que resina sódica',
    indicacoes_principais: [
      'Hipercalemia crônica em DRC (K+ > 5,5 mEq/L)',
      'Hipercalemia relacionada ao uso de IECA/BRA/inibidores de aldosterona em DRC — permite manter nefroproteção',
    ],
    dose_adulto: {
      habitual: '8,4 g',
      min: '8,4 g/dia',
      max: '25,2 g/dia',
      unidade: 'g',
      via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Um sachê em 40 mL de água, 1×/dia. SEPARAR MEDICAMENTOS: patiromer quelam outros fármacos no intestino. Tomar qualquer medicamento oral 3h antes ou 3h após. Iniciar 8,4 g → titular em 8,4 g a cada ≥ 1 semana. NÃO AQUECER (destrói polímero). Misturar em 40 mL água (não outros líquidos).',
    },
    ajuste_renal: { normal: 'Sem ajuste (não absorvido)', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste — uso primário', tfg_lt_15: 'Uso primário em DRC avançada', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipocalemia (K+ < 3,5 mEq/L)', 'Obstrução intestinal', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'TODOS os medicamentos orais', severidade: 'moderada', descricao: 'Quelação intestinal — separar todos os medicamentos orais por 3h' },
    ],
    alertas_especiais: [
      'NÃO É EMERGÊNCIA: início de ação lento; não usar na hipercalemia com risco de vida (rótulo FDA)',
      'INTESTINO: evitar em constipação grave, obstrução ou impactação, inclusive no pós-operatório com motilidade alterada; pode piorar o quadro (rótulo FDA)',
      'HIPOMAGNESEMIA: liga magnésio no cólon; dosar magnésio e repor se baixo',
      'PERMITE MANTER IECA/BRA: terapia nefroprotetora que causa hipercalemia pode ser mantida ao adicionar patiromer',
      'SEPARAÇÃO OBRIGATÓRIA: 3h de qualquer medicamento oral (absorve cátions divalentes)',
      'MONITORAR K+ semanalmente por 1 mês, depois mensalmente',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Veltassa®', laboratorio: 'Vifor', concentracoes: ['8,4 g sachê', '16,8 g sachê', '25,2 g sachê'], formas: ['Sachê (pó oral)'] },
    ],
  },

  {
    id: 'poliestireno-sulfonato-calcio',
    molecula: 'Poliestireno Sulfonato de Cálcio',
    nome_generico: 'Resina Trocadora de Potássio — Ca',
    sinonimos: ['sorcal', 'resonium calcium', 'poliestireno sulfonato', 'kayexalate', 'resina troca potassio', 'hipercalemia resina'],
    categoria: 'outro',
    classe: 'Quelante de Potássio',
    subclasse: 'Resina trocadora de cátions (K+ por Ca2+) não absorvível — 1ª geração — efeito lento (6–12h)',
    indicacoes_principais: [
      'Hipercalemia aguda e crônica (K+ > 5,5 mEq/L) em DRC',
      'Hipercalemia resistente a medidas conservadoras',
    ],
    dose_adulto: {
      habitual: '15 g VO 3–4×/dia | Enema: 30 g 1×/dia',
      min: '15 g/dia',
      max: '60 g/dia',
      unidade: 'g',
      via: 'VO',
      frequencias: ['3–4×/dia VO | Enema: 1×/dia'],
      instrucoes: 'EFEITO LENTO: não adequada para hipercalemia aguda grave (usar gluconato de Ca, insulina + glicose, bicarbonato, salbutamol IV para efeito imediato). Enema: quando a VO não é possível (vômitos); a bula orienta retenção por pelo menos 9 h, se possível, seguida de enema de lavagem. NÃO associar sorbitol (necrose intestinal).',
    },
    esquemas: [
      { rotulo: 'Hipercalemia — via oral (adulto)', via: 'VO', habitual: '15 g', max: '60 g/dia', unidade: 'g', frequencias: ['3–4x/dia'], instrucoes: 'Meio envelope de 30 g por dose. Guiar pelo potássio diário. Não associar sorbitol.', fonte: 'https://consultaremedios.com.br/sorcal/bula' },
      { rotulo: 'Hipercalemia — enema de retenção (adulto)', via: 'Retal', habitual: '30 g', max: '30 g/dia', unidade: 'g', frequencias: ['1x/dia'], instrucoes: 'Suspensão aquosa à temperatura corporal; reter por pelo menos 9 h, se possível, e fazer enema de lavagem depois.', fonte: 'https://consultaremedios.com.br/sorcal/bula' },
    ],
    ajuste_renal: { normal: 'Uso principal em DRC', tfg_60_30: 'Sem ajuste', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Uso primário', dialisavel: false },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: ['Hipocalemia', 'HIPERCALCEMIA de qualquer origem (a resina libera cálcio)', 'Hiperparatireoidismo', 'Mieloma múltiplo', 'Sarcoidose', 'Carcinoma metastático com insuficiência renal e hipercalcemia', 'Cálculo renal', 'Obstrução intestinal', 'Pós-operatório GI recente (necrose intestinal)'],
    interacoes_importantes: [
      { com: 'Sorbitol', severidade: 'grave', descricao: 'Associação aumenta o risco de necrose intestinal — evitar administração conjunta (recomendação removida pela FDA em 2009)' },
      { com: 'Antiácidos/laxantes com cátions (hidróxido de Mg/Al)', severidade: 'moderada', descricao: 'Podem causar alcalose metabólica e perda de eficácia da resina — espaçar ≥2 h' },
      { com: 'Digoxina', severidade: 'grave', descricao: 'A hipocalemia induzida potencializa a toxicidade digitálica (arritmias ventriculares)' },
      { com: 'Medicamentos orais em geral', severidade: 'moderada', descricao: 'A resina liga fármacos no TGI e reduz sua absorção — espaçar ≥3 h' },
    ],
    alertas_especiais: [
      'NÃO É EMERGÊNCIA: efeito em 6–12h. Para hipercalemia aguda grave: gluconato de Ca IV, insulina+glicose, bicarbonato, salbutamol → DEPOIS resina para eliminar K+',
      'NECROSE INTESTINAL: associada ao uso com sorbitol (Kayexalate + sorbitol) — NÃO associar',
      'PATIROMER: alternativa de início lento; também deve ser evitado em obstrução ou constipação grave',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Sorcal®', laboratorio: 'Pfizer', concentracoes: ['900 mg/g pó (envelope 30 g)'], formas: ['Pó para suspensão — envelope de 30 g (dose de 15 g = meio envelope)'] },
    ],
  },

  {
    id: 'ferro-iv',
    molecula: 'Ferro Intravenoso (Sacarato / Carboximaltose)',
    nome_generico: 'Sacarato de Ferro / Ferrocarboximaltose',
    sinonimos: ['noripurum', 'ferinject', 'iron sucrose', 'sacarato ferro', 'carboximaltose ferro', 'ferro iv anemia drc dialise', 'ferro hemodialise'],
    categoria: 'outro',
    classe: 'Suplemento de Ferro',
    subclasse: 'Complexo de ferro para administração IV — reposição de estoques em anemia ferropriva ou funcional',
    indicacoes_principais: [
      'Anemia ferropriva em DRC em hemodiálise (reposição de perdas)',
      'Anemia ferropriva em DRC pré-diálise (quando VO ineficaz)',
      'Reposição de ferro na DRC (KDIGO 2026): hemodiálise com ferritina ≤ 500 ng/mL e IST ≤ 30%; sem hemodiálise com ferritina < 100 e IST < 40%, ou ferritina 100–299 e IST < 25%',
      'Anemia ferropriva em ICC (Ferinject — independente de DRC)',
    ],
    dose_adulto: {
      habitual: 'Sacarato (Noripurum EV): 100–200 mg 1–3×/semana | Ferrocarboximaltose (Ferinject): até 1000 mg 1×/semana; EM HEMODIÁLISE máx 200 mg por dia',
      min: '100 mg/semana',
      max: 'Ferinject: 15 mg/kg até 1000 mg/dose 1×/semana (EM HEMODIÁLISE 200 mg/dia) | Noripurum EV: 200 mg por injeção; infusão até 7 mg/kg (máx 500 mg) 1×/semana',
      unidade: 'mg',
      via: 'IV',
      frequencias: ['Sacarato: 1–3×/semana | Ferrocarboximaltose: 1×/semana'],
      instrucoes: 'SACARATO (Noripurum): 100–200 mg em 100 mL SF em 30 min (ou bolus lento durante HD). FERROCARBOXIMALTOSE (Ferinject): FORA de hemodiálise até 1000 mg em 15 min (15 mg/kg se < 50 kg), 1×/semana; EM HEMODIÁLISE no máximo 200 mg por dia. Monitorar reação de hipersensibilidade. Alérgico a ferro dextrano: usar sacarato ou carboximaltose (menor risco de anafilaxia).',
    },
    esquemas: [
      { rotulo: 'SACARATO (Noripurum EV) — injeção IV lenta', via: 'IV', habitual: '100–200 mg', max: '200 mg por injeção', unidade: 'mg', frequencias: ['1 a 3x/semana'], instrucoes: '200 mg em pelo menos 10 min. Dose total conforme déficit de ferro. Não usar a ampola IM (Noripurum IM).', fonte: 'https://consultaremedios.com.br/noripurum-ev/bula' },
    ],
    ajuste_renal: { normal: 'Uso primário em DRC', tfg_60_30: 'Sem ajuste da dose', tfg_30_15: 'Sem ajuste', tfg_lt_15: 'Uso primário em HD — guiar por ferritina e FE', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Cautela', child_c: 'Não recomendado' },
    contraindicacoes_rapidas: ['Hipersensibilidade ao ferro IV (anafilaxia prévia)', 'Sobrecarga de ferro; na DRC, suspender a rotina se ferritina > 700 ng/mL ou IST ≥ 40%', 'Anemia não ferropriva', 'Infecção bacteriana ativa (ferro alimenta bactérias)'],
    interacoes_importantes: [
      { com: 'Ferro oral', severidade: 'moderada', descricao: 'Absorção competitiva — não co-administrar; suspender oral quando iniciando IV' },
    ],
    alertas_especiais: [
      '⚠ FERINJECT EM HEMODIÁLISE: dose diária única máxima de 200 mg (nunca 1000 mg)',
      'ANAFILAXIA: monitorar 30 min após infusão. Material de ressuscitação disponível',
      'HIPERSENSIBILIDADE vs REAÇÃO DE INFUSÃO: dor lombar, rubor durante infusão → desacelerar (não é anafilaxia)',
      'FERRO ALIMENTA INFECÇÃO: não iniciar com infecção bacteriana ativa',
      'KDIGO 2026: em hemodiálise, iniciar ferro se ferritina ≤ 500 ng/mL e IST ≤ 30%. Sem diálise ou em diálise peritoneal: ferritina < 100 com IST < 40%, ou ferritina 100–299 com IST < 25%. Suspender o ferro de rotina se ferritina > 700 ng/mL ou IST ≥ 40%',
      'FERINJECT: até 1000 mg por semana SOMENTE fora de hemodiálise — custo maior que sacarato',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'seguro',
    marcas: [
      { nome: 'Noripurum EV®', laboratorio: 'Takeda/Blanver', concentracoes: ['20 mg/mL (ampola 5 mL = 100 mg, sacarato)'], formas: ['Ampola IV — NÃO confundir com Noripurum IM (ferripolimaltose 50 mg/mL)'] },
      { nome: 'Ferinject®', laboratorio: 'Vifor', concentracoes: ['500 mg/10 mL', '1000 mg/20 mL (carboximaltose)'], formas: ['Frasco IV'] },
    ],
  },

  {
    id: 'fludrocortisona',
    molecula: 'Fludrocortisona',
    nome_generico: 'Acetato de Fludrocortisona',
    sinonimos: ['florinef', 'fludrocortisone', 'fludrocortisona', 'mineralocorticoide', 'insuficiencia adrenal fludrocortisona', 'hipotensao ortostática fludrocortisona'],
    categoria: 'hormonio',
    classe: 'Mineralocorticoide',
    subclasse: 'Corticoide de alta atividade mineralocorticoide — retenção de Na e excreção de K',
    indicacoes_principais: [
      'Insuficiência adrenal primária (doença de Addison) — reposição mineralocorticoide',
      'Síndrome adrenogenital perdedora de sal: 0,1–0,2 mg/dia (rótulo FDA)',
      'Hipotensão ortostática (disautonômica — Shy-Drager, Parkinson, diabética) — uso fora da bula',
      'Síndrome cerebral perdedora de sal (neurocirurgia) — uso fora da bula',
    ],
    dose_adulto: {
      habitual: '0,05–0,2 mg',
      min: '0,05 mg/dia',
      max: '0,2 mg/dia',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Pela manhã. Insuficiência adrenal: dose usual 0,1 mg/dia + hidrocortisona (de 0,1 mg 3×/semana a 0,2 mg/dia); se surgir hipertensão, reduzir para 0,05 mg/dia (rótulo FDA). Hipotensão ortostática: 0,1–0,2 mg/dia. Monitorar PA, edema, K+ sérico. Doses maiores → hipertensão e hipocalemia.',
    },
    ajuste_renal: { normal: 'Sem ajuste formal', tfg_60_30: 'Cautela — edema e HAS', tfg_30_15: 'Cautela extrema', tfg_lt_15: 'Evitar', dialisavel: false },
    ajuste_hepatico: { child_a: 'Cautela: efeito aumentado na cirrose', child_b: 'Cautela: efeito aumentado na cirrose; usar a menor dose eficaz', child_c: 'Cautela: efeito aumentado na cirrose; usar a menor dose eficaz. Na doença de Addison, não suspender sem substituição' },
    contraindicacoes_rapidas: ['Infecção fúngica sistêmica', 'HAS grave não controlada', 'ICC descompensada', 'Hipersensibilidade'],
    interacoes_importantes: [
      { com: 'AINEs', severidade: 'moderada', descricao: 'Retenção de Na aditiva — edema, HAS' },
      { com: 'Laxativos / furosemida', severidade: 'moderada', descricao: 'Hipocalemia aditiva' },
      { com: 'Antidiabéticos', severidade: 'moderada', descricao: 'Antagoniza efeito hipoglicemiante' },
    ],
    alertas_especiais: [
      'ADDISON: substituição indispensável — sem mineralocorticoide o paciente corre risco de crise adrenal por hiponatremia e hipercalemia',
      'MONITORAR: PA, K+, Na+, edema. Ajustar dose pela PA em pé',
      'Beers 2023: cautela em idosos — retenção hídrica e HAS',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    beers_criteria: 'Beers 2023: cautela em idosos com ICC ou HAS',
    marcas: [
      { nome: 'Florinefe®', laboratorio: 'Aspen', concentracoes: ['0,1 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    // RM-110: doses da informação de produto da EMA e da bula Firialta (paciente). Indicação em insuficiência
    // cardíaca não foi localizada na Anvisa, por isso não tem esquema.
    id: 'finerenona',
    guidelines_referencia: ['SBD 2026 — finerenona na doença renal do diabetes (Classe I)', 'KDIGO 2024 — rec. 3.8.1 (2A)', 'ADA 2027 — rec. 11.13 (A)'],
    uso_pediatrico: 'nao_aplicavel',
    molecula: 'Finerenona',
    nome_generico: 'Finerenona',
    sinonimos: ['firialta', 'kerendia', 'arm nao esteroidal'],
    categoria: 'cardiovascular',
    classe: 'ARM — Antagonista mineralocorticoide não esteroidal',
    indicacoes_principais: ['DRC (estágios 3 e 4 com albuminúria) associada ao DM2 em adultos'],
    dose_adulto: {
      habitual: '10–20 mg',
      min: '10 mg/dia',
      max: '20 mg/dia',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['1x/dia'],
      instrucoes: 'Dose inicial pela TFGe: 10 mg se 25–59; 20 mg se ≥ 60. Iniciar com potássio ≤ 4,8 mmol/L (4,8–5,0: só com controle extra; > 5,0: não iniciar). Medir potássio e TFGe 4 semanas após iniciar, reiniciar ou mudar a dose. Potássio ≤ 4,8: subir de 10 para 20 mg, se a TFGe não caiu mais de 30%. De 4,8 a 5,5: manter. > 5,5: suspender e reiniciar com 10 mg quando ≤ 5,0.',
    },
    esquemas: [
      { rotulo: 'DRC com DM2 — início, TFGe 25–59', via: 'VO', habitual: '10 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Potássio ≤ 4,8 mmol/L para iniciar. Potássio e TFGe em 4 semanas; subir para 20 mg se potássio ≤ 4,8 e queda da TFGe de até 30%.', clcr: [25, 60], fonte: 'https://www.ema.europa.eu/en/documents/product-information/kerendia-epar-product-information_en.pdf' },
      { rotulo: 'DRC com DM2 — início, TFGe ≥ 60', via: 'VO', habitual: '20 mg', max: '20 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Potássio ≤ 4,8 mmol/L para iniciar. Potássio e TFGe em 4 semanas.', clcr: [60, null], fonte: 'https://www.ema.europa.eu/en/documents/product-information/kerendia-epar-product-information_en.pdf' },
    ],
    ajuste_renal: {
      normal: '20 mg 1x/dia (TFGe ≥ 60)',
      tfg_60_30: 'Iniciar com 10 mg 1x/dia',
      tfg_30_15: 'TFGe 25–29: iniciar com 10 mg. TFGe < 25: não iniciar; se já em uso, seguir guiando pelo potássio',
      tfg_lt_15: 'Interromper',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste; controlar mais o potássio', child_c: 'Não iniciar' },
    contraindicacoes_rapidas: ['Hipersensibilidade', 'Uso de inibidor forte do CYP3A4', 'Doença de Addison', 'Potássio > 5,0 mmol/L (não iniciar)', 'TFGe < 25 (não iniciar)', 'Insuficiência hepática grave (não iniciar)'],
    interacoes_importantes: [
      { com: 'Inibidores fortes do CYP3A4 (cetoconazol, itraconazol, claritromicina, ritonavir, cobicistate)', severidade: 'contraindicado', descricao: 'Aumentam muito a finerenona no sangue' },
      { com: 'Inibidores moderados ou fracos do CYP3A4 (eritromicina, verapamil, amiodarona, fluvoxamina)', severidade: 'moderada', descricao: 'Aumentam a finerenona: controlar mais o potássio' },
      { com: 'Indutores moderados ou fortes do CYP3A4 (rifampicina, carbamazepina, fenitoína, fenobarbital, efavirenz, erva-de-são-joão)', severidade: 'grave', descricao: 'Não associar: reduzem o efeito' },
      { com: 'Espironolactona, eplerenona, amilorida, triantereno', severidade: 'grave', descricao: 'Não associar: hipercalemia' },
      { com: 'Suplementos de potássio, trimetoprima, sulfametoxazol + trimetoprima', severidade: 'grave', descricao: 'Hipercalemia: controlar o potássio; com trimetoprima, pode ser preciso suspender temporariamente' },
      { com: 'Toranja (grapefruit)', severidade: 'moderada', descricao: 'Evitar durante o tratamento' },
    ],
    alertas_especiais: [
      'HIPERCALEMIA: reação mais comum (mais de 1 em 10). Dosar potássio antes, em 4 semanas e depois periodicamente',
      'DIÁLISE: a remoção por hemodiálise é improvável (EMA); interromper se TFGe < 15',
      'GESTAÇÃO: sem dados em humanos e com toxicidade em animais; usar contracepção eficaz durante o tratamento',
      'Insuficiência cardíaca: a EMA e a FDA aprovam o uso; a indicação não foi localizada na Anvisa',
      'Não incorporada ao SUS (Conitec, 04/12/2025)',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'contraindicado',
    marcas: [
      { nome: 'Firialta®', laboratorio: 'Bayer', concentracoes: ['10 mg', '20 mg'], formas: ['Comprimido revestido'] },
    ],
  },

];
