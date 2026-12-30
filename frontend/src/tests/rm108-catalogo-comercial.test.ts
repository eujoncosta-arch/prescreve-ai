// RM-108: integridade do catálogo comercial e da fusão com as fichas de medicamento.
import { describe, it, expect } from 'vitest';
import { getAllDrugs, apresentacoesNaVia } from '@/lib/pharma-database';
import { EUROFARMA_CATALOG, SYNC_STATUS, AUDIT_TRAIL, componentesMolecula, normMol } from '@/lib/eurofarma-sync';
import { EUROFARMA_CATALOGO_BULAS, BULA_DE_ORIGEM } from '@/lib/eurofarma-catalogo-bulas';
import { getAllLabProducts, getProductsByMolecule } from '@/lib/lab-catalog';

const produtos = getAllLabProducts();
const porId = new Map([...EUROFARMA_CATALOG, ...produtos].map(p => [p.id, p]));

describe('RM-108: fusão de marcas por conjunto de componentes', () => {
  it('nenhuma marca do catálogo cai em molécula com componentes diferentes', () => {
    const erros: string[] = [];
    let conferidas = 0;
    for (const d of getAllDrugs()) for (const m of d.marcas) {
      const p = m.produto_id ? porId.get(m.produto_id) : undefined;
      if (!p) continue;
      conferidas++;
      if (componentesMolecula(p.molecula).join('+') !== componentesMolecula(d.molecula).join('+')) erros.push(`${m.nome} (${p.molecula}) em ${d.id} (${d.molecula})`);
    }
    expect(erros).toEqual([]);
    expect(conferidas).toBeGreaterThan(100);
  });

  it('associação não casa com monodroga; sal e hidrato não separam o mesmo fármaco', () => {
    expect(normMol('Losartana Potássica + Hidroclorotiazida')).not.toBe(normMol('Losartana Potássica'));
    expect(normMol('Azitromicina Di-hidratada')).toBe(normMol('Azitromicina'));
    expect(normMol('Bissulfato de Clopidogrel')).toBe(normMol('Clopidogrel'));
    expect(normMol('Fosfato Dissódico de Dexametasona')).toBe(normMol('Dexametasona'));
    expect(normMol('Valerato de Betametasona')).not.toBe(normMol('Dipropionato de Betametasona'));
    expect(getProductsByMolecule('Losartana', 'eurofarma').every(p => normMol(p.molecula) === 'losartana')).toBe(true);
  });

  it('spray nasal não entra em ficha só inalatória, nem frasco-ampola em ficha só oral', () => {
    const noex = EUROFARMA_CATALOG.find(p => p.id === 'euro-noex-200')!;
    expect(apresentacoesNaVia(noex, 'Inalatória')).toEqual([]);
    const esioIv = EUROFARMA_CATALOG.find(p => p.id === 'bula-esio-iv')!;
    expect(apresentacoesNaVia(esioIv, 'VO')).toEqual([]);
    expect(apresentacoesNaVia(esioIv, 'IV')).toHaveLength(1);
  });
});

describe('RM-108: nada inventado no catálogo', () => {
  it('registro só no formato impresso na bula (1.XXXX.XXXX) ou ausente', () => {
    const fora = produtos.flatMap(p => p.apresentacoes.filter(a => a.registro_anvisa && !/^1\.\d{4}\.\d{4}$/.test(a.registro_anvisa)).map(a => `${p.id}: ${a.registro_anvisa}`));
    expect(fora).toEqual([]);
  });

  it('produto com o lab_id da Eurofarma usa a raiz de registro da empresa', () => {
    // Semaglutida em parceria: a bula imprime o registro da Novo Nordisk (detentora).
    const PARCERIA = new Set(['euro-extensior', 'euro-poviztra']);
    const fora = EUROFARMA_CATALOG.flatMap(p => p.apresentacoes.filter(a => a.registro_anvisa && !a.registro_anvisa.startsWith('1.0043.') && !PARCERIA.has(p.id)).map(a => `${p.id}: ${a.registro_anvisa}`));
    expect(fora).toEqual([]);
  });

  it('não afirma data, versão de bula ou sincronização sem fonte', () => {
    expect(produtos.filter(p => p.data_registro || p.data_ultima_atualizacao || p.versao_bula).map(p => p.id)).toEqual([]);
    expect(SYNC_STATUS.estado).not.toBe('success');
    expect(AUDIT_TRAIL).toEqual([]);
  });

  it('ids únicos e todo produto novo aponta a bula de origem', () => {
    expect(new Set(produtos.map(p => p.id)).size).toBe(produtos.length);
    expect(EUROFARMA_CATALOGO_BULAS.length).toBeGreaterThan(100);
    expect(EUROFARMA_CATALOGO_BULAS.filter(p => !BULA_DE_ORIGEM[p.id]?.length).map(p => p.id)).toEqual([]);
  });
});

describe('RM-108: doses críticas conferidas na bula', () => {
  it('Preni Gotas: 11 mg/mL, 0,55 mg por gota, 2 gotas/kg/dia', () => {
    const p = porId.get('euro-prednisolona-gotas')!;
    expect(p.apresentacoes.map(a => a.concentracao)).toEqual(['11 mg/mL']);
    expect(p.posologia_aprovada).toContain('0,55 mg');
    expect(p.posologia_aprovada).toContain('2 gotas/kg/dia');
    expect(JSON.stringify(p)).not.toMatch(/1 mg\/gota|80 gotas/);
  });

  it('Nortriptilina Eurofarma só 25 mg; Tadalafila Eurofarma só 20 mg', () => {
    expect(porId.get('euro-nortriptilina-25')!.apresentacoes.map(a => a.concentracao)).toEqual(['25 mg']);
    expect(porId.get('bula-tadalafila-eurofarma')!.apresentacoes.map(a => a.concentracao)).toEqual(['20 mg']);
  });
});
