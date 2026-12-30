import { describe, it, expect } from 'vitest';
import { getAllDrugs, type EsquemaPosologico } from '@/lib/pharma-database';
import { calcFullDose } from '@/lib/dose-calculator';
import { calcularDosagem, getMedicamentoById } from '@/lib/dosing-engine';

const drug = (id: string) => getAllDrugs().find((d) => d.id === id)!;
const calc = (id: string, o: { rotulo?: RegExp; tfg?: number; conc?: string; peso?: number; formas?: string[] } = {}) => {
  const d = drug(id);
  const e: EsquemaPosologico | undefined = o.rotulo ? d.esquemas?.find((x) => o.rotulo!.test(x.rotulo)) : undefined;
  if (o.rotulo && !e) throw new Error(`esquema ${o.rotulo} não existe em ${id}`);
  const marca = d.marcas[0];
  return calcFullDose({ ...d, dose_adulto: e ?? d.dose_adulto, formas_apresentacao: o.formas }, 80, o.peso ?? 55, o.conc ?? marca.concentracoes[0], o.tfg, '', false, false, 1.6);
};

describe('RM-108 fiscalização — função renal bloqueia a dose cheia', () => {
  it('enoxaparina com TFG 20: esquemas usuais não dão número; os esquemas renais dão a dose da bula', () => {
    for (const r of [/^Profilaxia no paciente clínico/, /^TVP — 2x/, /^TVP — 1x/, /^Angina/]) {
      const x = calc('enoxaparina', { rotulo: r, tfg: 20 });
      expect(x.dose_por_tomada, String(r)).toBe(0);
      expect(x.alertas.some((a) => a.startsWith('🚨 BLOQUEADO'))).toBe(true);
    }
    expect(calc('enoxaparina', { rotulo: /^Profilaxia — ClCr/, tfg: 20 })).toMatchObject({ dose_por_tomada: 20, tomadas_dia: 1 });
    expect(calc('enoxaparina', { rotulo: /^Tratamento .* ClCr/, tfg: 20 })).toMatchObject({ dose_por_tomada: 55, tomadas_dia: 1 });
  });
  it('esquema renal não serve para função normal, e o usual segue calculando', () => {
    expect(calc('enoxaparina', { rotulo: /^Profilaxia — ClCr/, tfg: 90 }).dose_por_tomada).toBe(0);
    expect(calc('enoxaparina', { rotulo: /^TVP — 2x/, tfg: 90 }).dose_por_tomada).toBe(55);
  });
  it.each([['gentamicina_sistemica', /função renal normal — 3/], ['amicacina', /^Função renal normal — 2/]] as const)('%s com TFG 20 bloqueia', (id, rotulo) => {
    expect(calc(id, { rotulo, tfg: 20 }).dose_por_tomada).toBe(0);
  });
  it('"EVITAR" no cadastro é crítico (desabilita Aplicar)', () => {
    expect(calc('morfina-paliativa', { tfg: 20 }).alertas.some((a) => a.startsWith('🚨 FUNÇÃO RENAL'))).toBe(true);
  });
  it('invariante do catálogo: TFG 20 nunca dá número quando o texto manda reduzir', () => {
    for (const d of getAllDrugs()) for (const e of [d.dose_adulto, ...(d.esquemas ?? [])]) {
      if (!/^reduzir/i.test(d.ajuste_renal?.tfg_30_15 ?? '') || ('clcr' in e && e.clcr)) continue;
      const r = calcFullDose({ ...d, dose_adulto: e }, 50, 70, d.marcas[0].concentracoes[0], 20, '', false, false, 1.7);
      expect(r.dose_por_tomada === 0 || r.alertas.some((a) => a.startsWith('🚨')), `${d.id}: ${e.habitual}`).toBe(true);
    }
  });
});

describe('RM-108 fiscalização — via da apresentação', () => {
  it('apresentação injetável nunca recebe posologia oral, nem o contrário', () => {
    for (const d of getAllDrugs()) for (const e of [d.dose_adulto, ...(d.esquemas ?? [])]) for (const m of d.marcas) {
      const inj = m.formas.length > 0 && m.formas.every((f) => /inje[tc]|ampola/i.test(f)) && e.via === 'VO';
      const oral = m.formas.length > 0 && m.formas.every((f) => /^(comprimido|c[aá]psula|xarope)/i.test(f)) && ['IV', 'IM', 'SC'].includes(e.via);
      if (!inj && !oral) continue;
      for (const c of m.concentracoes) expect(calcFullDose({ ...d, dose_adulto: e, formas_apresentacao: m.formas }, 50, 70, c, 90, '', false, false, 1.7).dose_por_tomada, `${d.id} ${m.nome} ${c} ${e.via}`).toBe(0);
    }
  });
});

describe('RM-108 fiscalização — /dosagem: adolescente com menos de 40 kg', () => {
  it.each(['paracetamol', 'dipirona'])('%s: dose fixa de adulto nunca sai para 32 kg aos 12,5 anos', (id) => {
    const m = getMedicamentoById(id)!;
    for (const f of m.formulacoes) {
      const r = calcularDosagem(32, 145, Math.round(12.5 * 365.25), m, f.id);
      if (r?.ok) expect(r.dose_total_dia_mg / 32, `${id} ${f.id}`).toBeLessThanOrEqual(id === 'paracetamol' ? 75 : 100);
    }
  });
});

describe('RM-108 — ausência de dado nunca é silenciosa', () => {
  it('ficha sem ajuste hepático ou renal avisa quando o paciente tem a disfunção', () => {
    for (const d of getAllDrugs()) {
      const r = calcFullDose(d, 50, 70, d.marcas[0]?.concentracoes[0] ?? '', 40, 'C', false, false, 1.7);
      if (!d.ajuste_hepatico) expect(r.alertas.some((a) => a.includes('não há dado de ajuste hepático')), d.id).toBe(true);
      if (!d.ajuste_renal) expect(r.alertas.some((a) => a.includes('não há dado de ajuste renal')), d.id).toBe(true);
    }
  });
});
