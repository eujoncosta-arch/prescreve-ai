// ============================================================
// PRESCREVE-AI — Protocolos Terapêuticos por Condição
// Vinculados ao Motor CDS — apenas condições com CID selecionado
// Baseados em diretrizes brasileiras verificadas
// ============================================================

import type { TherapeuticPlan, TherapeuticSuggestion } from './types';
import { classKeyOf, expandTherapeuticPlan, isEligible, type EligibilityContext } from './therapeutic-class-expansion';
import { prioritizeTherapeuticPlan } from './therapeutic-prioritization';
import { drugRepository } from './pharma-core';
import type { DrugEntity } from './pharma-core';

// ─── HELPER ──────────────────────────────────────────────────

function sug(s: Omit<TherapeuticSuggestion, 'id'> & { id: string }): TherapeuticSuggestion {
  return s;
}

// ─── PROTOCOLOS POR CONDIÇÃO ─────────────────────────────────

const PROTOCOLOS: Record<string, Omit<TherapeuticPlan, 'diagnostico_selecionado' | 'preferencia_laboratorio'>> = {

  // ══════════════════════════════════════════════════════════
  // HAS — Diretriz Brasileira de Hipertensão Arterial 2025 (gestante e lactante: PLANOS_HAS_POR_PERFIL)
  // ══════════════════════════════════════════════════════════
  has: {
    farmacologico: [
      sug({
        id: 'enalapril',
        classe_terapeutica: 'Inibidor da Enzima Conversora de Angiotensina (IECA)',
        molecula: 'Enalapril',
        nome_generico: 'Maleato de Enalapril',
        indicacao: 'Anti-hipertensivo de 1ª linha — preferido em HAS + DM ou proteinúria',
        dose: { dose_padrao: '10 mg', dose_min: '5 mg', dose_max: '40 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1–2x/dia', duracao: 'Contínuo', ajuste_renal: 'TFG < 30: iniciar com 2,5 mg', ajuste_hepatico: 'Sem ajuste habitual' },
        posologia_completa: 'Enalapril 10 mg — 1 comprimido pela manhã. Titular para 20 mg em 4 semanas se meta não atingida.',
        contraindicacoes: ['Gravidez (categoria D)', 'Angioedema prévio por IECA', 'Estenose bilateral de artéria renal', 'Potássio acima de 5,5 mEq/L', 'Uso com alisquireno em DM/DRC'],
        efeitos_adversos: ['Tosse seca (10–15%)', 'Hipotensão na 1ª dose', 'Hipercalemia', 'Angioedema (raro)'],
        monitoramento: ['Creatinina e K+ em 1–2 semanas após início', 'PA após 1ª dose'],
        alternativas: ['Losartana 50 mg se tosse por IECA (BRA)', 'Anlodipino 5 mg (BCC)', 'Clortalidona 12,5 mg'],
        // RM-81: a citação "8ª Diretriz... 2024" (RM-76) não correspondia a
        // nenhuma diretriz real localizável — corrigida para a Diretriz
        // Brasileira de Hipertensão Arterial 2025 (DBHA 2025, SBC/SBN/SBH),
        // verificada a partir do PDF oficial fornecido pelo usuário
        // (Arq Bras Cardiol. 2025;122(9):e20250624). A recomendação clínica
        // em si (enalapril como IECA de 1ª linha) não muda.
        evidencia: { diretriz: 'Diretriz Brasileira de Hipertensão Arterial – 2025', sociedade: 'SBC/SBN/SBH', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Múltiplos ECRs' }, citacao: 'Sociedade Brasileira de Cardiologia, Sociedade Brasileira de Nefrologia, Sociedade Brasileira de Hipertensão. Arq Bras Cardiol. 2025;122(9):e20250624.', doi: '10.36660/abc.20250624' },
      }),
      sug({
        id: 'hctz',
        classe_terapeutica: 'Diurético Tiazídico',
        molecula: 'Hidroclorotiazida',
        nome_generico: 'Hidroclorotiazida',
        indicacao: 'Anti-hipertensivo — combinação inicial com IECA ou BRA na maioria dos pacientes',
        dose: { dose_padrao: '12,5 mg', dose_min: '12,5 mg', dose_max: '25 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia (manhã)', duracao: 'Contínuo', ajuste_renal: 'Evitar se TFG < 30' },
        posologia_completa: 'Hidroclorotiazida 12,5 mg — 1 comprimido pela manhã.',
        contraindicacoes: ['Anúria', 'TFG < 30', 'Hipocalemia refratária', 'Gota ativa', 'Gestação: evitar'],
        efeitos_adversos: ['Hipocalemia', 'Hiperuricemia', 'Hiperglicemia', 'Fotossensibilidade'],
        monitoramento: ['Eletrólitos e creatinina em 4 semanas', 'Ácido úrico se histórico de gota'],
        alternativas: ['Clortalidona 12,5 mg (preferível — maior duração)', 'Indapamida 1,5 mg SR'],
        // RM-81: mesma correção de citação — ver nota acima (DBHA 2025 real, não a "8ª/2024" fabricada do RM-76).
        evidencia: { diretriz: 'Diretriz Brasileira de Hipertensão Arterial – 2025', sociedade: 'SBC/SBN/SBH', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECR ALLHAT e meta-análises' }, citacao: 'Sociedade Brasileira de Cardiologia, Sociedade Brasileira de Nefrologia, Sociedade Brasileira de Hipertensão. Arq Bras Cardiol. 2025;122(9):e20250624.', doi: '10.36660/abc.20250624' },
      }),
    ],
    nao_farmacologico: [
      'Dieta DASH: rica em frutas, vegetais, laticínios com baixo teor de gordura',
      'Restrição de sódio: < 2 g/dia (< 5 g de sal)',
      'Atividade física aeróbica: ≥ 150 min/semana de intensidade moderada',
      'Redução de peso: meta IMC < 25 kg/m²',
      'Cessação do tabagismo (se aplicável)',
      'Limitação do álcool: < 2 drinques/dia (H) / < 1 drinque/dia (M)',
    ],
    seguimento: 'Na maioria dos pacientes, iniciar com dois medicamentos em dose baixa, de preferência em um só comprimido: IECA ou BRA + bloqueador de canal de cálcio ou tiazídico (nunca IECA + BRA). Começar com um só em: PA 130–139/80–89 com alto risco, estágio 1 de baixo risco, idoso frágil, 80 anos ou mais e hipotensão ortostática. Meta: < 130/80 mmHg; no idoso frágil, o menor valor tolerado (DBHA 2025). Retorno em 4 semanas para avaliação da resposta e tolerabilidade. Após atingir meta, consultas a cada 3–6 meses.',
    monitorizacao: ['MRPA domiciliar: 3 medidas manhã + 3 tarde por 5 dias antes da consulta', 'Creatinina e K+ a cada 6 meses (uso de IECA/BRA)', 'Lesão de órgão-alvo anualmente'],
    encaminhamento: 'Cardiologista se meta não atingida em 3 meses com tratamento otimizado',
  },

  // ══════════════════════════════════════════════════════════
  // DM2 — Diretriz SBD Ed. 2026 (diretriz.diabetes.org.br) e PCDT DM2 2026 (Portaria SCTIE/MS nº 13)
  // ══════════════════════════════════════════════════════════
  dm2: {
    farmacologico: [
      sug({
        id: 'metformina',
        classe_terapeutica: 'Biguanida',
        molecula: 'Metformina',
        nome_generico: 'Cloridrato de Metformina',
        indicacao: 'DM2: base do tratamento, junto com mudança de estilo de vida, se TFGe ≥ 30 (SBD 2026). Não adiar iSGLT2 no risco cardiorrenal nem AR GLP-1 ou tirzepatida se IMC ≥ 30. A ADA 2027 a coloca, em geral, como terceira linha.',
        dose: { dose_padrao: '500 mg', dose_min: '500 mg', dose_max: '2550 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '2–3x/dia com refeições', duracao: 'Contínuo', ajuste_renal: 'TFGe 45–59: manter e monitorar; 30–44: no máximo 1000 mg/dia (SBD e PCDT 2026; FDA e ADA não recomendam iniciar nessa faixa); < 30: contraindicada' },
        posologia_completa: 'Metformina 500 mg com o almoço e jantar. Titular em 4–8 semanas para 1000 mg 2x/dia conforme tolerância GI.',
        contraindicacoes: ['TFG < 30 mL/min', 'Insuficiência hepática grave', 'Alcoolismo', 'Exame com contraste iodado: suspender (PCDT DM2 2026) e só reiniciar após reavaliar a TFGe 48 h depois, com função renal estável. Posição internacional: FDA e ADA pedem a suspensão só se TFGe 30–60, hepatopatia, alcoolismo, insuficiência cardíaca ou contraste intra-arterial', 'Sepse ou hipóxia tecidual'],
        efeitos_adversos: ['Náusea, diarreia, desconforto abdominal (início do tratamento — melhora com titulação lenta)', 'Acidose lática (raro, com contraindicações)', 'Deficiência de vitamina B12 (uso prolongado)'],
        monitoramento: ['HbA1c a cada 3 meses até controle, depois a cada 6 meses', 'Creatinina e TFG anualmente', 'Vitamina B12 anualmente após 4 anos de uso (SBD 2026)'],
        alternativas: ['Empagliflozina 10 mg (DM2 + DCV estabelecida ou DRC)', 'Sitagliptina 100 mg (tolerância GI ruim)', 'Semaglutida 0,5 mg/semana SC (DM2 + obesidade + DCV)'],
        evidencia: { diretriz: 'Diretrizes da Sociedade Brasileira de Diabetes', sociedade: 'SBD', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs e meta-análises' }, citacao: 'Sociedade Brasileira de Diabetes. Manejo do DM2, Ed. 2026. diretriz.diabetes.org.br/manejo-do-dm2' },
      }),
      sug({
        id: 'empagliflozina_dm2',
        classe_terapeutica: 'Inibidor do SGLT-2 (iSGLT2)',
        molecula: 'Empagliflozina',
        nome_generico: 'Empagliflozina',
        indicacao: 'DM2 com risco cardiorrenal aumentado (DCV, IC ou DRC): recomendada desde o início, independentemente da HbA1c (SBD 2026, classe I)',
        dose: { dose_padrao: '10 mg', dose_min: '10 mg', dose_max: '25 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia (manhã)', duracao: 'Contínuo', ajuste_renal: 'Para proteção cardíaca e renal: iniciar com TFGe ≥ 20 (dapagliflozina ≥ 25). Só para controle glicêmico: não recomendada com TFGe < 30. Em uso, manter mesmo se a TFGe cair abaixo de 20, até diálise ou transplante, se tolerada' },
        posologia_completa: 'Empagliflozina 10 mg 1x/dia pela manhã, independente de refeições. Considerar 25 mg se controle glicêmico insuficiente e TFG adequada.',
        contraindicacoes: ['DM tipo 1', 'Cetoacidose diabética', 'Não iniciar com TFGe < 20 mL/min/1,73 m²', 'Hipersensibilidade'],
        efeitos_adversos: ['Infecções genitais fúngicas (frequente)', 'Poliúria / depleção de volume', 'Cetoacidose euglicêmica (raro — suspender antes de cirurgia)'],
        monitoramento: ['TFG e K+ antes e após início', 'PA (efeito hipotensor — ajustar anti-hipertensivos)', 'HbA1c a cada 3 meses', 'Sintomas de infecção genital'],
        alternativas: ['Dapagliflozina 10 mg/dia (mesma classe, aprovada em DRC/ICC pelo ANVISA)', 'Semaglutida 0,5 mg/semana (GLP-1 — preferir em DM2 + obesidade + DCV aterosclerótica)'],
        evidencia: { diretriz: 'Diretrizes da Sociedade Brasileira de Diabetes', sociedade: 'SBD', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs EMPA-REG OUTCOME, EMPEROR-Reduced — redução de hospitalização por IC e progressão de DRC' }, citacao: 'Zinman B et al. N Engl J Med. 2015;373:2117-2128.' },
      }),
      sug({
        id: 'sitagliptina_dm2',
        classe_terapeutica: 'Inibidor da DPP-4 (iDPP-4)',
        molecula: 'Sitagliptina',
        nome_generico: 'Fosfato de Sitagliptina',
        indicacao: 'DM2 — alternativa em pacientes com intolerância GI à metformina ou como associação quando iSGLT2/GLP-1 não disponíveis (SBD 2023)',
        dose: { dose_padrao: '100 mg', dose_min: '50 mg', dose_max: '100 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Contínuo', ajuste_renal: 'TFGe ≥ 45: 100 mg/dia; TFGe 30–44: 50 mg/dia; TFGe < 30 ou diálise: 25 mg/dia' },
        posologia_completa: 'Sitagliptina 100 mg 1x/dia, independente de refeições. Ajuste renal obrigatório: TFGe 30–44 → 50 mg/dia; TFGe < 30 ou diálise → 25 mg/dia.',
        contraindicacoes: ['Não associar a AR GLP-1 (SBD 2026)','Hipersensibilidade (inclui anafilaxia e angioedema relatados)', 'DM tipo 1', 'Cetoacidose diabética'],
        efeitos_adversos: ['Nasofaringite (frequente)', 'Infecção do trato urinário superior', 'Pancreatite aguda (raro — orientar sobre dor abdominal persistente)', 'Artralgia (FDA alerta 2015)'],
        monitoramento: ['HbA1c a cada 3 meses', 'Função renal para ajuste de dose', 'Sintomas de pancreatite (dor epigástrica intensa)', 'PA (neutro — sem efeito hipotensor)'],
        alternativas: ['Vildagliptina 50 mg 2x/dia (iDPP-4 alternativo)', 'Saxagliptina 5 mg/dia (iDPP-4 alternativo)', 'Empagliflozina 10 mg/dia (preferir se DCV ou DRC)'],
        evidencia: { diretriz: 'Diretrizes da Sociedade Brasileira de Diabetes', sociedade: 'SBD', ano: 2023, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECR TECOS — não inferioridade cardiovascular confirmada' }, citacao: 'Green JB et al. N Engl J Med. 2015;373:232-242. (TECOS)' },
      }),
      sug({
        id: 'semaglutida_dm2',
        classe_terapeutica: 'Agonista do GLP-1 (AR GLP-1)',
        molecula: 'Semaglutida',
        nome_generico: 'Semaglutida',
        indicacao: 'DM2 com IMC ≥ 30, independentemente da HbA1c e do risco cardiorrenal (SBD 2026, classe I); com IMC 27–29,9, considerar; na DRC com TFGe ≥ 25 e RAC > 100, recomendada',
        dose: { dose_padrao: '0,25 mg', dose_min: '0,25 mg', dose_max: '1 mg/semana', unidade: 'mg', via: 'Subcutânea', frequencia: '1x/semana', duracao: 'Contínuo', ajuste_renal: 'Sem ajuste; não recomendada em doença renal terminal' },
        posologia_completa: 'Semaglutida 0,25 mg SC 1x/semana por 4 semanas; depois 0,5 mg 1x/semana; após 4 semanas ou mais, até 1 mg 1x/semana.',
        contraindicacoes: ['Hipersensibilidade', 'Gravidez', 'Não associar a inibidor da DPP-4'],
        efeitos_adversos: ['Náusea, vômito e diarreia', 'Pancreatite aguda', 'Perda súbita de visão por NOIA (muito rara)'],
        monitoramento: ['Suspender se suspeita de pancreatite e não reiniciar se confirmada', 'Perda súbita de visão: avaliar NOIA', 'Retinopatia diabética', 'HbA1c a cada 3 meses'],
        alternativas: ['Tirzepatida 2,5 mg SC 1x/semana por 4 semanas, depois 5 mg'],
        evidencia: { diretriz: 'Diretrizes da Sociedade Brasileira de Diabetes', sociedade: 'SBD', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Recomendações R9 e R10 do manejo do DM2 e R15 da doença renal do diabetes' }, citacao: 'Sociedade Brasileira de Diabetes. Manejo do DM2, Ed. 2026. diretriz.diabetes.org.br/manejo-do-dm2' },
      }),
    ],
    nao_farmacologico: [
      'Dieta hipoglicêmica: índice glicêmico baixo, redução de carboidratos simples',
      'Atividade física: ≥ 150 min/semana aeróbico + resistência 2–3x/semana',
      'Redução de peso: perda de 5–10% já melhora controle glicêmico significativamente',
      'Cessação do tabagismo',
      'Monitorização glicêmica domiciliar (glicemia capilar ou CGM)',
      'Educação em diabetes: automonitorização, reconhecimento de hipoglicemia',
    ],
    seguimento: 'Retorno em 3 meses para HbA1c. Meta: HbA1c < 7,0%; idoso com boa saúde 7,0–7,5%; idoso frágil < 8,5% (SBD 2026). Individualizar pelo risco de hipoglicemia.',
    monitorizacao: ['HbA1c a cada 3 meses (até controle), depois cada 6 meses', 'Relação albumina/creatinina em amostra de urina e TFGe (CKD-EPI) ao menos uma vez por ano, desde o diagnóstico', 'Perfil lipídico anual', 'Fundo de olho anual', 'Avaliação dos pés a cada consulta', 'PA a cada consulta'],
    encaminhamento: 'Endocrinologista se HbA1c > 9% após 3 meses de tratamento otimizado',
  },

  // ══════════════════════════════════════════════════════════
  // DISLIPIDEMIA — Diretriz Brasileira 2025 (SBC)
  // ══════════════════════════════════════════════════════════
  dislipidemia: {
    farmacologico: [
      sug({
        id: 'rosuvastatina',
        classe_terapeutica: 'Estatina (Inibidor da HMG-CoA redutase)',
        molecula: 'Rosuvastatina',
        nome_generico: 'Rosuvastatina Cálcica',
        indicacao: '1ª linha em dislipidemia — redução do LDL-c e risco cardiovascular',
        dose: { dose_padrao: '10 mg', dose_min: '5 mg', dose_max: '40 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia (noite)', duracao: 'Contínuo', ajuste_renal: 'TFG < 30: máx 10 mg/dia', ajuste_hepatico: 'Contraindicada em hepatopatia ativa' },
        posologia_completa: 'Rosuvastatina 10 mg — 1 comprimido à noite. Avaliar LDL em 4–6 semanas e titular conforme meta.',
        contraindicacoes: ['Hepatopatia ativa (TGO/TGP > 3× LSN)', 'Miopatia prévia com estatinas', 'Gravidez e lactação'],
        efeitos_adversos: ['Mialgia (3–5%)', 'Miopatia / rabdomiólise (raro)', 'Elevação de TGO/TGP (< 1%)', 'Hiperglicemia / DM incidente (risco modesto)'],
        monitoramento: ['Perfil lipídico em 4–6 semanas após início/titulação', 'TGO/TGP e CK basal; repetir se sintomas musculares', 'LDL-alvo: < 115 mg/dL (risco baixo); < 100 mg/dL (intermediário); < 70 mg/dL (alto); < 50 mg/dL (muito alto); < 40 mg/dL (extremo)', 'Não-HDL: < 145, 130, 100, 80 e 70 mg/dL, na mesma ordem'],
        alternativas: ['Atorvastatina 20–40 mg (alternativa de alta potência)', 'Sinvastatina 20–40 mg (menor potência, menor custo)', 'Ezetimiba 10 mg associada à estatina de alta intensidade desde o início em risco alto ou maior; no risco extremo, também terapia anti-PCSK9; nos demais, se a meta não for atingida'],
        evidencia: { diretriz: 'Diretriz Brasileira de Dislipidemias e Prevenção da Aterosclerose – 2025', sociedade: 'SBC', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Múltiplos ECRs de desfechos cardiovasculares' }, citacao: 'Rached FH et al. Arq Bras Cardiol. 2025;122(9):e20250640. doi:10.36660/abc.20250640' },
      }),
    ],
    nao_farmacologico: [
      'Dieta com restrição de gordura saturada (< 7% das calorias) e trans (< 1%)',
      'Aumento de fibras solúveis: aveia, feijão, frutas — reduz LDL em 5–10%',
      'Atividade física aeróbica regular: aumenta HDL e reduz TG',
      'Cessação do tabagismo (aumenta HDL)',
      'Redução do consumo de álcool (reduz TG)',
      'Controle do peso e da glicemia (reduz TG)',
    ],
    seguimento: 'Perfil lipídico em 4–6 semanas após início. Após atingir meta de LDL, monitorar anualmente.',
    monitorizacao: ['Perfil lipídico 4–6 semanas após início ou ajuste e depois periódico. TGP e CK basais; repetir CK só com sintomas musculares, novo fármaco ou aumento de dose', 'Escore PREVENT para estratificar o risco e definir a meta de LDL', 'Glicemia anual (estatinas aumentam levemente o risco de DM)'],
    encaminhamento: 'Cardiologista ou endocrinologista se LDL > 190 mg/dL (suspeita de hipercolesterolemia familiar)',
  },

  // ══════════════════════════════════════════════════════════
  // ASMA — PCDT 2026 (Portaria Conjunta SAES/SCTIE nº 43) e GINA 2026
  // ══════════════════════════════════════════════════════════
  asma: {
    farmacologico: [
      sug({
        id: 'budesonida_formoterol',
        classe_terapeutica: 'Corticosteroide Inalatório + LABA (ICS/LABA)',
        molecula: 'Budesonida + Formoterol',
        nome_generico: 'Budesonida + Fumarato de Formoterol',
        indicacao: 'Controle e alívio da asma — terapia MART (manutenção e alívio com ICS/formoterol)',
        dose: { dose_padrao: '160/4,5 mcg', dose_min: '80/4,5 mcg', dose_max: 'máx. 12 inalações/dia no total (72 mcg de formoterol)', unidade: 'mcg', via: 'Inalatório', frequencia: 'Conforme a etapa: só se necessário (1–2) ou manutenção e alívio (3–5)', duracao: 'Contínuo' },
        posologia_completa: 'Budesonida/Formoterol 160/4,5 mcg (200/6 no rótulo brasileiro). Etapas 1–2: 1 inalação só quando necessário. Etapa 3: 1 inalação 1 ou 2x/dia + 1 se necessário. Etapas 4–5: 2 inalações 2x/dia + 1 se necessário. Máximo de 12 inalações/dia no total (PCDT 2026); se passar disso em 24 h, procurar atendimento (GINA 2026). Não usar 320/9 mcg (400/12) como alívio. Técnica inalatória correta é essencial.',
        contraindicacoes: ['Hipersensibilidade aos componentes', 'Status asmático agudo grave isolado (usar broncodilatador de curta ação)'],
        efeitos_adversos: ['Candidíase oral (bochechar após cada uso)', 'Rouquidão', 'Tremor e taquicardia (formoterol)', 'Supressão do crescimento em crianças (baixa dose inalatória é segura)'],
        monitoramento: ['Espirometria a cada 3–6 meses até estabilidade', 'Controle da asma: Asthma Control Test (ACT)', 'Técnica inalatória a cada consulta'],
        alternativas: ['Fluticasona/Salmeterol (Seretide) — alternativa se MART não disponível', 'ICS isolado (Beclometasona 100–200 mcg 2x/dia) para asma leve', 'Montelucaste 10 mg/noite (complemento ou alternativa em rinite alérgica associada)'],
        evidencia: { diretriz: 'PCDT da Asma 2026 e Global Initiative for Asthma (GINA) 2026', sociedade: 'Ministério da Saúde / GINA', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs SYGMA, Novel START, PRACTICAL' }, citacao: 'PCDT da Asma, Portaria Conjunta SAES/SCTIE nº 43, de 24/03/2026. Reddel HK et al. GINA 2026. Eur Respir J. 2026;68. doi:10.1183/13993003.02304-2026', doi: '10.1183/13993003.02304-2026' },
      }),
      sug({
        id: 'salbutamol_resgate',
        classe_terapeutica: 'Beta-2 agonista de curta ação (SABA)',
        molecula: 'Salbutamol',
        nome_generico: 'Sulfato de Salbutamol',
        indicacao: 'Alívio alternativo (regime 2), só quando corticoide inalatório-formoterol não for viável. Usar SEMPRE com corticoide inalatório, no mesmo inalador ou logo após o salbutamol; nunca salbutamol isolado',
        dose: { dose_padrao: '100 mcg/dose', dose_min: '100 mcg', dose_max: '400 mcg por evento', unidade: 'mcg', via: 'Inalatório', frequencia: '2–4 jatos se crise, máx 8 jatos/dia', duracao: 'Conforme necessidade' },
        posologia_completa: 'Salbutamol 100 mcg/dose — 2 jatos em crise, repetir em 20 min se necessário. Uso frequente (> 2x/semana) indica asma não controlada.',
        contraindicacoes: ['Hipersensibilidade'],
        efeitos_adversos: ['Tremor, taquicardia, palpitações', 'Hipocalemia em doses altas'],
        monitoramento: ['Uso de alívio > 2 vezes/semana ou 3 ou mais frascos por ano: reavaliar o tratamento de controle'],
        alternativas: ['Budesonida/formoterol como alívio é a opção preferida (PCDT 2026; GINA 2026)', 'Fenoterol (alternativa ao salbutamol)'],
        evidencia: { diretriz: 'PCDT da Asma 2026 e GINA 2026', sociedade: 'Ministério da Saúde / GINA', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Asma tratada só com SABA tem mais exacerbação grave e morte' }, citacao: 'PCDT da Asma, Portaria Conjunta SAES/SCTIE nº 43, de 24/03/2026. Reddel HK et al. GINA 2026. Eur Respir J. 2026;68. doi:10.1183/13993003.02304-2026', doi: '10.1183/13993003.02304-2026' },
      }),
    ],
    nao_farmacologico: [
      'Identificação e evitação de desencadeantes (ácaros, pelos, mofo, fumaça, perfumes)',
      'Técnica inalatória correta — rever a cada consulta',
      'Vacinação anual contra influenza e anti-pneumocócica',
      'Cessação do tabagismo (ativo e passivo)',
      'Controle de rinite alérgica associada (impacta controle da asma)',
      'Plano de ação por escrito para crises',
    ],
    seguimento: 'Retorno em 4–6 semanas após início ou ajuste. Avaliar controle com ACT (Asthma Control Test). Meta: ACT ≥ 20.',
    monitorizacao: ['Espirometria com prova broncodilatadora a cada 1–2 anos', 'ACT a cada consulta', 'Frequência de uso de SABA/resgate', 'Exacerbações que necessitaram de corticoide sistêmico'],
    encaminhamento: 'Pneumologista se asma grave ou não controlada com step 3 (ICS alta dose + LABA)',
  },

  // ══════════════════════════════════════════════════════════
  // DPOC — PCDT 2025 (Portaria Conjunta SAES/SCTIE nº 29) e GOLD 2027
  // ══════════════════════════════════════════════════════════
  dpoc: {
    farmacologico: [
      sug({
        // Mesmo nome da ficha do catálogo: evita sugestão repetida na expansão por classe.
        id: 'vilanterol_umeclidinio',
        classe_terapeutica: 'Broncodilatador Duplo LABA/LAMA',
        molecula: 'Vilanterol/Umeclidínio',
        nome_generico: 'Brometo de Umeclidínio + Trifenatato de Vilanterol',
        indicacao: 'DPOC grupos B e E: tratamento inicial',
        dose: { dose_padrao: '62,5/25 mcg', dose_min: '62,5/25 mcg/dia', dose_max: '62,5/25 mcg/dia', unidade: 'mcg', via: 'Inalatório', frequencia: '1x/dia (mesma hora)', duracao: 'Contínuo' },
        posologia_completa: 'Umeclidínio/Vilanterol 62,5/25 mcg — 1 inalação 1x/dia, sempre na mesma hora. Não associar outro LAMA ou LABA.',
        contraindicacoes: ['Alergia grave à proteína do leite', 'Hipersensibilidade'],
        efeitos_adversos: ['Boca seca', 'Retenção urinária (cuidado em HBP)', 'Taquicardia e palpitações'],
        monitoramento: ['Sintomas (mMRC, CAT)', 'Frequência de exacerbações', 'Glaucoma de ângulo fechado e retenção urinária: usar com cautela'],
        alternativas: ['Outra associação LAMA + LABA (tiotrópio/olodaterol)', 'Grupo E com eosinófilos ≥ 300: considerar LAMA + LABA + corticoide inalatório (GOLD 2027)', 'LAMA isolado se a dupla não estiver disponível, não for tolerada ou não for apropriada'],
        evidencia: { diretriz: 'PCDT da DPOC 2025 e GOLD 2027', sociedade: 'Ministério da Saúde / GOLD', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'LAMA + LABA é o tratamento inicial preferencial nos grupos B e E' }, citacao: 'PCDT da DPOC, Portaria Conjunta SAES/SCTIE nº 29, de 27/11/2025. Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2027.' },
      }),
      sug({
        id: 'tiotropio',
        classe_terapeutica: 'Broncodilatador LAMA (Anticolinérgico de Longa Ação)',
        molecula: 'Tiotrópio',
        nome_generico: 'Brometo de Tiotrópio',
        indicacao: 'Grupo A, ou alternativa quando LAMA+LABA não estiver disponível, não for tolerada ou não for apropriada. Grupos B e E: iniciar com LAMA+LABA',
        dose: { dose_padrao: '18 mcg/dia (HandiHaler) ou 5 mcg/dia (Respimat: 2 inalações de 2,5 mcg)', dose_min: '18 mcg (HandiHaler) ou 5 mcg (Respimat)', dose_max: '18 mcg/dia (HandiHaler) ou 5 mcg/dia (Respimat)', unidade: 'mcg', via: 'Inalatório', frequencia: '1x/dia (manhã)', duracao: 'Contínuo' },
        posologia_completa: 'Tiotrópio 18 mcg (HandiHaler) — 1 cápsula pela manhã; ou Respimat 2,5 mcg/dose — 2 inalações 1x/dia (5 mcg/dia). Usar apenas um dos dispositivos. Técnica de inalação correta é essencial.',
        contraindicacoes: ['Hipersensibilidade', 'Glaucoma de ângulo fechado (relativa)', 'Retenção urinária grave'],
        efeitos_adversos: ['Boca seca (10–15%)', 'Constipação', 'Retenção urinária (cuidado em HBP)'],
        monitoramento: ['Espirometria anual', 'Sintomas (mMRC, CAT)', 'Frequência de exacerbações'],
        alternativas: ['Umeclidínio 62,5 mcg (LAMA alternativo)', 'Umeclidínio/Vilanterol (LAMA/LABA — grupos B e E)', 'Formoterol 12 mcg 2x/dia (LABA se LAMA não disponível)'],
        evidencia: { diretriz: 'PCDT da DPOC 2025 e GOLD 2027', sociedade: 'Ministério da Saúde / GOLD', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs UPLIFT, TIOSPIR' }, citacao: 'PCDT da DPOC, Portaria Conjunta SAES/SCTIE nº 29, de 27/11/2025. Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2027.' },
      }),
      sug({
        id: 'salbutamol_dpoc',
        classe_terapeutica: 'Beta-2 agonista de curta ação (SABA)',
        molecula: 'Salbutamol',
        nome_generico: 'Sulfato de Salbutamol',
        indicacao: 'DPOC — broncodilatador de resgate em dispneia e exacerbações agudas (GOLD 2027)',
        dose: { dose_padrao: '100 mcg/dose', dose_min: '100 mcg', dose_max: '400 mcg por evento', unidade: 'mcg', via: 'Inalatório', frequencia: '2–4 jatos conforme necessidade (máx 8 jatos/dia)', duracao: 'Conforme necessidade' },
        posologia_completa: 'Salbutamol 100 mcg/dose — 2 a 4 jatos em dispneia aguda. Repetir em 20 min se necessário. Uso frequente indica necessidade de reavaliação e intensificação do tratamento.',
        contraindicacoes: ['Hipersensibilidade'],
        efeitos_adversos: ['Tremor fino', 'Taquicardia', 'Hipocalemia em doses altas'],
        monitoramento: ['Frequência de uso: uso diário indica DPOC não controlado — reavaliar manutenção'],
        alternativas: ['Fenoterol 100 mcg/dose (SABA alternativo)', 'Ipratrópio 40 mcg/dose (SAMA — alternativa ao SABA ou associação em crise)'],
        evidencia: { diretriz: 'PCDT da DPOC 2025 e GOLD 2027', sociedade: 'Ministério da Saúde / GOLD', ano: 2025, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'SABA como resgate é padrão universal em DPOC' }, citacao: 'PCDT da DPOC, Portaria Conjunta SAES/SCTIE nº 29, de 27/11/2025. Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2027.' },
      }),
    ],
    nao_farmacologico: [
      'Cessação do tabagismo — intervenção mais eficaz em DPOC (reduz progressão)',
      'Reabilitação pulmonar: 6–12 semanas de exercício supervisionado (reduz dispneia e exacerbações)',
      'Vacinação: influenza anual + COVID-19 + pneumocócica (VPC20 ou VPC21 de preferência; ou VPC13/VPC15 seguida de VPP23)',
      'Oxigenoterapia domiciliar se PaO2 < 55 mmHg ou SatO2 < 88% em repouso',
      'Nutrição adequada (desnutrição piora prognóstico)',
    ],
    seguimento: 'Retorno em 4–6 semanas após início. Avaliar com CAT (COPD Assessment Test) e mMRC. Espirometria anual.',
    monitorizacao: ['Espirometria com prova broncodilatadora anual', 'Gasometria arterial se SpO2 < 92%', 'Frequência de exacerbações (definir grupo GOLD A/B/E)', 'CAT e mMRC a cada consulta'],
    encaminhamento: 'Pneumologista para estadiamento e decisão de LABA/LAMA vs. ICS/LABA/LAMA',
  },

  // ══════════════════════════════════════════════════════════
  // ICC — Diretriz Brasileira de IC 2026 (SBC)
  // ══════════════════════════════════════════════════════════
  icc: {
    farmacologico: [
      sug({
        id: 'enalapril_icc',
        classe_terapeutica: 'Inibidor da Enzima Conversora de Angiotensina (IECA)',
        molecula: 'Enalapril',
        nome_generico: 'Maleato de Enalapril',
        indicacao: 'IC com FE reduzida (FEVE < 50%) — pilar fundamental: reduz mortalidade, hospitalização e progressão da doença',
        dose: { dose_padrao: '5 mg', dose_min: '2,5 mg', dose_max: '20 mg 2x/dia', unidade: 'mg', via: 'Oral', frequencia: '2x/dia', duracao: 'Contínuo', ajuste_renal: 'TFG < 30: iniciar com 2,5 mg e titular com cautela', ajuste_hepatico: 'Sem ajuste habitual' },
        posologia_completa: 'Enalapril 2,5 mg 2x/dia (início). Titular a cada 2 semanas até 10–20 mg 2x/dia conforme tolerabilidade. Monitorar K+ e creatinina em 1–2 semanas após cada ajuste.',
        contraindicacoes: ['Gravidez (categoria D)', 'Angioedema prévio por IECA', 'Hipercalemia > 5,5 mEq/L', 'Estenose bilateral de artéria renal', 'Uso simultâneo de sacubitril/valsartana (washout 36h)'],
        efeitos_adversos: ['Tosse seca (10–15%)', 'Hipotensão na 1ª dose', 'Hipercalemia', 'Piora aguda da função renal (< 30% creatinina é aceitável)'],
        monitoramento: ['K+ e creatinina em 1–2 semanas após início e cada ajuste', 'PA — meta PAS 90–130 mmHg na IC', 'Sinais de angioedema'],
        alternativas: ['Losartana 50–100 mg/dia (BRA — se tosse por IECA)', 'Sacubitril/Valsartana 24/26 mg 2x/dia (ARNI — substitui IECA/BRA se o paciente seguir sintomático; washout de 36h do IECA)'],
        evidencia: { diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026', sociedade: 'SBC', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs CONSENSUS, SOLVD, V-HeFT II — redução de mortalidade 16–40%. Recomendação forte, certeza alta (GRADE)' }, citacao: 'Simões MV et al. Arq Bras Cardiol. 2026;123(10):e20260830. doi:10.36660/abc.20260830' },
      }),
      sug({
        id: 'carvedilol',
        classe_terapeutica: 'Betabloqueador (Alfa-1 e Beta não seletivo)',
        molecula: 'Carvedilol',
        nome_generico: 'Carvedilol',
        indicacao: 'IC com FE reduzida (FEVE < 50%) — pilar fundamental: reduz mortalidade e morte súbita. Iniciar apenas após estabilização.',
        dose: { dose_padrao: '6,25 mg', dose_min: '3,125 mg', dose_max: '25 mg 2x/dia', unidade: 'mg', via: 'Oral', frequencia: '2x/dia com refeições', duracao: 'Contínuo', ajuste_renal: 'Sem ajuste necessário', ajuste_hepatico: 'Cautela em hepatopatia' },
        posologia_completa: 'Carvedilol 3,125 mg 2x/dia (início). Dobrar a dose a cada 2 semanas conforme tolerância. Meta: 25 mg 2x/dia.',
        contraindicacoes: ['Asma / DPOC grave (broncoespasmo)', 'Bradiarritmias (BAV 2–3 grau)', 'ICC descompensada aguda (aguardar estabilização)', 'Hipotensão grave'],
        efeitos_adversos: ['Bradicardia', 'Hipotensão (especialmente na titulação)', 'Fadiga', 'Piora da retenção hídrica (inicio)'],
        monitoramento: ['FC e PA a cada titulação (meta FC repouso 55–65 bpm)', 'Função renal e eletrólitos', 'Sinais de descompensação (peso diário)'],
        alternativas: ['Succinato de Metoprolol 25–200 mg/dia (ICC com FEVE reduzida)', 'Bisoprolol 2,5–10 mg/dia'],
        evidencia: { diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026', sociedade: 'SBC', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs COPERNICUS, MERIT-HF, CIBIS-II. Recomendação forte, certeza alta (GRADE)' }, citacao: 'Simões MV et al. Arq Bras Cardiol. 2026;123(10):e20260830. doi:10.36660/abc.20260830' },
      }),
      sug({
        id: 'espironolactona_icc',
        classe_terapeutica: 'Antagonista da Aldosterona (ARM)',
        molecula: 'Espironolactona',
        nome_generico: 'Espironolactona',
        indicacao: 'IC com FE reduzida (FEVE < 50%), NYHA II–IV — pilar fundamental: reduz mortalidade e hospitalização',
        dose: { dose_padrao: '25 mg', dose_min: '12,5 mg', dose_max: '50 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Contínuo', ajuste_renal: 'Contraindicado se TFG < 30 ou K+ > 5,0 mEq/L' },
        posologia_completa: 'Espironolactona 25 mg 1x/dia. Aumentar para 50 mg/dia após 4–8 semanas se K+ < 5,0 mEq/L e TFG estável.',
        contraindicacoes: ['TFG < 30 mL/min', 'K+ > 5,0 mEq/L antes do início', 'Uso com amilorida ou triamtereno (hipercalemia grave)', 'Doença de Addison'],
        efeitos_adversos: ['Hipercalemia (monitorar K+ e creatinina)', 'Ginecomastia/mastalgia (substituir por eplerenona se intolerável)', 'Piora da função renal'],
        monitoramento: ['K+ e creatinina em 1 semana após início, 1 mês, depois a cada 3 meses', 'Suspender se K+ > 5,5 mEq/L ou creatinina > 2,5 mg/dL'],
        alternativas: ['Eplerenona 25–50 mg/dia (menos ginecomastia) — contraindicada com inibidores potentes do CYP3A4 (ex.: cetoconazol, itraconazol, claritromicina, ritonavir), K+ > 5,5 mEq/L ou ClCr ≤ 30 mL/min'],
        evidencia: { diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026', sociedade: 'SBC', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECR RALES — redução de mortalidade 30%. Recomendação forte, certeza alta (GRADE)' }, citacao: 'Simões MV et al. Arq Bras Cardiol. 2026;123(10):e20260830. doi:10.36660/abc.20260830' },
      }),
      sug({
        id: 'dapagliflozina_icc',
        classe_terapeutica: 'Inibidor do SGLT2 (iSGLT2)',
        molecula: 'Dapagliflozina',
        nome_generico: 'Dapagliflozina',
        indicacao: 'IC sintomática com FE reduzida (pilar fundamental) ou preservada, com ou sem DM2',
        dose: { dose_padrao: '10 mg', dose_min: '10 mg', dose_max: '10 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Contínuo', ajuste_renal: 'Não iniciar com TFG < 25 mL/min (bula). A Diretriz Brasileira de IC 2026 admite iniciar com TFGe ≥ 20', ajuste_hepatico: 'Child-Pugh A e B: sem ajuste. Child-Pugh C: avaliar risco-benefício' },
        posologia_completa: 'Dapagliflozina 10 mg — 1 comprimido 1x/dia. Não exige titulação.',
        contraindicacoes: ['Gravidez e lactação', 'TFG < 25 mL/min (não iniciar)', 'Diabetes tipo 1', 'Cetoacidose diabética'],
        efeitos_adversos: ['Infecção genital fúngica', 'Poliúria e depleção de volume (mais com diurético)', 'Cetoacidose euglicêmica (rara)'],
        monitoramento: ['PA e hidratação, sobretudo com diurético', 'Creatinina/TFG e eletrólitos', 'Glicemia se em uso de insulina', 'Suspender 3 dias antes de cirurgia'],
        alternativas: ['Empagliflozina 10 mg 1x/dia'],
        marcas: [
          { nome_comercial: 'Glif®', laboratorio: 'Eurofarma', apresentacoes: ['10 mg — comprimido'], anvisa: '1.0043.1548' },
          { nome_comercial: 'Forxiga', laboratorio: 'AstraZeneca', apresentacoes: ['10 mg — comprimido'], anvisa: '1.1618.0259' },
        ],
        evidencia: { diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026', sociedade: 'SBC', ano: 2026, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs DAPA-HF e DELIVER. Recomendação forte, certeza alta (GRADE)' }, citacao: 'Simões MV et al. Arq Bras Cardiol. 2026;123(10):e20260830. doi:10.36660/abc.20260830' },
      }),
      sug({
        id: 'furosemida',
        classe_terapeutica: 'Diurético de Alça',
        molecula: 'Furosemida',
        nome_generico: 'Furosemida',
        indicacao: 'ICC — alívio de congestão (edema, ortopneia, dispneia). Usar a menor dose eficaz.',
        dose: { dose_padrao: '40 mg', dose_min: '20 mg', dose_max: '240 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1–2x/dia (manhã / manhã e tarde)', duracao: 'Conforme congestão' },
        posologia_completa: 'Furosemida 40 mg — 1 comprimido pela manhã. Ajustar conforme resposta diurética e peso corporal diário.',
        contraindicacoes: ['Anúria', 'Hipopotassemia grave não corrigida', 'Coma hepático'],
        efeitos_adversos: ['Hipocalemia (monitorar K+)', 'Hiponatremia', 'Hiperuricemia', 'Ototoxicidade em doses altas IV'],
        monitoramento: ['Peso diário (alerta: ganho > 2 kg em 3 dias → aumentar furosemida)', 'Eletrólitos e creatinina semanalmente no início', 'Débito urinário'],
        alternativas: ['Bumetanida 0,5–2 mg (se resistência à furosemida)', 'Torasemida 10–20 mg (maior biodisponibilidade oral)'],
        evidencia: { diretriz: 'Diretriz Brasileira de Insuficiência Cardíaca – 2026', sociedade: 'SBC', ano: 2026, nivel_evidencia: { nivel: 'C', grau: 'I', descricao: 'Diuréticos reduzem sintomas de congestão. Na FE preservada: recomendação forte, certeza baixa (GRADE)' }, citacao: 'Simões MV et al. Arq Bras Cardiol. 2026;123(10):e20260830. doi:10.36660/abc.20260830' },
      }),
    ],
    nao_farmacologico: [
      'Evitar excesso de sal (> 7 g de sal/dia); não restringir a menos de 2 g de sal/dia',
      'Líquidos: restrição intensa (< 1.500 mL/dia) não é recomendada no paciente estável; individualizar na congestão',
      'Peso diário em jejum: alerta se ganho > 2 kg em 3 dias',
      'Reabilitação cardíaca supervisionada (melhora capacidade funcional)',
      'Cessação do tabagismo e álcool',
    ],
    seguimento: 'Reavaliar em 7 a 14 dias após alta hospitalar; nos demais, 2–4 semanas após início ou ajuste. Buscar os quatro pilares em até 8 semanas. Avaliar NYHA, peso, FC, PA e função renal.',
    monitorizacao: ['BNP/NT-proBNP a cada 3–6 meses', 'Ecocardiograma anual', 'Eletrólitos e creatinina frequentes (mensal no início)', 'Peso diário domiciliar'],
    encaminhamento: 'Cardiologista para avaliação de terapia de ressincronização (FEVE < 35% com BRE) ou TAVI/cirurgia se causa valvar',
  },

  // ══════════════════════════════════════════════════════════
  // SCA — Diretriz SBC 2021
  // ══════════════════════════════════════════════════════════
  sca: {
    farmacologico: [
      sug({
        id: 'aas_sca',
        classe_terapeutica: 'Antiagregante Plaquetário (AAS)',
        molecula: 'Ácido Acetilsalicílico',
        nome_generico: 'Ácido Acetilsalicílico',
        indicacao: 'SCA — antiagregação imediata',
        dose: { dose_padrao: '300 mg (ataque)', dose_min: '100 mg', dose_max: '300 mg ataque, depois 100 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '300 mg dose única de ataque → 100 mg/dia manutenção', duracao: 'Indefinido' },
        posologia_completa: 'AAS 300 mg VO imediatamente (mastigar). Manutenção: AAS 100 mg/dia contínuo.',
        contraindicacoes: ['Úlcera péptica ativa sangrante', 'Alergia a salicilatos', 'Sangramento ativo'],
        efeitos_adversos: ['Irritação gástrica', 'Sangramento GI', 'Broncoespasmo (sensíveis a AINE)'],
        monitoramento: ['Hemograma (sangramento)', 'PA (controle pressórico adequado reduz risco hemorrágico)'],
        alternativas: ['Clopidogrel 300 mg ataque se alergia ao AAS'],
        evidencia: { diretriz: 'Diretriz Brasileira de SCA sem Supradesnivelamento de ST', sociedade: 'SBC', ano: 2021, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs e meta-análises ISIS-2, PLATO' }, citacao: 'Nicolau JC et al. Arq Bras Cardiol. 2021;117(1):181-264.' },
      }),
      sug({
        id: 'ticagrelor_sca',
        classe_terapeutica: 'Antiplaquetário (inibidor do P2Y12)',
        molecula: 'Ticagrelor',
        nome_generico: 'Ticagrelor',
        indicacao: 'SCA — segundo antiplaquetário, com AAS, por 12 meses. Definir com a hemodinâmica; não pré-tratar antes de cateterismo imediato',
        dose: { dose_padrao: '90 mg', dose_min: '90 mg', dose_max: '180 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '2x/dia', duracao: '12 meses' },
        posologia_completa: 'Ticagrelor 180 mg VO em dose única de ataque; depois 90 mg 2x/dia por 12 meses, com AAS 75–100 mg/dia.',
        contraindicacoes: ['Sangramento ativo', 'AVC hemorrágico prévio', 'Insuficiência hepática grave', 'Uso de inibidor potente do CYP3A4 (cetoconazol, claritromicina, ritonavir, nefazodona)', 'Lactação'],
        efeitos_adversos: ['Sangramento', 'Dispneia (cerca de 14%)'],
        monitoramento: ['Hemograma e sinais de sangramento', 'Suspender 5 dias antes de cirurgia eletiva'],
        alternativas: [
          'Prasugrel 60 mg, depois 10 mg/dia: só com anatomia conhecida e ICP; não usar com AVC/AIT prévio, idade ≥ 75 anos ou peso < 60 kg',
          'Clopidogrel 300 mg, depois 75 mg/dia: se os outros indisponíveis, risco muito alto de sangramento ou uso de anticoagulante',
        ],
        marcas: [{ nome_comercial: 'Brilinta®', laboratorio: 'AstraZeneca', apresentacoes: ['90 mg — comprimido'], anvisa: '1.1618.0238' }],
        evidencia: { diretriz: 'Diretriz Brasileira de SCA sem Supradesnivelamento de ST', sociedade: 'SBC', ano: 2021, nivel_evidencia: { nivel: 'B', grau: 'I', descricao: 'ECR PLATO' }, citacao: 'Nicolau JC et al. Arq Bras Cardiol. 2021;117(1):181-264.' },
      }),
    ],
    nao_farmacologico: [
      '⚠ URGÊNCIA — Acionar SAMU 192 ou encaminhar imediatamente à emergência',
      'ECG de 12 derivações + troponina hs IMEDIATAMENTE (protocolo 0-1h ou 0-3h)',
      'Monitorização cardíaca contínua',
      'Acesso venoso periférico calibroso',
      'Oxigenoterapia se SpO2 < 90%',
      'Jejum para possível cateterismo de urgência',
    ],
    seguimento: 'Avaliação cardiológica urgente em serviço com hemodinâmica. Após estabilização: reabilitação cardíaca, controle rigoroso de fatores de risco.',
    monitorizacao: ['Troponina hs 0h e 1h (ou 3h)', 'ECG seriado a cada 6–12h', 'PA, FC e ritmo cardíaco contínuo', 'Função renal (antes de contraste para cateterismo)'],
    encaminhamento: 'Cardiologia / hemodinâmica IMEDIATAMENTE',
  },

  // ══════════════════════════════════════════════════════════
  // HIPOTIREOIDISMO — Consenso SBEM 2023
  // ══════════════════════════════════════════════════════════
  hipotireoidismo: {
    farmacologico: [
      sug({
        id: 'levotiroxina',
        classe_terapeutica: 'Hormônio Tireoidiano Sintético (T4)',
        molecula: 'Levotiroxina Sódica',
        nome_generico: 'Levotiroxina Sódica',
        indicacao: 'Hipotireoidismo primário — reposição hormonal',
        dose: { dose_padrao: '1,6 mcg/kg/dia', dose_min: '12,5 mcg/dia', dose_max: '200 mcg/dia', unidade: 'mcg', via: 'Oral', frequencia: '1x/dia (jejum, 30–60 min antes do café da manhã)', duracao: 'Contínuo (lifelong)' },
        posologia_completa: 'Levotiroxina 1,6 mcg/kg/dia em dose única diária, em jejum 30–60 min antes do café, no adulto sem cardiopatia. Acima de 80 anos ou com doença coronariana, insuficiência cardíaca ou outra comorbidade grave: iniciar com 12,5–25 mcg/dia e ajustar a cada 4–8 semanas.',
        contraindicacoes: ['Tireotoxicose não tratada', 'IAM agudo (relativa — extrema cautela)'],
        efeitos_adversos: ['Palpitações / taquicardia (superdosagem)', 'Insônia, ansiedade (TSH suprimido)', 'Perda de peso excessiva', 'Fibrilação atrial (idosos — risco com TSH suprimido)'],
        monitoramento: ['TSH em 6–8 semanas após início ou ajuste de dose', 'Meta: TSH dentro da faixa de referência do laboratório; em idosos, 2,0–6,0 mUI/L (SBEM 2022)', 'FC e ritmo cardíaco (fibrilação atrial em subdosagem ou superdosagem)'],
        alternativas: ['Não há alternativa equivalente ao T4 para hipotireoidismo primário; combinação T4+T3 é controversa e não recomendada rotineiramente'],
        evidencia: { diretriz: 'Posicionamento SBEM: hipotireoidismo primário em situações especiais', sociedade: 'SBEM', ano: 2022, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'ECRs e meta-análises — levotiroxina é tratamento padrão-ouro' }, citacao: 'Sociedade Brasileira de Endocrinologia e Metabologia, Departamento de Tireoide. Arch Endocrinol Metab. 2022. PMC10118754.', doi: '10.20945/2359-3997000000545' },
      }),
    ],
    nao_farmacologico: [
      'Tomar levotiroxina sempre em jejum, 30–60 min antes do café (interferência com cálcio, ferro, fibras)',
      'Evitar ingestão de cálcio, ferro ou antiácidos dentro de 4h da levotiroxina',
      'Dieta regular sem restrição específica de iodo',
      'Atividade física regular (melhora os sintomas)',
    ],
    seguimento: 'TSH em 6–8 semanas após início ou ajuste. Após estabilidade, TSH anual.',
    monitorizacao: ['TSH a cada 6–8 semanas (ajuste) → anual (estável)', 'T4L se TSH discordante com clínica', 'Perfil lipídico (melhora com tratamento)', 'FC e PA a cada consulta'],
    encaminhamento: 'Endocrinologista se TSH > 10 mUI/L com sintomas, gravidez ou planejamento de gravidez, nódulos tireoidianos associados',
  },

  // ══════════════════════════════════════════════════════════
  // FARINGOAMIGDALITE BACTERIANA — IDSA 2025 parte 1 (quem testar; lido só o resumo).
  // Dose e duração seguem a IDSA 2012 (arquivada) até sair a parte 2.
  // ══════════════════════════════════════════════════════════
  faringoamigdalite: {
    farmacologico: [
      sug({
        id: 'amoxicilina_faringe',
        classe_terapeutica: 'Aminopenicilina',
        molecula: 'Amoxicilina',
        nome_generico: 'Amoxicilina Tri-hidratada',
        indicacao: '1ª linha para faringoamigdalite estreptocócica (Streptococcus pyogenes / grupo A)',
        dose: { dose_padrao: '500 mg', dose_min: '250 mg', dose_max: '500 mg 3x/dia', unidade: 'mg', via: 'Oral', frequencia: '3x/dia (8/8h) por 10 dias', duracao: '10 dias (não abreviar — risco de recidiva e febre reumática)' },
        posologia_completa: 'Amoxicilina 500 mg a cada 8 horas por 10 dias. Alternativa: 1 g 2x/dia (evidência equivalente, melhor adesão). Usar o escore (McIsaac) para decidir quem TESTAR; iniciar o antibiótico com teste rápido ou cultura positiva.',
        contraindicacoes: ['Alergia a penicilinas (verificar mononucleose — rash cutâneo se amoxicilina em EBV)'],
        efeitos_adversos: ['Diarreia (10–15%)', 'Rash cutâneo (3–5%; atenção se mononucleose)', 'Náusea', 'Candidíase oral ou vaginal'],
        monitoramento: ['Resolução da febre em 24–48h', 'Melhora da odinofagia em 48–72h', 'Retornar se piora ou persistência após 48h'],
        alternativas: ['Benzilpenicilina benzatina 1.200.000 UI IM dose única (melhor adesão, previne febre reumática)', 'Azitromicina 500 mg/dia por 5 dias (alergia a betalactâmicos)', 'Cefalexina 500 mg 4x/dia por 10 dias (alergia leve à penicilina)'],
        evidencia: { diretriz: 'IDSA 2012 (tratamento; arquivada, até sair a parte 2 da nova diretriz) e IDSA 2025, parte 1 (avaliação e teste)', sociedade: 'Infectious Diseases Society of America (IDSA)', ano: 2012, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Múltiplos ECRs — amoxicilina é equivalente à penicilina V' }, citacao: 'Tratamento: Shulman ST et al. Clin Infect Dis. 2012;55(10):e86-102. Avaliação e teste: IDSA 2025, parte 1, doi:10.1093/cid/ciaf668.' },
      }),
    ],
    nao_farmacologico: [
      'Analgesia e antipiresia: paracetamol 750 mg 6/6h (1ª opção) ou ibuprofeno 400 mg 8/8h com alimento',
      'Hidratação oral adequada',
      'Repouso relativo',
      'Gargarejos com água morna e sal (alívio local)',
      'Não usar antibiótico sem confirmação bacteriana (teste rápido ou cultura); o escore McIsaac só indica quem testar',
      '⚠ Não prescrever amoxicilina sem excluir mononucleose (EBV) — risco de rash extenso',
    ],
    seguimento: 'Retorno em 48–72h se não houver melhora. Se melhora em 48h, completar 10 dias de antibiótico.',
    monitorizacao: ['Resolução dos sintomas em 48–72h', 'Febre persistente > 72h: reavaliação (abscesso periamigdaliano?)', 'Cultura de orofaringe se falha terapêutica'],
    encaminhamento: 'Otorrinolaringologista se suspeita de abscesso periamigdaliano ou amigdalite de repetição (≥ 5 episódios/ano)',
  },

  // ══════════════════════════════════════════════════════════
  // PAC — SBPT 2018 (última brasileira), ATS 2025 (duração, corticoide)
  // e ATS/IDSA 2019 (antibiótico ambulatorial e dose da amoxicilina).
  // Divergência só registrada: a tabela da SBPT traz amoxicilina-clavulanato
  // 875/125 de 8/8h; aqui vale a regra do médico (875/125 de 12/12h).
  // ══════════════════════════════════════════════════════════
  pac: {
    farmacologico: [
      sug({
        id: 'amoxicilina_pac',
        classe_terapeutica: 'Aminopenicilina',
        molecula: 'Amoxicilina',
        nome_generico: 'Amoxicilina Tri-hidratada',
        indicacao: 'PAC leve sem comorbidades em paciente ambulatorial — 1ª linha (S. pneumoniae)',
        dose: { dose_padrao: '1 g', dose_min: '1 g', dose_max: '1 g 3x/dia', unidade: 'g', via: 'Oral', frequencia: '3x/dia (8/8h)', duracao: 'Reavaliar no 3º dia; mínimo de 3 dias. Com estabilidade clínica, menos de 5 dias pode bastar (ATS 2025); SBPT 2018: 7 dias' },
        posologia_completa: 'Amoxicilina 1 g (2 cápsulas de 500 mg) a cada 8 horas. Reavaliar no 3º dia: mínimo de 3 dias; com estabilidade clínica, menos de 5 dias pode bastar (ATS 2025). SBPT 2018: 7 dias.',
        contraindicacoes: ['Alergia a penicilinas'],
        efeitos_adversos: ['Diarreia', 'Rash cutâneo', 'Candidíase'],
        monitoramento: ['Reavaliação em 48–72h', 'Radiografia de tórax controle em 6–8 semanas (excluir neoplasia subjacente em > 50 anos)'],
        alternativas: ['Com comorbidade, antibiótico recente ou risco de resistência: Amoxicilina-Clavulanato 875/125 mg 12/12h + macrolídeo', 'Azitromicina isolada só com baixa resistência local do pneumococo (ATS/IDSA 2019: < 25%)', 'Levofloxacino 750 mg/dia × 5 dias: só em alergia a betalactâmico ou falta de alternativa'],
        evidencia: { diretriz: 'Recomendações para o manejo da pneumonia adquirida na comunidade 2018', sociedade: 'SBPT', ano: 2018, nivel_evidencia: { nivel: 'C', grau: 'I', descricao: 'Consenso de especialistas com revisão não sistemática da literatura — amoxicilina, amoxicilina-clavulanato ou macrolídeo para PAC ambulatorial sem comorbidades' }, citacao: 'Corrêa RA et al. J Bras Pneumol. 2018;44(5):405-423. doi:10.1590/S1806-37562018000000130. Dose de 1 g 8/8h: ATS/IDSA 2019. Duração: ATS 2025, doi:10.1164/rccm.202507-1692ST', doi: '10.1590/S1806-37562018000000130' },
      }),
    ],
    nao_farmacologico: [
      'PAC não grave: não usar corticoide sistêmico. PAC grave: considerar corticoide, exceto na influenza (ATS 2025)',
      'Hidratação oral ou IV conforme gravidade',
      'Analgesia e antipiresia: paracetamol 750 mg 6/6h',
      'Repouso relativo',
      'Oxigenoterapia se SpO2 < 92% (meta SpO2 92–96%)',
      'Avaliação de internação: CURB-65 ≥ 2 ou critérios de gravidade',
      'Vacinação antipneumocócica após recuperação (se não vacinado)',
    ],
    seguimento: 'Reavaliação em 48–72h. Radiografia de tórax controle em 6–8 semanas. Resposta clínica esperada: defervescência em 72h.',
    monitorizacao: ['CURB-65 na apresentação para decisão ambulatório/internação', 'SpO2 contínua se internado', 'Hemoculturas e culturas de escarro (se hospitalizado)', 'Procalcitonina como guia de descontinuação do antibiótico'],
    encaminhamento: 'Internação hospitalar se CURB-65 ≥ 2 ou critérios ATS/IDSA de PAC grave',
  },

  // ══════════════════════════════════════════════════════════
  // ENXAQUECA — RM-90 (G43)
  //
  // Citação: classes, doses e contraindicações abaixo são farmacologia
  // básica amplamente estabelecida (mesmo nível de confiança já usado
  // para os demais protocolos deste arquivo, ex. doses de Enalapril/
  // Carvedilol). O campo `citacao` cita as sociedades de referência
  // (SBCe, American Headache Society) sem DOI/edição específicos — ao
  // contrário dos outros protocolos deste arquivo, não há aqui um
  // documento-fonte único verificado linha a linha (como a DBHA 2025
  // usada em HAS, RM-81). Evita repetir o padrão de DOI fabricado já
  // corrigido nas RM-76/77/79/81: melhor citação honesta e genérica do
  // que uma referência precisa não verificada.
  // ══════════════════════════════════════════════════════════
  enxaqueca: {
    farmacologico: [
      sug({
        id: 'naproxeno_enxaqueca',
        classe_terapeutica: 'Anti-inflamatório não esteroidal (AINE)',
        molecula: 'Naproxeno',
        nome_generico: 'Naproxeno Sódico',
        indicacao: 'Tratamento agudo de crise de enxaqueca leve a moderada — 1ª linha',
        dose: { dose_padrao: '500 mg', dose_min: '500 mg', dose_max: '500 mg/dia', unidade: 'mg', via: 'Oral', frequencia: 'Dose única no início da crise', duracao: 'Uso em crise, não contínuo', ajuste_renal: 'Evitar se TFG < 30', ajuste_hepatico: 'Evitar em hepatopatia ativa' },
        posologia_completa: 'Naproxeno 500 mg VO no início dos sintomas, dose única. Se a apresentação for de naproxeno SÓDICO, a dose estudada é 550 mg (IHS 2024): conferir o sal na embalagem.',
        contraindicacoes: ['Úlcera péptica ativa', 'Sangramento gastrointestinal recente', 'DRC avançada (TFG < 30)', 'Hipersensibilidade a AINEs/AAS', 'Terceiro trimestre de gestação'],
        efeitos_adversos: ['Dispepsia', 'Náusea', 'Risco de sangramento GI com uso frequente', 'Nefrotoxicidade com uso crônico'],
        monitoramento: ['Limitar a ≤ 2–3 dias/semana para evitar cefaleia por uso excessivo de analgésico (MOH)', 'Função renal se uso frequente'],
        alternativas: ['Ibuprofeno 400–600 mg (crise leve)', 'Sumatriptano 50–100 mg (crise moderada-grave, sem resposta a AINE)', 'Metoclopramida 10 mg VO/IV como adjuvante para náusea/vômito associado'],
        evidencia: { diretriz: 'AHS Consensus Statement: Update on Integrating New Migraine Treatments into Clinical Practice', sociedade: 'American Headache Society (AHS)', ano: 2021, nivel_evidencia: { nivel: 'A', grau: 'Consenso', descricao: 'Consenso da AHS 2021 (sem graduação formal de classe) indica AINEs para crise leve-moderada. Nível A refere-se à evidência dos ECRs: Cochrane (Law 2013, doi 10.1002/14651858.CD009455.pub2): naproxeno 500–825 mg supera o placebo, mas o NNT é 11 para livre de dor em 2 h (qualidade moderada) e a revisão o considera pouco útil como analgésico isolado' }, citacao: 'Ailani J, Burch RC, Robbins MS; Board of Directors of the American Headache Society. Headache. 2021;61(7):1021-1039.', doi: '10.1111/head.14153' },
      }),
      sug({
        id: 'sumatriptano',
        classe_terapeutica: 'Triptano (agonista seletivo 5-HT1B/1D)',
        molecula: 'Sumatriptano',
        nome_generico: 'Succinato de Sumatriptano',
        indicacao: 'Tratamento agudo de crise de enxaqueca moderada a grave, ou falha a AINE',
        dose: { dose_padrao: '50 mg', dose_min: '50 mg', dose_max: '200 mg/dia', unidade: 'mg', via: 'Oral', frequencia: 'No início da crise; repetir após 2h só se aliviou e a dor voltou', duracao: 'Uso em crise, não contínuo', ajuste_hepatico: 'Contraindicado em hepatopatia grave' },
        posologia_completa: 'Sumatriptano 50 mg VO no início da crise (pode titular para 100 mg se resposta insuficiente em crises futuras). Se a primeira dose não aliviou, NÃO repetir na mesma crise. Se aliviou e a dor voltou, repetir após no mínimo 2 h; máximo 200 mg em 24 h. Apresentação subcutânea (6 mg) disponível para crises com vômito importante.',
        contraindicacoes: ['Doença arterial coronariana ou equivalente isquêmico', 'AVC ou AIT prévio', 'HAS não controlada', 'Enxaqueca hemiplégica ou com aura de tronco encefálico (basilar)', 'Ergotamínico ou outro triptano nas últimas 24 h', 'IMAO em uso ou suspenso há menos de 2 semanas', 'Doença vascular periférica', 'Doença isquêmica intestinal', 'Insuficiência hepática grave'],
        efeitos_adversos: ['Formigamento/parestesia', 'Sensação de pressão ou aperto torácico (geralmente benigna, mas investigar se cardiopata)', 'Sonolência', 'Tontura'],
        monitoramento: ['Limitar a ≤ 2 dias/semana para evitar cefaleia por uso excessivo de medicação (MOH)', 'Avaliar risco cardiovascular antes da 1ª prescrição em paciente com fatores de risco'],
        alternativas: ['Zolmitriptano 2,5 mg (perfil similar)', 'Naratriptano 2,5 mg (início mais lento, menos recorrência)', 'Naproxeno 500 mg (se contraindicação a triptano)'],
        evidencia: { diretriz: 'AHS Consensus Statement: Update on Integrating New Migraine Treatments into Clinical Practice', sociedade: 'American Headache Society (AHS)', ano: 2021, nivel_evidencia: { nivel: 'A', grau: 'Consenso', descricao: 'Consenso da AHS 2021 (sem graduação formal de classe) indica triptanos como tratamento específico para crise moderada-grave. Nível A refere-se às revisões Cochrane do sumatriptano (NNT 6,1 para 50 mg, livre de dor em 2 h)' }, citacao: 'Ailani J, Burch RC, Robbins MS; Board of Directors of the American Headache Society. Headache. 2021;61(7):1021-1039. Eficácia também revisada em: Derry CJ, Derry S, Moore RA. Cochrane Database Syst Rev. 2012. doi: 10.1002/14651858.CD008615.pub2 (sumatriptano oral).', doi: '10.1111/head.14153' },
      }),
      sug({
        id: 'propranolol_enxaqueca',
        classe_terapeutica: 'Betabloqueador não seletivo',
        molecula: 'Propranolol',
        nome_generico: 'Cloridrato de Propranolol',
        indicacao: 'Profilaxia de enxaqueca — 1ª linha quando crises frequentes (≥ 4 dias/mês) ou incapacitantes',
        dose: { dose_padrao: '80 mg', dose_min: '40 mg', dose_max: '160 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '2x/dia (ou formulação de liberação prolongada 1x/dia)', duracao: 'Mínimo 2–3 meses para avaliar resposta; reavaliar continuidade em 6–12 meses', ajuste_hepatico: 'Reduzir dose em hepatopatia' },
        posologia_completa: 'Propranolol 40 mg 2x/dia, titular conforme tolerância até 80–160 mg/dia dividido em 2 tomadas. Resposta plena esperada em 2–3 meses.',
        contraindicacoes: ['Asma / DPOC grave (broncoespasmo)', 'Bradicardia ou BAV 2º-3º grau', 'ICC descompensada', 'Hipotensão sintomática', 'Depressão grave não tratada (relativa)'],
        efeitos_adversos: ['Fadiga', 'Hipotensão', 'Bradicardia', 'Broncoespasmo em predispostos', 'Depressão/alterações de humor (raro)'],
        monitoramento: ['FC e PA no início e após titulação', 'Reavaliar frequência de crises em diário de cefaleia após 2–3 meses'],
        alternativas: ['Topiramato 25–100 mg/dia (alternativa de 1ª linha, especialmente se obesidade associada)', 'Amitriptilina 10–75 mg à noite (se insônia/depressão associada)', 'Candesartana 16 mg/dia (alternativa em intolerância a betabloqueador)', 'Anticorpo anti-CGRP (erenumabe, fremanezumabe, galcanezumabe, eptinezumabe) ou atogepanto: opção de 1ª linha, sem exigir falha prévia (AHS 2024; AAN/AHS 2026). Confirmar registro e custo no Brasil'],
        evidencia: { diretriz: 'Pharmacologic Treatment for Migraine Prevention in Adults Practice Guideline Recommendations', sociedade: 'American Academy of Neurology (AAN) / American Headache Society (AHS)', ano: 2026, nivel_evidencia: { nivel: 'B', grau: 'I', descricao: 'Oferecer propranolol na enxaqueca episódica (Nível B; evidência de confiança moderada)' }, citacao: 'Potrebic S, Tanveer S, Becker WJ, et al.; AAN Guidelines Subcommittee and the American Headache Society. Neurology. 2026;107(7):e214881.', doi: '10.1212/WNL.0000000000214881' },
      }),
      sug({
        id: 'topiramato',
        classe_terapeutica: 'Anticonvulsivante',
        molecula: 'Topiramato',
        nome_generico: 'Topiramato',
        indicacao: 'Profilaxia de enxaqueca — alternativa de 1ª linha, especialmente com obesidade associada ou contraindicação a betabloqueador. Em quem pode engravidar, preferir outra opção (AAN/AHS 2026)',
        dose: { dose_padrao: '50 mg', dose_min: '25 mg', dose_max: '100 mg/dia', unidade: 'mg', via: 'Oral', frequencia: 'Iniciar 25 mg à noite; a partir de 50 mg/dia, dividir em 2 tomadas', duracao: 'Mínimo 2–3 meses para avaliar resposta', ajuste_renal: 'Reduzir dose se TFG < 70' },
        posologia_completa: 'Topiramato 25 mg à noite por 1 semana, aumentando 25 mg/dia a cada 1–2 semanas até 50–100 mg/dia divididos em 2 tomadas, para minimizar efeitos cognitivos.',
        contraindicacoes: ['Gravidez (categoria D — teratogênico, risco de fenda palatina)', 'Mulher com potencial para engravidar sem método contraceptivo altamente eficaz', 'Nefrolitíase recorrente', 'Glaucoma de ângulo estreito', 'Acidose metabólica não corrigida'],
        efeitos_adversos: ['Parestesias (muito comum)', 'Perda de peso', 'Dificuldade de concentração / lentificação cognitiva', 'Nefrolitíase', 'Glaucoma agudo (raro)'],
        monitoramento: ['Peso corporal', 'Função cognitiva subjetiva', 'Orientar contracepção eficaz em mulheres em idade fértil'],
        alternativas: ['Propranolol 40–160 mg/dia (1ª linha alternativa)', 'Amitriptilina 10–75 mg à noite', 'Toxina botulínica A (enxaqueca crônica refratária, ≥ 15 dias/mês)', 'Anticorpo anti-CGRP ou atogepanto (AHS 2024; AAN/AHS 2026); confirmar registro e custo no Brasil'],
        evidencia: { diretriz: 'Pharmacologic Treatment for Migraine Prevention in Adults Practice Guideline Recommendations', sociedade: 'American Academy of Neurology (AAN) / American Headache Society (AHS)', ano: 2026, nivel_evidencia: { nivel: 'B', grau: 'I', descricao: 'Oferecer topiramato na enxaqueca episódica e crônica (Nível B; evidência de confiança moderada), inclusive com IMC elevado; evitar se possível em quem pode engravidar (Nível A); ECRs robustos (MIGR-001/MIGR-002)' }, citacao: 'Potrebic S et al. Neurology. 2026;107(7):e214881 (doi: 10.1212/WNL.0000000000214881). ECRs pivotais: Brandes JL et al. JAMA. 2004;291(8):965-973 (MIGR-002, n=483); Silberstein SD et al. Arch Neurol. 2004;61(4):490-495 (MIGR-001).', doi: '10.1212/WNL.0000000000214881' },
      }),
    ],
    nao_farmacologico: [
      'Repouso em ambiente escuro e silencioso durante a crise',
      'Hidratação adequada',
      'Identificação e evitação de gatilhos individuais (jejum prolongado, privação de sono, estresse, alimentos específicos, álcool)',
      'Regularidade de sono e refeições',
      'Diário de cefaleia para quantificar frequência/gatilhos e guiar decisão de profilaxia',
      'Atividade física aeróbica regular (reduz frequência de crises)',
    ],
    seguimento: 'Reavaliar resposta ao tratamento agudo a cada crise. Para profilaxia: reavaliar em 2–3 meses; considerar troca de classe se redução < 50% na frequência de crises.',
    monitorizacao: ['Diário de cefaleia (frequência, intensidade, gatilhos, medicação usada)', 'Rastrear uso excessivo de analgésico/triptano (MOH) — limite de 2–3 dias/semana', 'Reavaliar necessidade de profilaxia contínua a cada 6–12 meses'],
    encaminhamento: 'Neurologista/especialista em cefaleia se: enxaqueca crônica (≥ 15 dias/mês), falha a 2+ classes profiláticas, sinais de alarme (início após 50 anos, mudança de padrão, déficit neurológico focal, cefaleia "pior da vida") — investigar causa secundária antes de tratar como enxaqueca primária.',
  },

  // ══════════════════════════════════════════════════════════
  // GOTA — RM-91 (M10)
  //
  // Mesmo limite de confiança em citação já aplicado ao protocolo de
  // Enxaqueca (RM-90): sem documento-fonte único verificado linha a
  // linha, citação cita as sociedades de referência (ACR/EULAR/SBR) sem
  // DOI específico.
  // ══════════════════════════════════════════════════════════
  gota: {
    farmacologico: [
      sug({
        id: 'colchicina',
        classe_terapeutica: 'Anti-inflamatório (inibidor de microtúbulos)',
        molecula: 'Colchicina',
        nome_generico: 'Colchicina',
        indicacao: 'Tratamento agudo de crise de gota — 1ª linha, especialmente se iniciada nas primeiras 36h',
        dose: { dose_padrao: '1 mg', dose_min: '0,5 mg', dose_max: '1,8 mg no dia 1', unidade: 'mg', via: 'Oral', frequencia: '1 mg no início, seguido de 0,5 mg 1h depois (esquema de baixa dose); aguardar 12 h e, se ainda necessário, 0,5 mg de 12/12h (função renal normal)', duracao: 'Uso em crise, não contínuo', ajuste_renal: 'TFG 30–59: 0,5 mg 1x/dia. TFG 15–29: 0,5 mg a cada 2 ou 3 dias. TFG < 15 ou diálise: contraindicada', ajuste_hepatico: 'Reduzir dose em hepatopatia moderada-grave' },
        posologia_completa: 'Colchicina 1 mg VO no início da crise, seguida de 0,5 mg após 1 hora (esquema de baixa dose — AGREE trial, superior em segurança ao esquema antigo de altas doses; 1 mg + 0,5 mg é a adaptação, para comprimidos de 0,5 mg, do esquema de 1,2 mg + 0,6 mg). Não repetir a cada 1–2 horas. Após as duas doses, aguardar 12 horas; se ainda necessário, 0,5 mg de 12/12h (função renal normal). Não associar a inibidor forte de CYP3A4 ou de glicoproteína P.',
        contraindicacoes: ['TFG < 15 ou diálise', 'Hepatopatia grave', 'Uso concomitante de inibidores potentes de CYP3A4/P-glicoproteína (claritromicina, itraconazol, ciclosporina — risco de toxicidade grave/rabdomiólise)', 'Discrasias sanguíneas'],
        efeitos_adversos: ['Diarreia e dor abdominal (dose-dependente)', 'Náusea', 'Neuromiopatia com uso crônico/superdosagem', 'Mielossupressão (raro, superdosagem)'],
        monitoramento: ['Função renal e hepática antes do início', 'Revisar interações medicamentosas (CYP3A4) antes de prescrever'],
        alternativas: ['Naproxeno 750 mg na primeira tomada, depois 250 mg 8/8h (AINE, se sem contraindicação)', 'Prednisona 30–35 mg/dia por 5–7 dias (se contraindicação a AINE/colchicina ou DRC)'],
        evidencia: { diretriz: '2020 American College of Rheumatology Guideline for the Management of Gout', sociedade: 'American College of Rheumatology (ACR)', ano: 2020, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Colchicina em baixa dose é 1ª linha estabelecida para crise aguda — esquema validado pelo AGREE Trial' }, citacao: 'FitzGerald JD, Dalbeth N, Mikuls T, et al. Arthritis Care Res (Hoboken). 2020;72(6):744-760. Esquema de baixa dose validado por: Terkeltaub RA et al. Arthritis Rheum. 2010;62(4):1060-1068 (AGREE Trial, n=185) — resposta ≥50% redução da dor: 37,8% baixa dose vs. 32,7% alta dose vs. 15,5% placebo; diarreia 23% vs. 76,9%.', doi: '10.1002/acr.24180' },
      }),
      sug({
        id: 'naproxeno_gota',
        classe_terapeutica: 'Anti-inflamatório não esteroidal (AINE)',
        molecula: 'Naproxeno',
        nome_generico: 'Naproxeno',
        indicacao: 'Tratamento agudo de crise de gota — 1ª linha em paciente sem contraindicação a AINE',
        dose: { dose_padrao: '250 mg', dose_min: '250 mg', dose_max: '750 mg na primeira tomada; depois 750 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '750 mg na primeira tomada; depois 250 mg 8/8h até a crise ceder', duracao: 'Uso em crise, não contínuo', ajuste_renal: 'Evitar se TFG < 30', ajuste_hepatico: 'Evitar em hepatopatia ativa' },
        posologia_completa: 'Naproxeno 750 mg VO na primeira tomada, seguido de 250 mg de 8/8h até a crise ceder (rótulo FDA/DailyMed). Fica acima dos 500 mg/dia da bula brasileira, que só admite exceder com prescrição médica.',
        contraindicacoes: ['Úlcera péptica ativa', 'DRC avançada (TFG < 30)', 'ICC descompensada', 'Hipersensibilidade a AINEs/AAS', 'Uso concomitante de anticoagulante (risco de sangramento)'],
        efeitos_adversos: ['Dispepsia', 'Risco de sangramento GI', 'Nefrotoxicidade', 'Retenção hídrica/piora de HAS'],
        monitoramento: ['Função renal se uso prolongado ou DRC prévia', 'PA em hipertensos'],
        alternativas: ['Colchicina 1 mg + 0,5 mg (esquema de baixa dose)', 'Prednisona 30–35 mg/dia por 5–7 dias (se contraindicação a AINE)'],
        evidencia: { diretriz: '2020 American College of Rheumatology Guideline for the Management of Gout', sociedade: 'American College of Rheumatology (ACR)', ano: 2020, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'AINEs são 1ª linha estabelecida para crise aguda sem contraindicação' }, citacao: 'FitzGerald JD, Dalbeth N, Mikuls T, et al. Arthritis Care Res (Hoboken). 2020;72(6):744-760.', doi: '10.1002/acr.24180' },
      }),
      sug({
        id: 'alopurinol',
        classe_terapeutica: 'Inibidor da xantina oxidase',
        molecula: 'Alopurinol',
        nome_generico: 'Alopurinol',
        indicacao: 'Terapia hipouricemiante (ULT) — indicar se ≥ 2 crises/ano, tofo ou dano radiográfico por gota. Considerar se mais de 1 crise prévia, mesmo infrequente, ou primeira crise com DRC estágio ≥ 3, ácido úrico > 9 mg/dL ou urolitíase. Não tratar hiperuricemia assintomática.',
        dose: { dose_padrao: '100 mg', dose_min: '100 mg', dose_max: '800 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia, titulação gradual a cada 2–4 semanas até meta de ácido úrico < 6 mg/dL (< 5 mg/dL se tofos)', duracao: 'Contínuo', ajuste_renal: 'Iniciar com dose reduzida (50–100 mg) e titular mais lentamente se TFG < 60' },
        posologia_completa: 'Alopurinol 100 mg/dia (50–100 mg se DRC), titulando a cada 2–4 semanas conforme ácido úrico sérico, até meta < 6 mg/dL (< 5 mg/dL em tofos). Preferir iniciar após a crise (bula brasileira). O ACR 2020 admite iniciar durante a crise, em dose baixa e com anti-inflamatório associado; decisão do médico. Quem já usa alopurinol NÃO deve suspendê-lo na crise. Associar profilaxia com colchicina em baixa dose (0,5 mg/dia) nos primeiros 3–6 meses de titulação.',
        contraindicacoes: ['Hipersensibilidade prévia ao alopurinol (risco de DRESS/Stevens-Johnson/necrólise epidérmica tóxica — risco maior em portadores de HLA-B*5801)'],
        efeitos_adversos: ['Rash cutâneo (geralmente leve)', 'Síndrome de hipersensibilidade ao alopurinol (rara, grave — DRESS)', 'Elevação de transaminases', 'Diarreia'],
        monitoramento: ['Ácido úrico sérico a cada 2–4 semanas durante titulação, depois a cada 6 meses', 'Função renal e hepática periódicas', 'HLA-B*5801 antes de iniciar em ascendência do Sudeste Asiático (chinesa Han, coreana, tailandesa) e em afro-americanos (ACR 2020); nos demais, não testar de rotina'],
        alternativas: ['Febuxostate: iniciar com no máximo 40 mg/dia. Evitar se houver doença cardiovascular; se já em uso e com DCV prévia ou evento novo, trocar o hipouricemiante. Disponibilidade no Brasil não confirmada', 'Probenecida (uricosúrico, se TFG preservada e subexcreção de urato)'],
        evidencia: { diretriz: '2020 American College of Rheumatology Guideline for the Management of Gout', sociedade: 'American College of Rheumatology (ACR)', ano: 2020, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'Alopurinol é 1ª linha estabelecida para terapia hipouricemiante (treat-to-target)' }, citacao: 'FitzGerald JD, Dalbeth N, Mikuls T, et al. Arthritis Care Res (Hoboken). 2020;72(6):744-760.', doi: '10.1002/acr.24180' },
      }),
    ],
    nao_farmacologico: [
      'Repouso e elevação do membro afetado durante a crise',
      'Crioterapia local (gelo) na articulação afetada',
      'Redução de peso corporal se sobrepeso/obesidade',
      'Redução de consumo de álcool, especialmente cerveja',
      'Redução de alimentos ricos em purina (carnes vermelhas, frutos do mar) — impacto modesto isolado, mas recomendado como medida geral',
      'Hidratação adequada',
      'Revisar necessidade de diuréticos tiazídicos/de alça em uso crônico (podem ser substituídos se não essenciais)',
    ],
    seguimento: 'Reavaliar resposta ao tratamento agudo em 48–72h. Para terapia hipouricemiante: ácido úrico a cada 2–4 semanas durante titulação, depois semestral após atingir meta.',
    monitorizacao: ['Ácido úrico sérico', 'Função renal', 'Frequência de crises (diário de crises)', 'Presença/evolução de tofos ao exame físico'],
    encaminhamento: 'Reumatologista se: crises recorrentes (≥ 2/ano) apesar de ULT otimizada, tofos extensos, gota de início precoce (< 40 anos), nefrolitíase recorrente, ou dúvida diagnóstica com indicação de artrocentese.',
  },

  // ══════════════════════════════════════════════════════════
  // DRGE — RM-91 (K21)
  // ══════════════════════════════════════════════════════════
  drge: {
    farmacologico: [
      sug({
        id: 'omeprazol',
        classe_terapeutica: 'Inibidor de bomba de prótons (IBP)',
        molecula: 'Omeprazol',
        nome_generico: 'Omeprazol',
        indicacao: 'Tratamento de DRGE — 1ª linha para controle de sintomas e cicatrização de esofagite',
        dose: { dose_padrao: '20 mg', dose_min: '20 mg', dose_max: '40 mg/dia (20 mg 2x/dia)', unidade: 'mg', via: 'Oral', frequencia: '1x/dia, 30–60 min antes do café da manhã', duracao: '4–8 semanas (sintomas típicos); reavaliar manutenção após esse período', ajuste_hepatico: 'Reduzir dose em hepatopatia grave' },
        posologia_completa: 'Omeprazol 20 mg VO 1x/dia, 30–60 minutos antes do desjejum, por 4–8 semanas. Se resposta parcial, dobrar para 20 mg 2x/dia (antes do café e antes do jantar). Reavaliar necessidade de manutenção contínua ou "sob demanda" após controle inicial.',
        contraindicacoes: ['Hipersensibilidade a IBP', 'Uso concomitante de nelfinavir ou rilpivirina (interação)'],
        efeitos_adversos: ['Cefaleia', 'Diarreia ou constipação', 'Uso prolongado (> 1 ano): risco aumentado de fratura óssea, deficiência de B12/magnésio, infecção entérica (incluindo C. difficile), nefrite intersticial (raro)'],
        monitoramento: ['Reavaliar necessidade de uso contínuo vs. "sob demanda" após controle inicial', 'Considerar magnésio/B12 em uso muito prolongado (> 1 ano) ou em idosos'],
        alternativas: ['Pantoprazol 40 mg/dia (perfil similar, menos interações via CYP2C19)', 'Famotidina 20–40 mg à noite (antagonista H2 — adjuvante para sintomas noturnos refratários ao IBP, ou alternativa de curto prazo)'],
        evidencia: { diretriz: 'ACG Clinical Guideline for the Diagnosis and Management of Gastroesophageal Reflux Disease', sociedade: 'American College of Gastroenterology (ACG)', ano: 2022, nivel_evidencia: { nivel: 'A', grau: 'I', descricao: 'IBP é 1ª linha estabelecida para DRGE, com ECRs robustos' }, citacao: 'Katz PO, Dunbar KB, Schnoll-Sussman FH, Greer KB, Yadlapati R, Spechler SJ. Am J Gastroenterol. 2022;117(1):27-56. Diretriz brasileira: Federação Brasileira de Gastroenterologia (FBG), Arq Gastroenterol, 2024 (doi: 10.1590/S0004-2803.24612023-154).', doi: '10.14309/ajg.0000000000001538' },
      }),
    ],
    nao_farmacologico: [
      'Elevação da cabeceira da cama (15–20 cm)',
      'Evitar deitar nas 2–3 horas após as refeições',
      'Redução de peso corporal se sobrepeso/obesidade',
      'Evitar refeições volumosas; preferir porções menores e mais frequentes',
      'Reduzir/evitar gatilhos individuais: café, álcool, chocolate, menta, alimentos gordurosos/picantes, bebidas gaseificadas',
      'Cessação do tabagismo',
      'Evitar roupas apertadas na região abdominal',
    ],
    seguimento: 'Reavaliar resposta em 4–8 semanas de IBP. Esofagite erosiva grau C ou D de Los Angeles: manter IBP contínuo ou avaliar cirurgia. Sintomas clássicos resolvidos após 8 semanas, sem esofagite grave nem Barrett: tentar suspender ou usar sob demanda. Sem resposta em 8 semanas: endoscopia, de preferência 2–4 semanas após suspender o IBP. Procinético não é indicado na DRGE, salvo gastroparesia comprovada. Sintomas refratários ou sinais de alarme: encaminhar para endoscopia digestiva alta antes de escalar tratamento.',
    monitorizacao: ['Resposta sintomática (frequência/intensidade de pirose e regurgitação)', 'Sinais de alarme a cada consulta (disfagia, perda de peso, sangramento)', 'Reavaliar indicação de manutenção contínua vs. sob demanda após controle inicial'],
    encaminhamento: 'Gastroenterologista/endoscopia digestiva alta se: sinais de alarme (disfagia, odinofagia, perda de peso, sangramento, idade > 60 com sintomas novos), falha a IBP em dose otimizada por 8 semanas, sintomas atípicos predominantes, ou consideração de tratamento cirúrgico (refratariedade, dependência de IBP em jovens).',
  },
};

// ─── ELEGIBILIDADE DO PROTOCOLO BASE (RM-108, G9-04) ──────────
//
// Antes só as moléculas da EXPANSÃO por classe eram filtradas; as do protocolo
// curado entravam na prescrição mesmo contraindicadas (amoxicilina em alérgico a
// penicilina, enalapril em gestante, metformina com TFG 10). Agora todo item do
// plano passa por `filtrarPlanoPorPaciente`; o que cai vai para
// `opcoes_excluidas` com o motivo, e só volta por decisão explícita do médico.

const semAcento = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Grupos de reatividade. O critério é conservador: alergia a qualquer membro retira os
 * demais do plano automático. NÃO afirma que a reação cruzada ocorrerá, apenas que ela
 * não foi descartada — por isso o motivo pede avaliação do médico.
 */
const GRUPOS_ALERGIA: { rotulo: string; membros: RegExp }[] = [
  { rotulo: 'betalactâmicos', membros: /penicil|benzetacil|beta ?lactam|(amoxi|ampi|oxa|pipera|ticar|dicloxa)cilina|clavulan|sulbactam|tazobactam|\bcef|cefalospor|penem|aztreonam/ },
  { rotulo: 'AINE/salicilatos', membros: /\baines?\b|anti ?inflamatorio|salicil|\baas\b|aspirina|naproxeno|profeno|diclofenaco|aceclofenaco|cetorolaco|trometamina|oxicam|coxibe?\b|nimesulida|indometacina|mefenamico|etodolaco/ },
  { rotulo: 'IECA', membros: /\biecas?\b|enzima conversora|pril\b/ },
  { rotulo: 'BRA', membros: /\bbras?\b|sartana?\b/ },
  { rotulo: 'estatinas', membros: /estatina/ },
  { rotulo: 'sulfonamidas', membros: /\bsulfas?\b|sulfon|sulfa(met|dia|sal)|bactrim|tiazid|clortalidona|indapamida|furosemida|bumetanida|glic(azida|lazida)|glibenclamida|glimepirida|glipizida|celecoxibe/ },
  { rotulo: 'inibidores de bomba de prótons', membros: /\bibps?\b|bomba de protons|prazol\b/ },
  { rotulo: 'triptanas', membros: /triptan/ },
  { rotulo: 'iSGLT2', membros: /sglt|gliflozina/ },
  { rotulo: 'iDPP-4', membros: /dpp ?4|gliptina/ },
];
/** "prazol" também encerra antifúngicos/antiparasitários e benzodiazepínicos (não são IBP). */
const NAO_IBP = /(alprazol|albendazol|aripiprazol)/;

const SEM_ALERGIA = /^(nao(?! ester)|nega|negou|nenhuma?|nada|sem|nkda|nda|desconhece)\b/;

const nomesDaEntidade = (e: DrugEntity): string[] =>
  [e.activeIngredient.name, ...(e.activeIngredient.sinonimos ?? [])].map(semAcento);

/** Moléculas que o texto da alergia identifica na base (nome, sinônimo ou marca comercial). */
function entidadesDaAlergia(texto: string): DrugEntity[] {
  const alvo = semAcento(texto);
  const porNome = drugRepository.getAll().filter((e) => nomesDaEntidade(e).some((n) => n.length >= 3 && (n === alvo || new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(alvo))));
  return porNome.length ? porNome : [...drugRepository.getByActiveIngredient(texto), ...drugRepository.getByBrand(texto)];
}

const grupoDe = (texto: string) => GRUPOS_ALERGIA.filter((g) => g.membros.test(texto) && !(g.rotulo.startsWith('inibidores') && NAO_IBP.test(texto)));

function motivoAlergia(sug: TherapeuticSuggestion, entidades: DrugEntity[], alergias: string[]): string | null {
  const itemTexto = [sug.molecula, sug.nome_generico, sug.classe_terapeutica, ...entidades.flatMap(nomesDaEntidade)].map(semAcento).join(' | ');
  const classesItem = new Set(entidades.map((e) => classKeyOf(e.therapeuticClass)).filter(Boolean));
  for (const bruto of alergias) {
    const alergia = semAcento(bruto);
    if (!alergia || SEM_ALERGIA.test(alergia)) continue;
    const alergenos = entidadesDaAlergia(bruto);
    const nomes = [...alergenos.flatMap(nomesDaEntidade), ...(alergia.length >= 4 ? [alergia] : [])];
    if (nomes.some((n) => n.length >= 3 && itemTexto.split(' | ').some((t) => t === n || t.split(/[ /+]+/).includes(n)))) {
      return `Alergia registrada na anamnese a "${bruto}" (mesmo princípio ativo)`;
    }
    const textoAlergia = [alergia, ...alergenos.flatMap((e) => [...nomesDaEntidade(e), semAcento(e.therapeuticClass)])].join(' | ');
    const grupo = grupoDe(textoAlergia).find((g) => g.membros.test(itemTexto));
    if (grupo) return `Alergia registrada na anamnese a "${bruto}" — mesmo grupo (${grupo.rotulo}): reatividade cruzada não descartada, avaliar antes de usar`;
    if (alergenos.some((e) => { const k = classKeyOf(e.therapeuticClass); return k !== null && classesItem.has(k); })) {
      return `Alergia registrada na anamnese a "${bruto}" — mesma classe terapêutica: reatividade cruzada não descartada, avaliar antes de usar`;
    }
  }
  return null;
}

/** Contraindicações escritas na própria sugestão, confrontadas com os dados do paciente. */
function motivoContraindicacaoCurada(sug: TherapeuticSuggestion, ctx: EligibilityContext): string | null {
  const emUso = (ctx.medicamentosEmUso ?? []).map((m) => semAcento(m).split(/[ ,(]/)[0]).filter((m) => m.length >= 5);
  for (const texto of sug.contraindicacoes) {
    const t = semAcento(texto);
    // Trimestre não é coletado na anamnese: restrição de um trimestre vale para toda gestante.
    if (ctx.gestante && /\bgravidez\b|\bgestacao\b|\bgestante/.test(t)) return `Contraindicado na gestação (${texto})`;
    if (ctx.lactante && /lacta|amamenta/.test(t)) return `Contraindicado na lactação (${texto})`;
    const tfg = /tfg\s*<\s*(\d+)/.exec(t);
    if (tfg && ctx.tfg !== undefined && ctx.tfg < Number(tfg[1])) return `Contraindicado com TFG ${ctx.tfg} (${texto})`;
    if (/hepatopatia|insuficiencia hepatica|coma hepatico/.test(t) && (ctx.childPugh === 'C' || (ctx.childPugh === 'B' && /ativa/.test(t)))) {
      return `Contraindicado em Child-Pugh ${ctx.childPugh} (${texto})`;
    }
    const conflito = /^uso /.test(t) ? emUso.find((m) => t.includes(m)) : undefined;
    if (conflito) return `Interação contraindicada com "${conflito}" em uso (${texto})`;
  }
  return null;
}

/** Plano com avisos sobre o que a elegibilidade NÃO conseguiu avaliar (campo aditivo). */
export type PlanoTerapeuticoFiltrado = TherapeuticPlan & { avisos_elegibilidade?: string[] };

/**
 * Aplica alergia (molécula, grupo e classe), gestação, lactação, TFG, função hepática e
 * interação contraindicada a TODOS os itens do plano. Exportada para que a prescrição
 * possa reaplicar o mesmo filtro a um plano salvo/editado.
 */
export function filtrarPlanoPorPaciente(plan: TherapeuticPlan, ctx?: EligibilityContext): PlanoTerapeuticoFiltrado {
  if (!ctx) return plan;
  const alergias = ctx.alergias ?? [];
  const excluidas = [...(plan.opcoes_excluidas ?? [])];
  const farmacologico = plan.farmacologico.filter((sug) => {
    const entidades = drugRepository.getByActiveIngredient(sug.molecula);
    // As alergias são avaliadas por `motivoAlergia` (palavra inteira, marca e grupo).
    const ctxSemAlergia: EligibilityContext = { ...ctx, alergias: undefined };
    const motivo = motivoAlergia(sug, entidades, alergias)
      ?? motivoContraindicacaoCurada(sug, ctx)
      // RM-110: PCDT/MS 2025 — evitar diurético tiazídico na gestante com hipertensão prévia.
      ?? (ctx.gestante && /tiazid|clortalidona|indapamida/.test(semAcento(`${sug.classe_terapeutica} ${sug.molecula}`)) ? 'Evitar iniciar na gestação (diurético tiazídico — PCDT/MS 2025). As fontes divergem: a FEBRASGO 2025 admite manter em quem já usava' : null)
      // RM-110: a diretriz de IC contraindica o antagonista mineralocorticoide na gestação (na lactação, a espironolactona pode ser considerada).
      ?? (ctx.gestante && /espironolactona|eplerenona|finerenona|mineralocorticoide|antagonista da aldosterona/.test(semAcento(`${sug.classe_terapeutica} ${sug.molecula}`)) ? 'Contraindicado na gestação (antagonista mineralocorticoide — Diretriz Brasileira de IC 2026)' : null)
      ?? entidades.map((e) => isEligible(e, ctxSemAlergia)).find((r) => !r.eligible)?.reason;
    if (!motivo) return true;
    excluidas.push({ molecula: sug.molecula, classe_terapeutica: sug.classe_terapeutica, motivo });
    return false;
  });

  const avisos: string[] = [];
  for (const a of alergias) {
    const t = semAcento(a);
    if (t && !SEM_ALERGIA.test(t) && !entidadesDaAlergia(a).length && !grupoDe(t).length) {
      avisos.push(`Alergia "${a}" não reconhecida na base: NÃO foi cruzada com as opções do plano.`);
    }
  }
  if (plan.farmacologico.length > 0 && farmacologico.length === 0) {
    avisos.push('Nenhuma opção farmacológica cadastrada é elegível para este paciente: definir alternativa individualizada.');
  }
  return {
    ...plan,
    farmacologico,
    opcoes_excluidas: excluidas.length ? excluidas : undefined,
    ...(avisos.length ? { avisos_elegibilidade: avisos } : {}),
  };
}

// ─── RM-110: HIPERTENSÃO NA GESTANTE E NA LACTANTE ────────────
// Planos próprios: NÃO passam pela expansão por classe (que traria IECA/BRA/tiazídico).
// Fontes: DBHA 2025 (10.36660/abc.20250624); PCDT/MS de HAS (Portaria SECTICS/MS 49/2025, Quadros 16 e 17);
// FEBRASGO 2025 (Femina 53(2):117-23); Ávila WS, Arq Bras Cardiol 2026;123(8):e20260047 (revisão).
// Labetalol fica de fora: não está disponível no Brasil (DBHA 2025).

const EV_GESTANTE: TherapeuticSuggestion['evidencia'] = {
  diretriz: 'Diretriz Brasileira de Hipertensão Arterial – 2025', sociedade: 'SBC/SBN/SBH', ano: 2025,
  nivel_evidencia: { nivel: 'C', grau: 'I', descricao: 'Classe I, nível C é da ESC 2024. A DBHA 2025 usa outro sistema (GRADE): recomendação forte, certeza baixa. Doses: PCDT/MS 2025 e FEBRASGO 2025.' },
  citacao: 'Arq Bras Cardiol. 2025;122(9):e20250624. PCDT de HAS, Portaria SECTICS/MS 49/2025. Femina. 2025;53(2):117-23.', doi: '10.36660/abc.20250624',
};
const EV_LACTANTE: TherapeuticSuggestion['evidencia'] = {
  diretriz: 'Diretriz Brasileira de Hipertensão Arterial – 2025', sociedade: 'SBC/SBN/SBH', ano: 2025,
  nivel_evidencia: { nivel: 'C', grau: 'Consenso', descricao: 'O nível C e o termo Consenso são rótulos do sistema: o Quadro 10.3 da DBHA 2025 (aleitamento) não traz graduação. Doses do puerpério: FEBRASGO 2025.' },
  citacao: 'Arq Bras Cardiol. 2025;122(9):e20250624. Femina. 2025;53(2):117-23.', doi: '10.36660/abc.20250624',
};
const PRIORIDADE_PERFIL = (motivo: string): TherapeuticSuggestion['prioridade'] =>
  ({ tier: 'primeira_linha', motivo, fatores_considerados: ['indicacao_condicao', 'evidencia_diretriz'], evidencia_status: 'diretriz_estruturada', evidencia_escopo: 'molecula' });

const PLANOS_HAS_POR_PERFIL: Record<'gestante' | 'lactante', Omit<TherapeuticPlan, 'diagnostico_selecionado' | 'preferencia_laboratorio'>> = {
  gestante: {
    farmacologico: [
      sug({
        id: 'metildopa_gestante', classe_terapeutica: 'Agonista alfa-2 central', molecula: 'Metildopa', nome_generico: 'Metildopa',
        indicacao: 'Hipertensão na gestação — 1ª escolha com PA ≥ 140/90 mmHg persistente',
        dose: { dose_padrao: '250 mg', dose_min: '750 mg/dia', dose_max: '2.000 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '8/8h', duracao: 'Durante a gestação, com reavaliação' },
        posologia_completa: 'Metildopa 250 mg — 1 comprimido de 8/8h.',
        nota_de_dose: 'Ajustar conforme a PA até 2.000 mg/dia, em 2 a 4 tomadas. Acima disso há risco de hipotensão postural.',
        contraindicacoes: ['Hepatite ou cirrose ativa', 'Uso de IMAO', 'Feocromocitoma', 'Depressão grave'],
        efeitos_adversos: ['Sonolência', 'Hipotensão postural', 'Anemia hemolítica'],
        monitoramento: ['PA e sinais de pré-eclâmpsia', 'Humor, sobretudo após o parto'],
        alternativas: ['Nifedipino de ação prolongada', 'Anlodipino'],
        evidencia: EV_GESTANTE, prioridade: PRIORIDADE_PERFIL('1ª linha na hipertensão da gestação (DBHA 2025; FEBRASGO 2025).'),
      }),
      sug({
        id: 'nifedipino_gestante', classe_terapeutica: 'Bloqueador de Canal de Cálcio (BCC)', molecula: 'Nifedipino', nome_generico: 'Nifedipino (ação prolongada)',
        indicacao: 'Hipertensão na gestação — alternativa à metildopa ou associado a ela',
        dose: { dose_padrao: '20 mg', dose_min: '20 mg/dia', dose_max: '60 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '12/12h', duracao: 'Durante a gestação, com reavaliação' },
        posologia_completa: 'Nifedipino Retard 20 mg — 1 comprimido de 12/12h, engolido inteiro.',
        nota_de_dose: 'Antes de 20 semanas: a bula do Adalat contraindica, e o PCDT/MS 2025 repete essa contraindicação; DBHA e FEBRASGO 2025 não trazem a restrição. Decisão do médico.',
        contraindicacoes: ['Choque cardiogênico', 'Estenose aórtica grave', 'Uso de rifampicina'],
        efeitos_adversos: ['Cefaleia', 'Rubor facial', 'Edema de tornozelo'],
        monitoramento: ['PA', 'Idade gestacional: antes de 20 semanas, as fontes divergem'],
        alternativas: ['Anlodipino (não associar os dois)'],
        evidencia: EV_GESTANTE, prioridade: PRIORIDADE_PERFIL('1ª linha na hipertensão da gestação, em forma de ação prolongada (DBHA 2025; FEBRASGO 2025).'),
      }),
      sug({
        id: 'anlodipino_gestante', classe_terapeutica: 'Bloqueador de Canal de Cálcio (BCC)', molecula: 'Anlodipino', nome_generico: 'Besilato de Anlodipino',
        indicacao: 'Hipertensão na gestação — quando não houver nifedipino ou ele não for tolerado',
        dose: { dose_padrao: '5 mg', dose_min: '5 mg/dia', dose_max: '10 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Durante a gestação, com reavaliação' },
        posologia_completa: 'Anlodipino 5 mg — 1 comprimido 1x/dia.',
        nota_de_dose: 'Pode subir para 10 mg/dia. Não associar ao nifedipino.',
        contraindicacoes: ['Choque cardiogênico', 'Estenose aórtica grave'],
        efeitos_adversos: ['Edema de tornozelo', 'Cefaleia'],
        monitoramento: ['PA'],
        alternativas: ['Nifedipino de ação prolongada'],
        evidencia: EV_GESTANTE, prioridade: PRIORIDADE_PERFIL('1ª linha pela DBHA 2025, com menos dados que o nifedipino. Na FEBRASGO 2025 aparece só no quadro de doses.'),
      }),
    ],
    nao_farmacologico: [
      'PA de 160 mmHg ou mais: não usar só medida não medicamentosa',
      'Medir a PA em casa e anotar',
      'Orientar sinais de alarme: dor de cabeça forte, alteração visual, dor no alto do abdome, falta de ar',
    ],
    seguimento: 'Tratar com PA ≥ 140/90 mmHg persistente; meta: abaixo de 140/90 mmHg (ESC 2024; FEBRASGO 2025), sem PAD abaixo de 80 (ISH 2026). O PCDT/MS 2025 aceita PAS 120–160 e PAD 80–110, em torno de 85; a DBHA 2025, 120–160/80–100. A DBHA 2025 admite começar só acima de 150–160/100–110 (recomendação fraca). Se um medicamento não bastar, associar metildopa e bloqueador de canal de cálcio. Se a paciente usa IECA, BRA, espironolactona ou atenolol, substituir já; não apenas suspender.',
    monitorizacao: ['PA', 'Proteinúria', 'Hemograma com plaquetas, creatinina e transaminases', 'Crescimento fetal'],
    encaminhamento: 'Pré-natal de alto risco. PA ≥ 160/110 mmHg por mais de 15 minutos ou sinais de alarme: emergência obstétrica, encaminhar imediatamente.',
  },
  lactante: {
    farmacologico: [
      sug({
        id: 'nifedipino_lactante', classe_terapeutica: 'Bloqueador de Canal de Cálcio (BCC)', molecula: 'Nifedipino', nome_generico: 'Nifedipino (ação prolongada)',
        indicacao: 'Hipertensão durante a amamentação — opção priorizada pelo PCDT/MS 2025',
        dose: { dose_padrao: '20 mg', dose_min: '20 mg/dia', dose_max: '60 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '12/12h', duracao: 'Com reavaliação no puerpério' },
        posologia_completa: 'Nifedipino Retard 20 mg — 1 comprimido de 12/12h, engolido inteiro.',
        nota_de_dose: 'A bula do Adalat não recomenda na amamentação; a DBHA 2025 permite. O PCDT/MS 2025 prioriza no puerpério, mas repete a contraindicação da bula. Decisão do médico.',
        contraindicacoes: ['Choque cardiogênico', 'Estenose aórtica grave', 'Uso de rifampicina'],
        efeitos_adversos: ['Cefaleia', 'Rubor facial', 'Edema de tornozelo'],
        monitoramento: ['PA'], alternativas: ['Enalapril', 'Anlodipino'],
        evidencia: EV_LACTANTE, prioridade: PRIORIDADE_PERFIL('Permitido no aleitamento e priorizado no puerpério (DBHA 2025; PCDT/MS 2025).'),
      }),
      sug({
        id: 'enalapril_lactante', classe_terapeutica: 'Inibidor da Enzima Conversora de Angiotensina (IECA)', molecula: 'Enalapril', nome_generico: 'Maleato de Enalapril',
        indicacao: 'Hipertensão durante a amamentação',
        dose: { dose_padrao: '10 mg', dose_min: '10 mg/dia', dose_max: '40 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Com reavaliação no puerpério', ajuste_renal: 'TFG < 30: iniciar com 2,5 mg' },
        posologia_completa: 'Enalapril 10 mg — 1 comprimido 1x/dia.',
        nota_de_dose: 'Até 40 mg/dia, em 1 ou 2 tomadas. Bebê prematuro ou com poucas semanas: decidir com o pediatra.',
        contraindicacoes: ['Nova gravidez', 'Angioedema prévio por IECA', 'Estenose bilateral de artéria renal', 'Potássio acima de 5,5 mEq/L'],
        efeitos_adversos: ['Tosse seca', 'Hipotensão', 'Hipercalemia', 'Angioedema'],
        monitoramento: ['Potássio e creatinina em 2 a 4 semanas', 'PA', 'Contracepção: o IECA é contraindicado se engravidar'],
        alternativas: ['Captopril', 'Nifedipino de ação prolongada'],
        evidencia: EV_LACTANTE, prioridade: PRIORIDADE_PERFIL('Permitido no aleitamento sem restrição (DBHA 2025).'),
      }),
      sug({
        id: 'captopril_lactante', classe_terapeutica: 'Inibidor da Enzima Conversora de Angiotensina (IECA)', molecula: 'Captopril', nome_generico: 'Captopril',
        indicacao: 'Hipertensão durante a amamentação — alternativa ao enalapril (não associar)',
        dose: { dose_padrao: '25 mg', dose_min: '50 mg/dia', dose_max: '150 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '12/12h', duracao: 'Com reavaliação no puerpério' },
        posologia_completa: 'Captopril 25 mg — 1 comprimido de 12/12h.',
        nota_de_dose: 'De 50 a 150 mg/dia, de 12/12h ou 8/8h. Bebê prematuro ou com poucas semanas: decidir com o pediatra.',
        contraindicacoes: ['Nova gravidez', 'Angioedema prévio por IECA', 'Estenose bilateral de artéria renal', 'Potássio acima de 5,5 mEq/L'],
        efeitos_adversos: ['Tosse seca', 'Hipotensão', 'Hipercalemia', 'Angioedema'],
        monitoramento: ['Potássio e creatinina em 2 a 4 semanas', 'PA', 'Contracepção: o IECA é contraindicado se engravidar'],
        alternativas: ['Enalapril', 'Nifedipino de ação prolongada'],
        evidencia: EV_LACTANTE, prioridade: PRIORIDADE_PERFIL('Permitido no aleitamento sem restrição (DBHA 2025).'),
      }),
      sug({
        id: 'anlodipino_lactante', classe_terapeutica: 'Bloqueador de Canal de Cálcio (BCC)', molecula: 'Anlodipino', nome_generico: 'Besilato de Anlodipino',
        indicacao: 'Hipertensão durante a amamentação — sobretudo se já usava na gestação',
        dose: { dose_padrao: '5 mg', dose_min: '2,5 mg/dia', dose_max: '10 mg/dia', unidade: 'mg', via: 'Oral', frequencia: '1x/dia', duracao: 'Com reavaliação no puerpério' },
        posologia_completa: 'Anlodipino 5 mg — 1 comprimido 1x/dia.',
        nota_de_dose: 'Não associar ao nifedipino. A DBHA 2025 classifica como incerto, aparentemente seguro.',
        contraindicacoes: ['Choque cardiogênico', 'Estenose aórtica grave'],
        efeitos_adversos: ['Edema de tornozelo', 'Cefaleia'],
        monitoramento: ['PA'], alternativas: ['Nifedipino de ação prolongada'],
        evidencia: EV_LACTANTE, prioridade: PRIORIDADE_PERFIL('Aparentemente seguro no aleitamento (DBHA 2025); mantido se já em uso (PCDT/MS 2025).'),
      }),
    ],
    nao_farmacologico: [
      'Manter a amamentação: com os medicamentos deste plano, os benefícios superam os riscos',
      'Medir a PA em casa e anotar',
      'Restrição de sódio e atividade física conforme a recuperação do parto',
    ],
    seguimento: 'Meta no puerpério: PA < 140/90 mmHg; reduzir ou suspender se cair para < 110 e/ou 70 mmHg. Evitar BRA, clonidina, atenolol e clortalidona. A metildopa é compatível, mas deixa de ser a preferida após o parto (sintomas depressivos): considerar troca. Reavaliar entre 7 e 10 dias após o parto (RBEHG 2025).',
    monitorizacao: ['PA', 'Creatinina e potássio se usar IECA', 'Humor, se usar metildopa', 'Ganho de peso e sonolência do bebê'],
    encaminhamento: 'PA ≥ 160/110 mmHg, dor de cabeça forte, alteração visual ou convulsão no pós-parto: emergência. Cardiologista se a PA continuar alta após o puerpério.',
  },
};

// ─── FUNÇÃO PRINCIPAL ─────────────────────────────────────────

export function getTherapeuticForCondition(
  conditionId: string,
  diagnosticoSelecionado: string,
  eligibilityContext?: EligibilityContext,
): PlanoTerapeuticoFiltrado | null {
  const protocolo = PROTOCOLOS[conditionId];
  if (!protocolo) return null;

  const basePlan: TherapeuticPlan = {
    diagnostico_selecionado: diagnosticoSelecionado,
    preferencia_laboratorio: 'sem_preferencia',
    ...protocolo,
  };

  // Cobertura de recomendação: expande a conduta com moléculas elegíveis da
  // mesma classe terapêutica já citada no protocolo, descobertas via
  // drugRepository (pharma-core). O filtro por paciente vem ao final e vale para todos.
  const { plan: expandedPlan, excluded } = expandTherapeuticPlan(basePlan, conditionId, eligibilityContext);

  // RM-26: prioriza clinicamente o conjunto elegível (não remove nada) e
  // anexa as opções excluídas (Nível 4, com motivo) para rastreabilidade.
  const prioritizedPlan = prioritizeTherapeuticPlan(expandedPlan, conditionId, eligibilityContext);
  const plano = filtrarPlanoPorPaciente({ ...prioritizedPlan, opcoes_excluidas: excluded.length ? excluded : undefined }, eligibilityContext);

  // RM-110: gestante e lactante com hipertensão recebem plano próprio (gestante tem precedência).
  const perfil = conditionId !== 'has' ? null : eligibilityContext?.gestante ? 'gestante' : eligibilityContext?.lactante ? 'lactante' : null;
  if (!perfil) return plano;
  const proprio = filtrarPlanoPorPaciente(
    { diagnostico_selecionado: diagnosticoSelecionado, preferencia_laboratorio: 'sem_preferencia', ...PLANOS_HAS_POR_PERFIL[perfil] },
    eligibilityContext,
  );
  // O que o plano geral ofereceria e ficou de fora continua rastreável, com motivo.
  const vistas = new Set([...proprio.farmacologico, ...(proprio.opcoes_excluidas ?? [])].map((s) => semAcento(s.molecula)));
  const foraDoPlano = [
    ...(plano.opcoes_excluidas ?? []),
    ...plano.farmacologico.map((s) => ({ molecula: s.molecula, classe_terapeutica: s.classe_terapeutica, motivo: perfil === 'gestante' ? 'Fora do plano de hipertensão na gestação (DBHA 2025; PCDT/MS 2025)' : 'Fora do plano de hipertensão na lactação (DBHA 2025; PCDT/MS 2025)' })),
  ].filter((o) => { const m = semAcento(o.molecula); if (vistas.has(m)) return false; vistas.add(m); return true; });
  return { ...proprio, opcoes_excluidas: [...(proprio.opcoes_excluidas ?? []), ...foraDoPlano] };
}

// ─── Cross-engine: Evidence + Conflict + Registry integration ─

import { EVIDENCE_DB } from './evidence-engine';
import { detectarConflitos, buscarConflitoClasse } from './guideline-conflict-engine';
import { listarRecomendacoes } from './recommendation-registry';

export interface SugestaoTerapeuticaEnriquecida {
  molecula: string;
  classe_terapeutica: string;
  conflitos: ReturnType<typeof detectarConflitos>;
  conflitos_classe: ReturnType<typeof buscarConflitoClasse>;
  uso_historico: number;
  nivel_evidencia_disponivel: string;
}

export function enriquecerSugestao(
  molecula: string,
  classe_terapeutica: string,
  diagnostico_id: string,
): SugestaoTerapeuticaEnriquecida {
  const conflitos       = detectarConflitos(diagnostico_id);
  const conflitos_classe = buscarConflitoClasse(classe_terapeutica);

  const historico = listarRecomendacoes({ molecula });
  const uso_historico = historico.length;

  const diagEv = EVIDENCE_DB.find(d =>
    d.cid10 === diagnostico_id ||
    d.nome.toLowerCase().includes(diagnostico_id.toLowerCase())
  );

  let nivel_evidencia_disponivel = 'Sem evidência indexada';
  if (diagEv) {
    for (const dir of diagEv.diretrizes) {
      for (const ter of dir.terapias) {
        if (ter.nome.toLowerCase().includes(molecula.toLowerCase())) {
          nivel_evidencia_disponivel = `Nível ${ter.estudos[0]?.nivel ?? 'B'} (${dir.sigla})`;
          break;
        }
      }
    }
  }

  return { molecula, classe_terapeutica, conflitos, conflitos_classe, uso_historico, nivel_evidencia_disponivel };
}
