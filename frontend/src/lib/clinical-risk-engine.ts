// ============================================================
// PRESCREVE-AI — Clinical Risk Engine (CAMADA 4)
// Avaliação multidimensional de risco clínico por paciente
// CV · Renal · Hemorrágico · Farmacológico · Interação · Terapêutico
// ============================================================

'use client';

import type { Anamnesis } from './types';
import type { TherapeuticSuggestion } from './types';
import { stripAccents } from './safety-rules';
import { reconhecerMarca } from './marcas';
import { funcaoRenalDaAnamnese } from './receita-fluxo';
import { mencionado } from './clinical-decision-support';

// RM-52 (RM41-022): antes era `'baixo' | 'moderado' | 'alto' | 'muito_alto'`
// — divergia do enum `NivelRisco` real do Prisma
// (`baixo | intermediario | alto | muito_alto | critico`, ver
// `backend/prisma/schema.prisma`), validado por `@IsEnum` no DTO
// (`RiskScorePayloadDto.risco_global`). Um `risco_global: 'moderado'`
// enviado ao backend seria REJEITADO (400) por não existir no enum real —
// hoje isso é latente (nenhum fluxo ainda envia risk score ao backend,
// RM41-023), mas quebraria no dia em que essa persistência for ligada.
// Renomeado para `'intermediario'` (mesmo texto do Prisma) e adicionado
// `'critico'` (valor do backend que o frontend não modelava).
export type NivelRisco = 'baixo' | 'intermediario' | 'alto' | 'muito_alto' | 'critico';

export interface DimensaoRisco {
  nivel: NivelRisco;
  score: number;           // 0–100
  fatores: string[];       // fatores que elevaram o risco
  protecoes: string[];     // fatores que reduziram o risco
  acoes: string[];         // recomendações de manejo
  /** RM-108: dados sem os quais um nível "baixo" não pode ser afirmado. Vazio/ausente = nada faltando. */
  dados_ausentes?: string[];
}

export interface AvaliacaoRiscoClinico {
  paciente_id?: string;
  timestamp: string;

  // Dimensões independentes
  risco_cardiovascular: DimensaoRisco & { fatores_majorantes?: string[] };
  risco_renal: DimensaoRisco;
  risco_hemorragico: DimensaoRisco;
  risco_farmacologico: DimensaoRisco;
  risco_interacao: DimensaoRisco;
  risco_terapeutico: DimensaoRisco;

  // Consolidado
  risco_global: NivelRisco;
  score_global: number;    // média ponderada 0–100
  alerta_vermelho: boolean;
  justificativa_global: string;
  recomendacoes_prioritarias: string[];
}

// ──────────────────────────────────────────────────────────────
// Helpers internos
// ──────────────────────────────────────────────────────────────

function nivelPorScore(score: number): NivelRisco {
  if (score >= 75) return 'muito_alto';
  if (score >= 50) return 'alto';
  if (score >= 25) return 'intermediario';
  return 'baixo';
}

function temComorbidade(anamnese: Anamnesis, ...termos: string[]): boolean {
  // RM-108: palavra inteira e fora de negação. Antes, "nega diabetes" somava diabetes e "busca" continha "sca".
  const texto = [...(anamnese.comorbidades ?? []), anamnese.hpp ?? '', anamnese.hda ?? ''].join('. ');
  return mencionado(texto, ...termos);
}

function idade(anamnese: Anamnesis): number | undefined {
  // RM-108: o campo próprio vale primeiro; antes ele era ignorado e a idade só vinha do texto livre.
  if (anamnese.idade !== undefined) return anamnese.idade;
  const match = `${anamnese.hpp ?? ''} ${anamnese.hda ?? ''}`.match(/(\d{1,3})\s*anos\s+de\s+idade|(?:paciente|homem|mulher|idade)[^.;\d]{0,20}(\d{1,3})\s*anos/i);
  return match ? parseInt(match[1] ?? match[2]) : undefined;
}

const SEM_MEDICAMENTO = 'medicamentos do plano (ainda não escolhidos)';

/** Dimensões em nível "baixo" sem os dados necessários para afirmar isso. */
export function dadosQueFaltam(avaliacao: AvaliacaoRiscoClinico): string[] {
  const dims = [
    avaliacao.risco_cardiovascular, avaliacao.risco_renal, avaliacao.risco_hemorragico,
    avaliacao.risco_farmacologico, avaliacao.risco_interacao, avaliacao.risco_terapeutico,
  ];
  return [...new Set(dims.flatMap(d => d.dados_ausentes ?? []))];
}

// ──────────────────────────────────────────────────────────────
// RISCO CARDIOVASCULAR
// ──────────────────────────────────────────────────────────────

