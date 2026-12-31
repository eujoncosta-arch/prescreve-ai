// RM-110 — reumatologia, DRGE/H. pylori, geriatria e outras áreas.
import { describe, expect, it } from 'vitest';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import { analyzeClinical } from '@/lib/clinical-decision-support';
import type { Anamnesis } from '@/lib/types';
import { getMoleculeById } from '@/lib/drug-comparator';
import { screenPIMs, type PatientProfile } from '@/lib/geriatric-engine';
import { getAllDrugs, getDrugById } from '@/lib/pharma-database';

const plano = (cond: string) => getTherapeuticForCondition(cond, cond)!;
const item = (cond: string, id: string) => plano(cond).farmacologico.find((s) => s.id === id)!;
const idoso = (medicamentosAtivos: string[], extra: Partial<PatientProfile> = {}) =>
  screenPIMs({ idadeAnos: 70, sexo: 'F', diagnosticos: [], medicamentosAtivos, ...extra });
const sev = (id: string, meds: string[], extra: Partial<PatientProfile> = {}) => idoso(meds, extra).find((r) => r.id === id)?.severidade;

describe('RM-110 — gota', () => {
  it('colchicina: crise em baixa dose, sem o esquema repetido da bula', () => {
    const d = getDrugById('colchicina')!;
    expect(d.dose_adulto.instrucoes).toContain('1 mg no início e 0,5 mg 1 hora depois');
    expect(d.dose_adulto.instrucoes).toContain('não é recomendado');
    expect(d.ajuste_renal).toMatchObject({ tfg_60_30: '0,5 mg 1x/dia', tfg_30_15: '0,5 mg a cada 2 ou 3 dias', tfg_lt_15: 'Contraindicado' });
  });
  it('colchicina no protocolo: espera 12 h e limite renal da bula', () => {
    const c = item('gota', 'colchicina');
    expect(c.posologia_completa).toContain('aguardar 12 horas');
    expect(c.posologia_completa).not.toContain('2–3x/dia');
    expect(c.contraindicacoes).toContain('TFG < 15 ou diálise');
  });
  it('alopurinol: crise é precaução, não contraindicação', () => {
    for (const lista of [item('gota', 'alopurinol').contraindicacoes, getMoleculeById('alopurinol')!.contraindicacoes]) {
      expect(lista.join(' ')).not.toMatch(/crise/i);
    }
    expect(item('gota', 'alopurinol').posologia_completa).toContain('NÃO deve suspendê-lo na crise');
    expect(getDrugById('alopurinol_gota')!.alertas_especiais.join(' ')).toContain('HLA-B*5801');
  });
  it('naproxeno na gota segue o rótulo, igual na ficha e no protocolo', () => {
    expect(item('gota', 'naproxeno_gota').posologia_completa).toMatch(/750 mg.*250 mg de 8\/8h/);
    const esq = getDrugById('naproxeno')!.esquemas!.filter((e) => e.rotulo.startsWith('Crise de gota'));
    expect(esq.map((e) => [e.habitual, e.frequencias[0]])).toEqual([['750 mg', 'Dose única'], ['250 mg', '8/8h']]);
    expect(esq.every((e) => e.fonte?.includes('dailymed'))).toBe(true);
  });
  it('hiperuricemia sozinha não vira diagnóstico prévio de gota', () => {
    const a = (comorbidades: string[]): Anamnesis => ({
      queixa_principal: '', hda: '', hpp: '', historia_familiar: '', habitos_vida: {}, exame_fisico: '', sinais_vitais: {}, laboratorio: {},
      imagem: '', comorbidades, medicamentos_em_uso: [], alergias: [], gestante: false, lactante: false, funcao_renal: {}, funcao_hepatica: {},
    });
    const gota = (c: string[]) => analyzeClinical(a(c)).hipoteses.some((h) => h.id === 'gota');
    expect([gota(['Hiperuricemia']), gota(['Gota'])]).toEqual([false, true]);
  });
});

describe('RM-110 — DRGE e H. pylori', () => {
  it('domperidona sai da DRGE', () => {
    expect(item('drge', 'omeprazol').alternativas.join(' ')).not.toMatch(/domperidona/i);
    expect(getDrugById('domperidona')!.indicacoes_principais.join(' ')).not.toMatch(/reflux/i);
    expect(item('drge', 'omeprazol').evidencia.citacao).toContain('10.1590/S0004-2803.24612023-154');
  });
  it.each(['omeprazol', 'esomeprazol', 'pantoprazol', 'lansoprazol', 'rabeprazol'])('%s: Consenso Brasileiro 2026 e ressalva da tríplice', (id) => {
    const d = getDrugById(id)!;
    expect(d.alertas_especiais.join(' ')).toContain('10.1590/S0004-2803.24612026-043');
    expect(d.alertas_especiais.join(' ')).toContain('vonoprazana 20 mg 12/12h (uso fora de bula)');
    expect(d.esquemas!.find((e) => e.rotulo.includes('H. pylori'))!.instrucoes).toContain('desaconselha a tríplice só com IBP');
  });
});

