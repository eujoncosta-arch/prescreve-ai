// RM-110 — elegibilidade de contraceptivos (MEC) e fichas novas de ginecologia/pediatria.
import { describe, it, expect } from 'vitest';
import { metodoContraceptivo as met, categoria, alertasContraceptivo, reconhecerCondicoes, CONDICOES_MEC, MATRIZ_MEC, type ContextoContraceptivo } from '@/lib/contraceptivos-mec';
import { RM110_GINECO } from '@/lib/pharma-database-rm110-gineco';
import { getAllDrugs } from '@/lib/pharma-database';
import { calcFullDose, parseFrequencia, type FullDoseInput } from '@/lib/dose-calculator';
import { interpretarDoseAdulto } from '@/lib/dose-adulto';

const ACO = { molecula: 'etinilestradiol + levonorgestrel' }; const DSG = { molecula: 'desogestrel', texto: 'Desogestrel 75 mcg' };
const DMPA = { molecula: 'acetato de medroxiprogesterona', via: 'IM' };
const roda = (i: Parameters<typeof alertasContraceptivo>[0][0], ctx: Partial<ContextoContraceptivo>) => alertasContraceptivo([i], { condicoes: [], ...ctx });
const sev = (i: Parameters<typeof roda>[0], ctx: Partial<ContextoContraceptivo>, chave: string) => roda(i, ctx).find((a) => a.id.includes(`-${chave}-`))?.severidade;

describe('método', () => {
  it.each([
    [ACO, 'combinado'], [{ molecula: 'Drospirenona + Etinilestradiol' }, 'combinado'], [{ molecula: 'Etonogestrel + Etinilestradiol', forma: 'Anel vaginal' }, 'combinado'], [DSG, 'pilula_progestagenio'],
    [DMPA, 'injetavel_trimestral'], [{ molecula: 'acetato de medroxiprogesterona', texto: '10 mg', via: 'VO' }, null], [{ molecula: 'Algestona + Enantato de Estradiol' }, 'injetavel_mensal'],
    [{ molecula: 'etonogestrel', forma: 'Implante' }, 'implante'], [{ molecula: 'DIU de cobre' }, 'diu_cobre'], [{ molecula: 'levonorgestrel', texto: 'DIU 52 mg' }, 'diu_lng'],
    [{ molecula: 'levonorgestrel', texto: 'Levonorgestrel 1,5 mg' }, null], [{ molecula: 'dienogeste' }, null], [{ molecula: 'estradiol' }, null], [{ molecula: 'tibolona' }, null], [{ molecula: 'losartana' }, null],
  ] as const)('%o => %s', (i, m) => { expect(met(i)).toBe(m); });
  it('todos os contraceptivos do catálogo são reconhecidos', () => {
    const m = Object.fromEntries(getAllDrugs().map((d) => [d.id, met({ molecula: d.molecula, texto: d.nome_generico, via: d.dose_adulto.via })]).filter(([, x]) => x));
    expect(m).toMatchObject({ 'etinilestradiol-levonorgestrel': 'combinado', 'etinilestradiol-desogestrel': 'combinado', desogestrel_etinilestradiol: 'combinado', etinilestradiol_ciproterona: 'combinado', clormadinona_etinilestradiol: 'combinado', 'desogestrel-75mcg': 'pilula_progestagenio', 'medroxiprogesterona-injetavel': 'injetavel_trimestral' });
    expect(Object.keys(m).filter((id) => /emergencia|estradiol-trans|tibolona|^progesterona|dienogeste/.test(id))).toEqual([]);
  });
});