function avaliarRiscoCV(anamnese: Anamnesis): AvaliacaoRiscoClinico['risco_cardiovascular'] {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  const sv = anamnese.sinais_vitais;
  const lab = anamnese.laboratorio;
  const anos = idade(anamnese);

  // Fatores de risco major
  if (temComorbidade(anamnese, 'diabetes', 'dm2')) { fatores.push('Diabetes mellitus tipo 2'); score += 20; }
  if (temComorbidade(anamnese, 'iam', 'infarto', 'sca', 'síndrome coronariana', 'coronariopatia')) { fatores.push('Doença coronariana estabelecida'); score += 35; }
  if (temComorbidade(anamnese, 'avc', 'acidente vascular', 'ait')) { fatores.push('AVC/AIT prévio'); score += 30; }
  if (temComorbidade(anamnese, 'insuficiência cardíaca', 'icc', 'ic ')) { fatores.push('Insuficiência cardíaca'); score += 25; }
  if (temComorbidade(anamnese, 'hipertensão', 'has')) { fatores.push('Hipertensão arterial sistêmica'); score += 15; }
  if (temComorbidade(anamnese, 'dislipidemia', 'hipercolesterol')) { fatores.push('Dislipidemia'); score += 10; }
  if (temComorbidade(anamnese, 'fibrilação atrial', 'fa ', 'flutter atrial')) { fatores.push('Fibrilação atrial'); score += 20; }

  // Tabagismo
  if (anamnese.habitos_vida.tabagismo === 'sim') { fatores.push('Tabagismo ativo'); score += 15; }
  else if (anamnese.habitos_vida.tabagismo === 'ex') { fatores.push('Ex-tabagista'); score += 5; }

  // Etilismo
  if (anamnese.habitos_vida.etilismo === 'abusivo') { fatores.push('Etilismo abusivo'); score += 10; }

  // Sedentarismo
  if (anamnese.habitos_vida.atividade_fisica === 'sedentario') { fatores.push('Sedentarismo'); score += 5; }
  else if (anamnese.habitos_vida.atividade_fisica === 'moderado' || anamnese.habitos_vida.atividade_fisica === 'intenso') {
    protecoes.push('Atividade física regular'); score = Math.max(0, score - 5);
  }

  // IMC / Obesidade
  const imc = anamnese.imc;
  if (imc !== undefined) {
    if (imc >= 35) { fatores.push(`Obesidade grau II/III (IMC ${imc.toFixed(1)})`); score += 15; }
    else if (imc >= 30) { fatores.push(`Obesidade grau I (IMC ${imc.toFixed(1)})`); score += 8; }
    else if (imc >= 25) { fatores.push(`Sobrepeso (IMC ${imc.toFixed(1)})`); score += 3; }
  }

  // Pressão arterial
  if (sv.pa_sistolica !== undefined) {
    if (sv.pa_sistolica >= 160) { fatores.push(`PAS ${sv.pa_sistolica} mmHg — HAS estágio 2`); score += 15; }
    else if (sv.pa_sistolica >= 140) { fatores.push(`PAS ${sv.pa_sistolica} mmHg — HAS estágio 1`); score += 8; }
    else if (sv.pa_sistolica < 130) { protecoes.push('PA controlada'); }
  }

  // Laboratório
  // RM-39: `parseFloat(... ?? '0')` fazia LDL ausente virar "0 mg/dL" —
  // um LDL de 0 nunca dispara os limiares de risco (>130/>190), então a
  // AUSÊNCIA do exame era indistinguível de "sem dislipidemia". LDL não
  // dosado permanece desconhecido — nenhuma contribuição de score,
  // nenhuma afirmação de "normal".
  const ldlRaw = lab['ldl'] ?? lab['ldl_c'];
  const ldl = ldlRaw !== undefined ? parseFloat(String(ldlRaw).replace(',', '.')) : undefined;
  if (ldl !== undefined && !Number.isNaN(ldl)) {
    if (ldl > 190) { fatores.push(`LDL ${ldl} mg/dL — muito alto`); score += 20; }
    else if (ldl > 130) { fatores.push(`LDL ${ldl} mg/dL — acima da meta`); score += 10; }
  }

  // Idade
  if (anos !== undefined) {
    if (anos >= 75) { fatores.push(`Idade ${anos} anos — idoso de alto risco`); score += 15; }
    else if (anos >= 65) { fatores.push(`Idade ${anos} anos`); score += 8; }
    else if (anos < 45) { protecoes.push(`Idade ${anos} anos — fator protetor relativo`); score = Math.max(0, score - 5); }
  }

  // Ações preventivas
  if (score >= 50) {
    acoes.push('Calcular o escore de risco cardiovascular na consulta e definir a meta de LDL pela diretriz vigente');
    acoes.push('Considerar AAS 100 mg/dia em prevenção secundária');
  }
  if (temComorbidade(anamnese, 'fibrilação atrial')) {
    acoes.push('Calcular CHA₂DS₂-VA para indicação de anticoagulação oral');
  }
  if (fatores.length === 0) {
    protecoes.push('Sem fatores de risco CV major identificados');
  }

  // RM-108: aqui havia um percentual "Framingham em 10 anos", com meta de LDL e intensidade de estatina,
  // que não vinha da equação de Framingham (era a pontuação interna dividida por 5). Removido.
  const fatores_majorantes: string[] = [];
  if (temComorbidade(anamnese, 'iam', 'infarto', 'sca', 'coronariopatia', 'coronariana', 'avc')) fatores_majorantes.push('DCV aterosclerótica estabelecida');
  if (temComorbidade(anamnese, 'diabetes', 'dm2')) fatores_majorantes.push('Diabetes mellitus');
  if (sv.pa_sistolica !== undefined && sv.pa_sistolica >= 160) fatores_majorantes.push('HAS estágio 2 não controlada');
  if (anamnese.habitos_vida.tabagismo === 'sim') fatores_majorantes.push('Tabagismo ativo');

  const dados_ausentes: string[] = [];
  if (anos === undefined) dados_ausentes.push('idade');
  if (sv.pa_sistolica === undefined) dados_ausentes.push('pressão arterial');
  if (!anamnese.habitos_vida.tabagismo) dados_ausentes.push('tabagismo');
  if (!lab['ldl'] && !lab['ldl_c'] && !lab['col_total']) dados_ausentes.push('colesterol');

  return {
    nivel: nivelPorScore(Math.min(score, 100)),
    score: Math.min(score, 100),
    fatores,
    protecoes,
    acoes,
    fatores_majorantes,
    dados_ausentes,
  };
}

