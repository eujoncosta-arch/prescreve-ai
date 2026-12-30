// ============================================================
// RM-108 — motor da tela de prescrição: FALHA FECHADA. Cada caso abaixo saiu ERRADO do motor anterior (medido no catálogo em 29/12/2026).
// ============================================================
import { describe, it, expect } from 'vitest';
import { getAllDrugs, formaParaConcentracao, type QuickDrug } from '@/lib/pharma-database';
import { calcFullDose, calcCrCl, parseConcentration, parseFrequencia, type FullDoseInput } from '@/lib/dose-calculator';
import { interpretarDoseAdulto, arredondarDose, limitesDeIdade, maximoDiarioMg, numeroBR } from '@/lib/dose-adulto';

const base = (h: string, u: string, f: string, extra: Partial<FullDoseInput> = {}): FullDoseInput => ({
  molecula: 'Teste', dose_adulto: { habitual: h, max: '9999', unidade: u, via: 'VO', frequencias: [f] }, alertas_especiais: [], uso_gestante: 'avaliar', uso_lactante: 'avaliar', ...extra });
const adulto = (d: FullDoseInput, conc = '') => calcFullDose(d, 45, 70, conc, undefined, '', false, false, 1.7);
const bloqueado = (r: { alertas: string[] }) => r.alertas.some((a) => a.startsWith('🚨'));

describe('periodicidade: semanal, mensal e dose única NUNCA viram "1x/dia"', () => {
  it.each([['1x/semana', '1x/semana'], ['1x/mês', '1x/mês'], ['A cada 21 dias', 'A cada 21 dias'], ['Dose única', 'Dose única']])('%s', (f, esperado) => {
    const r = adulto(base('70', 'mg', f)); expect(r.posologia_sugerida).toBe(`70 mg VO ${esperado}`); expect(r.posologia_sugerida).not.toMatch(/dia\b(?<!21 dias)$/);
    expect(r.tomadas_dia).toBe(0); expect(r.dose_total_dia).toBe(0); expect(r.periodicidade).not.toBe('diaria');
  });
  it('catálogo inteiro: nenhum medicamento com periodicidade não diária é exibido como diário', () => {
    for (const d of getAllDrugs()) {
      const t = parseFrequencia(d.dose_adulto.frequencias[0] ?? '').tipo; if (t !== 'nao_diaria' && t !== 'unica') continue;
      expect(adulto(d as unknown as FullDoseInput, d.marcas[0]?.concentracoes[0]).frequencia, d.id).toBe(d.dose_adulto.frequencias[0]);
    }
  });
  it('"2–4×/dia | Dose única IV" é regime combinado, não dose única', () => { expect(parseFrequencia('2–4×/dia (ansiedade) | Dose única IV (status)').tipo).toBe('variavel'); });
});

