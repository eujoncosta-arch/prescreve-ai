import { describe, expect, it } from 'vitest';
import { getAllDrugs } from '@/lib/pharma-database';
import { calcularDosagem, MEDICAMENTOS_DOSAGEM } from '@/lib/dosing-engine';

const metformina = MEDICAMENTOS_DOSAGEM.find(m => m.id === 'metformina')!;
const calcular = (idadeAnos: number, tfg?: number) =>
  calcularDosagem(70, 170, Math.round(idadeAnos * 365.25), metformina, 'met-comp-500', tfg === undefined ? {} : { tfg_ml_min: tfg })!;

describe('metformina: teto diário pela função renal', () => {
  it.each([[14], [50], [75]])('com TFG 30–44, o máximo mostrado é 1000 mg/dia (%i anos)', idade => {
    for (const tfg of [30, 44.9]) {
      const r = calcular(idade, tfg);
      expect(r.ok).toBe(true);
      expect(r.dose_total_dia_mg).toBe(1000);
      expect(r.dose_maxima_por_dia_mg).toBe(1000);
      expect(r.aviso).toContain('1000 mg/dia');
    }
  });

  it('com TFG de 45 ou mais, o teto da regra não muda', () => {
    expect(calcular(50, 45).dose_maxima_por_dia_mg).toBe(2550);
    expect(calcular(50, 90).dose_maxima_por_dia_mg).toBe(2550);
    expect(calcular(75, 90).dose_maxima_por_dia_mg).toBe(2000);
  });

  it('com TFG abaixo de 30, nenhuma dose é calculada', () => {
    for (const idade of [14, 50, 75]) expect(calcular(idade, 29.9).ok).toBe(false);
  });
});

describe('fichas de endocrinologia e nefrologia', () => {
  const ficha = (id: string) => getAllDrugs().find(d => d.id === id)!;

  it('finerenona: dose inicial pela TFGe, sem esquema abaixo de 25', () => {
    const f = ficha('finerenona');
    const cobre = (tfg: number) => f.esquemas!.filter(e => tfg >= e.clcr![0]! && (e.clcr![1] === null || tfg < e.clcr![1]!));
    expect(cobre(24)).toHaveLength(0);
    expect(cobre(25).map(e => e.habitual)).toEqual(['10 mg']);
    expect(cobre(60).map(e => e.habitual)).toEqual(['20 mg']);
    expect(f.esquemas!.every(e => e.max === '20 mg/dia' && e.fonte)).toBe(true);
    expect(f.ajuste_renal!.dialisavel).toBe(false);
  });

  it('empagliflozina: esquema de doença renal crônica a partir de TFGe 20, só 10 mg', () => {
    const drc = ficha('empagliflozina').esquemas!.find(e => e.rotulo === 'Doença renal crônica')!;
    expect(drc.clcr).toEqual([20, null]);
    expect(drc.max).toBe('10 mg/dia');
  });

  it('denosumabe: avisa hipocalcemia grave na doença renal avançada', () => {
    const d = ficha('denosumabe');
    expect(d.alertas_especiais[0]).toContain('hipocalcemia grave');
    expect(d.alertas_especiais.join(' ')).not.toContain('eficácia em DRC');
  });

  it('cinacalcete: não se apresenta como livre de restrição na DRC sem diálise', () => {
    const c = ficha('cinacalcete').ajuste_renal!;
    expect(c.tfg_60_30).toContain('Não indicado');
    expect(c.tfg_30_15).toContain('Não indicado');
  });

  it('sevelamer, lantânio e orlistate: intervalos do rótulo', () => {
    const texto = (id: string, com: RegExp) => ficha(id).interacoes_importantes.find(i => com.test(i.com))!.descricao;
    expect(texto('sevelamer', /ciprofloxacino/)).toContain('2 h antes ou 6 h depois');
    expect(texto('carbonato-lantanio', /Fluorquinolonas/)).toContain('1 h antes ou 4 h depois');
    expect(texto('orlistate', /Levotiroxina/)).toContain('4 h');
  });
});
