// RM-110 — Hipertensão: plano da gestante e da lactante, potássio com IECA/BRA/ARNI/ARM e limiares obstétricos.
import { describe, expect, it } from 'vitest';
import { filtrarPlanoPorPaciente, getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import { runSafetyCheck } from '@/lib/safety-rules';
import { alertasGraves } from '@/lib/receita';
import { analyzeClinical } from '@/lib/clinical-decision-support';
import * as obstetric from '@/lib/obstetric-engine';

const diag = { condition_id: 'has', nome: 'Hipertensão', cid10: 'I10' } as unknown as Parameters<typeof getTherapeuticForCondition>[1];
const plano = (ctx?: Record<string, unknown>) =>
  getTherapeuticForCondition('has', diag, ctx as Parameters<typeof getTherapeuticForCondition>[2])!;
const nomes = (p: ReturnType<typeof plano>) => p.farmacologico.map((s) => s.molecula);
const PROIBIDAS_GESTANTE = /ECA|IECA|BRA\b|angiotensina|ARNI|tiaz/i;

const porIds = (ids: string[], extra: Record<string, unknown> = {}) =>
  runSafetyCheck({ moleculas: ids, entidade_ids: ids, ...extra } as Parameters<typeof runSafetyCheck>[0]);
const sraa = (ids: string[], k?: number | null) =>
  porIds(ids, k === undefined ? {} : { potassiumLevel: k }).alertas.filter((a) => a.id.startsWith('sraa-')).map((a) => [a.id, a.severidade]);

describe('plano de hipertensão por perfil', () => {
  it('gestante: metildopa primeiro, nifedipino e anlodipino; sem IECA, BRA ou tiazídico', () => {
    const p = plano({ gestante: true });
    expect(nomes(p)).toEqual(['Metildopa', 'Nifedipino', 'Anlodipino']);
    for (const s of p.farmacologico) expect(s.classe_terapeutica).not.toMatch(PROIBIDAS_GESTANTE);
    expect(p.farmacologico[0].dose.dose_max).toBe('2.000 mg/dia');
  });

  it('gestante: as opções retiradas continuam rastreáveis, com motivo', () => {
    const fora = plano({ gestante: true }).opcoes_excluidas ?? [];
    for (const m of ['Enalapril', 'Losartana', 'Hidroclorotiazida']) {
      expect(fora.find((o) => o.molecula.startsWith(m))?.motivo, m).toMatch(/gesta|gravidez/i);
    }
    expect(fora.some((o) => ['Metildopa', 'Nifedipino', 'Anlodipino'].includes(o.molecula))).toBe(false);
  });

  it('plano geral salvo e refiltrado para gestante perde IECA, BRA e tiazídico', () => {
    const p = filtrarPlanoPorPaciente(plano(), { gestante: true });
    for (const s of p.farmacologico) expect(s.classe_terapeutica, s.molecula).not.toMatch(PROIBIDAS_GESTANTE);
  });

  it('lactante: nifedipino, enalapril, captopril e anlodipino; sem BRA', () => {
    const p = plano({ lactante: true });
    expect(nomes(p)).toEqual(['Nifedipino', 'Enalapril', 'Captopril', 'Anlodipino']);
    expect(p.seguimento).toContain('Evitar BRA');
  });

  it('gestante tem precedência sobre lactante; sem perfil, vale o plano geral', () => {
    expect(nomes(plano({ gestante: true, lactante: true }))[0]).toBe('Metildopa');
    expect(nomes(plano())).toContain('Enalapril');
  });

  it('labetalol não é oferecido em nenhum dos planos', () => {
    for (const ctx of [undefined, { gestante: true }, { lactante: true }]) expect(JSON.stringify(plano(ctx).farmacologico)).not.toMatch(/labetalol/i);
  });
});

describe('potássio com IECA, BRA e ARNI', () => {
  const FARMACOS = ['captopril', 'enalapril', 'losartana', 'valsartana', 'sacubitril_valsartana'];

  it.each(FARMACOS)('%s dispara em cada faixa', (id) => {
    expect(sraa([id])).toEqual([['sraa-k-nao-informado', 'info']]);
    expect(sraa([id], 4.5)).toEqual([]);
    expect(sraa([id], 5.0)).toEqual([]);
    expect(sraa([id], 5.2)).toEqual([['sraa-potassio-limitrofe', 'warning']]);
    expect(sraa([id], 5.5)).toEqual([['sraa-hipercalemia', 'danger']]);
    expect(sraa([id], 6.0)).toEqual([['sraa-hipercalemia-grave', 'critical']]);
  });

  it.each([NaN, Infinity, 0, -1, null])('potássio inválido (%s) conta como não informado', (k) => {
    expect(sraa(['enalapril'], k as number)).toEqual([['sraa-k-nao-informado', 'info']]);
    expect(porIds(['espironolactona'], { potassiumLevel: k }).alertas.map((a) => a.id)).toContain('arm-k-nao-informado');
  });

  it('info e warning não travam a receita; danger e critical exigem justificativa', () => {
    const graves = (k?: number) => alertasGraves(porIds(['losartana'], k === undefined ? {} : { potassiumLevel: k })).filter((a) => a.id.startsWith('sraa-')).length;
    expect([graves(), graves(5.2), graves(5.5), graves(6.1)]).toEqual([0, 0, 1, 1]);
  });

  it('o aviso intermediário cita a cautela acima de 5,0 (UKKA 2026) e a contraindicação acima de 5,5 (PCDT)', () => {
    const a = porIds(['enalapril'], { potassiumLevel: 5.2 }).alertas.find((x) => x.id === 'sraa-potassio-limitrofe')!;
    expect(a.descricao).toMatch(/cautela.*UKKA 2026/);
    expect(a.descricao).toMatch(/acima de 5,5.*PCDT/);
  });

  it('a cobertura passa a exigir o potássio com IECA e não com anlodipino', () => {
    const campo = (id: string) => JSON.stringify(porIds([id]).cobertura_contextual.itens.find((c) => c.campo === 'potassio'));
    expect(campo('enalapril')).toContain('nao_informado');
    expect(campo('anlodipino')).toContain('nao_aplicavel');
  });

  it('fármaco fora do grupo não gera alerta de potássio', () => {
    expect(sraa(['anlodipino'], 6.5)).toEqual([]);
  });

  it('captopril aciona os pares fixos de IECA', () => {
    expect(porIds(['captopril', 'ibuprofeno']).alertas.some((a) => a.id.startsWith('critical-pair-') && a.id.includes('ieca'))).toBe(true);
  });
});

describe('potássio com espironolactona', () => {
  const arm = (k: number, crclValue?: number) =>
    porIds(['espironolactona'], { potassiumLevel: k, crclValue }).alertas.filter((a) => a.id.startsWith('arm-')).map((a) => [a.id, a.severidade]);

  it('> 5,0 danger; > 5,5 critical; com TFG < 45 mantém a regra própria', () => {
    expect(arm(5.0)).toEqual([]);
    expect(arm(5.2)).toEqual([['arm-hipercalemia', 'danger']]);
    expect(arm(5.5)).toEqual([['arm-hipercalemia', 'danger']]);
    expect(arm(5.6)).toEqual([['arm-hipercalemia-grave', 'critical']]);
    expect(arm(5.6, 40)).toEqual([['arm-hipercalemia-tfg-baixa', 'critical']]);
  });
});

describe('gestante', () => {
  it('nifedipino: aviso cita a bula e a divergência, sem travar', () => {
    const a = porIds(['nifedipino'], { gestante: true }).alertas.filter((x) => /nifedipino/i.test(`${x.id} ${x.titulo}`));
    const texto = JSON.stringify(a);
    expect(texto).toMatch(/bula Adalat/i);
    expect(texto).toMatch(/não trazem essa restrição/);
    expect(a.every((x) => x.severidade === 'warning' || x.severidade === 'info')).toBe(true);
  });

  it('PA 160/110 é emergência só na gestante', () => {
    const caso = (gestante: boolean, s: number, d: number) => analyzeClinical({
      queixa_principal: 'hipertensao, consulta de rotina', idade: 30, sexo: 'F', gestante, sinais_vitais: { pa_sistolica: s, pa_diastolica: d },
    } as unknown as Parameters<typeof analyzeClinical>[0]).red_flags.some((r) => r.includes('Gestante com PA'));
    expect([caso(true, 160, 90), caso(true, 150, 110), caso(true, 159, 109), caso(false, 170, 105)]).toEqual([true, true, false, false]);
  });

  it('protocolo obstétrico: inicia em 140/90 e não oferece labetalol', () => {
    const texto = JSON.stringify(obstetric.PRE_ECLAMPSIA_PROTOCOL);
    expect(texto).toContain('Iniciar anti-hipertensivo se PA ≥ 140/90 mmHg persistente');
    expect(texto).not.toMatch(/labetalol/i);
  });
});
