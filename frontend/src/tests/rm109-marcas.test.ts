import { describe, it, expect } from 'vitest';
import { apresentacaoParaItem, apresentacaoSugerida, frascosParaTratamento, marcaPreferida, marcasDaMolecula, quantidadesDaEmbalagem, reconhecerMarca, sugerirMedicamentos } from '@/lib/marcas';
import { alertasGraves, doseComUnidades, doseForaDaApresentacao, posologiaPorExtenso } from '@/lib/receita';
import { runSafetyCheck, type SafetyCheckInput } from '@/lib/safety-rules';
import { getAllDrugs, getPreferredBrandForPatient, getPreferredConcentration, isConcLiquida, searchDrugs } from '@/lib/pharma-database';
import { doseEscrita } from '@/components/modules/PrescriptionPanel';
import { avisoApixabana } from '@/lib/criterios-dose';
import { rascunhoParaRepetir } from '@/lib/repetir-receita';
import { motivosContra } from '@/lib/receita-fluxo';
import { avaliarRiscoClinico } from '@/lib/clinical-risk-engine';
import type { Anamnesis } from '@/lib/types';

const comAlergia = (substancia: string, moleculas: string[]) => runSafetyCheck({ moleculas, alergias: { status: 'informadas', registros: [{ substancia, tipo: 'medicamento', origem: 'teste' }] } } as unknown as SafetyCheckInput);
const deAlergia = (s: string, m: string[]) => alertasGraves(comAlergia(s, m)).filter((a) => a.tipo === 'alergia');
const clav = 'Amoxicilina + Clavulanato';

describe('RM-109: marca do laboratório preferido', () => {
  it('amoxicilina com clavulanato na Eurofarma traz Sinot Clav', () => {
    expect(marcaPreferida(clav, 'eurofarma')?.nome).toMatch(/sinot clav/i);
    expect(marcasDaMolecula(clav, 'eurofarma').length).toBeGreaterThan(1);
  });
  it('reconhece a marca escrita de outros jeitos', () => {
    expect(reconhecerMarca('sinotclav')?.marca.nome).toMatch(/sinot clav/i);
    expect(sugerirMedicamentos('sinoticlave').map((s) => s.rotulo).join(' ')).toMatch(/sinot clav/i);
    for (const q of ['sinotclav', 'amoxicilina+clavulanato', 'amoxicilina com clavulanato']) expect(searchDrugs(q).some((d) => /clavul/i.test(d.molecula)), q).toBe(true);
  });
  it('adulto abre em comprimido e criança em suspensão', () => {
    const d = getAllDrugs().find((x) => /amoxicilina.*clavul/i.test(x.molecula))!;
    const m = getPreferredBrandForPatient(d, 'eurofarma', 40)!;
    expect(isConcLiquida(getPreferredConcentration(m, d, 40))).toBe(false);
    const lista = marcaPreferida(clav, 'eurofarma')!.apresentacoes;
    expect(apresentacaoSugerida(lista, 40)?.forma).toMatch(/comprimido/i);
    expect(apresentacaoSugerida(lista, 4)?.forma).toMatch(/suspens/i);
  });
  it('a molécula isolada vem antes da associação', () => {
    for (const q of ['losartana', 'ibuprofeno']) expect(searchDrugs(q, 'eurofarma')[0].molecula, q).not.toMatch(/[+/]/);
  });
  it('adulto com 500 mg de amoxicilina não recebe a marca que só tem 875 mg, nem suspensão', () => {
    const m = marcaPreferida('Amoxicilina', 'eurofarma', { idade: 40, dose: '500 mg' })!;
    const a = apresentacaoParaItem(m.apresentacoes, 40, { posologia: '500 mg a cada 8 horas', dose_estruturada: { valor: 500, unidade: 'mg', frequencia: 'a_cada_8h', via: 'VO' } });
    expect(a?.concentracao).toMatch(/^500 ?mg/); expect(a?.forma).toMatch(/c[áa]psula|comprimido/i);
    const sinot = marcasDaMolecula('Amoxicilina').find((x) => /^sinot/i.test(x.nome))!;
    expect(apresentacaoParaItem(sinot.apresentacoes, 40, { posologia: '', dose_estruturada: { valor: 500, unidade: 'mg', frequencia: 'a_cada_8h', via: 'VO' } })).toBeNull();
  });
  it('sem embalagem conhecida não inventa quantidade', () => {
    expect(quantidadesDaEmbalagem(undefined)).toEqual([]);
    expect(frascosParaTratamento({ dose: '5 mL', frequencia: '2x/dia', duracao: '7 dias', embalagem: undefined })).toBeNull();
  });
});