describe('texto livre', () => {
  it.each([
    ['Enxaqueca com aura', ['enxaqueca_com_aura']], ['Enxaqueca SEM aura', ['enxaqueca_sem_aura']], ['enxaqueca, nega aura', ['enxaqueca_sem_aura']], ['Enxaqueca há 5 anos', ['enxaqueca_nao_especificada']],
    ['Nega enxaqueca com aura', []], ['Sem enxaqueca. Nega TVP e AVC.', []], ['TVP: não', []], ['Nega HAS, refere enxaqueca com aura', ['enxaqueca_com_aura']], ['Enxaqueca CID G43.1', ['enxaqueca_com_aura']],
    ['TVP prévia', ['tev_historia']], ['TVP aguda', ['tev_agudo']], ['TEP em uso de rivaroxabana', ['tev_anticoagulada']], ['mãe com TVP', ['tev_historia_familiar']], ['AVC na mãe', []], ['História familiar: TVP, câncer de mama', ['tev_historia_familiar']],
    ['CA de mama há 2 anos', ['cancer_mama_atual']], ['Câncer de mama há 8 anos', ['cancer_mama_previo']], ['Derrame pleural', []], ['Hipertensão pulmonar', []], ['cirrose', ['cirrose_nao_especificada']], ['', []],
  ] as [string, string[]][])('"%s"', (t, ids) => { expect(reconhecerCondicoes(t).presentes).toEqual(ids); });
  it('negação que pode não alcançar o item seguinte vira aviso, não silêncio', () => {
    expect(reconhecerCondicoes('Nega alergias, enxaqueca com aura').duvidosas).toEqual(['enxaqueca_com_aura']);
    expect(sev(ACO, { textoLivre: 'Nega alergias, enxaqueca com aura' }, 'duvidosas')).toBe('warning');
  });
});

describe('alertas', () => {
  it('matriz completa: toda condição da lista tem categoria ou tratamento próprio', () => {
    for (const r of Object.values(MATRIZ_MEC)) expect(r.cat).toHaveLength(7);
    const proprias = ['enxaqueca_sem_aura', 'enxaqueca_nao_especificada', 'hipertensao', 'cirrose_nao_especificada', 'meningioma'];
    for (const c of CONDICOES_MEC) if (!proprias.includes(c.id)) expect(categoria('combinado', c.id), c.id).not.toBeNull();
    expect(categoria('combinado', 'nao_existe')).toBeNull(); expect(categoria('combinado', 'toString')).toBeNull();
  });
  it('enxaqueca com aura', () => {
    expect(sev(ACO, { condicoes: ['enxaqueca_com_aura'] }, 'enxaqueca_com_aura')).toBe('danger'); expect(sev(ACO, { condicoes: ['Enxaqueca com aura'] }, 'enxaqueca_com_aura')).toBe('danger');
    expect(sev(DSG, { condicoes: ['enxaqueca_com_aura'] }, 'enxaqueca_com_aura')).toBe('warning'); expect(sev(DSG, { condicoes: ['enxaqueca_com_aura'], em_uso: true }, 'enxaqueca_com_aura')).toBe('danger'); expect(sev(DSG, { condicoes: ['enxaqueca_com_aura'], em_uso: false }, 'enxaqueca_com_aura')).toBe('info');
    expect(sev(ACO, { textoLivre: 'enxaqueca' }, 'enxaqueca_nao_especificada')).toBe('warning'); expect(roda({ molecula: 'levonorgestrel', texto: '1,5 mg' }, { condicoes: ['enxaqueca_com_aura'] })).toEqual([]);
  });
  it('tabagismo, PA e lactação', () => {
    expect(sev(ACO, { idade: 36, tabagista: true, cigarros_dia: 20 }, 'tabagismo_ge35_ge15')).toBe('danger'); expect(sev(ACO, { idade: 36, tabagista: true, cigarros_dia: 5 }, 'tabagismo_ge35_lt15')).toBe('warning');
    expect(sev(ACO, { idade: 36, tabagista: true }, 'tabagismo_ge35_ge15')).toBe('danger'); expect(sev(ACO, { idade: 25, tabagista: true }, 'tabagismo_lt35')).toBe('info'); expect(sev(ACO, { tabagista: true }, 'tabagismo')).toBe('warning');
    expect(sev(ACO, { pa_sistolica: 165, pa_diastolica: 85 }, 'has_ge160_100')).toBe('danger'); expect(sev(ACO, { pa_sistolica: 130, pa_diastolica: 92 }, 'has_140_159_90_99')).toBe('warning'); expect(sev(DMPA, { pa_sistolica: 170 }, 'has_ge160_100')).toBe('warning');
    expect(sev(ACO, { lactante: true, semanas_pos_parto: 4 }, 'lactacao_lt6sem')).toBe('danger'); expect(sev(ACO, { lactante: true, semanas_pos_parto: 12 }, 'lactacao_6sem_6m')).toBe('warning'); expect(sev(ACO, { lactante: true }, 'lactacao')).toBe('warning');
    expect(roda(ACO, { lactante: true, semanas_pos_parto: 12 }).find((a) => /lactacao/.test(a.id))!.descricao).toMatch(/UKMEC: combinados 2/);
  });
  it('trombose, meningioma e dado ausente', () => {
    expect(sev(DMPA, { condicoes: ['avc'] }, 'avc')).toBe('danger'); expect(sev(DSG, { condicoes: ['tev_agudo'] }, 'tev_agudo')).toBe('danger'); expect(sev(DSG, { condicoes: ['tev_historia'] }, 'tev_historia')).toBe('info');
    for (const i of [DSG, DMPA, { molecula: 'Clormadinona + Etinilestradiol' }]) expect(sev(i, { condicoes: ['meningioma'] }, 'meningioma')).toBe('danger'); expect(sev(ACO, { condicoes: ['meningioma'] }, 'meningioma')).toBe('info');
    expect(roda(ACO, {}).find((a) => /nao-avaliado/.test(a.id))!.descricao).toMatch(/tabagismo, pressão arterial, enxaqueca com aura/);
    expect(roda(ACO, { idade: 25, tabagista: false, pa_sistolica: 110, pa_diastolica: 70, textoLivre: 'Nega enxaqueca. Nega TVP. Nega câncer de mama.' })).toEqual([]);
  });
});