// ──────────────────────────────────────────────────────────────
// RISCO RENAL
// ──────────────────────────────────────────────────────────────

function avaliarRiscoRenal(anamnese: Anamnesis, medicamentos: TherapeuticSuggestion[]): DimensaoRisco {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  const fr = anamnese.funcao_renal;
  const tfg = fr.tfg;
  const creatinina = fr.creatinina;
  const estimada = tfg === undefined ? funcaoRenalDaAnamnese(anamnese) : undefined;

  if (tfg !== undefined) {
    if (tfg < 15) { fatores.push(`TFG ${tfg} mL/min — DRC G5 (falência renal)`); score += 80; }
    else if (tfg < 30) { fatores.push(`TFG ${tfg} mL/min — DRC G4`); score += 60; }
    else if (tfg < 45) { fatores.push(`TFG ${tfg} mL/min — DRC G3b`); score += 40; }
    else if (tfg < 60) { fatores.push(`TFG ${tfg} mL/min — DRC G3a`); score += 20; }
    else { protecoes.push(`TFG ${tfg} mL/min — função renal preservada`); }
  } else if (creatinina !== undefined && (estimada ?? 99) < 60) {
    // Creatinina 2,0 em idoso saía como "função limítrofe", e a etapa seguinte calculava clearance de 27
    fatores.push(`Clearance estimado ${Math.round(estimada!)} mL/min (creatinina ${creatinina} mg/dL) — ${estimada! < 30 ? 'redução grave' : estimada! < 45 ? 'redução moderada a grave' : 'redução leve a moderada'}`);
    score += estimada! < 15 ? 80 : estimada! < 30 ? 60 : estimada! < 45 ? 40 : 20;
  } else if (creatinina !== undefined) {
    if (creatinina > 3.0) { fatores.push(`Creatinina ${creatinina} mg/dL — disfunção renal grave`); score += 60; }
    else if (creatinina > 2.0) { fatores.push(`Creatinina ${creatinina} mg/dL — disfunção renal moderada`); score += 40; }
    else if (creatinina > 1.3) { fatores.push(`Creatinina ${creatinina} mg/dL — função limítrofe`); score += 15; }
  }

  // Comorbidades nefrotóxicas
  if (temComorbidade(anamnese, 'diabetes', 'dm2')) { fatores.push('DM2 — risco de nefropatia diabética'); score += 15; }
  if (temComorbidade(anamnese, 'hipertensão', 'has')) { fatores.push('HAS — causa frequente de DRC'); score += 10; }
  if (temComorbidade(anamnese, 'lúpus', 'nefrite lúpica')) { fatores.push('Lúpus — risco de nefrite'); score += 20; }
  if (temComorbidade(anamnese, 'mieloma', 'amiloidose')) { fatores.push('Nefropatia hematológica'); score += 25; }

  // Medicamentos nefrotóxicos prescritos
  const classesMeds = medicamentos.map(m => m.classe_terapeutica.toLowerCase());
  if (classesMeds.some(c => c.includes('aine') || c.includes('anti-inflamatório'))) {
    fatores.push('AINE prescrito — nefrotóxico em DRC'); score += 20;
    acoes.push('Evitar AINEs em TFG < 30. Usar paracetamol como alternativa analgésica.');
  }
  // RM-39: `(tfg ?? 99)` assumia função renal NORMAL (TFG 99 mL/min) sempre
  // que o dado estivesse ausente — TFG não medida NUNCA pode ser tratada
  // como "provavelmente normal". Isso fazia com que o alerta de acidose
  // lática por metformina/ineficácia de iSGLT2 NUNCA disparasse para um
  // paciente cuja função renal simplesmente não foi registrada — o
  // cenário exatamente oposto do que se quer de um motor de segurança
  // (dado ausente mascarado como normal). Corrigido: TFG desconhecida
  // gera seu próprio alerta explícito, pedindo o dado, em vez de assumir
  // qualquer valor.
  if (classesMeds.some(c => c.includes('metformina') || c.includes('biguanida'))) {
    if (tfg !== undefined && tfg < 30) {
      fatores.push('Metformina com TFG < 30 — risco de acidose lática'); score += 30; acoes.push('Suspender metformina se TFG < 30 mL/min.');
    } else if (tfg === undefined) {
      fatores.push('Metformina prescrita sem TFG conhecida — risco de acidose lática não pode ser descartado sem função renal medida');
      score += 15;
      acoes.push('Solicitar TFG (ou creatinina) antes de confirmar a segurança da metformina — não assumir função renal normal.');
    }
  }
  if (classesMeds.some(c => c.includes('isglt2') || c.includes('sglt'))) {
    if (tfg !== undefined && tfg < 20) {
      fatores.push('iSGLT2 com TFG < 20 — sem eficácia glicêmica'); score += 10; acoes.push('iSGLT2: não iniciar com TFGe < 20 (dapagliflozina < 25; canagliflozina < 45); se já usa e tolera, manter até a terapia renal substitutiva (SBD 2026).');
    } else if (tfg === undefined) {
      fatores.push('iSGLT2 prescrito sem TFG conhecida — eficácia/segurança na faixa de TFG não pode ser avaliada');
      score += 10;
      acoes.push('Solicitar TFG antes de confirmar a indicação de iSGLT2 — não assumir função renal normal.');
    }
  }

  if (score >= 40) {
    acoes.push('Monitorar creatinina e K+ a cada 3 meses');
    acoes.push('Encaminhar a nefrologia se TFG < 30 ou proteinúria > 300 mg/g');
    acoes.push('Revisar todos os fármacos para ajuste renal');
  }

  return {
    nivel: nivelPorScore(Math.min(score, 100)), score: Math.min(score, 100), fatores, protecoes, acoes,
    dados_ausentes: tfg === undefined && creatinina === undefined ? ['creatinina ou TFG'] : [],
  };
}

