// RM-108 (G8 + G9-04) — motores secundários em falha fechada.
// Cada bloco cobre um defeito demonstrado na auditoria; o valor esperado vem da
// fonte registrada no veredicto (docs/auditorias/RM-108), não do código.
import { describe, expect, it } from 'vitest';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import { calcDosePediatrica, calcClCrSchwartz, PEDIATRIC_DOSES, PEDIATRIC_FORMULATION_GUIDE, type PediatricPatient } from '@/lib/pediatric-engine';
import { calcSofa, calcVasopressorInfusion, calcVCAlvo } from '@/lib/icu-engine';
import { calcASCVD, calcCKDEPI, calcEstatisticasDesfecho, calcMELD, calcNEWS2 } from '@/lib/clinical-calculators';
import { calcOpioidRotation, interpretPPS, PPS_SCALE } from '@/lib/palliative-engine';
import { screenObstetricSafety } from '@/lib/obstetric-engine';
import { getAntiemeticProtocol } from '@/lib/oncology-engine';
import { generateDeprescribingPlan, screenPIMs } from '@/lib/geriatric-engine';
import { calcularDosagem, getMedicamentoById } from '@/lib/dosing-engine';

const mols = (p: ReturnType<typeof getTherapeuticForCondition>) => p!.farmacologico.map((s) => s.molecula);

describe('G9-04 — o plano não sugere o que o paciente não pode usar', () => {
  it.each(['Penicilina', 'Amoxicilina', 'amoxicilina 500mg', 'Benzetacil', 'cefalexina', 'Penicilinas'])('alergia a "%s" retira a amoxicilina', (a) => {
    for (const cond of ['faringoamigdalite', 'pac']) {
      const p = getTherapeuticForCondition(cond, cond, { alergias: [a] })!;
      expect(mols(p)).not.toContain('Amoxicilina');
      expect(p.opcoes_excluidas!.some((o) => o.molecula === 'Amoxicilina' && o.motivo.includes(a))).toBe(true);
    }
  });
  it.each(['AAS', 'Aspirina', 'ibuprofeno', 'AINE', 'Anti-inflamatórios não esteroidais'])('alergia a "%s" retira o AAS na SCA', (a) => {
    expect(mols(getTherapeuticForCondition('sca', 'SCA', { alergias: [a] }))).not.toContain('Ácido Acetilsalicílico');
  });
  it('gestante com ICC não recebe IECA, BRA nem espironolactona', () => {
    const m = mols(getTherapeuticForCondition('icc', 'ICC', { gestante: true }));
    for (const x of ['Enalapril', 'Losartana', 'Espironolactona']) expect(m).not.toContain(x);
  });
  it('TFG 10 retira metformina e naproxeno', () => {
    expect(mols(getTherapeuticForCondition('dm2', 'DM2', { tfg: 10 }))).not.toContain('Metformina');
    expect(mols(getTherapeuticForCondition('gota', 'Gota', { tfg: 10 }))).not.toContain('Naproxeno');
  });
  it('lactante não recebe rosuvastatina', () => {
    expect(mols(getTherapeuticForCondition('dislipidemia', 'Dislipidemia', { lactante: true }))).not.toContain('Rosuvastatina');
  });
  it('medicamento em uso incompatível com a contraindicação escrita retira a opção', () => {
    expect(mols(getTherapeuticForCondition('gota', 'Gota', { medicamentosEmUso: ['Claritromicina 500 mg'] }))).not.toContain('Colchicina');
  });
  it('alergia não relacionada não retira nada; alergia não reconhecida é avisada', () => {
    const base = mols(getTherapeuticForCondition('pac', 'PAC', {}));
    expect(mols(getTherapeuticForCondition('pac', 'PAC', { alergias: ['Dipirona'] }))).toEqual(base);
    const p = getTherapeuticForCondition('pac', 'PAC', { alergias: ['xyzabc'] })!;
    expect(mols(p)).toEqual(base);
    expect(p.avisos_elegibilidade!.join(' ')).toContain('xyzabc');
    expect(getTherapeuticForCondition('pac', 'PAC', { alergias: ['Nega alergias'] })!.avisos_elegibilidade).toBeUndefined();
  });
  it('plano que fica sem opção elegível diz isso', () => {
    const p = getTherapeuticForCondition('pac', 'PAC', { alergias: ['Penicilina'] })!;
    expect(p.farmacologico).toHaveLength(0);
    expect(p.avisos_elegibilidade!.join(' ')).toMatch(/Nenhuma opção/);
  });
});