describe('RM-109: alergia por grupo', () => {
  it('sulfa barra sulfametoxazol + trimetoprima', () => expect(deAlergia('sulfa', ['Sulfametoxazol/Trimetoprima']).length).toBeGreaterThan(0));
  it('penicilina barra amoxicilina e cefalexina', () => {
    expect(deAlergia('penicilina', ['Amoxicilina']).length).toBeGreaterThan(0);
    expect(deAlergia('penicilina', ['Cefalexina']).length).toBeGreaterThan(0);
  });
  it('não alerta fora do grupo', () => {
    expect(deAlergia('penicilina', ['Losartana'])).toEqual([]);
    expect(deAlergia('sulfa', ['Amoxicilina'])).toEqual([]);
    expect(deAlergia('sulfato ferroso', ['Sulfametoxazol/Trimetoprima']).some((a) => a.id.startsWith('alergia-grupo'))).toBe(false);
  });
  it('substância não reconhecida pede conferência', () => expect(deAlergia('xyzabc', ['Losartana'])[0].titulo).toMatch(/não foi comparada/));
  it('sem alergia informada, nada', () => expect(alertasGraves(runSafetyCheck({ moleculas: ['Amoxicilina'] } as SafetyCheckInput)).filter((a) => a.tipo === 'alergia')).toEqual([]));
});

describe('RM-109: dose e comprimido', () => {
  const f = (dose: string, concentracao: string, forma = 'Comprimido') => doseForaDaApresentacao({ dose, concentracao, forma });
  it('875 mg não se obtém com 500/125 mg', () => {
    expect(f('875 mg', '500 mg + 125 mg')).toBe(true);
    expect(f('875 mg', '875 mg + 125 mg')).toBe(false);
  });
  it('aceita múltiplos, metades e quartos; não julga líquido nem texto livre', () => {
    expect(f('1 g', '500 mg')).toBe(false); expect(f('12,5 mg', '25 mg')).toBe(false); expect(f('6,25 mg', '25 mg')).toBe(false);
    expect(f('70 mg', '50 mg')).toBe(true);
    expect(f('5 mL', '250 mg/5 mL', 'Suspensão oral')).toBe(false); expect(f('conforme orientação', '50 mg')).toBe(false);
  });
  it('lê a dose só quando o texto inteiro é inequívoco', () => {
    expect(doseEscrita('500 mg a cada 8 horas')).toEqual({ dose: '500 mg', frequencia: '8/8h' });
    expect(doseEscrita('500 mg VO de 8 em 8 horas')).toEqual({ dose: '500 mg', frequencia: '8/8h' });
    expect(doseEscrita('20 gotas, 3x/dia')).toEqual({ dose: '20 gotas', frequencia: '3x/dia' });
    for (const t of ['500 mg a cada 8 horas ou 1 g 2x/dia', '500 a 1000 mg 8/8h', '500 mg a cada 8 horas se dor', '', '1 comprimido']) expect(doseEscrita(t), t).toBeNull();
  });
  it('a receita diz quantos comprimidos e escreve por extenso', () => {
    expect(doseComUnidades({ dose: '80 mg', concentracao: '40 mg', forma: 'Comprimido' })).toBe('80 mg (2 comprimidos)');
    expect(posologiaPorExtenso('500 mg, 3x/dia (8/8h) VO')).toBe('500 mg, 3 vezes ao dia (de 8 em 8 horas) via oral');
    expect(posologiaPorExtenso('1x/semana')).toBe('1 vez por semana');
    expect(posologiaPorExtenso('500/125 mg')).toBe('500/125 mg');
  });
});

