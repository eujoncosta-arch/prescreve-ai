import { describe, expect, it } from 'vitest';
import { alertasGraves } from '@/lib/receita';
import { runSafetyCheck, type SafetyCheckInput } from '@/lib/safety-rules';
import { REGRAS_GRUPO_ALERGIA, type RegistroAlergia } from '@/lib/safety-allergy';

/** 'danger' = exige justificativa; 'warning' = só aviso na tela; 'nada' = nenhum aviso de alergia para o item. */
function nivel(alergia: string | RegistroAlergia, item: string): string {
  const reg: RegistroAlergia = typeof alergia === 'string' ? { substancia: alergia, tipo: 'medicamento' } : { tipo: 'medicamento', ...alergia };
  const r = runSafetyCheck({ moleculas: [item], alergias: { status: 'informadas', registros: [reg] } } as SafetyCheckInput);
  if (alertasGraves(r).some((a) => a.tipo === 'alergia' && a.titulo.endsWith('× ' + item))) return 'danger';
  return r.alertas.some((a) => a.tipo === 'alergia') ? 'warning' : 'nada';
}
const leve = (substancia: string): RegistroAlergia => ({ substancia, gravidade: 'leve', reacao: 'manchas na pele' });
const SJS = (substancia: string): RegistroAlergia => ({ substancia, gravidade: 'leve', reacao: 'Síndrome de Stevens-Johnson' });

describe('mesma molécula escrita pela marca exige justificativa', () => {
  it.each([['Bactrim', 'Sulfametoxazol/Trimetoprima'], ['Clavulin', 'Amoxicilina + Clavulanato'], ['Advil', 'ibuprofeno'], ['Keflex', 'Cefalexina'], ['Rocefin', 'Ceftriaxona'], ['Novalgina', 'Dipirona']])('%s × %s', (a, i) => {
    expect(nivel(a, i)).toBe('danger');
    expect(nivel(leve(a), i)).toBe('danger');
  });
});

describe('várias alergias na mesma linha', () => {
  it.each(['penicilina e dipirona', 'dipirona e penicilina', 'penicilina, dipirona', 'penicilina/dipirona', 'penicilina; dipirona', 'Penicilina (rash e coceira) + Dipirona'])('%s', (a) => {
    expect(nivel(a, 'Dipirona')).toBe('danger');
    expect(nivel(a, 'Amoxicilina')).toBe('danger');
  });
  it('associação reconhecida não é dividida', () => {
    const r = runSafetyCheck({ moleculas: ['Losartana'], alergias: { status: 'informadas', registros: [{ substancia: 'Sulfametoxazol/Trimetoprima', tipo: 'medicamento' }] } } as SafetyCheckInput);
    expect(r.avaliacao_alergias.registros).toHaveLength(1);
  });
});

describe('betalactâmicos', () => {
  it('mesma cadeia lateral: danger até na reação leve', () => {
    expect(nivel(leve('amoxicilina'), 'Cefalexina')).toBe('danger');
    expect(nivel(leve('cefalexina'), 'Amoxicilina')).toBe('danger');
    expect(nivel(leve('penicilina'), 'Cefalexina')).toBe('danger');
  });
  it.each(['Ceftriaxona', 'Cefazolina', 'Cefepima', 'Meropenem', 'Ertapenem'])('amoxicilina × %s: depende da reação', (i) => {
    expect(nivel(leve('amoxicilina'), i)).toBe('warning');
    expect(nivel('amoxicilina', i)).toBe('danger');
    expect(nivel({ substancia: 'amoxicilina', gravidade: 'moderada' }, i)).toBe('danger');
    expect(nivel({ substancia: 'amoxicilina', gravidade: 'leve', reacao: 'anafilaxia' }, i)).toBe('danger');
    expect(nivel(SJS('amoxicilina'), i)).toBe('danger');
  });
  it('classe sem o medicamento: toda cefalosporina exige justificativa', () => expect(nivel(leve('cefalosporina'), 'Cefazolina')).toBe('danger'));
  it('doxiciclina não é betalactâmico', () => expect(nivel('penicilina', 'Doxiciclina')).toBe('nada'));
});

describe('sulfas', () => {
  it.each(['Hidroclorotiazida', 'Furosemida', 'Glimepirida', 'Glicazida', 'Celecoxibe'])('sulfa × %s: aviso, danger após reação tardia grave', (i) => {
    expect(nivel('sulfa', i)).toBe('warning');
    expect(nivel(SJS('Bactrim'), i)).toBe('danger');
  });
  it('sulfa × antimicrobiana', () => expect(nivel(leve('sulfa'), 'Sulfametoxazol/Trimetoprima')).toBe('danger'));
  it('sulfato não é sulfa', () => {
    expect(nivel('sulfato ferroso', 'Sulfametoxazol/Trimetoprima')).toBe('nada');
    expect(nivel('sulfa', 'sulfato ferroso')).toBe('nada');
  });
});

describe('anti-inflamatórios e dipirona', () => {
  it.each([['ibuprofeno', 'Dipirona'], ['AAS', 'Dipirona'], ['dipirona', 'ibuprofeno'], ['diclofenaco', 'naproxeno'], ['nimesulida', 'Meloxicam'], ['AINE', 'Cetorolaco de Trometamol'], ['ibuprofeno', 'Celecoxibe']])('%s × %s', (a, i) => expect(nivel(a, i)).toBe('danger'));
  it('paracetamol e coxibe em reação leve: aviso', () => {
    expect(nivel('ibuprofeno', 'Paracetamol')).toBe('warning');
    expect(nivel(leve('ibuprofeno'), 'Celecoxibe')).toBe('warning');
  });
});

describe('outros grupos', () => {
  it.each([['enalapril', 'Sacubitril/Valsartana'], ['losartana', 'Sacubitril/Valsartana'], ['enalapril', 'captopril'], ['IECA', 'Ramipril'], ['enalapril', 'Losartana'],
    ['heparina', 'Enoxaparina'], ['Enoxaparina', 'heparina'], ['carbamazepina', 'Oxcarbazepina'], ['fenitoína', 'Lamotrigina'], ['lamotrigina', 'fenobarbital'],
    ['quinolona', 'levofloxacino'], ['ciprofloxacino', 'Moxifloxacino'], ['azitromicina', 'Claritromicina'], ['morfina', 'codeína'], ['lidocaína', 'bupivacaína']])('%s × %s: danger', (a, i) => expect(nivel(a, i)).toBe('danger'));
  it.each([['morfina', 'oxicodona'], ['morfina', 'tramadol'], ['morfina', 'fentanil'], ['losartana', 'Enalapril']])('%s × %s: precaução, só aviso', (a, i) => expect(nivel(a, i)).toBe('warning'));
  it.each([['carbamazepina', 'Levetiracetam'], ['enalapril', 'Anlodipino'], ['morfina', 'naloxona'], ['azitromicina', 'Tacrolimo']])('%s × %s: sem regra', (a, i) => expect(nivel(a, i)).toBe('nada'));
  it('inferência química nunca exige justificativa', () => expect(nivel({ substancia: 'morfina', gravidade: 'grave', reacao: 'anafilaxia' }, 'oxicodona')).toBe('warning'));
});

it('nenhum texto da tabela diz que o uso é seguro', () => {
  for (const g of REGRAS_GRUPO_ALERGIA) expect(g.aviso + ' ' + g.conduta).not.toMatch(/segur[oa]|sem risco|liberad|pode ser usad/i);
});