// ──────────────────────────────────────────────────────────────
// RISCO HEMORRÁGICO
// ──────────────────────────────────────────────────────────────

function avaliarRiscoHemorragico(anamnese: Anamnesis, medicamentos: TherapeuticSuggestion[]): DimensaoRisco {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  // Histórico hemorrágico
  if (temComorbidade(anamnese, 'sangramento', 'hemorragia', 'hematoquezia', 'hematêmese', 'melena')) {
    fatores.push('Sangramento ativo ou recente no histórico'); score += 40;
  }
  if (temComorbidade(anamnese, 'úlcera', 'gastropatia', 'gastrite erosiva')) {
    fatores.push('Gastropatia/úlcera — fator de risco hemorrágico'); score += 20;
  }
  if (temComorbidade(anamnese, 'trombocitopenia', 'plaquetas baixas')) {
    fatores.push('Trombocitopenia'); score += 25;
  }
  if (temComorbidade(anamnese, 'hemofilia', 'coagulopatia', 'von willebrand')) {
    fatores.push('Coagulopatia hereditária'); score += 40;
  }

  // Medicamentos antitrombóticos
  // Marcas (Marevan, Eliquis, Xarelto) valem pelo princípio ativo; antes o risco saía 0 para quem as usava. Conta também o que está sendo prescrito.
  const medsNomes = [...anamnese.medicamentos_em_uso.flatMap(m => [m.nome, reconhecerMarca(m.nome)?.molecula ?? '']), ...medicamentos.map(m => m.molecula ?? '')].map(n => n.toLowerCase());
  const classesPrescritas = medicamentos.map(m => m.classe_terapeutica.toLowerCase());

  const temAAS = medsNomes.some(n => n.includes('aas') || n.includes('aspirina') || n.includes('ácido acetilsalicílico'));
  const temAnticoag = medsNomes.some(n => n.includes('varfarina') || n.includes('rivaroxabana') || n.includes('apixabana') || n.includes('dabigatrana') || n.includes('edoxabana'));
  const temAINE = medsNomes.some(n => n.includes('aine') || n.includes('ibuprofeno') || n.includes('diclofenaco') || n.includes('naproxeno')) ||
    classesPrescritas.some(c => c.includes('aine'));

  if (temAnticoag) { fatores.push('Anticoagulação oral em uso'); score += 30; }
  if (temAAS && temAnticoag) { fatores.push('Dupla antitrombótica (AAS + anticoagulante)'); score += 20; }
  if (temAINE && (temAAS || temAnticoag)) { fatores.push('AINE + antitrombótico — interação hemorrágica grave'); score += 30; acoes.push('Contraindicado AINE + anticoagulante/AAS. Usar paracetamol para analgesia.'); }

  // Hepatopatia
  if (anamnese.funcao_hepatica.child_pugh === 'C') {
    fatores.push('Cirrose Child-Pugh C — coagulopatia hepática'); score += 35;
    acoes.push('Avaliar INR/TP antes de qualquer antitrombótico em cirrose avançada.');
  }

  const anos = idade(anamnese);
  if (anos !== undefined && anos >= 75) { fatores.push(`Idade ${anos} anos — maior risco hemorrágico`); score += 10; }

  if (score < 20) protecoes.push('Sem fatores de risco hemorrágico identificados');
  if (score >= 50) acoes.push('Solicitar hemograma + coagulograma antes de iniciar antitrombóticos');

  return { nivel: nivelPorScore(Math.min(score, 100)), score: Math.min(score, 100), fatores, protecoes, acoes };
}

// ──────────────────────────────────────────────────────────────
// RISCO FARMACOLÓGICO (alergias, contraindicações absolutas)
// ──────────────────────────────────────────────────────────────

