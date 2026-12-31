import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { avisoApixabana, avisoEdoxabana, notaEdoxabana } from '@/lib/criterios-dose';
import { calcCHA2DS2VA, calcCHA2DS2VASc } from '@/lib/clinical-calculators';
import { getScoreById } from '@/lib/prognostic-engine';
import { PHARMA_DB_CARDIO } from '@/lib/pharma-database-cardio';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import type { EligibilityContext } from '@/lib/therapeutic-class-expansion';
import { calcFullDose } from '@/lib/dose-calculator';
import { EVIDENCE_DB } from '@/lib/evidence-engine';
import { GUIDELINE_UPDATES } from '@/lib/guideline-updates';
import { CONFLITOS_DIRETRIZES } from '@/lib/guideline-conflict-engine';

const getTreatmentPlan = (id: string, ctx?: EligibilityContext) => getTherapeuticForCondition(id, id, ctx);
const ficha = (id: string) => PHARMA_DB_CARDIO.find((d) => d.id === id)!;
const esquema = (id: string, rotulo: string) => ficha(id).esquemas!.find((e) => e.rotulo === rotulo)!;
const dose = (id: string, rotulo: string, conc: string, clcr: number) =>
  calcFullDose({ ...ficha(id), dose_adulto: esquema(id, rotulo) }, 60, 75, conc, clcr, '', false, false, 1.7);

describe('RM-110 cardio — anticoagulantes por ClCr', () => {
  it.each([[14, 0], [15, 15], [29, 15], [40, 15], [50, 0]])('rivaroxabana 15 mg na FA com ClCr %i → %i mg', (clcr, mg) => {
    expect(dose('rivaroxabana', 'FA com ClCr 15–49', '15 mg', clcr).dose_por_tomada).toBe(mg);
  });
  it('rivaroxabana 15 mg avisa cautela de 15 a 29', () => {
    expect(esquema('rivaroxabana', 'FA com ClCr 15–49').instrucoes).toMatch(/15–29: usar com cautela/);
  });
  it.each([[14, 0], [22, 2.5], [30, 0]])('apixabana 2,5 mg pelo ClCr %i → %f mg', (clcr, mg) => {
    expect(dose('apixabana', 'FA com ClCr 15–29', '2,5 mg', clcr).dose_por_tomada).toBe(mg);
  });
  it('nenhum esquema de apixabana calcula com ClCr abaixo de 15', () => {
    for (const e of ficha('apixabana').esquemas!) expect(e.clcr?.[0], e.rotulo).toBe(15);
  });
});

describe('RM-110 cardio — avisoApixabana', () => {
  const base = { idade: 60, peso: 80, creatinina: 1 };
  it('dose cheia com ClCr 15–29 cita a divergência', () => {
    expect(avisoApixabana({ ...base, esquema: 'FA não valvar', clcr: 22 })).toMatch(/bula europeia.*diretriz brasileira de 2025/);
    expect(avisoApixabana({ ...base, esquema: 'FA não valvar', clcr: 30 })).toBeNull();
  });
  it('abaixo de 15 não recomenda, nas duas doses', () => {
    for (const e of ['FA não valvar', 'FA com ≥ 2 critérios de redução']) expect(avisoApixabana({ ...base, esquema: e, clcr: 14 })).toMatch(/não é recomendada/);
    expect(avisoApixabana({ ...base, esquema: 'FA com ≥ 2 critérios de redução', clcr: 22 })).toBeNull();
  });
});

describe('RM-110 cardio — edoxabana', () => {
  const FA = 'FA não valvar (ClCr > 50)', RED = 'FA com ≥ 1 critério de redução';
  const ok = { peso: 80, clcr: 70 };
  it('os rótulos usados no aviso existem na ficha, com fonte', () => {
    expect(ficha('edoxabana').esquemas!.map((e) => e.rotulo)).toEqual([FA, RED, 'TVP/EP, após heparina inicial (≥ 5 dias)', 'TVP/EP com ≥ 1 critério de redução']);
    expect(ficha('edoxabana').esquemas!.every((e) => e.fonte)).toBe(true);
  });
  it('basta 1 critério para avisar na dose cheia', () => {
    expect(avisoEdoxabana({ ...ok, esquema: FA })).toBeNull();
    expect(avisoEdoxabana({ ...ok, clcr: 50, esquema: FA })).toMatch(/30 mg/);
    expect(avisoEdoxabana({ ...ok, peso: 60, esquema: FA })).toMatch(/peso 60 kg/);
    expect(avisoEdoxabana({ ...ok, esquema: 'TVP/EP, após heparina inicial (≥ 5 dias)', medicamentosEmUso: ['Dronedarona 400 mg'] })).toMatch(/dronedarona/);
  });
  it('amiodarona não reduz; verapamil mostra a divergência', () => {
    expect(avisoEdoxabana({ ...ok, esquema: FA, medicamentosEmUso: ['Amiodarona 200 mg'] })).toBeNull();
    expect(avisoEdoxabana({ ...ok, esquema: FA, medicamentosEmUso: ['Verapamil 80 mg'] })).toMatch(/bula brasileira reduz.*mantêm 60 mg/);
  });
  it('dado ausente, ClCr extremo e dose baixa sem critério', () => {
    expect(avisoEdoxabana({ esquema: FA, clcr: 70 })).toMatch(/Falta peso/);
    expect(avisoEdoxabana({ ...ok, clcr: 14, esquema: RED })).toMatch(/não é recomendada/);
    expect(avisoEdoxabana({ ...ok, clcr: 100, esquema: FA })).toBeNull();
    expect(notaEdoxabana({ clcr: 80, esquema: FA })).toMatch(/menor eficácia/);
    for (const e of [{ clcr: 79, esquema: FA }, { clcr: 100, esquema: RED }, { esquema: FA }]) expect(notaEdoxabana(e)).toBeNull();
    expect(avisoEdoxabana({ ...ok, esquema: RED })).toMatch(/não há critério/);
    expect(avisoEdoxabana({ ...ok, esquema: undefined })).toBeNull();
  });
});