describe('fichas novas', () => {
  it('esquemas calculáveis, com fonte e periodicidade; ids únicos; contexto quando a molécula se repete', () => {
    expect(new Set(RM110_GINECO.map((d) => d.id)).size).toBe(RM110_GINECO.length);
    for (const d of RM110_GINECO) {
      expect(d.guidelines_referencia!.every((f) => /https:\/\//.test(f)), d.id).toBe(true); expect(d.marcas.every((m) => m.laboratorio && m.concentracoes.length && m.formas.length), d.id).toBe(true);
      if (RM110_GINECO.filter((x) => x.molecula === d.molecula).length > 1) expect(d.indicacao_contexto, d.id).toBeTruthy();
      for (const e of d.esquemas ?? []) { const i = interpretarDoseAdulto(e.habitual, e.unidade); expect(i.calculavel, `${d.id} ${e.rotulo} ${i.calculavel ? '' : i.motivo}`).toBe(true); expect(e.fonte).toMatch(/https:/); expect(parseFrequencia(e.frequencias[0]).tipo).not.toBe('nao_reconhecida'); }
    }
  });
  it('criança: nenhuma dose é calculada sozinha (a fonte traz faixa ou peso)', () => {
    for (const d of RM110_GINECO) for (const [i, p] of [[0.1, 3], [0.5, 8], [5, 18], [11, 35]]) { const r = calcFullDose(d as unknown as FullDoseInput, i, p, ''); expect(r.dose_por_tomada, d.id).toBe(0); expect(r.alertas.some((a) => a.startsWith('🚨')), d.id).toBe(true); }
  });
  it('fichas corrigidas', () => {
    const f = (id: string) => getAllDrugs().find((d) => d.id === id)!;
    for (const id of ['desogestrel-75mcg', 'etinilestradiol-desogestrel', 'medroxiprogesterona-injetavel']) expect(f(id).contraindicacoes_rapidas.join(), id).toMatch(/Meningioma/);
    expect(f('desogestrel-75mcg').indicacoes_principais).not.toContain('Enxaqueca com aura'); expect(f('palivizumabe').alertas_especiais.join()).toMatch(/nirsevimabe/);
  });
});
