// RM-110 — Psiquiatria e neurologia: citações, doses e STOPP/START v3
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllDrugs } from '@/lib/pharma-database';
import { GUIDELINE_UPDATES } from '@/lib/guideline-updates';

const QUICK_DRUGS = getAllDrugs();
const lib = (f: string) => readFileSync(resolve(process.cwd(), 'src/lib', f), 'utf8');
const evidenceSource = lib('evidence-engine.ts');
const therapeuticsSource = lib('clinical-therapeutics.ts');
const ficha = (id: string) => {
  const d = QUICK_DRUGS.find(x => x.id === id);
  if (!d) throw new Error(`ficha ausente: ${id}`);
  return d;
};

describe('RM-110 — diretrizes de depressão e AVC', () => {
  it('não cita diretrizes que não foram localizadas', () => {
    expect(evidenceSource).not.toMatch(/APA 2024|CFM 2023|SBC\/ABN 2023/);
    expect(evidenceSource).toContain('ABP 2026 / CANMAT 2023');
  });

  it('alinha explicações, validador e protocolos às mesmas diretrizes', () => {
    const xai = lib('explainable-ai-v2.ts');
    expect(xai).not.toMatch(/APA 2024|CFM 2023|SBC\/ABN 2023|OR 1,97|OR 2,03/);
    expect(lib('clinical-validator.ts')).not.toMatch(/APA 202[34]/);
    expect(lib('multicentric-validation.ts')).not.toContain("dir: 'APA 2023'");
    expect(lib('protocols.ts')).not.toContain('Reavaliação de resposta em 6 semanas');
  });

  it('só libera dose em Child-Pugh C com fonte que trate da forma grave', () => {
    const c = (id: string) => ficha(id).ajuste_hepatico?.child_c;
    expect(c('olanzapina')).toMatch(/^Evitar/);
    expect(c('mirtazapina')).toMatch(/^Evitar/);
    expect(c('alprazolam')).toMatch(/^Contraindicado/);
    expect(c('risperidona')).toMatch(/0,5 mg 2x\/dia.*Child-Pugh 10–15/);
  });

  it('usa os valores de resposta publicados por Cipriani 2018', () => {
    expect(evidenceSource).not.toMatch(/OR 1,97|OR 2,03/);
    expect(evidenceSource).toContain('1,68 (escitalopram');
  });

  it('traz ABP 2026 e CANMAT 2023 sem graduação I–III inventada', () => {
    for (const id of ['abp-tdm-2026', 'canmat-tdm-2023']) {
      const g = GUIDELINE_UPDATES.find(x => x.id === id);
      expect(g?.area).toBe('psiquiatria');
      expect(g!.mudancas.length).toBeGreaterThan(0);
      expect(g!.mudancas.every(m => m.evidencias.length === 0)).toBe(true);
    }
  });
});

describe('RM-110 — enxaqueca', () => {
  it('não manda repetir o sumatriptano quando a primeira dose não aliviou', () => {
    expect(therapeuticsSource).toContain('NÃO repetir na mesma crise');
    expect(therapeuticsSource).not.toContain('1375 mg');
  });
});

describe('RM-110 — fichas', () => {
  it('lamotrigina tem alvo próprio no transtorno bipolar', () => {
    const e = ficha('lamotrigina').esquemas!.filter(x => x.rotulo.startsWith('Transtorno bipolar'));
    expect(e.map(x => x.max)).toEqual(['100 mg/dia', '200 mg/dia']);
  });

  it('valproato avisa também o homem que pode ter filhos', () => {
    const v = QUICK_DRUGS.find(d => d.alertas_especiais.some(a => a.startsWith('HOMEM que pode ter filhos')));
    expect(v).toBeDefined();
  });

  it('eszopiclona não dá dose de idoso e contraindica acima de 65 anos', () => {
    const e = ficha('eszopiclona');
    expect(e.dose_adulto.instrucoes).not.toMatch(/Idoso: iniciar/);
    expect(e.contraindicacoes_rapidas).toContain('> 65 anos');
  });

  it('diazepam e quetiapina têm início reduzido no idoso', () => {
    expect(ficha('diazepam').esquemas!.some(e => /Idoso/.test(e.rotulo) && e.habitual === '2–2,5 mg')).toBe(true);
    const q = QUICK_DRUGS.find(d => d.molecula.includes('Quetiapina') && d.esquemas?.length);
    expect(q!.esquemas!.some(e => /Idoso/.test(e.rotulo) && e.habitual === '25 mg')).toBe(true);
  });

  it('códigos STOPP inexistentes na versão 3 saíram das fichas', () => {
    const textos = QUICK_DRUGS.map(d => d.stopp ?? '').join('\n');
    expect(textos).not.toMatch(/STOPP (N\d|J1: citalopram|H2: ISRS|D2: (benzo|hipn)|C[12]: antipsic)/);
  });
});
