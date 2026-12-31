// RM-110 (ONCOUTI) — oncologia, UTI e emergência conforme as edições vigentes.
// Os valores esperados vêm das fontes abertas na pesquisa (bula, OMS, WAO, ERC, SSC, FDA, EMA), não do código.
import { describe, expect, it } from 'vitest';
import { PHARMA_DB_ICU } from '@/lib/pharma-database-icu';
import { PHARMA_DB_ONCO } from '@/lib/pharma-database-onco';
import { getAllDrugs } from '@/lib/pharma-database';
import { ACLS_PROTOCOLS, SEPSIS_BUNDLES, SHOCK_CLASSIFICATION, VASOPRESSOR_TABLE } from '@/lib/icu-engine';
import { ANTIEMETIC_PROTOCOLS, CANCER_THROMBOSIS, CTCAE_NEUTROPENIA, GCSF_PROTOCOLS, TUMOR_LYSIS_PROTOCOL } from '@/lib/oncology-engine';

const icu = (id: string) => PHARMA_DB_ICU.find((d) => d.id === id)!;
const onco = (id: string) => PHARMA_DB_ONCO.find((d) => d.id === id)!;
const alertas = (d: { alertas_especiais: string[] }) => d.alertas_especiais.join('\n');

describe('fichas de UTI e emergência', () => {
  it('ácido tranexâmico: HPP não usa o esquema de 8 h do trauma e a via neuraxial é contraindicada', () => {
    const d = icu('acido-tranexamico');
    const hpp = d.dose_adulto.habitual.split('|').find((p) => p.includes('HPP'))!;
    expect(hpp).toMatch(/1 g IV em 10 min; repetir 1 g se o sangramento continuar após 30 min/);
    expect(hpp).not.toContain('8h');
    expect(d.contraindicacoes_rapidas.join(' ')).toMatch(/intratecal ou epidural/);
    expect(alertas(d)).toContain('bupivacaína');
  });
  it('epinefrina: 0,01 mg/kg IM até 0,5 mg na anafilaxia; PCR repete a dose', () => {
    const d = icu('epinefrina-uti');
    expect(d.dose_adulto.habitual).toMatch(/0,01 mg\/kg IM, máx 0,5 mg/);
    expect(d.indicacoes_principais[0]).not.toContain('dose única');
  });
  it('norepinefrina: acesso central não é condição para iniciar', () => {
    const d = icu('norepinefrina');
    const t = `${d.dose_adulto.instrucoes} ${alertas(d)}`;
    expect(t).not.toMatch(/obrigatório/i);
    expect(t).toContain('antecubital');
    expect(t).toContain('60–65 mmHg');
  });
  it('hidrocortisona no choque: sem limiar numérico não confirmado na diretriz', () => {
    const d = icu('hidrocortisona-choque');
    expect(`${d.dose_adulto.instrucoes} ${alertas(d)}`).not.toContain('0,25');
    expect(d.dose_adulto.habitual).toContain('200 mg/dia');
  });
  it('atropina: mostra a dose da bula e a divergência com o ACLS', () => {
    const d = icu('atropina');
    expect(d.dose_adulto.habitual).toMatch(/0,5 mg IV \(bula e ERC 2025\) ou 1 mg IV \(ACLS\)/);
    expect(d.dose_adulto.instrucoes).toContain('DIVERGÊNCIA');
    expect(d.esquemas![0].habitual).toBe('0,5 mg');
  });
  it('alteplase no AVC: sem corte NIHSS ≥ 4 e com as contraindicações da bula', () => {
    const d = icu('alteplase-tep');
    expect(d.indicacoes_principais.join(' ')).not.toContain('NIHSS ≥ 4');
    expect(d.contraindicacoes_rapidas.join(' ')).toContain('NIHSS > 25');
    expect(d.dose_adulto.max).toContain('AVC: 90 mg');
  });
  it('tenecteplase não tem esquema de AVC enquanto a bula ANVISA do frasco de 25 mg não for conferida', () => {
    const t = getAllDrugs().filter((d) => /tenecteplase/i.test(d.molecula));
    expect(t.flatMap((d) => d.esquemas ?? []).filter((e) => /AVC/i.test(e.rotulo))).toHaveLength(0);
  });
});

describe('fichas de oncologia', () => {
  it.each(['fluorouracil', 'capecitabina'])('%s: testar DPYD antes de iniciar', (id) => {
    expect(alertas(onco(id))).toMatch(/testar variantes DPYD antes de iniciar/);
  });
  it('gencitabina avisa reação cutânea grave; cisplatina usa quatro antieméticos', () => {
    expect(alertas(onco('gencitabina'))).toMatch(/DRESS.*não reintroduzir/);
    expect(alertas(onco('cisplatina'))).toMatch(/4 drogas.*olanzapina/);
  });
});

describe('motores', () => {
  it('UTI: anafilaxia 0,5 mg, sem vitamina C na sepse, cálcio e bicarbonato na PCR por hipercalemia', () => {
    expect(SHOCK_CLASSIFICATION.distributivo.tratamento_inicial.join(' ')).toContain('adulto 0,5 mg');
    expect(VASOPRESSOR_TABLE.find((v) => v.farmaco === 'Epinefrina')!.preparo).toContain('0,5 mg IM');
    expect(JSON.stringify(SEPSIS_BUNDLES)).not.toContain('Vitamina C');
    expect(ACLS_PROTOCOLS.find((p) => p.ritmo === 'AESP')!.pontos_criticos.join(' ')).toMatch(/cloreto de cálcio 10% 10 mL IV \+ bicarbonato/);
  });
  it('oncologia: venetoclax, G-CSF, antiemese e plaquetas baixas', () => {
    expect(TUMOR_LYSIS_PROTOCOL.alto.criteriosDiagnosticos.join(' ')).toMatch(/linfonodo ≥ 10 cm, ou linfócitos ≥ 25\.000/);
    expect(CTCAE_NEUTROPENIA.find((g) => g.grau === 4)!.conduta).toContain('G-CSF não é rotina');
    expect(GCSF_PROTOCOLS[0].indicacao).toContain('uso terapêutico não é rotina');
    expect(ANTIEMETIC_PROTOCOLS.alto.agudaRegime.find((r) => r.drug === 'Olanzapina')!.timing).toContain('não-AC');
    expect(CANCER_THROMBOSIS[0].consideracoes.join(' ')).toMatch(/não usar DOAC nem varfarina/);
  });
});
