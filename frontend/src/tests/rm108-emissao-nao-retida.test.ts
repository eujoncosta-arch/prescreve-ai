import { describe, it, expect } from 'vitest'
import { minimizarConsultaParaPersistencia } from '@/lib/pendencias-locais'
import { classificarSincronizacaoPrescricao } from '@/lib/sincronizacao-prescricao'
import { executarSincronizacaoConsulta } from '@/lib/store'
import type { Consultation } from '@/lib/types'

const consulta = (emitida: boolean): Consultation => ({
  id: 'c1', status: 'finalizada', data: '2026-12-30', paciente_nome: 'P',
  sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'b1' }, prescricao: { status: 'failed', attempts: 1, error_kind: 'rede', idempotency_key: 'k1' } },
  prescricao: {
    tipo: 'simples', paciente: { nome: 'P', cpf: '123.456.789-00', endereco: 'Rua X' }, medico: { nome: 'M', crm: '1', uf: 'BA' }, data_emissao: '2026-12-30',
    ...(emitida ? { emitida: true } : {}),
    itens: [{ medicamento: 'Losartana', posologia: '1 cp 1x/dia', dose_estruturada: { valor: 50, unidade: 'mg', frequencia: '24/24h' } }],
  },
} as unknown as Consultation)

const enviar = async (c: Consultation) => {
  const corpos: Record<string, unknown>[] = []
  const r = await executarSincronizacaoConsulta(c, {
    criar: async () => ({ id: 'b1' }), criarDiagnostico: async () => ({ id: 'd' }), salvarRisco: async () => ({ id: 'r' }),
    criarPrescricao: async (d: unknown) => { corpos.push(d as Record<string, unknown>); return { id: 'p1' } },
    dispatch: () => {}, sessaoValida: () => true, isAuthenticated: () => true,
  } as never)
  return { r, corpos }
}

describe('RM-108 — receita emitida que só restou no armazenamento do aparelho', () => {
  it('guarda a emissão e a UF, nunca CPF ou endereço', () => {
    const p = minimizarConsultaParaPersistencia(consulta(true)).prescricao!
    expect(p).toMatchObject({ emitida: true, documento_nao_retido: true, medico: { uf: 'BA' } })
    expect(JSON.stringify(p)).not.toMatch(/123\.456|Rua X/)
  })
  it('sem recarregar: a emissão segue como finalizada, com o documento completo', async () => {
    const { r, corpos } = await enviar(consulta(true))
    expect(r.prescricao).toBe('synced')
    expect(corpos[0]).toMatchObject({ status: 'finalizada', documento: { paciente: { cpf: '123.456.789-00' } } })
  })
  it('depois de recarregar: não envia nada e pede conferência ao médico', async () => {
    const c = minimizarConsultaParaPersistencia(consulta(true))
    const { r, corpos } = await enviar(c)
    expect(r.prescricao).toBe('documento_nao_retido')
    expect(corpos).toHaveLength(0)
    expect(classificarSincronizacaoPrescricao(c, { backendMode: true })).toMatchObject({ exige_revisao: true, pode_reenviar: false })
  })
  it('pendência antiga, sem a marca de emissão, continua sendo reenviada como antes', async () => {
    const { r } = await enviar(minimizarConsultaParaPersistencia(consulta(false)))
    expect(r.prescricao).toBe('synced')
  })
})