function avaliarRiscoFarmacologico(anamnese: Anamnesis, medicamentos: TherapeuticSuggestion[]): DimensaoRisco {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  // Gestante / Lactante
  if (anamnese.gestante) {
    fatores.push('Gestação — verificar categoria de risco de todos os fármacos');
    score += 30;
    acoes.push('Revisar categorias de risco na gestação (FDA/ANVISA). Evitar Categoria D/X.');
    medicamentos.forEach(m => {
      if (m.contraindicacoes.some(c => c.toLowerCase().includes('grávid') || c.toLowerCase().includes('gestação') || c.toLowerCase().includes('categoria d'))) {
        fatores.push(`${m.molecula} — contraindicado na gestação`); score += 20;
        acoes.push(`Suspender / substituir ${m.molecula} durante gestação.`);
      }
    });
  }
  if (anamnese.lactante) {
    fatores.push('Amamentação — verificar segurança na lactação');
    score += 15;
  }

  // Alergias
  anamnese.alergias.forEach(a => {
    if (a.tipo === 'medicamento') {
      const alergenoLower = a.substancia.toLowerCase();
      medicamentos.forEach(m => {
        if (m.molecula.toLowerCase().includes(alergenoLower) || m.classe_terapeutica.toLowerCase().includes(alergenoLower)) {
          fatores.push(`Alergia documentada a ${a.substancia} — conflito com ${m.molecula}`);
          score += a.gravidade === 'grave' ? 60 : 30;
          acoes.push(`Substituir ${m.molecula} por alternativa de outro grupo, após conferir a alergia.`);
        }
      });
    }
  });

  // Contraindicações por comorbidade
  medicamentos.forEach(m => {
    const contras = m.contraindicacoes;
    if (temComorbidade(anamnese, 'asma') && contras.some(c => c.toLowerCase().includes('asma') || c.toLowerCase().includes('broncoespasmo'))) {
      fatores.push(`${m.molecula} — contraindicado em asma`); score += 25;
      acoes.push(`Evitar ${m.molecula} em paciente com asma.`);
    }
    if (temComorbidade(anamnese, 'hipercalemia', 'k+ > 5') && contras.some(c => c.toLowerCase().includes('hipercalemia') || c.toLowerCase().includes('k+'))) {
      fatores.push(`${m.molecula} — risco de hipercalemia`); score += 20;
    }
    if (temComorbidade(anamnese, 'angioedema') && contras.some(c => c.toLowerCase().includes('angioedema'))) {
      fatores.push(`${m.molecula} — histórico de angioedema: contraindicado`); score += 40;
      acoes.push(`Substituir ${m.molecula}. Após angioedema por IECA, preferir outra classe: BRA só com avaliação individual, porque o angioedema pode voltar. Sacubitril/valsartana é contraindicado.`);
    }
  });

  const dados_ausentes: string[] = [];
  if (anamnese.alergias.length === 0 && anamnese.alergias_status !== 'sem_alergias_conhecidas') dados_ausentes.push('alergias');
  if (medicamentos.length === 0) dados_ausentes.push(SEM_MEDICAMENTO);
  if (score === 0 && dados_ausentes.length === 0) protecoes.push('Sem alergias documentadas, sem contraindicações identificadas');

  return { nivel: nivelPorScore(Math.min(score, 100)), score: Math.min(score, 100), fatores, protecoes, acoes, dados_ausentes };
}

// ──────────────────────────────────────────────────────────────
// RISCO DE INTERAÇÃO MEDICAMENTOSA
// ──────────────────────────────────────────────────────────────

const PARES_INTERACAO: Array<{
  a: string; b: string;
  gravidade: NivelRisco;
  descricao: string;
  acao: string;
}> = [
  { a: 'ieca', b: 'bra', gravidade: 'alto', descricao: 'Duplo bloqueio do SRAA — hipercalemia e IRA', acao: 'Não combinar IECA + BRA. Usar apenas um.' },
  { a: 'ieca', b: 'aine', gravidade: 'alto', descricao: 'IECA + AINE — redução do efeito anti-hipertensivo e nefrotoxicidade', acao: 'Evitar combinação. Substituir AINE por paracetamol.' },
  { a: 'bra', b: 'aine', gravidade: 'alto', descricao: 'BRA + AINE — mesma interação renal que IECA + AINE', acao: 'Evitar combinação.' },
  { a: 'ieca', b: 'espironolactona', gravidade: 'intermediario', descricao: 'IECA + ARM — risco de hipercalemia', acao: 'Monitorar K+ em 1 semana após início.' },
  { a: 'metformina', b: 'contraste', gravidade: 'alto', descricao: 'Metformina + contraste iodado — risco de acidose lática', acao: 'Suspender a metformina para o exame (PCDT DM2 2026) e só reiniciar após reavaliar a TFGe 48 h depois, com função renal estável. FDA e ADA pedem a suspensão só se TFGe 30–60, hepatopatia, alcoolismo, insuficiência cardíaca ou contraste intra-arterial.' },
  { a: 'varfarina', b: 'aine', gravidade: 'muito_alto', descricao: 'Varfarina + AINE — risco hemorrágico grave (TGI)', acao: 'Contraindicado. Substituir AINE por paracetamol.' },
  { a: 'isrs', b: 'tramadol', gravidade: 'alto', descricao: 'ISRS + Tramadol — risco de síndrome serotoninérgica', acao: 'Evitar combinação. Usar opioide alternativo ou analgésico não serotoninérgico.' },
  { a: 'amiodarona', b: 'azitromicina', gravidade: 'muito_alto', descricao: 'Amiodarona + Azitromicina — prolongamento QT, risco de torsades de pointes', acao: 'Contraindicado. Usar azitromicina apenas se ECG normal e sem alternativa.' },
  { a: 'lítio', b: 'diurético', gravidade: 'alto', descricao: 'Lítio + tiazídico/furosemida — risco de toxicidade por lítio', acao: 'Monitorar lítio sérico se diurético necessário.' },
  { a: 'corticoide', b: 'aine', gravidade: 'alto', descricao: 'Corticoide + AINE — risco de úlcera péptica e sangramento TGI', acao: 'Associar IBP se combinação necessária.' },
];

