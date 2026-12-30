import { describe, it, expect } from 'vitest'
import { runSafetyCheck } from '@/lib/safety-rules'
import { drugRepository } from '@/lib/pharma-core/repository'
import { NOMES_RECONHECIDOS } from '@/lib/nomes-reconhecidos'
import { getAllDrugs } from '@/lib/pharma-database'

const verificar = (nome: string) => runSafetyCheck({ moleculas: [nome] }).moleculas_verificadas[0]

describe('RM-108 — nome comercial digitado é ligado à molécula', () => {
  it('todo id do vocabulário existe no catálogo', () => {
    const ids = new Set(getAllDrugs().map((d) => d.id))
    expect(Object.keys(NOMES_RECONHECIDOS).filter((id) => !ids.has(id))).toEqual([])
  })

  it('marca fora do catálogo continua reconhecida, sem identidade confirmada', () => {
    for (const [id, nomes] of Object.entries(NOMES_RECONHECIDOS)) {
      for (const nome of nomes) {
        const r = runSafetyCheck({ moleculas: [nome] })
        expect(r.moleculas_verificadas[0]?.entidades_candidatas, nome).toContain(id)
        expect(r.moleculas_verificadas[0]?.identidade_confirmada, nome).toBe(false)
      }
    }
  })

  it('toda marca do próprio catálogo é reconhecida quando digitada', () => {
    const marcas = [...new Set(drugRepository.getAll().flatMap((e) => (e.brands ?? []).map((b) => b.name)))].filter((n) => n.trim() !== '')
    expect(marcas.filter((n) => !verificar(n.replace(/[®™]/g, '')))).toEqual([])
  })

  it('a forma farmacêutica no nome não impede o reconhecimento; texto desconhecido segue desconhecido', () => {
    expect(verificar('astro')?.entidades_candidatas).toContain('azitromicina')
    expect(verificar('marca que nao existe')).toBeUndefined()
    expect(verificar('comprimido 500 mg')).toBeUndefined()
  })
})