describe('RM-109: gestação e amamentação', () => {
  const de = (campo: 'uso_gestante' | 'uso_lactante', v: string) => getAllDrugs().find((d) => d[campo] === v)!;
  it('"avaliar" na gestação e "risco" na amamentação deixam de ser silêncio, sem exigir justificativa', () => {
    const g = runSafetyCheck({ moleculas: [de('uso_gestante', 'avaliar').molecula], gestante: true } as SafetyCheckInput);
    expect(g.alertas.some((a) => a.id.startsWith('gest-avaliar') && a.severidade === 'warning')).toBe(true);
    const l = runSafetyCheck({ moleculas: [de('uso_lactante', 'risco').molecula], lactante: true } as SafetyCheckInput);
    expect(l.alertas.some((a) => a.id.startsWith('lact-avaliar') && a.severidade === 'warning')).toBe(true);
  });
});

describe('RM-109: cardiologia', () => {
  it('apixabana: conta os critérios da ficha', () => {
    expect(avisoApixabana({ esquema: 'FA não valvar', idade: 81, peso: 55, creatinina: 1.1 })).toMatch(/2 critérios/);
    expect(avisoApixabana({ esquema: 'FA não valvar', idade: 60, peso: 80, creatinina: 1 })).toBeNull();
    expect(avisoApixabana({ esquema: 'FA não valvar', idade: 81, peso: 80 })).toMatch(/Falta creatinina/);
    expect(avisoApixabana({ esquema: 'FA com ≥ 2 critérios de redução', idade: 60, peso: 80, creatinina: 1, clcr: 90 })).toMatch(/0 critério/);
    expect(avisoApixabana({ esquema: 'TVP/EP, após 7 dias', idade: 90, peso: 40, creatinina: 2 })).toBeNull();
  });
  const idoso = (meds: string[]) => ({
    idade: 78, sexo: 'M', peso: 70, comorbidades: [], alergias: [], sintomas: [], medicamentos_em_uso: meds.map((nome) => ({ nome, em_uso: true })),
    funcao_renal: { creatinina: 2 }, funcao_hepatica: {}, laboratorio: { potassio: '5.6' }, sinais_vitais: {}, exame_fisico: '', antecedentes_familiares: [], habitos_vida: {},
  }) as unknown as Anamnesis;
  it('risco renal usa o clearance estimado e Marevan conta como anticoagulante', () => {
    const r = JSON.stringify(avaliarRiscoClinico(idoso(['Marevan', 'AAS']), []));
    expect(r).toMatch(/Clearance estimado 30/); expect(r).toMatch(/Anticoagulação oral em uso/);
  });
  it('potássio alto pesa contra a espironolactona mesmo quando o paciente já a usa', () => {
    expect(motivosContra('Espironolactona', idoso(['Espironolactona'])).join(' ')).toMatch(/K\+/);
  });
});

describe('RM-109: repetir receita', () => {
  it('traz itens e doses estruturadas; sem dose estruturada, deixa em branco', () => {
    const base = { id: '1', nome_comercial: '', concentracao: '50 mg', forma_farmaceutica: 'Comprimido', dose: '', via: 'VO', frequencia: '', posologia: '50 mg 1x/dia', duracao: '30 dias', instrucoes: '', uso_continuo: false };
    const r = rascunhoParaRepetir({ nome: 'Teste', itens: [{ ...base, molecula: 'Losartana' }, { ...base, molecula: 'Outro' }], doses: [{ molecula: 'Losartana', dose: { valor: 50, unidade: 'mg', frequencia: '1x/dia', via: 'VO' } }] });
    expect(r.rxItems[0]).toMatchObject({ dose: '50 mg', frequencia: '1x/dia' }); expect(r.rxItems[1].dose).toBe(''); expect(r.emissao).toBeNull();
  });
});