// RM-50: `contemTermo` original só batia se o texto livre do médico
// contivesse LITERALMENTE a palavra da classe ("aine", "ieca", "bra",
// "corticoide", "isrs") — um médico que digita "Diclofenaco" (um AINE real
// e comum) sem escrever "AINE" explicitamente nunca disparava a interação
// varfarina+AINE/IECA+AINE/BRA+AINE/corticoide+AINE, mesmo com o
// medicamento certo em uso. Corrigido com uma lista mínima de sinônimos
// por classe (mesmas moléculas já reconhecidas em `avaliarRiscoHemorragico`
// para AINE, mais os representantes mais comuns de cada classe usada em
// `PARES_INTERACAO`), sem inventar nenhuma classe/par novo.
const SINONIMOS_CLASSE: Record<string, string[]> = {
  aine: ['ibuprofeno', 'diclofenaco', 'naproxeno', 'cetoprofeno', 'nimesulida', 'meloxicam', 'celecoxibe'],
  ieca: ['captopril', 'enalapril', 'lisinopril', 'ramipril', 'perindopril'],
  bra: ['losartana', 'valsartana', 'candesartana', 'olmesartana', 'irbesartana', 'telmisartana'],
  corticoide: ['prednisona', 'prednisolona', 'dexametasona', 'hidrocortisona', 'betametasona', 'metilprednisolona'],
  isrs: ['fluoxetina', 'sertralina', 'paroxetina', 'citalopram', 'escitalopram'],
};

function avaliarRiscoInteracao(anamnese: Anamnesis, medicamentos: TherapeuticSuggestion[]): DimensaoRisco {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  // RM-41/RM-48: normaliza acentos ANTES de comparar — "lítio" (nome
  // canônico, com acento) nunca batia com "litio" (digitação sem acento,
  // comum em `medicamentos_em_uso`, texto livre digitado pelo médico).
  // Mesma correção já aplicada em safety-rules.ts (RM-36); reutilizada
  // aqui em vez de duplicada, para as duas listas de pares nunca
  // divergirem de novo neste ponto específico.
  const todosNomes = [
    ...anamnese.medicamentos_em_uso.map(m => stripAccents(m.nome.toLowerCase())),
    ...medicamentos.map(m => stripAccents(`${m.molecula.toLowerCase()} ${m.classe_terapeutica.toLowerCase()}`)),
  ];

  const contemTermo = (termo: string) => {
    const termoNormalizado = stripAccents(termo);
    const sinonimos = SINONIMOS_CLASSE[termoNormalizado] ?? [];
    return todosNomes.some(n => n.includes(termoNormalizado) || sinonimos.some(s => n.includes(stripAccents(s))));
  };

  PARES_INTERACAO.forEach(par => {
    if (contemTermo(par.a) && contemTermo(par.b)) {
      const incremento = par.gravidade === 'muito_alto' ? 40 : par.gravidade === 'alto' ? 25 : par.gravidade === 'intermediario' ? 15 : 8;
      fatores.push(`Interação ${par.a.toUpperCase()} + ${par.b.toUpperCase()}: ${par.descricao}`);
      acoes.push(par.acao);
      score += incremento;
    }
  });

  if (score === 0 && medicamentos.length > 0) protecoes.push('Nenhuma interação desta lista resumida foi identificada; a checagem completa é feita na prescrição');

  return {
    nivel: nivelPorScore(Math.min(score, 100)), score: Math.min(score, 100), fatores, protecoes, acoes,
    dados_ausentes: medicamentos.length === 0 ? [SEM_MEDICAMENTO] : [],
  };
}

// ──────────────────────────────────────────────────────────────
// RISCO TERAPÊUTICO (adequação da terapia ao diagnóstico)
// ──────────────────────────────────────────────────────────────

