import { describe, it, expect } from 'vitest';
import { getAllDrugs } from '@/lib/pharma-database';
import { RM108_ESSENCIAIS } from '@/lib/pharma-database-rm108-essenciais';
import { RM110_GINECO } from '@/lib/pharma-database-rm110-gineco';
import { ESPECIALIDADES_ESSENCIAIS } from '@/lib/especialidades-essenciais';
import { ESPECIALIDADES_CFM } from '@/lib/especialidades';
import { calcFullDose, parseFrequencia, type FullDoseInput } from '@/lib/dose-calculator';
import { interpretarDoseAdulto, limitesDeIdade } from '@/lib/dose-adulto';

const bloqueado = (r: { alertas: string[] }) => r.alertas.some((a) => a.startsWith('🚨'));
const entrada = (d: unknown) => d as FullDoseInput;

describe('RM-108 — medicamentos essenciais', () => {
  it('ids únicos entre si e frente ao catálogo', () => {
    // Depois da integração, os próprios registros aparecem em getAllDrugs(): cada id tem de aparecer no máximo uma vez.
    const catalogo = getAllDrugs().map((d) => d.id); const ids = RM108_ESSENCIAIS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of RM108_ESSENCIAIS) {
      const iguais = getAllDrugs().filter((x) => x.id === d.id);
      expect(iguais.every((x) => x.nome_generico === d.nome_generico), d.id).toBe(true); expect(catalogo.filter((i) => i === d.id).length, d.id).toBeLessThanOrEqual(1);
    }
  });
  it('molécula repetida no catálogo só com contexto declarado', () => {
    for (const d of RM108_ESSENCIAIS) if (getAllDrugs().some((x) => x.id !== d.id && x.molecula.toLowerCase() === d.molecula.toLowerCase())) expect(d.indicacao_contexto, d.id).toBeTruthy();
  });
  it('esquemas: dose calculável, periodicidade reconhecida e fonte presente', () => {
    for (const d of RM108_ESSENCIAIS) for (const e of d.esquemas ?? []) {
      const i = interpretarDoseAdulto(e.habitual, e.unidade); const nome = `${d.id} · ${e.rotulo}`;
      expect(/min|\/h/.test(e.unidade) || i.calculavel, `${nome} ${i.calculavel ? '' : i.motivo}`).toBe(true);
      expect(e.fonte, nome).toBeTruthy(); expect(e.fonte, nome).toMatch(/https:\/\/|arquivo local/); expect(e.frequencias, nome).toHaveLength(1);
      expect(parseFrequencia(e.frequencias[0]).tipo, `${nome} ${e.frequencias[0]}`).not.toBe('nao_reconhecida');
    }
  });
  it('cada esquema, no adulto de 70 kg, calcula ou pede a escolha dentro da faixa; nunca bloqueia por erro de cadastro', () => {
    for (const d of RM108_ESSENCIAIS) for (const e of d.esquemas ?? []) {
      const i = interpretarDoseAdulto(e.habitual, e.unidade); const alvo = { ...d, dose_adulto: { ...e, unidade: e.unidade } };
      const r = calcFullDose(entrada(alvo), 45, 70, '', 170, '', false, false, 1);
      const nome = `${d.id} · ${e.rotulo}: ${r.alertas.join(' | ')}`;
      if (i.calculavel && i.faixa) expect(r.dose_faixa, nome).toBeTruthy(); else expect(r.dose_por_tomada, nome).toBeGreaterThan(0);
    }
  });
  it('criança abaixo de 12 anos sem regra pediátrica: bloqueada; com regra: só na idade da regra', () => {
    for (const d of RM108_ESSENCIAIS) for (const [idade, peso] of [[14 / 365, 3.5], [0.5, 8], [4, 15], [11.9, 38]] as const) {
      const r = calcFullDose(entrada(d), idade, peso, '', undefined, '', false, false, 0.5);
      if (!d.dose_pediatrica || idade < limitesDeIdade(d.dose_pediatrica.faixa_etaria)!.minAnos) { expect(r.dose_por_tomada, `${d.id}@${idade}`).toBe(0); expect(bloqueado(r), `${d.id}@${idade}`).toBe(true); }
      else { expect(r.fonte, d.id).toMatch(/^pediatrica/); expect(r.dose_por_tomada, d.id).toBeGreaterThan(0); }
    }
  });
  it('metotrexato não oncológico: sempre 1x/semana, nunca diário, com alerta fatal', () => {
    const m = RM108_ESSENCIAIS.find((d) => d.id === 'metotrexato_semanal_baixa_dose')!;
    for (const f of [m.dose_adulto.frequencias, ...m.esquemas!.map((e) => e.frequencias)]) expect(f).toEqual(['1x/semana']);
    expect(JSON.stringify(m)).not.toMatch(/\dx\/dia|mg\/dia/); expect(m.nome_generico).toMatch(/1x\/SEMANA/); expect(m.alertas_especiais.some((a) => a.startsWith('🚨') && /FATAL/.test(a))).toBe(true);
    for (const e of m.esquemas!) { expect(e.rotulo).toMatch(/UMA VEZ POR SEMANA/); expect(e.instrucoes).toMatch(/nunca diária/); }
    const r = calcFullDose(entrada({ ...m, dose_adulto: m.esquemas![0] }), 50, 70, '2,5 mg', undefined, '', false, false, 0.9);
    expect(r.posologia_sugerida).toBe('7.5 mg VO 1x/semana'); expect(r.dose_total_dia).toBe(0); expect(r.periodicidade).toBe('nao_diaria');
  });
  it('especialidades: um item por medicamento, com nome válido', () => {
    expect(Object.keys(ESPECIALIDADES_ESSENCIAIS).sort()).toEqual([...RM108_ESSENCIAIS, ...RM110_GINECO].map((d) => d.id).sort());
    for (const [id, l] of Object.entries(ESPECIALIDADES_ESSENCIAIS)) { expect(l.length, id).toBeGreaterThan(0); for (const e of l) expect(ESPECIALIDADES_CFM as readonly string[], id).toContain(e); }
  });
});