describe('RM-110 cardio — planos', () => {
  const moleculas = (id: string, ctx?: EligibilityContext) => getTreatmentPlan(id, ctx)!.farmacologico.map((m) => m.molecula);
  it('IC traz os quatro pilares, sem molécula repetida', () => {
    const m = moleculas('icc');
    expect(m).toEqual(expect.arrayContaining(['Enalapril', 'Carvedilol', 'Espironolactona', 'Dapagliflozina']));
    expect(new Set(m).size).toBe(m.length);
  });
  it('iSGLT2 sai com TFG 22 e na gestação', () => {
    for (const ctx of [{ tfg: 22 }, { gestante: true }]) expect(moleculas('icc', ctx)).not.toContain('Dapagliflozina');
  });
  it('antagonista mineralocorticoide sai na gestação, com motivo, e fica na lactação', () => {
    const plano = getTreatmentPlan('icc', { gestante: true })!;
    const arm = /espironolactona|eplerenona|finerenona/i;
    expect(plano.farmacologico.filter((m) => arm.test(m.molecula))).toEqual([]);
    const fora = plano.opcoes_excluidas!.filter((m) => arm.test(m.molecula));
    expect(fora.map((m) => m.molecula)).toEqual(expect.arrayContaining(['Espironolactona', 'Eplerenona']));
    for (const m of fora) expect(m.motivo).toMatch(/gestação|gestante|gravidez/i);
    expect(moleculas('icc', { lactante: true })).toContain('Espironolactona');
  });
  it('SCA traz AAS e segundo antiplaquetário, sem repetir', () => {
    const m = moleculas('sca');
    expect(m).toContain('Ticagrelor');
    expect(new Set(m).size).toBe(m.length);
    expect(moleculas('sca', { medicamentosEmUso: ['Claritromicina 500 mg'] })).not.toContain('Ticagrelor');
  });
});

describe('RM-110 cardio — CHA₂DS₂-VA e CHA₂DS₂-VASc', () => {
  const nada = { icc_disfuncao_ve: false, hipertensao: false, idade: 50, diabetes: false, avc_ait_tromboembolismo: false, doenca_vascular: false };
  it('VA: 0 não indica, 1 considera, 2 anticoagula, sem risco anual', () => {
    expect(calcCHA2DS2VA(nada).recomendacao).toMatch(/Sem indicação/);
    expect(calcCHA2DS2VA({ ...nada, hipertensao: true })).toMatchObject({ score: 1, anticoagular: false, recomendacao: expect.stringMatching(/Considerar/) });
    expect(calcCHA2DS2VA({ ...nada, idade: 75 })).toMatchObject({ score: 2, anticoagular: true });
    expect(JSON.stringify(calcCHA2DS2VA({ ...nada, idade: 75 }))).not.toMatch(/%/);
  });
  it('VASc clássico segue com o próprio limiar e rótulo', () => {
    expect(calcCHA2DS2VASc({ ...nada, hipertensao: true, sexo_feminino: true })).toMatchObject({ score: 2, anticoagular: false, interpretacao: expect.stringMatching(/clássico/) });
  });
  it('a tela de escores traz os dois, identificados', () => {
    const va = getScoreById('cha2ds2va')!, vasc = getScoreById('cha2ds2vasc')!;
    expect(vasc.sigla).toMatch(/clássico/);
    expect(va.variaveis.map((v) => v.id)).not.toContain('sexoF');
    const max = Object.fromEntries(va.variaveis.map((v) => [v.id, Math.max(...v.opcoes!.map((o) => o.valor))]));
    expect(va.calcular(max)).toBe(8);
    for (let r = 0; r <= 8; r++) expect(JSON.stringify(va.interpretar(r))).not.toMatch(/%/);
    expect([0, 1, 2].map((r) => va.interpretar(r).risco)).toEqual(['baixo', 'moderado', 'alto']);
    expect(vasc.interpretar(1, { sexoF: 1 }).conduta).toMatch(/NÃO indicada/);
  });
});

describe('RM-110 cardio — metas e citações', () => {
  it('nenhum módulo mantém a meta antiga de LDL nem limiar por sexo', () => {
    const lib = path.resolve(__dirname, '../lib');
    for (const f of fs.readdirSync(lib).filter((x) => x.endsWith('.ts'))) {
      const src = fs.readFileSync(path.join(lib, f), 'utf8');
      expect(src, f).not.toMatch(/LDL[^'\n]{0,60}[<>] ?55\b/);
      expect(src, f).not.toMatch(/VASc ≥ ?2 (em homens|\(h)/i);
    }
  });
  const tudo = JSON.stringify([EVIDENCE_DB, GUIDELINE_UPDATES, CONFLITOS_DIRETRIZES, getTreatmentPlan('icc'), getTreatmentPlan('dislipidemia')]);
  it('LDL do muito alto risco é < 50 e do extremo < 40', () => {
    expect(tudo).not.toMatch(/< 55 mg\/dL/);
    expect(JSON.stringify(getTreatmentPlan('dislipidemia'))).toMatch(/< 50 mg\/dL \(muito alto\); < 40 mg\/dL \(extremo\)/);
  });
  it('não cita diretrizes que não existem', () => {
    expect(tudo).not.toMatch(/ESC HF 2025|ESC Guidelines for Heart Failure 2025|II DIB-IC|II Diretriz Brasileira de Insuficiência Cardíaca|SBC\/ABN 2023/);
  });
});
