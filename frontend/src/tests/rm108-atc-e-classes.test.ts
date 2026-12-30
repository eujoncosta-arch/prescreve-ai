import { describe, it, expect } from 'vitest'
import { getAllDrugs, getATCCode } from '@/lib/pharma-database'
import { resolverAlvoInteracao } from '@/lib/interaction-targets'

const integrantes = (rotulo: string) => [...resolverAlvoInteracao(rotulo).entidades.keys()]

describe('RM-108 — toda ficha participa das regras por classe', () => {
  it('nenhum medicamento sem código ATC (sem ele a ficha some das interações por classe)', () => {
    expect(getAllDrugs().filter((d) => !getATCCode(d.id)).map((d) => d.id)).toEqual([])
  })
  it.each([
    ['BRA', 'losartana_hidroclorotiazida'], ['betabloqueadores', 'propranolol'], ['corticoides', 'dexametasona_sistemica'],
    ['aminoglicosídeos', 'gentamicina_sistemica'], ['triptanos', 'sumatriptana'], ['IRSN', 'desvenlafaxina'],
    ['opioides', 'tramadol_paracetamol'], ['antipsicóticos', 'clorpromazina'], ['AINEs', 'naproxeno'],
    ['contraceptivos orais', 'etinilestradiol_ciproterona'],
  ])('%s inclui %s', (classe, id) => expect(integrantes(classe)).toContain(id))
})
