// RM-110 — pneumologia e infectologia: posologias corrigidas, fusão de fichas e fichas novas.
import { describe, it, expect } from 'vitest';
import { getAllDrugs, getDrugById, idVigente, searchAllDrugs, type QuickDrug } from '@/lib/pharma-database';
import { RM110_INFECTO } from '@/lib/pharma-database-rm110-infecto';
import { calcFullDose, parseFrequencia, type FullDoseInput } from '@/lib/dose-calculator';
import { interpretarDoseAdulto } from '@/lib/dose-adulto';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import { CONDITION_CLASS_KEYS, eligibilityContextFromAnamnesis } from '@/lib/therapeutic-class-expansion';
import type { Anamnesis } from '@/lib/types';
import { EVIDENCE_DB } from '@/lib/evidence-engine';
import { GUIDELINE_UPDATES } from '@/lib/guideline-updates';

const ficha = (id: string) => getDrugById(id)!;
const dose = (d: QuickDrug, conc: string, esquema?: string) => {
  const e = esquema ? d.esquemas?.find((x) => x.rotulo.startsWith(esquema)) : undefined;
  if (esquema) expect(e, esquema).toBeDefined();
  return calcFullDose({ ...d, ...(e ? { dose_adulto: e } : {}) } as unknown as FullDoseInput, 45, 70, conc);
};

describe('posologia que depende da apresentação', () => {
  it('claritromicina: LP 1x/dia, liberação imediata 12/12h', () => {
    const c = ficha('claritromicina');
    expect(dose(c, '500 mg LP (Klaricid UD)')).toMatchObject({ dose_por_tomada: 500, tomadas_dia: 1 });
    expect(dose(c, '500 mg')).toMatchObject({ dose_por_tomada: 500, tomadas_dia: 2 });
  });
  it('amoxicilina-clavulanato: regra do médico preservada', () => {
    const p = ficha('amoxicilina_clavulanato').posologia_por_concentracao!;
    const freq = (c: string) => p.find((x) => x.concentracoes.some((y) => y.startsWith(c)))!.frequencias[0];
    expect(parseFrequencia(freq('500/125'))).toMatchObject({ tomadasDia: 3 });
    expect(parseFrequencia(freq('875/125'))).toMatchObject({ tomadasDia: 2 });
  });
  it('PAC ambulatorial: amoxicilina 1 g 8/8h fecha com 2 cápsulas de 500 mg', () => {
    const r = dose(ficha('amoxicilina'), '500 mg', 'PAC ambulatorial');
    expect(r).toMatchObject({ dose_por_tomada: 1000, tomadas_dia: 3, dose_total_dia: 3000 });
    expect(r.dose_por_tomada / 500).toBe(2);
  });
});

describe('fichas unificadas', () => {
  it.each([['prednisolona_asma', 'prednisolona'], ['azitromicina_dpoc', 'azitromicina']])('%s resolve para %s', (antigo, atual) => {
    expect(idVigente(antigo)).toBe(atual);
    expect(getDrugById(antigo)).toBe(getDrugById(atual));
    expect(getAllDrugs().some((d) => d.id === antigo)).toBe(false);
    expect(searchAllDrugs(atual).filter((d) => d.molecula.toLowerCase().startsWith(atual) && d.id === atual)).toHaveLength(1);
  });
  it('id que não foi unificado passa direto', () => { for (const id of ['amoxicilina', 'inexistente', 'toString']) expect(idVigente(id)).toBe(id); });
});

describe('antimicrobianos', () => {
  it('ciprofloxacino sem esquema de cistite não complicada', () => {
    expect((ficha('ciprofloxacino').esquemas ?? []).filter((e) => /cistite/i.test(e.rotulo) && /n[ãa]o complicada/i.test(e.rotulo))).toEqual([]);
  });
  it('oseltamivir: teto de 150 mg/dia', () => { expect(ficha('oseltamivir').dose_adulto.max).toBe('150 mg/dia'); });
  it('fichas novas: esquemas calculáveis, com fonte, e sem cálculo infantil', () => {
    expect(RM110_INFECTO.map((d) => d.id)).toEqual(['fosfomicina', 'norfloxacino']);
    for (const d of RM110_INFECTO) {
      expect(d.atc_code).toMatch(/^J01/); expect(d.uso_pediatrico).toBe('nao_aplicavel');
      for (const e of d.esquemas!) {
        expect(interpretarDoseAdulto(e.habitual, e.unidade).calculavel, e.rotulo).toBe(true);
        expect(e.fonte).toMatch(/^https:/); expect(parseFrequencia(e.frequencias[0]).tipo).not.toBe('nao_reconhecida');
      }
      expect(calcFullDose(d as unknown as FullDoseInput, 8, 25, '').dose_por_tomada).toBe(0);
    }
  });
  it('norfloxacino: alerta de classe e ajuste com ClCr até 30', () => {
    const n = RM110_INFECTO[1]; const alertas = n.alertas_especiais.join(' ');
    for (const t of [/TENDÃO/, /AORTA/, /NÃO usar em cistite/]) expect(alertas).toMatch(t);
    expect(n.esquemas!.filter((e) => e.clcr![0] === 0).map((e) => e.frequencias[0])).toEqual(['1x/dia']);
    expect(n.esquemas!.some((e) => /cistite|gonorr/i.test(e.rotulo))).toBe(false);
  });
});

