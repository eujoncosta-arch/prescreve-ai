import { describe, it, expect } from 'vitest';
import { avaliarRiscoClinico, dadosQueFaltam } from '@/lib/clinical-risk-engine';
import { analyzeClinical, mencionado } from '@/lib/clinical-decision-support';
import type { Anamnesis } from '@/lib/types';
import fs from 'node:fs';
import { rotuloEspecialidade } from '@/lib/especialidade';
import { verificarPrescricao } from '@/lib/receita-fluxo';
import path from 'node:path';
import { getBeneficios } from '@/lib/evidence-library';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';

const base = (o: Partial<Anamnesis> = {}): Anamnesis => ({
  queixa_principal: '', hda: '', hpp: '', historia_familiar: '', habitos_vida: {}, exame_fisico: '', sinais_vitais: {},
  laboratorio: {}, imagem: '', comorbidades: [], medicamentos_em_uso: [], alergias: [], funcao_renal: {}, funcao_hepatica: {},
  created_at: '2026-01-01', ...o,
} as Anamnesis);

describe('RM-108 — risco sem dados não é risco baixo', () => {
  it('lista o que falta e não publica percentual de Framingham nem meta de LDL', () => {
    const r = avaliarRiscoClinico(base());
    expect(dadosQueFaltam(r)).toEqual(expect.arrayContaining(['idade', 'pressão arterial', 'tabagismo', 'colesterol', 'creatinina ou TFG', 'alergias']));
    expect(JSON.stringify(r)).not.toMatch(/framingham|meta_ldl|estatina/i);
    expect(r.risco_farmacologico.protecoes).toEqual([]);
  });
  it('com os dados presentes, renal e cardiovascular não acusam falta', () => {
    const r = avaliarRiscoClinico(base({ idade: 62, sinais_vitais: { pa_sistolica: 158 }, habitos_vida: { tabagismo: 'nunca' }, laboratorio: { ldl: '110' }, funcao_renal: { tfg: 80 } }));
    expect(r.risco_cardiovascular.dados_ausentes).toEqual([]);
    expect(r.risco_renal.dados_ausentes).toEqual([]);
  });
  it('usa a idade do campo próprio e não confunde duração com idade', () => {
    expect(avaliarRiscoClinico(base({ idade: 80 })).risco_hemorragico.fatores.join()).toContain('80 anos');
    expect(avaliarRiscoClinico(base({ hda: 'Hipertensão há 80 anos' })).risco_hemorragico.fatores).toEqual([]);
  });
  it('doença negada ou sigla dentro de outra palavra não vira fator de risco', () => {
    expect(avaliarRiscoClinico(base({ hda: 'Nega diabetes. Em busca de avaliação.' })).risco_cardiovascular.fatores).toEqual([]);
    expect(mencionado('Teve IAM em 2020', 'iam')).toBe(true);
    expect(mencionado('Diabetes Mellitus Tipo 2', 'diabetes')).toBe(true);
  });
  it('faringoamigdalite não aparece só porque não há tosse nem coriza; com dor de garganta, aparece', () => {
    const ids = (a: Anamnesis) => analyzeClinical(a).hipoteses.map(h => h.cid10 ?? '');
    expect(ids(base({ queixa_principal: 'Pressão alta em casa' })).some(c => c.startsWith('J03') || c.startsWith('J02'))).toBe(false);
    expect(ids(base({ queixa_principal: 'Dor de garganta e febre', exame_fisico: 'exsudato em amígdalas' })).some(c => c.startsWith('J03') || c.startsWith('J02'))).toBe(true);
  });
});

describe('RM-108 — o plano terapêutico não afirma o que não foi informado', () => {
  const painel = fs.readFileSync(path.resolve(__dirname, '../components/modules/TherapeuticPanel.tsx'), 'utf8');
  it('sem cartão de prognóstico com valores fixos por diagnóstico', () => {
    expect(painel).not.toMatch(/PrognosisPanel|getPrognosisForDiagnosis/);
  });
  it('sem texto genérico de benefício para molécula sem dado cadastrado', () => {
    expect(getBeneficios('id-inexistente')).toEqual([]);
  });
  it('a sociedade exibida é a da diretriz citada', () => {
    const plano = getTherapeuticForCondition('has', 'HAS (I10)');
    const lista = (plano?.farmacologico ?? []).map(m => m.evidencia);
    expect(lista.length).toBeGreaterThan(3);
    for (const e of lista) {
      if (/^ESC/.test(e.diretriz)) expect(e.sociedade).toMatch(/^ESC/);
      expect(e.sociedade.length).toBeGreaterThan(1);
    }
  });
});

describe('RM-108 — textos que chegam à receita', () => {
  it('posologia diz dose e intervalo; nota técnica fica separada', () => {
    const l = getTherapeuticForCondition('has', 'HAS (I10)')!.farmacologico.find(m => m.molecula === 'Losartana')!;
    expect(l.posologia_completa).toMatch(/50 mg.*1x\/dia/);
    expect(l.nota_de_dose).toMatch(/Dose máxima/);
  });
  it('nenhuma posologia repete unidade ou intervalo', () => {
    for (const id of ['has', 'dm2', 'dislipidemia', 'asma', 'ic']) for (const m of getTherapeuticForCondition(id, id)?.farmacologico ?? []) {
      expect(m.posologia_completa).not.toMatch(/dia\)? (mg|mcg|g|UI)\b|mg mg|(\d+x\/dia).*— \1/);
    }
  });
  it('especialidade por extenso; texto livre intacto', () => {
    expect(rotuloEspecialidade('clinica_medica')).toBe('Clínica Médica');
    expect(rotuloEspecialidade('Dermatologia')).toBe('Dermatologia');
  });
  it('homem não recebe aviso de gestação não avaliada', () => {
    const ctx = (sexo: 'M' | 'F') => JSON.stringify(verificarPrescricao(['Losartana'], base({ sexo }))!.cobertura_contextual.pendencias);
    expect(ctx('F')).toMatch(/gesta/); expect(ctx('M')).not.toMatch(/gesta/);
  });
});