describe('clinical-therapeutics — posologias corrigidas', () => {
  it('tiotrópio Respimat 5 mcg/dia, eplerenona com CYP3A4 e topiramato em 2 tomadas', () => {
    const t = getTherapeuticForCondition('dpoc', 'DPOC')!.farmacologico.find((s) => s.molecula === 'Tiotrópio')!;
    expect(t.dose.dose_padrao).toContain('5 mcg/dia');
    const e = getTherapeuticForCondition('icc', 'ICC')!.farmacologico.find((s) => s.molecula === 'Espironolactona')!;
    expect(e.alternativas.join()).toMatch(/contraindicada com inibidores potentes do CYP3A4/);
    const tp = getTherapeuticForCondition('enxaqueca', 'x')!.farmacologico.find((s) => s.molecula === 'Topiramato')!;
    expect(tp.posologia_completa).toContain('2 tomadas');
    expect(tp.contraindicacoes.join()).toMatch(/contraceptivo altamente eficaz/);
  });
});

// ─── clinical-decision-support ───────────────────────────────
import { analyzeClinical } from '@/lib/clinical-decision-support';
import type { Anamnesis } from '@/lib/types';

const anam = (p: Partial<Anamnesis>): Anamnesis => ({
  queixa_principal: '', hda: '', hpp: '', historia_familiar: '', habitos_vida: {}, exame_fisico: '', sinais_vitais: {},
  laboratorio: {}, imagem: '', comorbidades: [], medicamentos_em_uso: [], alergias: [], funcao_renal: {}, funcao_hepatica: {}, ...p,
} as Anamnesis);
const hip = (p: Partial<Anamnesis>, id: string) => analyzeClinical(anam(p)).hipoteses.find((h) => h.id === id);
/** "Dor precordial" é o critério de maior peso da SCA; dá para observar o leitor de texto por ele. */
const temDor = (hda: string) => !!hip({ hda, hpp: 'infarto' }, 'sca')?.criterios_favoraveis.includes('Dor precordial ou desconforto torácico');

describe('CDS — negação no texto livre', () => {
  it.each([
    'Nega dor no peito, nega sudorese.', 'Nega febre, tosse, dor no peito e síncope', 'sem dor no peito', 'Sem febre, dor no peito ou dispneia',
    'Paciente não refere dor no peito', 'dor no peito: não', 'Dor no peito ausente', 'Nunca teve dor no peito', 'negou dor no peito com irradiação', 'Nega: tosse, dor no peito',
  ])('negado: "%s"', (t) => expect(temDor(t)).toBe(false));
  it.each([
    'Dor no peito há 2 horas', 'Nega febre. Dor no peito intensa', 'nega febre, mas tem dor no peito', 'Nega febre, dor no peito há 2 horas', 'sem melhora da dor no peito',
    'Nega febre e refere dor no peito', 'sem febre, com dor no peito', 'Não nega dor no peito', 'dor no peito que não melhora com repouso', 'Nunca teve dor no peito tão forte', 'Nega alergias\nDor no peito',
    'nega dor no peito ontem; hoje dor no peito em aperto',
  ])('presente: "%s"', (t) => expect(temDor(t)).toBe(true));
  it('"nega dor no peito, nega sudorese" não gera SCA nem red flag; negação de um campo não alcança outro', () => {
    const r = analyzeClinical(anam({ queixa_principal: 'nega dor no peito, nega sudorese', hda: 'nega dor no peito, nega sudorese' }));
    expect(r.hipoteses.some((h) => h.id === 'sca')).toBe(false);
    expect(r.red_flags).toHaveLength(0);
    expect(hip({ queixa_principal: 'nega febre', hda: 'dor no peito' }, 'sca')).toBeDefined();
  });
});

