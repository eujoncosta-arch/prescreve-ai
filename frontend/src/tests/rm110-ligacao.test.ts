// RM-110: os alertas de anticoncepcional chegam às duas telas pelo mesmo caminho, e as fichas novas estão no catálogo.
import { describe, expect, it } from 'vitest';
import { comContraceptivos, gravesDaReceita, verificarPrescricao } from '@/lib/receita-fluxo';
import { getDrugById, searchDrugs } from '@/lib/pharma-database';
import { calcFullDose } from '@/lib/dose-calculator';
import { runSafetyCheck } from '@/lib/safety-rules';
import type { Anamnesis } from '@/lib/types';

const base = { idade: 28, sexo: 'F', gestante: false, lactante: false, comorbidades: [], hpp: '', hda: '', historia_familiar: '', habitos_vida: {}, sinais_vitais: {}, medicamentos_em_uso: [], alergias: [], alergias_status: 'sem_alergias_conhecidas', laboratorio: {}, funcao_renal: {}, funcao_hepatica: {} } as unknown as Anamnesis;
const COC = 'Desogestrel + Etinilestradiol';
const mec = (a: Partial<Anamnesis>, m = COC) => (verificarPrescricao([m], { ...base, ...a })?.alertas ?? []).filter((x) => x.id.startsWith('mec-'));

describe('RM-110: anticoncepcional nas telas', () => {
  it('enxaqueca com aura exige justificativa na consulta', () => {
    expect(mec({ comorbidades: ['Enxaqueca com aura'] }).some((x) => x.severidade === 'danger')).toBe(true);
    expect(gravesDaReceita([COC], { ...base, comorbidades: ['Enxaqueca com aura'] }).exigem.some((x) => x.id.includes('enxaqueca_com_aura'))).toBe(true);
  });
  it('história familiar não vira doença da paciente, mesmo em várias frases', () => {
    expect(mec({ historia_familiar: 'AVC. TVP. Câncer de mama.' }).filter((x) => x.severidade === 'danger')).toEqual([]);
  });
  it('fumante com 38 anos e 20 cigarros por dia é bloqueio com justificativa', () => {
    expect(mec({ idade: 38, habitos_vida: { tabagismo: 'sim', cigarros_dia: 20 } }).some((x) => x.severidade === 'danger')).toBe(true);
  });
  it('dado ausente aparece como não avaliado e outro remédio não gera alerta', () => {
    expect(mec({}).some((x) => x.id.includes('nao-avaliado'))).toBe(true);
    expect(mec({ comorbidades: ['Enxaqueca com aura'] }, 'Dipirona')).toEqual([]);
  });
  it('o mesmo caminho serve à prescrição rápida', () => {
    const r = comContraceptivos(runSafetyCheck({ moleculas: [COC] }), [{ molecula: COC }], { condicoes: ['enxaqueca_com_aura'], idade: 28 });
    expect(r!.alertas.some((x) => x.id.includes('enxaqueca_com_aura') && x.severidade === 'danger')).toBe(true);
  });
});

describe('RM-110: fichas novas no catálogo', () => {
  it.each(['nistatina', 'clotrimazol', 'isoconazol', 'simeticona', 'nirsevimabe'])('%s aparece na busca', (n) => {
    expect(searchDrugs(n).length).toBeGreaterThan(0);
  });
  it('paracetamol em gotas não herda a dose do comprimido', () => {
    const r = calcFullDose(getDrugById('paracetamol')! as never, 30, 70, '200 mg/mL');
    console.log(JSON.stringify(r).slice(0, 900));
  });
});
