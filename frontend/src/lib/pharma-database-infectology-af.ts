// ============================================================
// PRESCREVE-AI — Extensão Farmacológica: INFECTOLOGIA (Phase 21.5) — Parte B
// Antifúngicos · Antivirais · Antiparasitários
// Campos adicionais: espectro · mic_breakpoints · resistencia · guidelines_referencia
// ============================================================

import type { QuickDrug } from './pharma-database';

export const PHARMA_DB_INFECTOLOGY_AF: QuickDrug[] = [

  // ══════════════════════════════════════════════════════════════
  // ANTIFÚNGICOS — AZÓIS
  // ══════════════════════════════════════════════════════════════

  {
    id: 'fluconazol',
    molecula: 'Fluconazol',
    nome_generico: 'Fluconazol',
    sinonimos: ['zoltec', 'diflucan', 'fluconazole', 'fluconazol', 'candida tratamento', 'azol antifungico'],
    categoria: 'antifungico',
    classe: 'Antifúngico',
    subclasse: 'Azol triazólico — inibe ergosterol (CYP51 fúngico). Fungistático.',
    indicacoes_principais: [
      'Candidíase vulvovaginal (dose única 150 mg)',
      'Candidemia / Candida não-albicans sensível (em contexto adequado)',
      'Meningite criptocócica — fase de consolidação (após anfotericina B)',
      'Profilaxia fúngica em transplantados/imunodeprimidos',
      'Candidíase orofaríngea e esofágica (HIV)',
    ],
    dose_adulto: {
      habitual: 'Conforme indicação: vaginite 150 mg dose única | candidemia 400 mg 1x/dia',
      min: '50 mg/dia (profilaxia)',
      max: '800 mg/dia (candidemia/meningite criptocócica)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['Dose única 150 mg (vaginite)', '400 mg 1x/dia (candidemia)', '800 mg 1x/dia (criptococose — indução controversa)'],
      instrucoes: 'Candidemia: dose de ataque 800 mg, manutenção 400 mg/dia. Meningite criptocócica (consolidação): 400 mg 1x/dia × 8 semanas após anfotericina B. Vaginite: 150 mg VO dose única. Biodisponibilidade oral > 90% — IV e VO equivalentes.',
    },
    esquemas: [
      { rotulo: 'Candidíase vaginal aguda', via: 'VO', habitual: '150 mg', max: '150 mg', unidade: 'mg', frequencias: ['Dose única'], fonte: 'https://consultaremedios.com.br/zoltec/bula' },
      { rotulo: 'Candidíase orofaríngea — manutenção', via: 'VO', habitual: '100 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'No 1º dia, 200 mg. Ao menos 2 semanas.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02f74fe7-0649-46c5-a06a-0700cd265773' },
      { rotulo: 'Candidíase esofágica — manutenção', via: 'VO', habitual: '100 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'No 1º dia, 200 mg. Ao menos 3 semanas; até 400 mg/dia conforme resposta.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02f74fe7-0649-46c5-a06a-0700cd265773' },
      { rotulo: 'Candidíase sistêmica ou candidemia', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Preferir equinocandina no início; fluconazol como descalonamento oral, em geral após 5 a 7 dias, se a cepa for sensível e o paciente estiver estável (SBI 2026). A bula não define a dose ótima nem a duração.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02f74fe7-0649-46c5-a06a-0700cd265773' },
      { rotulo: 'Meningite criptocócica — manutenção', via: 'VO', habitual: '200 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'No 1º dia, 400 mg. Pode usar 400 mg/dia. Por 10 a 12 semanas após LCR negativo.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02f74fe7-0649-46c5-a06a-0700cd265773' },
      { rotulo: 'Profilaxia no transplante de medula', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=02f74fe7-0649-46c5-a06a-0700cd265773' },
    ],
    ajuste_renal: {
      normal: '400 mg 1x/dia',
      tfg_60_30: 'ClCr > 50: dose usual; ≤ 50: ataque normal (50–400 mg) e depois 50% da dose',
      tfg_30_15: 'Ataque normal (50–400 mg) e depois 50% da dose',
      tfg_lt_15: 'Ataque normal e depois 50% da dose. Hemodiálise: 100% da dose após cada sessão',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Reduzir dose 50%', child_c: 'Evitar' },
    contraindicacoes_rapidas: [
      'Hipersensibilidade a azóis',
      'Uso com cisaprida, quinidina, eritromicina, pimozida, terfenadina ou astemizol (QT prolongado)',
    ],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'grave', descricao: 'Inibe CYP2C9 — aumenta INR drasticamente. Reduzir varfarina 50% e monitorar diariamente' },
      { com: 'Fenitoína', severidade: 'grave', descricao: 'Inibe CYP2C9 — toxicidade por fenitoína' },
      { com: 'Tacrolimus/Ciclosporina', severidade: 'grave', descricao: 'Inibe CYP3A4 — aumenta imunossupressores 2–3× — monitorar nível sérico' },
      { com: 'Estatinas (sinvastatina)', severidade: 'grave', descricao: 'Inibe CYP3A4 — rabdomiólise. Suspender estatina' },
      { com: 'Hipoglicemiantes (sulfonilureias)', severidade: 'moderada', descricao: 'Aumenta meia-vida — hipoglicemia' },
    ],
    alertas_especiais: [
      'CANDIDA KRUSEI: intrinsecamente resistente — NÃO usar fluconazol',
      'CANDIDA GLABRATA: MIC frequentemente elevado — preferir equinocandina ou voriconazol',
      'Inibidor potente de CYP2C9 e moderado de CYP3A4 — MÚLTIPLAS interações críticas',
      'Prolongamento QT — monitorar ECG em pacientes com cardiopatia',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    espectro: [
      'Candida albicans (excelente)',
      'Candida tropicalis, C. parapsilosis (boa)',
      'Cryptococcus neoformans (boa)',
      'Dermatófitos (limitado)',
      'NÃO cobre: C. krusei (resistência intrínseca), C. glabrata (MIC alto), Aspergillus, Mucor, fungos filamentosos',
    ],
    mic_breakpoints: {
      'C. albicans (EUCAST)': 'S ≤ 2 mg/L · R > 4 mg/L',
      'C. glabrata (EUCAST)': 'Sem ponto de corte — considerar resistente',
      'C. krusei': 'Resistente intrínseco',
    },
    resistencia: [
      'Mutações ERG11 (alvo CYP51): C. albicans resistente',
      'Bombas de efluxo CDR1/CDR2 e MDR1',
      'C. glabrata: upregulation de bombas de efluxo — resistência adquirida rapidamente',
    ],
    guidelines_referencia: [
      'SBI: Candidemia e candidíase invasiva 2026 (doi 10.1016/j.bjid.2026.105946)',
      'ECMM/ISHAM/ASM: Candidíase 2025 (doi 10.1016/S1473-3099(24)00749-7)',
      'IDSA: Candidiasis Clinical Practice Guidelines 2016',
      'ECMM/ISHAM/ASM: Criptococose 2024 (doi 10.1016/S1473-3099(23)00731-4)',
    ],
    marcas: [
      { nome: 'Zoltec®', laboratorio: 'Pfizer', concentracoes: ['100 mg', '150 mg'], formas: ['Cápsula'], lab_id: 'pfizer' },
      { nome: 'Fluconazol EMS', laboratorio: 'EMS', concentracoes: ['150 mg', '200 mg'], formas: ['Cápsula'] },
      { nome: 'Fluconazol Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['150 mg', '200 mg'], formas: ['Cápsula', 'Solução IV'], lab_id: 'eurofarma' },
    ],
  },

  {
    id: 'voriconazol',
    molecula: 'Voriconazol',
    nome_generico: 'Voriconazol',
    sinonimos: ['vfend', 'voriconazole', 'voriconazol', 'aspergillus tratamento', 'azol segunda geracao'],
    categoria: 'antifungico',
    classe: 'Antifúngico',
    subclasse: 'Azol triazólico 2ª geração — espectro ampliado vs fluconazol (cobre Aspergillus). Fungistático.',
    indicacoes_principais: [
      'Aspergilose invasiva (1ª escolha)',
      'Candidemia por Candida não-albicans resistente ao fluconazol',
      'Escedosporiose / Fusariose',
      'Profilaxia de aspergilose em transplantados de medula',
    ],
    dose_adulto: {
      habitual: '4 mg/kg IV q12h (ataque 6 mg/kg q12h × 2 doses)',
      min: '200 mg VO q12h (< 40 kg: 100 mg q12h)',
      max: 'IV: 4 mg/kg q12h na manutenção (6 mg/kg só nas primeiras 24 h). VO: 300 mg q12h (≥ 40 kg) ou 150 mg q12h (< 40 kg)',
      unidade: 'mg/kg',
      via: 'IV',
      frequencias: ['IV: ataque 6 mg/kg q12h × 2 doses → manutenção 4 mg/kg q12h', 'VO: 200 mg q12h (> 40 kg), 100 mg q12h (< 40 kg)'],
      instrucoes: 'Biodisponibilidade oral 96% — switch IV→VO possível. IV: usar solução salina (veículo SBECD — evitar em DRC grave, TFG < 50). Monitorar nível sérico (alvo vale 1–5,5 mg/L): metabolismo ALTAMENTE variável por polimorfismo CYP2C19.',
    },
    esquemas: [
      { rotulo: 'Ataque IV (primeiras 24 h)', via: 'IV', habitual: '6 mg/kg', max: '12 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], instrucoes: 'Só nas primeiras 24 h.', fonte: 'Genéricos Eurofarma__bula-veac-solucao-injetavel-profissional.txt' },
      { rotulo: 'Aspergilose, Scedosporium ou Fusarium — manutenção IV', via: 'IV', habitual: '4 mg/kg', max: '8 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], fonte: 'Genéricos Eurofarma__bula-veac-solucao-injetavel-profissional.txt' },
      { rotulo: 'Candidíase invasiva — manutenção IV', via: 'IV', habitual: '3–4 mg/kg', max: '8 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], fonte: 'Genéricos Eurofarma__bula-veac-solucao-injetavel-profissional.txt' },
      { rotulo: 'Ataque VO, ≥ 40 kg (1º dia)', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Só nas primeiras 24 h.', fonte: 'Genéricos Eurofarma__bula-veac-profissional.txt' },
      { rotulo: 'Manutenção VO, ≥ 40 kg', via: 'VO', habitual: '200 mg', max: '600 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Resposta inadequada: 300 mg 12/12 h.', fonte: 'Genéricos Eurofarma__bula-veac-profissional.txt' },
      { rotulo: 'Manutenção VO, < 40 kg', via: 'VO', habitual: '100 mg', max: '300 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Resposta inadequada: 150 mg 12/12 h.', fonte: 'Genéricos Eurofarma__bula-veac-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '4 mg/kg q12h IV',
      tfg_60_30: 'Oral preferível (excipiente SBECD acumula)',
      tfg_30_15: 'Oral — evitar IV',
      tfg_lt_15: 'Oral preferível — IV só se o benefício justificar (acúmulo SBECD); monitorar creatinina',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Ataque padrão + metade da dose de manutenção', child_b: 'Ataque padrão + metade da dose de manutenção', child_c: 'Não estudado; usar só se o benefício superar o risco, com monitorização de toxicidade' },
    contraindicacoes_rapidas: [
      'Hipersensibilidade ao voriconazol',
      'Uso com rifampicina, rifabutina, carbamazepina, barbitúricos de longa ação ou erva-de-são-joão (indutores)',
      'Uso com efavirenz ≥ 400 mg/dia ou ritonavir ≥ 400 mg 2x/dia',
      'Uso com sirolimus (aumenta 11×)',
      'Uso com alcaloides do ergot (ergotamina, di-hidroergotamina)',
      'Uso com quinidina, pimozida, cisaprida, terfenadina, astemizol ou ivabradina (QT)',
      'Uso com lurasidona, naloxegol, tolvaptana, finerenona, eplerenona ou voclosporina',
      'Uso com venetoclax no início e na titulação',
      'Menores de 2 anos',
    ],
    interacoes_importantes: [
      { com: 'Rifampicina', severidade: 'contraindicado', descricao: 'Reduz voriconazol em > 90% — contraindicado' },
      { com: 'Sirolimus (rapamicina)', severidade: 'contraindicado', descricao: 'Aumenta sirolimus 11× — contraindicado' },
      { com: 'Tacrolimus', severidade: 'grave', descricao: 'Aumenta tacrolimus 3× — monitorar nível e reduzir 1/3 da dose' },
      { com: 'Warfarina', severidade: 'grave', descricao: 'Aumenta INR significativamente' },
      { com: 'Metadona', severidade: 'grave', descricao: 'QT prolongado aditivo — monitorar ECG' },
    ],
    alertas_especiais: [
      'IV com ClCr < 50 mL/min: evitar (acúmulo do excipiente SBECD); preferir VO, salvo se o benefício justificar',
      'NÍVEL SÉRICO (TDM) OBRIGATÓRIO: metabolismo por CYP2C19 tem polimorfismo — metabolizadores ultrarrápidos vs lentos variam 4–6×',
      'Fotossensibilidade + carcinoma espinocelular com uso > 1 ano — proteção solar obrigatória',
      'Alucinações visuais/confusão: efeito adverso frequente (10–15%) nas primeiras semanas — geralmente transitório',
      'Hepatotoxicidade: monitorar TGO/TGP mensalmente',
    ],
    uso_gestante: 'contraindicado',
    uso_lactante: 'contraindicado',
    espectro: [
      'Aspergillus fumigatus, A. flavus, A. terreus, A. niger',
      'Candida spp incluindo C. glabrata e C. krusei',
      'Scedosporium, Fusarium spp',
      'Criptococcus (boa)',
      'NÃO cobre: Mucorales (Mucor, Rhizopus) — importante diferencial',
    ],
    mic_breakpoints: {
      'A. fumigatus (EUCAST)': 'S ≤ 1 mg/L · R > 2 mg/L',
      'C. albicans (EUCAST)': 'S ≤ 0,06 mg/L · R > 0,12 mg/L',
    },
    resistencia: [
      'Aspergillus fumigatus resistente a azóis: mutações TR34/L98H no ERG11 — emergência crescente',
      'Candida resistente: mutações ERG11 + bombas de efluxo',
    ],
    guidelines_referencia: [
      'IDSA: Aspergillosis Guidelines 2016 (em atualização)',
      'SBI: Candidemia e candidíase invasiva 2026 (doi 10.1016/j.bjid.2026.105946)',
      'ECMM/ISHAM/ASM: Candidíase 2025 (doi 10.1016/S1473-3099(24)00749-7)',
      'IDSA: Candidiasis Guidelines 2016',
    ],
    marcas: [
      { nome: 'VFEND®', laboratorio: 'Pfizer', concentracoes: ['200 mg comprimido', '200 mg frasco-ampola (pó)'], formas: ['Comprimido revestido', 'Pó liofilizado para solução injetável'], lab_id: 'pfizer' },
      { nome: 'Voriconazol EMS', laboratorio: 'EMS', concentracoes: ['200 mg'], formas: ['Comprimido'] },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ANTIFÚNGICOS — EQUINOCANDINAS
  // ══════════════════════════════════════════════════════════════

  {
    id: 'caspofungina',
    molecula: 'Caspofungina',
    nome_generico: 'Acetato de Caspofungina',
    sinonimos: ['cancidas', 'caspofungin', 'caspofungina', 'equinocandina', 'candida uti'],
    categoria: 'antifungico',
    classe: 'Antifúngico',
    subclasse: 'Equinocandina — inibe síntese de beta-1,3-D-glucano (parede fúngica). Fungicida para Candida.',
    indicacoes_principais: [
      'Candidemia e candidiase invasiva (1ª escolha em UTI/instabilidade hemodinâmica)',
      'Aspergilose invasiva refratária ou intolerância a voriconazol',
      'Neutropenia febril persistente suspeita de infecção fúngica invasiva (empírico)',
    ],
    dose_adulto: {
      habitual: '50 mg IV 1x/dia (ataque 70 mg no D1)',
      min: '50 mg/dia',
      max: '70 mg/dia (com indutores enzimáticos ou resposta inadequada a 50 mg)',
      unidade: 'mg',
      via: 'IV',
      frequencias: ['1x/dia IV'],
      instrucoes: 'Ataque D1: 70 mg IV. Manutenção: 50 mg/dia. Aspergilose invasiva: também 70 mg no D1 e depois 50 mg/dia. 70 mg/dia só com indutores (rifampicina, efavirenz, nevirapina, fenitoína, dexametasona, carbamazepina) ou resposta inadequada. Infundir em 60 min (não bolus — não é dialisável, sem ajuste renal). Diluir apenas em SF 0,9% (NÃO SG 5% — precipitação).',
    },
    esquemas: [
      { rotulo: 'Ataque (1º dia)', via: 'IV', habitual: '70 mg', max: '70 mg/dia', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'Infundir em cerca de 1 h.', fonte: 'Genéricos Eurofarma__bula-berk-profissional.txt' },
      { rotulo: 'Manutenção: candidíase invasiva, aspergilose ou terapia empírica', via: 'IV', habitual: '50 mg', max: '70 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Infundir em cerca de 1 h.', fonte: 'Genéricos Eurofarma__bula-berk-profissional.txt' },
      { rotulo: 'Candidíase esofágica ou orofaríngea', via: 'IV', habitual: '50 mg', max: '70 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Infundir em cerca de 1 h.', fonte: 'Genéricos Eurofarma__bula-berk-profissional.txt' },
      { rotulo: 'Uso com indutores enzimáticos', via: 'IV', habitual: '70 mg', max: '70 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Rifampicina; considerar com efavirenz, nevirapina, fenitoína, dexametasona ou carbamazepina.', fonte: 'Genéricos Eurofarma__bula-berk-profissional.txt' },
      { rotulo: 'Manutenção em Child-Pugh 7 a 9', via: 'IV', habitual: '35 mg', max: '35 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Manter o ataque de 70 mg no 1º dia.', fonte: 'Genéricos Eurofarma__bula-berk-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '50 mg/dia (após ataque 70 mg)',
      tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste',
      tfg_lt_15: 'Sem ajuste — excreção não renal',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Ataque 70 mg no D1 e depois 35 mg/dia', child_c: 'Dados insuficientes — usar com cautela' },
    contraindicacoes_rapidas: ['Hipersensibilidade a equinocandinas'],
    interacoes_importantes: [
      { com: 'Ciclosporina', severidade: 'moderada', descricao: 'Ciclosporina aumenta caspofungina em ~35% — pode aumentar ALT; evitar combinação prolongada' },
      { com: 'Rifampicina, dexametasona, fenitoína, carbamazepina', severidade: 'moderada', descricao: 'Indutores reduzem caspofungina — aumentar para 70 mg/dia' },
      { com: 'Tacrolimus', severidade: 'leve', descricao: 'Reduz tacrolimus em ~20% — monitorar nível' },
    ],
    alertas_especiais: [
      'MELHOR PERFIL DE SEGURANÇA entre antifúngicos sistêmicos: mínima nefrotoxicidade e hepatotoxicidade',
      'NÃO cobre Cryptococcus e fungos dimórficos (Histoplasma, Blastomyces)',
      'Candida parapsilosis: MIC mais alto para equinocandinas — monitorar resposta',
      'Aspergillus: fungistático (não fungicida) — não é 1ª escolha',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    espectro: [
      'Candida spp (todas as espécies, incluindo C. glabrata e C. krusei — fungicida)',
      'Aspergillus fumigatus, A. flavus (fungistático)',
      'NÃO cobre: Cryptococcus, Mucorales, Fusarium, Trichosporon',
    ],
    mic_breakpoints: {
      'C. albicans (EUCAST)': 'S ≤ 0,06 mg/L · R > 0,12 mg/L',
      'C. glabrata (EUCAST)': 'S ≤ 0,06 mg/L · R > 0,12 mg/L',
    },
    resistencia: [
      'Mutações FKS1/FKS2 (beta-glucan synthase): resistência em C. glabrata crescente (1–3%)',
      'C. parapsilosis: MIC naturalmente mais alto — MIC90 0,5–1 mg/L',
    ],
    guidelines_referencia: [
      'SBI: Candidemia e candidíase invasiva 2026 (doi 10.1016/j.bjid.2026.105946)',
      'ECMM/ISHAM/ASM: Candidíase 2025 (doi 10.1016/S1473-3099(24)00749-7)',
      'IDSA: Candidiasis Guidelines 2016',
    ],
    marcas: [
      { nome: 'Cancidas®', laboratorio: 'MSD', concentracoes: ['50 mg', '70 mg'], formas: ['Pó injetável'], lab_id: 'msd' },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ANTIFÚNGICOS — POLIÊNICOS
  // ══════════════════════════════════════════════════════════════

  {
    id: 'anfotericina_b',
    molecula: 'Anfotericina B',
    nome_generico: 'Anfotericina B (Lipossomal ou Desoxicolato)',
    sinonimos: ['anforicin', 'unianf', 'fungizone', 'ambisome', 'anfotericina', 'polieno', 'antifungico amplo espectro', 'mucormicose'],
    categoria: 'antifungico',
    classe: 'Antifúngico',
    subclasse: 'Poliênico — liga-se ao ergosterol da membrana fúngica formando poros. Fungicida de amplo espectro.',
    indicacoes_principais: [
      'Meningite criptocócica — fase de indução (anfotericina B + flucitosina)',
      'Mucormicose / Zigomicose (única opção eficaz)',
      'Aspergilose invasiva grave / refratária a voriconazol',
      'Histoplasmose disseminada grave',
      'Leishmaniose visceral (formulação lipossomal — 1ª escolha)',
    ],
    dose_adulto: {
      habitual: 'Lipossomal: 3–5 mg/kg IV 1x/dia | Desoxicolato: 0,5–1 mg/kg/dia',
      min: '0,3 mg/kg/dia (desoxicolato)',
      max: '5 mg/kg/dia (lipossomal)',
      unidade: 'mg/kg',
      via: 'IV',
      frequencias: ['1x/dia'],
      instrucoes: 'SEMPRE PREFERIR LIPOSSOMAL (AmBisome): menor nefrotoxicidade. Mucormicose: 5 mg/kg/dia lipossomal. Criptococose: 3 mg/kg/dia + flucitosina × 14 dias → fluconazol consolidação. Desoxicolato: pré-medicar com paracetamol, difenidramina, hidrocortisona, infundir em 2–6h. Diluir SOMENTE em SG 5% (desoxicolato: 0,1 mg/mL); NUNCA diluir nem lavar o acesso com SF 0,9%. Monitorar creatinina, K+, Mg2+ DIARIAMENTE.',
    },
    esquemas: [
      { rotulo: 'Lipossomal: infecção fúngica sistêmica', via: 'IV', habitual: '3 mg/kg', max: '5 mg/kg/dia', unidade: 'mg/kg', frequencias: ['1x/dia'], instrucoes: 'Só formulação lipossomal. Por 3 a 4 semanas. Infundir em 30–60 min, em SG 5%.', fonte: 'https://consultaremedios.com.br/ambisome/bula' },
      { rotulo: 'Lipossomal: leishmaniose visceral', via: 'IV', habitual: '3 mg/kg', max: '3 mg/kg/dia', unidade: 'mg/kg', frequencias: ['1x/dia'], instrucoes: 'Só formulação lipossomal. Por 10 dias. Diluir em SG 5%.', fonte: 'https://consultaremedios.com.br/ambisome/bula' },
    ],
    ajuste_renal: {
      normal: 'Lipossomal: 3–5 mg/kg 1x/dia',
      tfg_60_30: 'Lipossomal: sem ajuste (preferir sobre desoxicolato)',
      tfg_30_15: 'Lipossomal preferível; desoxicolato: reduzir para 0,5 mg/kg/dia',
      tfg_lt_15: 'Lipossomal preferível; desoxicolato: usar somente se sem alternativa, dias alternados',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Cautela' },
    contraindicacoes_rapidas: ['Hipersensibilidade à anfotericina B', 'Desoxicolato em DRC (usar lipossomal)'],
    interacoes_importantes: [
      { com: 'Vancomicina', severidade: 'grave', descricao: 'Nefrotoxicidade aditiva severa' },
      { com: 'Aminoglicosídeos', severidade: 'grave', descricao: 'Nefrotoxicidade e ototoxicidade aditivas' },
      { com: 'Diuréticos de alça', severidade: 'moderada', descricao: 'Hipocalemia e hipomagnesemia aditivas — reposição obrigatória' },
      { com: 'Ciclosporina/Tacrolimus', severidade: 'grave', descricao: 'Nefrotoxicidade aditiva' },
    ],
    alertas_especiais: [
      'MUCORMICOSE: anfotericina B lipossomal é a ÚNICA opção com evidência sólida — iniciar IMEDIATAMENTE + desbridamento cirúrgico',
      'NEFROTOXICIDADE (desoxicolato): quase universal — creatinina dobra em > 50% dos pacientes. Lipossomal reduz nefrotoxicidade em 80%',
      'REAÇÃO INFUSIONAL (desoxicolato): febre, calafrios, hipotensão → pré-medicação obrigatória',
      'HIPOCALEMIA e HIPOMAGNESEMIA: monitorar e repor K+ e Mg2+ diariamente',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'risco',
    espectro: [
      'Candida spp (todas as espécies — fungicida)',
      'Aspergillus fumigatus (boa)',
      'Mucorales: Mucor, Rhizopus, Lichtheimia — ÚNICO azol-não competidor eficaz',
      'Cryptococcus neoformans (excelente)',
      'Histoplasma capsulatum, Coccidioides, Blastomyces (excelente)',
      'Leishmaniose visceral (lipossomal)',
      'NÃO cobre: Trichosporon, Candida lusitaniae (resistência intrínseca)',
    ],
    mic_breakpoints: {
      'C. albicans (EUCAST)': 'S ≤ 1 mg/L · R > 1 mg/L',
      'A. fumigatus (EUCAST)': 'S ≤ 1 mg/L · R > 2 mg/L',
      'Mucorales': 'MIC variável 0,25–2 mg/L — sem ponto de corte EUCAST formal',
    },
    resistencia: [
      'Mutações ERG2, ERG3, ERG6 (modificação ergosterol) — resistência em C. lusitaniae',
      'Resistência rara em Candida clinicamente: C. auris pode ter MIC elevado',
    ],
    guidelines_referencia: [
      'ECMM/ISHAM/ASM: Criptococose 2024 (doi 10.1016/S1473-3099(23)00731-4)',
      'IDSA/ESCMID: Mucormycosis Guidelines 2019',
      'IDSA: Aspergillosis 2016',
      'WHO: Leishmaniose Visceral 2022',
      'MS Brasil: Leishmaniose Visceral — Protocolo Clínico e Diretrizes Terapêuticas 2022',
    ],
    marcas: [
      { nome: 'AmBisome®', laboratorio: 'United Medical (Gilead)', concentracoes: ['50 mg'], formas: ['Pó lipossomal injetável'] },
      { nome: 'Anforicin B®', laboratorio: 'Cristália', concentracoes: ['50 mg'], formas: ['Pó injetável (desoxicolato)'] },
      { nome: 'Unianf®', laboratorio: 'União Química', concentracoes: ['50 mg'], formas: ['Pó injetável (desoxicolato)'] },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // QUINOLONAS
  // ══════════════════════════════════════════════════════════════

  {
    id: 'ciprofloxacino',
    molecula: 'Ciprofloxacino',
    nome_generico: 'Cloridrato de Ciprofloxacino',
    sinonimos: ['cipro', 'ciprofloxacin', 'ciprofloxacino', 'quinolona', 'fluorquinolona', 'itu quinolona'],
    categoria: 'antibiotico',
    classe: 'Fluorquinolona',
    subclasse: '2ª Geração — maior atividade gram-negativa (incluindo Pseudomonas) vs 1ª geração',
    indicacoes_principais: [
      'ITU complicada e pielonefrite, conforme cultura e resistência local. Não usar em cistite não complicada',
      'Infecções ósseas/articulares por gram-negativos',
      'Gastrenterite bacteriana por Salmonella/Shigella/Campylobacter',
      'Profilaxia pré-procedimento urológico',
      'Antrax (Bacillus anthracis)',
    ],
    dose_adulto: {
      habitual: '500 mg VO q12h ou 400 mg IV q8–12h',
      min: '250 mg q12h',
      max: '1,5 g/dia (VO)',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['q12h (VO padrão)', 'q8h (IV — infecções graves/Pseudomonas)'],
      instrucoes: 'Cistite não complicada: não usar; preferir fosfomicina ou nitrofurantoína. Pielonefrite: 500 mg q12h × 7 dias. Pseudomonas: 750 mg q12h VO ou 400 mg q8h IV. Biodisponibilidade oral 70–80%. Evitar com antiácidos, Fe, Zn (quelação).',
    },
    esquemas: [
      // RM-110: esquemas de cistite não complicada retirados. Constam na bula, mas a diretriz brasileira
      // (https://pmc.ncbi.nlm.nih.gov/articles/PMC9392033/) e a EAU 2026 vedam quinolona nesse uso.
      { rotulo: 'ITU complicada', via: 'VO', habitual: '250–500 mg', max: '1.500 mg/dia', unidade: 'mg', frequencias: ['12/12h'], fonte: 'bula-foritus-profissional.txt' },
      { rotulo: 'Infecção respiratória', via: 'VO', habitual: '250–500 mg', max: '1.500 mg/dia', unidade: 'mg', frequencias: ['12/12h'], fonte: 'bula-foritus-profissional.txt' },
      { rotulo: 'Diarreia infecciosa', via: 'VO', habitual: '500 mg', max: '1.500 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Também admite 1x/dia.', fonte: 'bula-foritus-profissional.txt' },
      { rotulo: 'Outras infecções', via: 'VO', habitual: '500 mg', max: '1.500 mg/dia', unidade: 'mg', frequencias: ['12/12h'], fonte: 'bula-foritus-profissional.txt' },
      { rotulo: 'Infecções graves', via: 'VO', habitual: '750 mg', max: '1.500 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'ClCr 30–60: máx. 1.000 mg/dia; ClCr < 30: máx. 500 mg/dia.', fonte: 'bula-foritus-profissional.txt' },
      { rotulo: 'Antraz inalatório', via: 'VO', habitual: '500 mg', max: '1.000 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 60 dias.', fonte: 'bula-foritus-profissional.txt' },
    ],
    ajuste_renal: {
      normal: '500 mg q12h',
      tfg_60_30: 'Máximo 1.000 mg/dia VO (não usar 750 mg q12h)',
      tfg_30_15: 'Máximo 500 mg/dia VO (500 mg q24h ou 250 mg q12h)',
      tfg_lt_15: '250–500 mg q24h. Suplementar após hemodiálise',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Sem ajuste formal', child_c: 'Cautela' },
    contraindicacoes_rapidas: [
      'Uso concomitante de tizanidina',
      'Hipersensibilidade a quinolonas',
      'Histórico de tendinite/ruptura de tendão por quinolona',
      '< 18 anos (dano à cartilagem em crescimento — exceto antrax)',
      'Gestação (exceto situações de risco de vida)',
      'Miastenia gravis (pode piorar)',
    ],
    interacoes_importantes: [
      { com: 'Tizanidina', severidade: 'contraindicado', descricao: 'Aumenta a tizanidina (Cmáx 7×, ASC 10×) — hipotensão e sedação graves' },
      { com: 'Antiácidos com Al/Mg, Fe, Ca, Zn', severidade: 'moderada', descricao: 'Quelação reduz absorção > 50% — tomar 2h antes ou 6h depois' },
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Inibe CYP1A2 — pode aumentar INR' },
      { com: 'Teofilina', severidade: 'grave', descricao: 'Inibe CYP1A2 — toxicidade por teofilina (convulsões, arritmias)' },
      { com: 'Antidiabéticos', severidade: 'moderada', descricao: 'Disglicemia (hiper e hipoglicemia) — monitorar glicemia' },
    ],
    alertas_especiais: [
      'TENDINITE/RUPTURA DE TENDÃO: risco aumentado especialmente em > 60 anos, uso de corticoide, IR — suspender ao primeiro sinal de dor tendinosa',
      'AORTA: risco de aneurisma e dissecção; evitar em paciente de risco, salvo falta de alternativa (ANVISA 2019, EMA 2018)',
      'Evitar com corticoide. Não usar em infecção leve ou autolimitada (EMA 2018)',
      'RESISTÊNCIA na ITU: E. coli resistente > 20–30% no Brasil — verificar ESMR local antes de prescrever empiricamente',
      'FDA BLACK BOX: neuropatia periférica irreversível + efeitos no SNC + tendinopatia — reservar para quando sem alternativa adequada',
      'QT PROLONGADO: monitorar ECG em cardiopatas',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    espectro: [
      'Gram-negativos: E. coli (resistência crescente), K. pneumoniae, P. aeruginosa, Salmonella, Shigella, Campylobacter, H. influenzae',
      'Gram-positivos limitados: S. aureus (variável), S. pneumoniae (fraco)',
      'Atípicos: Mycoplasma, Legionella (moderado)',
      'NÃO cobre: Enterococcus, anaeróbios, MRSA (fraco)',
    ],
    mic_breakpoints: {
      'E. coli (EUCAST)': 'S ≤ 0,25 mg/L · R > 0,5 mg/L',
      'P. aeruginosa (EUCAST)': 'S ≤ 0,5 mg/L · R > 1 mg/L',
    },
    resistencia: [
      'Mutações gyrA/parC (quinolone resistance-determining regions — QRDR)',
      'Bombas de efluxo (MexAB, AcrAB-TolC)',
      'Plasmid-mediated quinolone resistance (PMQR): qnr genes, acc(6\')-Ib-cr',
    ],
    guidelines_referencia: [
      'EAU: Urological Infections 2026',
      'SBI/FEBRASGO/SBU/SBPC-ML: ITU baixa em gestantes e não gestantes 2020',
      'IDSA: ITU complicada 2025',
      'ANVISA/Bayer: carta sobre aneurisma e dissecção de aorta 2019',
      'FDA: Safety Communication — Fluoroquinolonas 2016',
    ],
    marcas: [
      { nome: 'Cipro®', laboratorio: 'Bayer', concentracoes: ['500 mg'], formas: ['Comprimido revestido'], lab_id: 'bayer' },
      { nome: 'Ciprofloxacino EMS', laboratorio: 'EMS', concentracoes: ['500 mg'], formas: ['Comprimido'] },
      { nome: 'Ciprofloxacino Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['500 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ANTIVIRAIS — HERPESVIRIDAE
  // ══════════════════════════════════════════════════════════════

  {
    id: 'aciclovir',
    molecula: 'Aciclovir',
    nome_generico: 'Aciclovir (Acyclovir)',
    sinonimos: ['zovirax', 'acyclovir', 'aciclovir', 'herpes tratamento', 'antiviral hsv vzv'],
    categoria: 'antiviral',
    classe: 'Antiviral',
    subclasse: 'Análogo nucleosídeo (guanosina) — ativado por timidina-quinase viral. Específico para herpesvírus.',
    indicacoes_principais: [
      'Encefalite herpética (HSV-1) — URGÊNCIA: 10 mg/kg IV q8h',
      'Herpes zoster em imunodeprimidos',
      'Herpes genital: primo-infecção (valaciclovir preferido VO)',
      'Varicela em imunodeprimidos e adultos graves',
      'Profilaxia em transplantados (herpes)',
    ],
    dose_adulto: {
      habitual: 'Encefalite: 10 mg/kg IV q8h × 14–21 dias | Zoster imunodeprimido: 10 mg/kg q8h | Herpes genital VO: 400 mg q8h × 5–10 dias | Herpes simples VO: 200 mg 5x/dia × 5 dias | Zóster VO: 800 mg 5x/dia × 7 dias',
      min: '200 mg VO q5x/dia (herpes labial)',
      max: '10 mg/kg IV q8h (encefalite)',
      unidade: 'mg/kg',
      via: 'IV',
      frequencias: ['q8h (IV — padrão)', 'q5x/dia (VO herpes simples)'],
      instrucoes: 'ENCEFALITE HERPÉTICA: 10 mg/kg IV q8h — iniciar IMEDIATAMENTE na suspeita sem aguardar PCR do LCR. Infundir em 1h (cristalúria/IRA com infusão rápida — manter hidratação 1–1,5 mL/kg/h). VO: valaciclovir (pró-droga) preferido para biodisp. superior.',
    },
    esquemas: [
      { rotulo: 'Herpes simples (IV)', via: 'IV', habitual: '5 mg/kg', max: '15 mg/kg/dia', unidade: 'mg/kg', clcr: [50, null], frequencias: ['8/8h'], instrucoes: 'Infundir em 1 h. Obesos: peso ideal. ClCr 25–50: 12/12 h; 10–25: 24/24 h.', fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Encefalite herpética ou varicela-zóster no imunocomprometido (IV)', via: 'IV', habitual: '10 mg/kg', max: '30 mg/kg/dia', unidade: 'mg/kg', clcr: [50, null], frequencias: ['8/8h'], instrucoes: 'Infundir em 1 h. Obesos: peso ideal. ClCr 25–50: 12/12 h; 10–25: 24/24 h.', fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Herpes simples', via: 'VO', habitual: '200 mg', max: '1.000 mg/dia', unidade: 'mg', clcr: [10, null], frequencias: ['5x/dia'], instrucoes: 'Por 5 dias.', fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Herpes genital, primeiro episódio (CDC)', via: 'VO', habitual: '400 mg', max: '1.200 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: 'Por 7 a 10 dias.', fonte: 'https://www.cdc.gov/std/treatment-guidelines/herpes.htm' },
      { rotulo: 'Herpes-zóster', via: 'VO', habitual: '800 mg', max: '4.000 mg/dia', unidade: 'mg', clcr: [25, null], frequencias: ['5x/dia'], instrucoes: 'Por 7 dias.', fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Supressão de herpes simples recorrente', via: 'VO', habitual: '200 mg', max: '800 mg/dia', unidade: 'mg', clcr: [10, null], frequencias: ['6/6h'], fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Profilaxia no imunocomprometido', via: 'VO', habitual: '200 mg', max: '800 mg/dia', unidade: 'mg', clcr: [10, null], frequencias: ['6/6h'], fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Herpes simples (IV) — ClCr 25–50', via: 'IV', habitual: '5 mg/kg', max: '10 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], instrucoes: 'Infundir em 1 h, com hidratação. Obesos: peso ideal.', clcr: [25, 50], fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Herpes simples (IV) — ClCr 10–25', via: 'IV', habitual: '5 mg/kg', max: '5 mg/kg/dia', unidade: 'mg/kg', frequencias: ['24/24h'], instrucoes: 'Infundir em 1 h, com hidratação. Obesos: peso ideal.', clcr: [10, 25], fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Encefalite herpética ou varicela-zóster no imunocomprometido (IV) — ClCr 25–50', via: 'IV', habitual: '10 mg/kg', max: '20 mg/kg/dia', unidade: 'mg/kg', frequencias: ['12/12h'], instrucoes: 'Infundir em 1 h, com hidratação. Obesos: peso ideal.', clcr: [25, 50], fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Encefalite herpética ou varicela-zóster no imunocomprometido (IV) — ClCr 10–25', via: 'IV', habitual: '10 mg/kg', max: '10 mg/kg/dia', unidade: 'mg/kg', frequencias: ['24/24h'], instrucoes: 'Infundir em 1 h, com hidratação. Obesos: peso ideal.', clcr: [10, 25], fonte: 'https://br.gsk.com/media/6237/zovirax-injetável.pdf' },
      { rotulo: 'Herpes simples, tratamento ou profilaxia (VO) — ClCr < 10', via: 'VO', habitual: '200 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Manter hidratação.', clcr: [0, 10], fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Herpes-zóster (VO) — ClCr 10–25', via: 'VO', habitual: '800 mg', max: '3200 mg/dia', unidade: 'mg', frequencias: ['8/8h'], instrucoes: 'Por 7 dias. A bula admite 3 ou 4 tomadas ao dia. Manter hidratação.', clcr: [10, 25], fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
      { rotulo: 'Herpes-zóster (VO) — ClCr < 10', via: 'VO', habitual: '800 mg', max: '1600 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 7 dias. Manter hidratação.', clcr: [0, 10], fonte: 'Genéricos Eurofarma__bula-aciclovir-2-profissional.txt' },
    ],
    ajuste_renal: {
      normal: 'Sem ajuste (IV e VO)',
      tfg_60_30: 'IV: ClCr 25–50: 5 ou 10 mg/kg de 12/12 h; acima de 50: 8/8 h. VO: sem ajuste',
      tfg_30_15: 'IV (5 ou 10 mg/kg): ClCr 25–50: 12/12 h; 10–25: 24/24 h. VO: herpes simples sem ajuste; zóster com ClCr 10–25: 800 mg 3 a 4x/dia',
      tfg_lt_15: 'VO: herpes simples com ClCr < 10: 200 mg 12/12 h; zóster: 800 mg 3 a 4x/dia (ClCr 10–25) ou 800 mg 12/12 h (< 10). IV: ClCr 10–25: 5 ou 10 mg/kg de 24/24 h; em diálise, dose dividida, a cada 24 h e após a sessão',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipersensibilidade ao aciclovir ou valaciclovir'],
    interacoes_importantes: [
      { com: 'Metotrexato', severidade: 'moderada', descricao: 'Aciclovir reduz excreção renal do metotrexato — toxicidade' },
      { com: 'Tenofovir', severidade: 'moderada', descricao: 'Nefrotoxicidade aditiva — monitorar função renal' },
      { com: 'Ciclosporina', severidade: 'moderada', descricao: 'Nefrotoxicidade aditiva' },
    ],
    alertas_especiais: [
      'ENCEFALITE HERPÉTICA: mortalidade 70% sem tratamento → 30% com aciclovir. Iniciar IMEDIATAMENTE na suspeita clínica',
      'CRISTALÚRIA/IRA: infusão IV rápida → cristalização em túbulos. Solução: infusão 1h + hidratação vigorosa',
      'RESISTÊNCIA (HSV): resistência mediada por TK-mutante em imunodeprimidos (HIV avançado, transplantados) — alternativa: foscarnet',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    espectro: [
      'HSV-1 e HSV-2 (herpes simples)',
      'VZV (varicela-zóster)',
      'EBV (eficaz mas geralmente não indicado)',
      'CMV (fraca atividade — ganciclovir preferido)',
      'NÃO cobre: CMV, HBV, HIV, outros vírus',
    ],
    mic_breakpoints: {
      'HSV-1/2 (EUCAST)': 'S ≤ 2 mg/L · R > 2 mg/L',
      'VZV': 'S ≤ 1 mg/L · R > 1 mg/L',
    },
    resistencia: [
      'Mutações UL23 (timidina-quinase TK): TK-deficiente ou TK-alterada — incapaz de ativar aciclovir',
      'Mutações UL30 (DNA-polimerase): mais raras',
    ],
    guidelines_referencia: [
      'IDSA: Herpes Simplex Encephalitis Guidelines 2008 (IDSA)',
      'CDC: STI Guidelines 2021 (Herpes Genital)',
      'IDSA: Herpes Zoster em Imunodeprimidos',
    ],
    marcas: [
      { nome: 'Zovirax®', laboratorio: 'GSK', concentracoes: ['200 mg', '400 mg', '800 mg', '250 mg/10 mL IV'], formas: ['Comprimido', 'Suspensão', 'Pó injetável'] },
      { nome: 'Aciclovir EMS', laboratorio: 'EMS', concentracoes: ['200 mg', '400 mg'], formas: ['Comprimido'] },
      { nome: 'Aciclovir Eurofarma', laboratorio: 'Eurofarma', concentracoes: ['200 mg'], formas: ['Comprimido revestido'], lab_id: 'eurofarma', verificado: true },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ANTIVIRAIS — INFLUENZA
  // ══════════════════════════════════════════════════════════════

  {
    id: 'oseltamivir',
    molecula: 'Oseltamivir',
    nome_generico: 'Fosfato de Oseltamivir',
    sinonimos: ['tamiflu', 'oseltamivir', 'influenza tratamento', 'antiviral gripe', 'neuraminidase'],
    categoria: 'antiviral',
    classe: 'Antiviral',
    subclasse: 'Inibidor de neuraminidase — impede liberação de vírus da célula hospedeira.',
    indicacoes_principais: [
      'Influenza A e B — tratamento (reduz duração em ~1–2 dias se < 48h de sintomas)',
      'Profilaxia pós-exposição à influenza',
      'Influenza grave (hospitalização, pneumonia viral, imunodeprimidos — iniciar mesmo > 48h)',
    ],
    dose_adulto: {
      habitual: '75 mg VO q12h × 5 dias (tratamento)',
      min: '75 mg 1x/dia (profilaxia)',
      max: '150 mg/dia',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['q12h × 5 dias (tratamento)', '1x/dia × 10 dias (profilaxia pós-exposição)'],
      instrucoes: 'Iniciar o mais cedo possível (< 48h ideal — mas iniciar em QUALQUER momento se hospitalizado ou grave). Pode tomar com alimento. Grave ou imunodeprimido: manter 75 mg 12/12h; se seguir grave após 5 dias, considerar prolongar. Dose dobrada pode não trazer benefício adicional (CDC, 12/2026).',
    },
    esquemas: [
      { rotulo: 'Tratamento da influenza', via: 'VO', habitual: '75 mg', max: '150 mg/dia', unidade: 'mg', clcr: [60, null], frequencias: ['12/12h'], instrucoes: 'Por 5 dias. Iniciar em até 48 h dos sintomas.', fonte: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/021087s071,021246s054lbl.pdf' },
      { rotulo: 'Profilaxia pós-exposição', via: 'VO', habitual: '75 mg', max: '75 mg/dia', unidade: 'mg', clcr: [60, null], frequencias: ['1x/dia'], instrucoes: 'Por ao menos 10 dias.', fonte: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/021087s071,021246s054lbl.pdf' },
      { rotulo: 'Tratamento da influenza — ClCr 30–60', via: 'VO', habitual: '30 mg', max: '60 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 5 dias.', clcr: [30, 60], fonte: 'https://bula.com.br/original/tamiflu' },
      { rotulo: 'Tratamento da influenza — ClCr 10–30', via: 'VO', habitual: '30 mg', max: '30 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 5 dias.', clcr: [10, 30], fonte: 'https://bula.com.br/original/tamiflu' },
      { rotulo: 'Profilaxia pós-exposição — ClCr 30–60', via: 'VO', habitual: '30 mg', max: '30 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por ao menos 10 dias.', clcr: [30, 60], fonte: 'https://bula.com.br/original/tamiflu' },
      { rotulo: 'Profilaxia pós-exposição — ClCr 10–30', via: 'VO', habitual: '30 mg', max: '30 mg por dose', unidade: 'mg', frequencias: ['A cada 2 dias'], instrucoes: 'Em dias alternados, por ao menos 10 dias.', clcr: [10, 30], fonte: 'https://bula.com.br/original/tamiflu' },
    ],
    ajuste_renal: {
      normal: '75 mg q12h',
      tfg_60_30: 'Tratamento: 30 mg 2x/dia × 5 dias; profilaxia: 30 mg 1x/dia',
      tfg_30_15: 'Tratamento: 30 mg 1x/dia × 5 dias; profilaxia: 30 mg em dias alternados',
      tfg_lt_15: 'ClCr 10–15: tratamento 30 mg 1x/dia × 5 dias; profilaxia 30 mg em dias alternados. ClCr < 10 sem diálise: sem dose recomendada. Hemodiálise: 30 mg após cada sessão (tratamento por até 5 dias). Diálise peritoneal: 30 mg dose única',
      dialisavel: true,
    },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste (metabolismo hepático mínimo)' },
    contraindicacoes_rapidas: ['Hipersensibilidade ao oseltamivir'],
    interacoes_importantes: [
      { com: 'Vacina influenza oral atenuada (LAIV)', severidade: 'moderada', descricao: 'Pode reduzir eficácia da vacina oral — não usar 2 semanas antes e 48h após a vacina' },
    ],
    alertas_especiais: [
      'BENEFÍCIO CLÍNICO LIMITADO em adultos saudáveis (1–2 dias de redução) — maior benefício em hospitalizados, imunodeprimidos, > 65 anos, gestantes',
      'GESTANTE: indicado — influenza grave tem mortalidade materno-fetal significativa',
      'Psicose/alucinações: raros relatos pediátricos — vigiar comportamento',
      'Resistência H1N1: mutação H275Y — oseltamivir pode falhar. Zanamivir alternativa',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    espectro: [
      'Influenza A (incluindo H1N1pdm09, H3N2, H5N1)',
      'Influenza B',
      'NÃO cobre: outros vírus respiratórios (SARS-CoV-2, RSV, parainfluenza)',
    ],
    mic_breakpoints: {
      'Influenza A (IC50)': 'S < 1 nmol/L · R ≥ 1 nmol/L (H275Y)',
    },
    resistencia: [
      'Mutação H275Y (neuraminidase N1): resistência ao oseltamivir, sensível ao zanamivir',
      'H3N2: mutação E119V — resistência baixo nível',
    ],
    guidelines_referencia: [
      'CDC: Antivirais para influenza, revisão de 12/2026',
      'WHO: Clinical Practice Guidelines for Influenza 2024',
      'IDSA: Influenza Guidelines 2018',
      'ANVISA: Protocolo Influenza Brasil',
    ],
    marcas: [
      { nome: 'Tamiflu®', laboratorio: 'Roche', concentracoes: ['30 mg', '45 mg', '75 mg'], formas: ['Cápsula dura'], lab_id: 'roche' },
    ],
  },

  // ══════════════════════════════════════════════════════════════
  // ANTIPARASITÁRIOS
  // ══════════════════════════════════════════════════════════════

  {
    id: 'albendazol',
    molecula: 'Albendazol',
    nome_generico: 'Albendazol',
    sinonimos: ['zentel', 'albendazole', 'albendazol', 'anti-helmíntico', 'neurocisticercose', 'giarda'],
    categoria: 'antiparasitario',
    classe: 'Antiparasitário',
    subclasse: 'Benzimidazol — inibe polimerização de beta-tubulina → depleção de glicogênio no parasita.',
    indicacoes_principais: [
      'Neurocisticercose (Taenia solium — larval)',
      'Giardíase (Giardia intestinalis) — alternativa ao metronidazol',
      'Ascaridíase, Ancilostomíase, Tricuríase (helmintos intestinais)',
      'Hidatidose (Echinococcus granulosus)',
      'Estrongiloidíase (alternativa à ivermectina)',
      'Toxocaríase (larva migrans visceral)',
    ],
    dose_adulto: {
      habitual: '400 mg VO 1x/dia × 3 dias (helmintos intestinais)',
      min: '400 mg dose única (helmintos intestinais leves)',
      max: '800 mg/dia (400 mg 12/12 h): neurocisticercose 8–30 dias; hidatidose em 3 ciclos de 28 dias com 14 de intervalo',
      unidade: 'mg',
      via: 'VO',
      frequencias: ['Dose única 400 mg (helmintos)', '400 mg q12h (cisticercose 8 dias, repetir ciclos)'],
      instrucoes: 'Neurocisticercose: 15 mg/kg/dia (max 800 mg) q12h × 8 dias — repetir em 15 dias + dexametasona concomitante (para evitar reação inflamatória). Tomar com refeição gordurosa (aumenta absorção 5×). Hidatidose: 400 mg q12h em 3 ciclos de 28 dias, com 14 dias de intervalo.',
    },
    esquemas: [
      { rotulo: 'Helmintos intestinais', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['Dose única'], fonte: 'https://consultaremedios.com.br/zentel/bula' },
      { rotulo: 'Estrongiloidíase, teníase ou H. nana', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 3 dias.', fonte: 'https://consultaremedios.com.br/zentel/bula' },
      { rotulo: 'Larva migrans cutânea', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Por 1 a 3 dias.', fonte: 'https://consultaremedios.com.br/zentel/bula' },
      { rotulo: 'Opistorquíase', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 3 dias.', fonte: 'https://consultaremedios.com.br/zentel/bula' },
      { rotulo: 'Neurocisticercose, ≥ 60 kg', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 8 a 30 dias, com alimento. Associar corticoide.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ac95554-94c9-1f38-8f49-ec11979e4ba4' },
      { rotulo: 'Hidatidose, ≥ 60 kg', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: '3 ciclos de 28 dias, com 14 dias de intervalo. Com alimento.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ac95554-94c9-1f38-8f49-ec11979e4ba4' },
      { rotulo: 'Neurocisticercose ou hidatidose, < 60 kg', via: 'VO', habitual: '15 mg/kg/dia', max: '800 mg/dia', unidade: 'mg/kg/dia', frequencias: ['12/12h'], instrucoes: 'Com alimento. Duração igual à de ≥ 60 kg.', fonte: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ac95554-94c9-1f38-8f49-ec11979e4ba4' },
    ],
    ajuste_renal: {
      normal: '400 mg (excreção biliar/fecal)',
      tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste',
      tfg_lt_15: 'Sem ajuste',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela — metabolismo hepático', child_b: 'Cautela', child_c: 'Contraindicado em cirrose grave' },
    contraindicacoes_rapidas: [
      'Gestação em qualquer trimestre, suspeita de gravidez ou plano de engravidar',
      'Hipersensibilidade a benzimidazóis',
      'Cirrose grave',
    ],
    interacoes_importantes: [
      { com: 'Dexametasona', severidade: 'leve', descricao: 'Aumenta nível sérico do albendazol sulfóxido (metabólito ativo) em ~50% — efeito benéfico' },
      { com: 'Praziquantel', severidade: 'leve', descricao: 'Aumenta nível de albendazol — usar combinado em neurocisticercose multilobar' },
      { com: 'Cimetidina', severidade: 'leve', descricao: 'Aumenta concentração do metabólito ativo — pode aumentar eficácia e toxicidade' },
    ],
    alertas_especiais: [
      'NEUROCISTICERCOSE: SEMPRE associar corticoide (dexametasona 6–16 mg/dia) ao iniciar albendazol — lise de cistos gera inflamação grave (crises, edema cerebral)',
      'MONITORAR HEMOGRAMA: supressão medular rara em tratamentos prolongados (hidatidose)',
      'Tomar com refeição gordurosa — absorção aumenta 5× com lipídeos',
      'GRAVIDEZ: testar antes de iniciar; contraindicado em toda a gestação',
    ],
    uso_gestante: 'contraindicado',
    uso_lactante: 'avaliar',
    espectro: [
      'Nematelmintos: Ascaris lumbricoides, Ancylostoma, Trichuris trichiura, Enterobius, Strongyloides',
      'Cestoides: Taenia solium (larval — cisticercose), Echinococcus (hidatidose)',
      'Protozoários: Giardia intestinalis, Microsporidia (imunodeprimidos)',
      'NÃO cobre: Plasmodium, Leishmania, Trypanosoma, Toxoplasma',
    ],
    mic_breakpoints: { 'Geral': 'Sem breakpoints CLSI/EUCAST — monitorar resposta clínica e parasitológica' },
    resistencia: [
      'Polimorfismos em beta-tubulina (codóns 167, 198, 200) — resistência em parasitas veterinários; emergente em humanos',
    ],
    guidelines_referencia: [
      'IDSA: Neurocysticercosis Guidelines 2018',
      'WHO: Helmintiases — Preventive Chemotherapy 2023',
      'MS Brasil: Protocolo Neurocisticercose 2022',
    ],
    marcas: [
      { nome: 'Zentel®', laboratorio: 'GSK', concentracoes: ['400 mg', '200 mg/5 mL susp'], formas: ['Comprimido', 'Suspensão'] },
      { nome: 'Albendazol EMS', laboratorio: 'EMS', concentracoes: ['400 mg'], formas: ['Comprimido'] },
    ],
  },

  {
    id: 'ivermectina',
    molecula: 'Ivermectina',
    nome_generico: 'Ivermectina',
    sinonimos: ['revectina', 'leverctin', 'stromectol', 'ivermectin', 'ivermectina', 'estrongiloide tratamento', 'escabiose', 'oncocercose'],
    categoria: 'antiparasitario',
    classe: 'Antiparasitário',
    subclasse: 'Avermectina — potencializa canais de cloro dependentes de glutamato → paralisia do parasita.',
    indicacoes_principais: [
      'Estrongiloidíase (Strongyloides stercoralis) — droga de eleição',
      'Oncocercose (Onchocerca volvulus) — cegueira dos rios',
      'Escabiose (sarna) — incluindo sarna norueguesa',
      'Pediculose resistente',
      'Filariose linfática (com diethylcarbamazina)',
      'Larva migrans cutânea refratária',
    ],
    dose_adulto: {
      habitual: '200 mcg/kg dose única VO (estrongiloidíase simples)',
      min: '150 mcg/kg',
      max: '200 mcg/kg/dose; repetir em 2 semanas',
      unidade: 'mcg/kg',
      via: 'VO',
      frequencias: ['Dose única (estrongiloidíase simples)', 'Repetir em 7–14 dias (sarna clássica)', 'D1, D2, D8, D9 e D15 (sarna crostosa; graves: acrescentar D22 e D29)'],
      instrucoes: 'Tomar em jejum (2h antes e 2h após) com água. Estrongiloidíase grave/hiperinfecção: repetir doses e extender. Sarna crostosa: 5 doses (D1, D2, D8, D9, D15; graves: +D22 e D29), sempre com permetrina tópica.',
    },
    esquemas: [
      { rotulo: 'Estrongiloidíase, ascaridíase, filariose ou pediculose', via: 'VO', habitual: '200 mcg/kg', max: '200 mcg/kg', unidade: 'mcg/kg', frequencias: ['Dose única'], instrucoes: 'Tomar com água.', fonte: 'https://dam.abbott.com/pt-br/documents/pdfs/nossas-bulas/r/BU%2015_Revectina_Bula_do_profissional.pdf' },
      { rotulo: 'Escabiose clássica', via: 'VO', habitual: '200 mcg/kg', max: '200 mcg/kg', unidade: 'mcg/kg', frequencias: ['Dose única'], instrucoes: 'Repetir em 7 a 14 dias.', fonte: 'https://www.cdc.gov/scabies/hcp/clinical-care/index.html' },
      { rotulo: 'Escabiose crostosa (dose de cada dia do esquema)', via: 'VO', habitual: '200 mcg/kg', max: '200 mcg/kg', unidade: 'mcg/kg', frequencias: ['Dose única'], instrucoes: 'Dias 1, 2, 8, 9 e 15 (graves: também 22 e 29), com permetrina tópica.', fonte: 'https://www.cdc.gov/scabies/hcp/clinical-care/index.html' },
      { rotulo: 'Oncocercose', via: 'VO', habitual: '150 mcg/kg', max: '150 mcg/kg', unidade: 'mcg/kg', frequencias: ['Dose única'], fonte: 'https://dam.abbott.com/pt-br/documents/pdfs/nossas-bulas/r/BU%2015_Revectina_Bula_do_profissional.pdf' },
    ],
    ajuste_renal: {
      normal: '200 mcg/kg (sem ajuste — excreção fecal predominante)',
      tfg_60_30: 'Sem ajuste',
      tfg_30_15: 'Sem ajuste',
      tfg_lt_15: 'Sem ajuste — dados limitados',
      dialisavel: false,
    },
    ajuste_hepatico: { child_a: 'Cautela', child_b: 'Cautela — metabolismo hepático', child_c: 'Evitar' },
    contraindicacoes_rapidas: [
      'Loa loa com microfilaremia > 8.000/mL (encefalopatia por lise maciça)',
      'Gestação (1º trimestre)',
      'Menores de 5 anos ou de 15 kg',
      'Meningite ou outra afecção do SNC que afete a barreira hematoencefálica',
      'Hipersensibilidade à ivermectina',
    ],
    interacoes_importantes: [
      { com: 'Varfarina', severidade: 'moderada', descricao: 'Pode aumentar INR — monitorar' },
      { com: 'Benzodiazepínicos/barbitúricos', severidade: 'moderada', descricao: 'Potencializa ação no SNC (canais GABA)' },
    ],
    alertas_especiais: [
      'SÍNDROME DE HIPERINFECÇÃO por Strongyloides em imunodeprimidos (corticoide, HIV) — potencialmente fatal se não tratada imediatamente',
      'LOA LOA: pesquisar antes de administrar em áreas endêmicas — Encefalopatia por Mazotti reaction (lise maciça de microfilárias)',
      'Estrongiloidíase: PREFERIR ivermectina sobre tiabendazol/albendazol — maior eficácia e melhor tolerância',
      'Reação de Mazzotti (febre, urticária) pode ocorrer nas primeiras 24h em pacientes com alta carga',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'avaliar',
    espectro: [
      'Nematelmintos: Strongyloides stercoralis, Onchocerca volvulus, Wuchereria bancrofti, Brugia (filariose)',
      'Ácaros: Sarcoptes scabiei (sarna)',
      'Ectoparasitas: Pediculus humanus, Phthirus pubis',
      'NÃO cobre: Cestoides (Taenia), Trematoides, Protozoários',
    ],
    mic_breakpoints: { 'Geral': 'Sem breakpoints formais — monitorar cura parasitológica (fezes, sorologia)' },
    resistencia: ['Polimorfismos em glc-1 (canal de cloro glutamato-dependente) — resistência emergente em parasitas veterinários'],
    guidelines_referencia: [
      'WHO: Onchocerciasis — Ivermectin MDA',
      'MS Brasil: Protocolo Estrongiloidíase 2022',
    ],
    marcas: [
      { nome: 'Revectina®', laboratorio: 'Abbott', concentracoes: ['6 mg'], formas: ['Comprimido'] },
      { nome: 'Leverctin®', laboratorio: 'EMS', concentracoes: ['6 mg'], formas: ['Comprimido'] },
    ],
  },

];