describe('condutas', () => {
  const plano = (id: string) => getTherapeuticForCondition(id, id)!;
  const texto = (id: string) => JSON.stringify(plano(id));
  it('DPOC: LAMA+LABA é o início nos grupos B e E, sem sugestão repetida', () => {
    const dupla = plano('dpoc').farmacologico.filter((s) => /umeclid/i.test(s.molecula) && /vilanterol/i.test(s.molecula));
    expect(dupla.map((s) => s.indicacao)).toEqual(['DPOC grupos B e E: tratamento inicial']);
    expect(plano('dpoc').farmacologico.find((s) => s.id === 'tiotropio')!.indicacao).toMatch(/^Grupo A.*Grupos B e E: iniciar com LAMA\+LABA/);
    expect(CONDITION_CLASS_KEYS.dpoc[0]).toBe('LABA_LAMA');
  });
  it('asma: salbutamol nunca isolado; máximo de 12 inalações por dia', () => {
    expect(plano('asma').farmacologico.find((s) => s.id === 'salbutamol_resgate')!.indicacao).toMatch(/nunca salbutamol isolado/);
    expect(texto('asma')).toMatch(/Máximo de 12 inalações\/dia/);
  });
  it('faringoamigdalite: o escore indica teste, não antibiótico', () => {
    expect(texto('faringoamigdalite')).toMatch(/decidir quem TESTAR/); expect(texto('faringoamigdalite')).not.toMatch(/RADT positivo ou escore/);
  });
  it('PAC: 1 g 8/8h, corticoide só na grave e 875/125 de 12/12h', () => {
    expect(plano('pac').farmacologico[0].dose.dose_padrao).toBe('1 g');
    expect(texto('pac')).toMatch(/PAC não grave: não usar corticoide/); expect(texto('pac')).toMatch(/875\/125 mg 12\/12h/);
  });
  // Mesmo caminho do DiagnosticPanel: anamnese → contexto → plano final, que o TherapeuticPanel abre em farmacologico[0].
  const tela = (id: string, comorbidades: string[] = []) =>
    getTherapeuticForCondition(id, id, eligibilityContextFromAnamnesis({ comorbidades } as unknown as Anamnesis))!;
  const isolado = /^(formoterol|salmeterol|indacaterol|olodaterol|vilanterol)$/i;
  it.each([[[]], [['Hipertensão arterial']], [['Rinite alérgica']]])('tela: DPOC abre com LAMA+LABA; isolados são contextuais (%j)', (comorbidades) => {
    const f = tela('dpoc', comorbidades).farmacologico;
    expect(f[0].id).toBe('vilanterol_umeclidinio');
    expect(f[0].prioridade!.tier).not.toBe('contextual');
    const monos = f.filter((s) => isolado.test(s.molecula) || /^(tiotr|umeclid[^/+]*$|glicopirr[^/+]*$|aclid|ipratr)/i.test(s.molecula));
    expect(monos.length).toBeGreaterThanOrEqual(4);
    expect(monos.filter((s) => s.prioridade!.tier !== 'contextual').map((s) => s.molecula)).toEqual([]);
  });
  it('tela: DPOC com asma abre com corticoide inalatório e não oferece LABA isolado', () => {
    const p = tela('dpoc', ['Asma brônquica']);
    expect(p.farmacologico[0].molecula).toMatch(/budesonida|fluticasona|beclometasona/i);
    expect(p.farmacologico.filter((s) => isolado.test(s.molecula))).toEqual([]);
    expect(tela('dpoc', ['Plasmocitoma']).farmacologico[0].id).toBe('vilanterol_umeclidinio');
  });
  it.each([[[]], [['Rinite alérgica']], [['DPOC']]])('tela: asma abre com CI+formoterol; sem LABA isolado; antileucotrieno contextual (%j)', (comorbidades) => {
    const f = tela('asma', comorbidades).farmacologico;
    expect(f[0].id).toBe('budesonida_formoterol');
    expect(f.filter((s) => isolado.test(s.molecula))).toEqual([]);
    const anti = f.filter((s) => /lucaste/i.test(s.molecula));
    expect(anti.length).toBeGreaterThan(0);
    expect(anti.every((s) => s.prioridade!.tier === 'contextual')).toBe(true);
  });
  it('tela: PAC e faringoamigdalite abrem com amoxicilina', () => {
    const pac = tela('pac').farmacologico[0];
    expect([pac.molecula, pac.dose.dose_padrao]).toEqual(['Amoxicilina', '1 g']);
    expect(tela('faringoamigdalite').farmacologico[0].molecula).toMatch(/^Amoxicilina/);
  });
  it('IMPACT com PMID certo e edições novas registradas', () => {
    const estudos = EVIDENCE_DB.flatMap((d) => d.diretrizes.flatMap((g) => g.terapias.flatMap((t) => t.estudos)));
    expect(estudos.find((e) => e.id === 'impact')!.pmid).toBe('29668352');
    expect(GUIDELINE_UPDATES.map((g) => g.id)).toEqual(expect.arrayContaining(['gold-2027', 'gina-2026']));
  });
});