function avaliarRiscoTerapeutico(anamnese: Anamnesis, medicamentos: TherapeuticSuggestion[]): DimensaoRisco {
  const fatores: string[] = [];
  const protecoes: string[] = [];
  const acoes: string[] = [];
  let score = 0;

  // Polifarmácia
  const totalMeds = anamnese.medicamentos_em_uso.length + medicamentos.length;
  if (totalMeds >= 10) {
    fatores.push(`Polifarmácia grave (${totalMeds} medicamentos) — maior risco de interação e não-adesão`); score += 30;
    acoes.push('Realizar revisão farmacoterapêutica (deprescição de medicamentos potencialmente inapropriados — critérios STOPP/START).');
  } else if (totalMeds >= 5) {
    fatores.push(`Polifarmácia moderada (${totalMeds} medicamentos)`); score += 15;
  }

  // Critérios de Beers em idosos
  const anos = idade(anamnese);
  if (anos !== undefined && anos >= 65) {
    const nomesPrescritos = medicamentos.map(m => m.molecula.toLowerCase());
    const beersMeds = ['amiodarona', 'digoxina', 'espironolactona', 'nitrofurantoína', 'haloperidol', 'alprazolam', 'diazepam', 'clonazepam', 'anti-histamínico', 'prometazina'];
    beersMeds.forEach(b => {
      if (nomesPrescritos.some(n => n.includes(b))) {
        fatores.push(`${b} — critério de Beers em ≥ 65 anos`); score += 15;
        acoes.push(`Revisar indicação de ${b} em idoso. Avaliar alternativa mais segura.`);
      }
    });
  }

  // Diagnóstico sem cobertura terapêutica
  // RM-108: antes de haver plano, ou com o paciente já em uso do remédio, "sem tratamento" era alarme falso.
  const semPlano = medicamentos.length === 0;
  const emUso = stripAccents(anamnese.medicamentos_em_uso.map(m => m.nome).join(' ').toLowerCase());
  const usa = (re: RegExp) => re.test(emUso);
  const temDM = temComorbidade(anamnese, 'diabetes', 'dm2');
  const temHAS = temComorbidade(anamnese, 'hipertensão', 'has');
  const temIC = temComorbidade(anamnese, 'insuficiência cardíaca', 'icc');

  const classesPrescritas = medicamentos.map(m => m.classe_terapeutica.toLowerCase()).join(' ');

  if (!semPlano && temDM && !usa(/metformina|gli(cl|men|be|pi)|gliflozina|gliptina|glutida|insulina|pioglitazona/) && !classesPrescritas.includes('biguanida') && !classesPrescritas.includes('sglt') && !classesPrescritas.includes('glp') && !classesPrescritas.includes('insulina')) {
    fatores.push('DM2 identificado sem terapia hipoglicemiante prescrita'); score += 25;
    acoes.push('Incluir agente hipoglicemiante (metformina ou iSGLT2/GLP-1 conforme perfil).');
  }
  if (!semPlano && temHAS && !usa(/pril\b|sartana|dipino|tiazida|clortalidona|indapamida|olol\b|verapamil|diltiazem|clonidina|metildopa|espironolactona/) && !classesPrescritas.includes('ieca') && !classesPrescritas.includes('bra') && !classesPrescritas.includes('bloqueador') && !classesPrescritas.includes('tiazídico') && !classesPrescritas.includes('anlodipino') && !classesPrescritas.includes('calcio')) {
    fatores.push('HAS identificada sem anti-hipertensivo prescrito'); score += 20;
    acoes.push('Incluir anti-hipertensivo (IECA/BRA + diurético como padrão inicial SBC 2020).');
  }
  if (!semPlano && temIC && !usa(/pril\b|sartana|carvedilol|bisoprolol|metoprolol|sacubitril/) && !classesPrescritas.includes('betabloqueador') && !classesPrescritas.includes('ieca') && !classesPrescritas.includes('bra') && !classesPrescritas.includes('arni')) {
    fatores.push('IC identificada sem pilar farmacológico básico (IECA/BRA + betabloqueador)'); score += 25;
    acoes.push('Revisar esquema de IC: incluir IECA/BRA + betabloqueador + ARM conforme FEVE.');
  }

  if (score === 0 && !semPlano) protecoes.push('Nenhuma lacuna de tratamento identificada para as comorbidades informadas');

  return {
    nivel: nivelPorScore(Math.min(score, 100)), score: Math.min(score, 100), fatores, protecoes, acoes,
    dados_ausentes: semPlano ? [SEM_MEDICAMENTO] : [],
  };
}

// ──────────────────────────────────────────────────────────────
// FUNÇÃO PRINCIPAL
// ──────────────────────────────────────────────────────────────