describe('RM-110 — geriatria', () => {
  it('digoxina: STOPP só abaixo de 30', () => {
    expect([sev('stopp-a2', ['Digoxina'], { clcrMlMin: 40 }), sev('stopp-a2', ['Digoxina'], { clcrMlMin: 25 })]).toEqual([undefined, 'alta']);
  });
  it('sulfonilureias: todas no Beers; longa ação no STOPP a partir de 65', () => {
    for (const m of ['Gliclazida 30 mg', 'Glipizida', 'Glimepirida']) expect(sev('beers-sulfo-17', [m])).toBe('alta');
    expect([sev('stopp-e1', ['Glimepirida']), sev('stopp-e1', ['Gliclazida'])]).toEqual(['alta', undefined]);
  });
  it('AAS: some na prevenção secundária e pede o dado quando não se sabe', () => {
    expect(sev('beers-asa-08', ['AAS'], { diagnosticos: ['Infarto prévio'] })).toBeUndefined();
    expect(sev('beers-asa-08', ['AAS'], { diagnosticos: ['Prevenção primária'] })).toBe('alta');
    expect(idoso(['AAS']).find((r) => r.id === 'beers-asa-08')!.alerta).toContain('falta dado: se há doença cardiovascular');
  });
  it('insulina com basal não alerta; sem basal pede o esquema', () => {
    expect([sev('beers-insul-18', ['Insulina regular', 'Insulina NPH']), sev('beers-insul-18', ['Insulina regular'])]).toEqual([undefined, 'baixa']);
  });
  it('rivaroxabana em FA alerta; varfarina em prótese mecânica não', () => {
    expect(sev('beers-rivaroxabana-21', ['Rivaroxabana'], { diagnosticos: ['Fibrilação atrial'] })).toBe('moderada');
    expect(sev('beers-varfarina-22', ['Varfarina'], { diagnosticos: ['Fibrilação atrial', 'Prótese valvar mecânica'] })).toBeUndefined();
  });
  it('IECA/BRA com potássio: > 5,5 alerta, 5,0 não, sem dado avisa', () => {
    const k = (potassioMmolL?: number) => sev('stopp-ieca-bra-k', ['Enalapril'], { potassioMmolL });
    expect([k(5.6), k(5), k()]).toEqual(['alta', undefined, 'baixa']);
  });
  it.each([['stopp-dabigatrana', 'Dabigatrana', 30], ['stopp-xa', 'Apixabana', 15], ['stopp-colchicina', 'Colchicina', 15], ['stopp-espironolactona', 'Espironolactona', 30], ['stopp-nitrofurantoina', 'Nitrofurantoína', 45], ['stopp-metotrexato', 'Metotrexato', 30]] as const)('%s corta em %s < %i', (id, med, lim) => {
    expect([sev(id, [med], { clcrMlMin: lim - 1 }), sev(id, [med], { clcrMlMin: lim })]).toEqual(['alta', undefined]);
  });
  it('BZD em DPOC sem gasometria fica como não avaliado', () => {
    expect(sev('stopp-f1', ['Diazepam'], { diagnosticos: ['DPOC'] })).toBe('baixa');
    expect(sev('stopp-f1', ['Diazepam'], { diagnosticos: ['Insuficiência respiratória crônica'] })).toBe('alta');
  });
  it('rótulo só atribui ao Beers/STOPP o que é deles', () => {
    expect(idoso(['Metformina'], { clcrMlMin: 25 })[0].alerta).toMatch(/^\[STOPP v3 E6/);
    expect(idoso(['Prednisona']).find((r) => r.id === 'stopp-g1')!.alerta).toMatch(/^\[START v3 H2\]/);
  });
});

describe('RM-110 — demais fichas', () => {
  it('levodopa: vitamina B6; metotrexato: trimetoprima; doxazosina: Beers; hidroxicloroquina: OCT', () => {
    const alertas = (id: string) => getDrugById(id)!.alertas_especiais.join(' ');
    expect(alertas('levodopa_carbidopa')).toContain('dosar B6');
    expect(alertas('doxazosina')).toContain('Beers 2023');
    expect(alertas('hidroxicloroquina')).toContain('autofluorescência');
    expect(getDrugById('metotrexato_semanal_baixa_dose')!.interacoes_importantes.find((i) => i.com === 'trimetoprima')?.severidade).toBe('grave');
  });
  it('opioides trazem o alerta de uso prolongado', () => {
    const com = getAllDrugs().filter((d) => d.alertas_especiais.some((a) => a.includes('FDA, 07/2025'))).map((d) => d.nome_generico.toLowerCase()).join(' ');
    for (const m of ['tramadol', 'code', 'morfina', 'oxicodona', 'fentanil', 'buprenorfina', 'hidromorfona', 'metadona']) expect(com).toContain(m);
  });
});