describe('CDS — leitura de exames', () => {
  const crit = (lab: Record<string, string>, id: string, extra: Partial<Anamnesis> = {}) => hip({ laboratorio: lab, ...extra }, id)?.criterios_favoraveis.join('|') ?? '';
  it('HbA1c "6,5" é diabetes, não 6', () => {
    expect(crit({ hba1c: '6,5' }, 'dm2')).toContain('≥ 6,5%');
    expect(crit({ hba1c: '6,5 %' }, 'dm2')).toContain('≥ 6,5%');
  });
  it('leucócitos: 7000, 7.000 e 7,0 são normais; 15.000 e 15,2 são leucocitose', () => {
    const base = { hda: 'tosse', sinais_vitais: { temperatura: 38.5, spo2: 92 } };
    for (const v of ['7000', '7.000', '7,0', '7.000/mm³']) expect(crit({ leuco: v }, 'pac', base), v).not.toContain('Leucocitose');
    for (const v of ['15.000', '15000', '15,2', '12.500']) expect(crit({ leuco: v }, 'pac', base), v).toContain('Leucocitose');
  });
  it('ponto de milhar × decimal pela faixa plausível', () => {
    expect(crit({ tg: '1.200' }, 'dislipidemia')).toContain('Triglicerídeos');
    expect(crit({ tsh: '4.600' }, 'hipotireoidismo')).toContain('TSH elevado');
  });
  it('valor não interpretável é avisado, nunca usado', () => {
    for (const lab of [{ tsh: '<0,01' }, { glicemia: '7,2 mmol/L' }, { glicemia: '120-130' }, { leuco: '700' }, { pcr: '1,5 mg/dL' }] as Record<string, string>[]) {
      const r = analyzeClinical(anam({ laboratorio: lab }));
      expect(r.sintese_clinica, JSON.stringify(lab)).toContain('não interpretado');
    }
    expect(analyzeClinical(anam({ laboratorio: { glicemia: '90', leuco: '7.000' } })).sintese_clinica).not.toContain('não interpretado');
  });
  it('HDL usa o corte do sexo; CURB-65 não anuncia escore que não calculou', () => {
    expect(crit({ hdl: '45' }, 'dislipidemia', { sexo: 'F' })).toContain('HDL');
    expect(crit({ hdl: '45' }, 'dislipidemia', { sexo: 'M' })).not.toContain('HDL');
    const r = analyzeClinical(anam({ hda: 'tosse, confusão mental', sinais_vitais: { fr: 32, temperatura: 38.5 } }));
    expect(r.red_flags.join()).toMatch(/2 critérios do CURB-65/);
    expect(r.red_flags.join()).not.toContain('CURB-65 ≥ 3');
  });
});

describe('RM-108 — pediatria', () => {
  const texto = (id: string, p: PediatricPatient, ind?: string) => calcDosePediatrica(id, p, ind)!;
  it('ibuprofeno gotas 50 mg/mL: 5 mg por gota (bula Alivium: 40 gotas = 200 mg), nunca 2,5', () => {
    const f = PEDIATRIC_DOSES.find((d) => d.drugId === 'ibuprofeno')!.formulacoes[0];
    expect(f.concentracao).toContain('1 gota = 5 mg');
    expect(PEDIATRIC_FORMULATION_GUIDE.ibuprofeno[0].concentracao).toContain('1 gota=5mg');
    expect(JSON.stringify([f, PEDIATRIC_FORMULATION_GUIDE.ibuprofeno])).not.toMatch(/2,5 ?mg/);
  });
  it('ibuprofeno: teto de 200 mg por dose abaixo de 12 anos', () => {
    expect(texto('ibuprofeno', { pesoKg: 50, idadeMeses: 130 }).doseUnitariaMg).toBe(200);
  });
  it('ivermectina bloqueada abaixo de 15 kg ou de 5 anos', () => {
    expect(texto('ivermectina', { pesoKg: 12, idadeMeses: 70 }).doseUnitariaTexto).toMatch(/não calculada/);
    expect(texto('ivermectina', { pesoKg: 18, idadeMeses: 48 }).doseUnitariaTexto).toMatch(/não calculada/);
  });
  it('oseltamivir em lactente usa 3 mg/kg, não a tabela por peso', () => {
    const nome = 'Influenza — tratamento em menores de 1 ano';
    expect(texto('oseltamivir', { pesoKg: 6, idadeMeses: 5 }, nome).doseUnitariaMg).toBe(18);
    expect(texto('oseltamivir', { pesoKg: 3.5, idadeMeses: 0, idadePostNatalDias: 5 }, nome).doseUnitariaMg).toBeNull();
    expect(texto('oseltamivir', { pesoKg: 6, idadeMeses: 5 }).doseUnitariaMg).toBe(18); // sem indicação: escolhe a da faixa etária
  });
  it('Schwartz: 0,45 a termo, 0,33 prematuro, bloqueio sem o dado ou com creatinina 0', () => {
    const k = (p?: boolean) => { const r = calcClCrSchwartz(60, 0.4, 6, 'M', p); return r.ok ? r.kUsado : r.motivo; };
    expect([k(false), k(true), k()]).toEqual([0.45, 0.33, 'maturidade_ausente_para_lactente']);
    expect(calcClCrSchwartz(100, 0, 60, 'M').ok).toBe(false);
  });
});