export function avaliarRiscoClinico(
  anamnese: Anamnesis,
  medicamentos: TherapeuticSuggestion[] = []
): AvaliacaoRiscoClinico {
  const risco_cardiovascular = avaliarRiscoCV(anamnese);
  const risco_renal = avaliarRiscoRenal(anamnese, medicamentos);
  const risco_hemorragico = avaliarRiscoHemorragico(anamnese, medicamentos);
  const risco_farmacologico = avaliarRiscoFarmacologico(anamnese, medicamentos);
  const risco_interacao = avaliarRiscoInteracao(anamnese, medicamentos);
  const risco_terapeutico = avaliarRiscoTerapeutico(anamnese, medicamentos);

  // Ponderação: CV (25%) + Renal (20%) + Hemo (15%) + Farma (20%) + Interação (10%) + Terapêutico (10%)
  const score_global = Math.round(
    risco_cardiovascular.score * 0.25 +
    risco_renal.score * 0.20 +
    risco_hemorragico.score * 0.15 +
    risco_farmacologico.score * 0.20 +
    risco_interacao.score * 0.10 +
    risco_terapeutico.score * 0.10
  );

  const risco_global = nivelPorScore(score_global);

  const alerta_vermelho =
    risco_farmacologico.nivel === 'muito_alto' ||
    risco_interacao.nivel === 'muito_alto' ||
    (risco_cardiovascular.nivel === 'muito_alto' && risco_renal.nivel === 'alto') ||
    risco_farmacologico.fatores.some(f => f.includes('contraindicado'));

  const todas_acoes = [
    ...risco_cardiovascular.acoes,
    ...risco_renal.acoes,
    ...risco_hemorragico.acoes,
    ...risco_farmacologico.acoes,
    ...risco_interacao.acoes,
    ...risco_terapeutico.acoes,
  ];
  const recomendacoes_prioritarias = [...new Set(todas_acoes)].slice(0, 5);

  return {
    timestamp: new Date().toISOString(),
    risco_cardiovascular,
    risco_renal,
    risco_hemorragico,
    risco_farmacologico,
    risco_interacao,
    risco_terapeutico,
    risco_global,
    score_global,
    alerta_vermelho,
    justificativa_global: `Score global de risco: ${score_global}/100. Dimensão mais crítica: ${
      [
        { d: 'cardiovascular', s: risco_cardiovascular.score },
        { d: 'renal', s: risco_renal.score },
        { d: 'hemorrágico', s: risco_hemorragico.score },
        { d: 'farmacológico', s: risco_farmacologico.score },
        { d: 'interação', s: risco_interacao.score },
        { d: 'terapêutico', s: risco_terapeutico.score },
      ].sort((a, b) => b.s - a.s)[0].d
    }.`,
    recomendacoes_prioritarias,
  };
}

// ──────────────────────────────────────────────────────────────
// ACHADO-01 (RM-64) — proteção de leitura do risco agregado
//
// `risco_global` é uma MÉDIA PONDERADA das 6 dimensões (CV 25% + Renal 20%
// + Hemorrágico 15% + Farmacológico 20% + Interação 10% + Terapêutico
// 10%) — por design, não um bug. Mas isso significa que uma dimensão
// isoladamente elevada (ex.: cardiovascular em 'alto') pode ficar diluída
// no rótulo agregado exibido em destaque ('baixo'), se as demais
// dimensões estiverem em zero. Confirmado empiricamente pela RM-64 (CJ-001)
// e registrado como ACHADO-01: risco de leitura clínica, não de cálculo.
//
// Esta função NÃO altera `avaliarRiscoClinico`/`score_global`/`risco_global`
// — o cálculo é preservado exatamente como está, por decisão explícita,
// até haver decisão formal de produto sobre a fórmula em si. Ela só
// identifica, de forma pura e testável, quais dimensões estão em um nível
// de risco MAIOR que o rótulo agregado — a camada de UI usa isto para
// nunca exibir `risco_global` sozinho quando isso acontecer.
// ──────────────────────────────────────────────────────────────

const ORDEM_NIVEL_RISCO: Record<NivelRisco, number> = {
  baixo: 0,
  intermediario: 1,
  alto: 2,
  muito_alto: 3,
  critico: 4,
};

export interface DimensaoAcimaDoGlobal {
  chave: 'risco_cardiovascular' | 'risco_renal' | 'risco_hemorragico' | 'risco_farmacologico' | 'risco_interacao' | 'risco_terapeutico';
  label: string;
  nivel: NivelRisco;
}

const LABEL_DIMENSAO: Record<DimensaoAcimaDoGlobal['chave'], string> = {
  risco_cardiovascular: 'Cardiovascular',
  risco_renal: 'Renal',
  risco_hemorragico: 'Hemorrágico',
  risco_farmacologico: 'Farmacológico',
  risco_interacao: 'Interação',
  risco_terapeutico: 'Terapêutico',
};

/**
 * Retorna as dimensões cujo `nivel` individual é estritamente MAIOR que o
 * `risco_global` agregado — nunca vazio quando a leitura do rótulo agregado
 * sozinho seria enganosa. Lista vazia = o rótulo agregado já reflete
 * corretamente a pior dimensão (nenhuma proteção adicional necessária).
 */
export function dimensoesAcimaDoRiscoGlobal(avaliacao: AvaliacaoRiscoClinico): DimensaoAcimaDoGlobal[] {
  const ordemGlobal = ORDEM_NIVEL_RISCO[avaliacao.risco_global];
  const dimensoes: DimensaoAcimaDoGlobal['chave'][] = [
    'risco_cardiovascular', 'risco_renal', 'risco_hemorragico',
    'risco_farmacologico', 'risco_interacao', 'risco_terapeutico',
  ];
  return dimensoes
    .filter((chave) => ORDEM_NIVEL_RISCO[avaliacao[chave].nivel] > ordemGlobal)
    .map((chave) => ({ chave, label: LABEL_DIMENSAO[chave], nivel: avaliacao[chave].nivel }));
}
