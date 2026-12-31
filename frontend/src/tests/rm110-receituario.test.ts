import { describe, expect, it } from 'vitest';
import { classificarReceita } from '@/lib/receita-controle';
import { getAllDrugs } from '@/lib/pharma-database';
import { avisosDoDocumento, separarDocumentos } from '@/lib/receita';

const tipo = (molecula: string, concentracao?: string, forma?: string) => classificarReceita({ molecula, concentracao, forma }).tipo;

describe('RM-110: tipo de receita pelas listas oficiais', () => {
  it('remédios comuns conferidos saem como receita simples', () => {
    for (const m of ['sinvastatina', 'Captopril', 'propranolol', 'Edoxabana', 'tosilato de edoxabana', 'Nistatina', 'simeticona', 'tenofovir + lamivudina', 'levodopa + carbidopa']) expect(tipo(m), m).toBe('simples');
  });
  it('fosfomicina e norfloxacino têm retenção; associação com antimicrobiano prevalece', () => {
    for (const m of ['Fosfomicina trometamol', 'Norfloxacino', 'Nistatina + Metronidazol']) expect(tipo(m), m).toBe('antimicrobiano');
  });
  it('tramadol, codeína e oxicodona dependem da massa por unidade', () => {
    expect(tipo('Tramadol', '100 mg LP', 'Comprimido LP')).toBe('controle_especial');
    expect(tipo('Tramadol', '200 mg LP', 'Comprimido LP')).toBe('notificacao_a');
    expect(tipo('Tramadol', '100 mg/mL', 'Solução oral')).toBe('verificar');
    expect(tipo('Oxicodona', '40 mg', 'Comprimido LP')).toBe('controle_especial');
    expect(tipo('Oxicodona', '80 mg', 'Comprimido LP')).toBe('notificacao_a');
    expect(tipo('Oxicodona', '10 mg', 'Comprimido')).toBe('notificacao_a');
  });
  it('do catálogo inteiro, só o que depende da apresentação ainda pede confirmação', () => {
    const v = [...new Set(getAllDrugs().map((d) => d.molecula))].filter((m) => tipo(m) === 'verificar');
    expect(v.filter((m) => !/tramadol|code[ií]na|canabidiol|buprenorfina/i.test(m))).toEqual([]);
  });
  it('anticonvulsivante aceita até 6 meses; os demais, 60 dias', () => {
    const avisos = (molecula: string) => avisosDoDocumento(separarDocumentos([{ id: '1', molecula, concentracao: '', forma_farmaceutica: '', dose: '', frequencia: '', duracao: '90 dias', via: 'VO', quantidade: '' } as never])[0]);
    expect(avisos('Lamotrigina')).toEqual([]);
    expect(avisos('Sertralina').join()).toMatch(/60 dias/);
  });
});