describe('RM-108 — UTI, calculadoras e demais motores', () => {
  it('vasopressina em UI/min não é multiplicada pelo peso', () => {
    expect(calcVasopressorInfusion('vasopressina', 0.03, 70, 0.2).ml_h).toBe(9);
    expect(calcVasopressorInfusion('noradrenalina', 0.1, 70, 64).ml_h).toBe(6.6);
    expect(calcVasopressorInfusion('desconhecido', 1, 70, 1).bloqueado).toBe(true);
  });
  it('SOFA incompleto não é "disfunção mínima"', () => {
    expect(calcSofa([]).total).toBeNaN();
    expect(calcSofa([1, 1, 1, 1, 1, 1]).total).toBe(6);
  });
  it('peso predito bloqueado abaixo de 152 cm', () => expect(calcVCAlvo(140, 'F').vc_ml).toBeNaN());
  it('ASCVD: mulher branca deixa de ter risco zero; fora de 40–79 anos não calcula', () => {
    const b = { idade: 55, sexo: 'F' as const, raca: 'branco' as const, colesterol_total_mgdL: 213, hdl_mgdL: 50, pas_mmHg: 120, em_tratamento_ha: false, tabagismo_atual: false, diabetes: false };
    const r = calcASCVD(b).risco_10anos_pct;
    expect(r).toBeGreaterThan(1.5); expect(r).toBeLessThan(3);
    expect(calcASCVD({ ...b, tabagismo_atual: true }).risco_10anos_pct).toBeGreaterThan(r);
    expect(calcASCVD({ ...b, idade: 30 }).risco_10anos_pct).toBeNaN();
  });
  it('NEWS2 escala 2: SpO2 97% em ar ambiente = 0; com O2 = 3', () => {
    const b = { fr: 16, spo2: 97, em_o2_suplementar: false, hipercapnia_conhecida: true, pa_sistolica: 120, fc: 70, temperatura: 36.5, consciencia: 'A' as const };
    expect(calcNEWS2(b).score).toBe(0);
    expect(calcNEWS2({ ...b, em_o2_suplementar: true }).score).toBe(5);
  });
  it('MELD limitado a 40; creatinina zero não vira TFG normal', () => {
    expect(calcMELD({ bilirrubina_mgdL: 40, inr: 8, creatinina_mgdL: 4 }).meld).toBe(40);
    expect(calcCKDEPI({ idade: 60, sexo: 'M', creatinina_mgdL: 0 }).tfg).toBeNaN();
  });
  it('tratamento pior que o controle é sinalizado como dano', () => {
    const r = calcEstatisticasDesfecho({ nome_desfecho: 'x', incidencia_tratamento: 0.2, incidencia_controle: 0.1 });
    expect(r.dano).toBe(true); expect(r.interpretacao).toContain('DANO');
  });
  it('PPS 70 não é "moribundo"; metadona e fentanil IV não são convertidos', () => {
    expect(interpretPPS(70).atividade).toBe(PPS_SCALE[60].atividade);
    expect(calcOpioidRotation('morfina', 60, 'VO', 'metadona', 'VO').bloqueado).toBe(true);
    expect(calcOpioidRotation('morfina', 60, 'VO', 'fentanil', 'IV').bloqueado).toBe(true);
    expect(calcOpioidRotation('morfina', 60, 'VO', 'fentanil', 'TD')).toMatchObject({ dose_equi_mg: 25, unidade: 'mcg/h' });
  });
  it('fármaco sem registro obstétrico não é "seguro"', () => {
    expect(screenObstetricSafety('inexistente', { statusGestacional: 'gestante' })).toMatchObject({ seguro: false, avaliado: false });
    expect(screenObstetricSafety('inexistente', { statusGestacional: 'lactante' })).toMatchObject({ seguro: false, avaliado: false });
  });
  it('AC é alto risco emetogênico; desconhecido não é "mínimo"', () => {
    expect(getAntiemeticProtocol(['doxorrubicina', 'ciclofosfamida']).risco).toBe('alto');
    expect(getAntiemeticProtocol(['xyz']).risco).toBe('não classificado');
    expect(getAntiemeticProtocol([]).risco).toBe('não classificado');
  });
  it('geriatria: diazepam gera desprescrição; metformina só alerta com TFG baixa', () => {
    const p = { idadeAnos: 70, sexo: 'F' as const, diagnosticos: [], medicamentosAtivos: ['Diazepam 5 mg', 'Metformina', ''] };
    expect(generateDeprescribingPlan(p)).toHaveLength(1);
    const metf = (clcrMlMin?: number) => screenPIMs({ ...p, clcrMlMin }).find((r) => r.id === 'beers-metf-20')?.severidade;
    expect([metf(90), metf(25), metf()]).toEqual([undefined, 'alta', 'baixa']);
  });
  it('dosagem: idade abaixo do permitido devolve erro, não dose', () => {
    expect(calcularDosagem(4, undefined, 30, getMedicamentoById('ibuprofeno')!, 'ibu-susp-100')).toHaveProperty('erro');
  });
});