describe('números, unidades e base', () => {
  it('decimal com vírgula e milhar brasileiros', () => {
    expect([numeroBR('0,125'), numeroBR('0.5'), numeroBR('1.500'), numeroBR('10.000'), numeroBR('0.125'), numeroBR('12.5')]).toEqual([0.125, 0.5, 1500, 10000, 0.125, 12.5]);
    expect(adulto(base('0,125 mg 1x/dia', 'mg', '1x/dia')).posologia_sugerida).toBe('0.125 mg VO 1x/dia');
    expect(parseConcentration('1.000 mg').mg_por_unidade).toBe(1000); expect(arredondarDose(0.0625)).toBe(0.063);
  });
  it('dose por DIA é dividida pelas tomadas (lítio 900 mg/dia 2x ⇒ 450 mg por tomada, não 900)', () => {
    const r = adulto(base('900', 'mg/dia', '2x/dia')); expect(r.dose_por_tomada).toBe(450); expect(r.dose_total_dia).toBe(900);
  });
  it('dose por kg do adulto é multiplicada pelo peso; por m², pela superfície', () => {
    const r = adulto(base('3 mg/kg', 'mg/kg', '1x/dia')); expect(r.dose_por_tomada).toBe(210); expect(r.dose_unidade).toBe('mg');
    const m = adulto(base('500 mg/m²', 'mg/m²', 'A cada 21 dias')); expect(m.bsa_m2).toBeCloseTo(1.82, 2); expect(m.dose_por_tomada).toBe(910);
    expect(bloqueado(calcFullDose(base('500 mg/m²', 'mg/m²', '1x/dia'), 45, 70, ''))).toBe(true);   // sem altura
  });
  it.each([['400–800 mcg/dia', 'mg'], ['10 UI 1x/dia', 'UI/kg'], ['30 mcg EE + 150 mcg LNG', 'mg'], ['10 mg/mL — 1 mg IM', 'mg'], ['2 inalações 2×/dia', 'mcg'], ['0–15 min antes das refeições', 'UI'],
    ['Individualizar conforme INR', 'mg'], ['500 mg VO q12h ou 400 mg IV q8h', 'mg'], ['750 mg 3x/dia (ataque) → 375 mg', 'mg'], ['0,1–0,5 mcg/kg/min IC', 'mcg/kg/min'], ['1,6 mcg/kg/dia', 'mcg']])('"%s" com unidade "%s" ⇒ não calcula', (h, u) => {
    expect(interpretarDoseAdulto(h, u).calculavel).toBe(false); const r = adulto(base(h, u, '1x/dia')); expect(r.dose_por_tomada).toBe(0); expect(bloqueado(r)).toBe(true); expect(r.posologia_sugerida).toMatch(/^⚠ Dose não calculada/);
  });
  it('faixa: o motor não assume o mínimo; só calcula com a escolha do médico, e só dentro da faixa', () => {
    const d = base('75–150', 'mg', '1x/dia'); expect(adulto(d).dose_por_tomada).toBe(0); expect(adulto(d).dose_faixa).toEqual({ min: 75, max: 150, rotulo: 'mg' });
    const com = (v: number) => calcFullDose(d, 45, 70, '', undefined, '', false, false, 1.7, undefined, v);
    expect(com(100).dose_por_tomada).toBe(100); expect(bloqueado(com(100))).toBe(false); expect(bloqueado(com(300))).toBe(true);
  });
  it('volume: mcg é convertido para mg antes de dividir por mg/mL (100 mcg a 0,1 mg/mL = 1 mL, não 1000 mL); UI nunca converte', () => {
    expect(adulto(base('100', 'mcg', '1x/dia'), '0,1 mg/mL').volume_por_tomada).toBe(1); expect(adulto(base('100', 'UI', '1x/dia'), '10 mg/mL').volume_por_tomada).toBeUndefined();
    expect(parseConcentration('50 mcg/mL')).toMatchObject({ tipo: 'liquido', mg_por_mL: 0.05 }); expect(parseConcentration('0,5 mg + 0,25 mg/mL').tipo).toBe('desconhecido');
  });
  it('máximo diário explícito é conferido', () => { expect(maximoDiarioMg('4 g/dia')).toBe(4000); expect(maximoDiarioMg('875')).toBeUndefined(); expect(bloqueado(adulto({ ...base('1000', 'mg', '6x/dia'), dose_adulto: { habitual: '1000', max: '4 g/dia', unidade: 'mg', via: 'VO', frequencias: ['6x/dia'] } }))).toBe(true); });
});

describe('criança nunca recebe dose de adulto', () => {
  it('catálogo inteiro: abaixo de 12 anos, só há dose quando existe regra pediátrica própria e a idade está nela', () => {
    for (const d of getAllDrugs()) for (const [idade, peso] of [[3 / 365, 3.2], [14 / 365, 3.5], [0.17, 5], [0.5, 8], [4, 15], [11.9, 38]] as const) {
      const r = calcFullDose(d as unknown as FullDoseInput, idade, peso, d.marcas[0]?.concentracoes[0] ?? '', undefined, '', false, false, 1.1);
      if (r.dose_por_tomada > 0) {
        const lim = limitesDeIdade(d.dose_pediatrica!.faixa_etaria)!; expect(r.fonte, d.id).toMatch(/^pediatrica/); expect(idade, d.id).toBeGreaterThanOrEqual(lim.minAnos);
      } else expect(bloqueado(r), `${d.id}@${idade}`).toBe(true);
    }
  });
  it('neonato: nenhum medicamento do catálogo é calculado automaticamente', () => {
    for (const d of getAllDrugs()) expect(calcFullDose(d as unknown as FullDoseInput, 14 / 365, 3.5, '', undefined, '', false, false, 0.5).dose_por_tomada, d.id).toBe(0);
  });
  it('dipirona aos 60 dias: bloqueada (idade mínima cadastrada > 3 meses)', () => {
    const d = getAllDrugs().find((x) => x.id === 'dipirona')!; expect(bloqueado(calcFullDose(d as unknown as FullDoseInput, 60 / 365, 5, ''))).toBe(true);
  });
  it('adolescente < 40 kg ou fármaco sem uso pediátrico: bloqueado; ≥ 40 kg: avisa que é dose de adulto', () => {
    const d = base('500', 'mg', '2x/dia'); expect(bloqueado(calcFullDose(d, 13, 35, ''))).toBe(true); expect(bloqueado(calcFullDose({ ...d, uso_pediatrico: 'nao_aplicavel' }, 16, 60, ''))).toBe(true);
    const ok = calcFullDose(d, 15, 55, ''); expect(bloqueado(ok)).toBe(false); expect(ok.alertas.join()).toMatch(/dose abaixo é a de ADULTO/);
  });
  it('Cockcroft-Gault não é aplicada a menores de 18 anos', () => { expect(calcCrCl({ idade: 10, sexo: 'M', peso: 30, creatinina: 0.5 })).toBeNull(); });
});

describe('apresentação', () => {
  const amc = getAllDrugs().find((d) => d.id === 'amoxicilina_clavulanato')! as QuickDrug;
  it('amoxicilina-clavulanato: 500/125 = 8/8h; 875/125 = 12/12h', () => {
    const c = (re: RegExp) => amc.marcas.flatMap((m) => m.concentracoes).filter((x) => re.test(x));
    for (const x of c(/^500\D/)) expect(adulto(amc as unknown as FullDoseInput, x).posologia_sugerida, x).toBe('500 mg VO a cada 8 horas');
    for (const x of c(/^875\D/)) expect(adulto(amc as unknown as FullDoseInput, x).posologia_sugerida, x).toBe('875 mg VO a cada 12 horas');
    expect(c(/^(500|875)\D/).length).toBeGreaterThan(0);
  });
  it('forma farmacêutica acompanha a concentração; sem correspondência única fica vazia', () => {
    const b = { nome: 'X', laboratorio: 'Y', concentracoes: [], formas: ['Comprimido', 'Suspensão oral'] };
    expect(formaParaConcentracao(b, '250 mg/5 mL')).toBe('Suspensão oral'); expect(formaParaConcentracao(b, '500 mg')).toBe('Comprimido'); expect(formaParaConcentracao({ ...b, formas: ['Comprimido', 'Cápsula'] }, '500 mg')).toBe('');
  });
  it('dose que não fecha com a apresentação é avisada', () => { expect(adulto(base('500', 'mg', '1x/dia'), '875 mg').alertas.join()).toMatch(/não corresponde a unidades inteiras/); });
});

describe('gate do catálogo: esquemas estruturados são calculáveis', () => {
  it('todo `esquemas[]` cadastrado é interpretável, com unidade coerente, uma só periodicidade e fonte lida', () => {
    for (const d of getAllDrugs()) for (const e of d.esquemas ?? []) {
      const infusao = /min|\/h/.test(e.unidade); const i = interpretarDoseAdulto(e.habitual, e.unidade);
      expect(infusao || i.calculavel, `${d.id} · ${e.rotulo}: ${e.habitual} (${e.unidade}) ${i.calculavel ? '' : i.motivo}`).toBe(true);
      expect(e.fonte, `${d.id} · ${e.rotulo}`).toBeTruthy(); expect(parseFrequencia(e.frequencias[0] ?? '').tipo, `${d.id} · ${e.frequencias[0]}`).not.toBe('nao_reconhecida');
    }
  });
});
