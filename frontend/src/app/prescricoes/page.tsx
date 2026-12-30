'use client';

import { AppShell } from '@/components/layout/AppShell';
import { useApp } from '@/lib/store';
import { ClientDate } from '@/components/ui/client-date';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PrescricoesLocaisPendentes } from '@/components/modules/PrescricoesLocaisPendentes';
import { BotaoReceita } from '@/components/modules/PrescriptionPrintPreview';
import { CancelarReceita } from '@/components/modules/CancelarReceita';
import { documentoParaImpressao, itemDaConsulta, pacienteDaPrescricao, separarDocumentos } from '@/lib/receita';
import { REGRAS_TIPO } from '@/lib/receita-controle';
import { Copy, FileText, FilePlus2, Clock, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { rascunhoParaRepetir } from '@/lib/repetir-receita';
import type { Consultation, DoseEstruturada } from '@/lib/types';

const ROTULO_STATUS: Record<string, string> = { rascunho: 'Rascunho', finalizada: 'Emitida', cancelada: 'Cancelada' };
const CADASTRO_EM_ANALISE = 'Seu cadastro ainda não foi aprovado. A impressão fica liberada depois da conferência do CRM.';

/** Formata a dose ESTRUTURADA real para exibição — nunca inventa um texto de posologia que o backend não armazenou. */
function formatarDose(dose: DoseEstruturada): string {
  const partes = [`${dose.valor} ${dose.unidade}`, dose.frequencia === 'outro' || dose.frequencia === 'nao_diaria' ? (dose.frequencia_detalhe ?? dose.frequencia) : dose.frequencia, dose.via];
  return partes.filter(Boolean).join(' · ');
}

/**
 * RM-43: bloco de uma consulta histórica cuja prescrição real existe no
 * backend (`temPrescricaoNoBackend`) mas cujo conteúdo ainda depende de
 * carregamento sob demanda. Mostra sempre um estado explícito — nunca
 * fabrica "0 medicamentos" enquanto o detalhe não foi buscado.
 */
function PrescricaoRecuperadaCard({ c }: { c: Consultation }) {
  const { state, carregarDetalheConsulta } = useApp();
  const backendId = c.sync?.consulta?.backend_id;
  const status = backendId ? (state.consultationDetailStatus[backendId] ?? 'idle') : 'idle';

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <FileText className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">{c.paciente_nome}</p>
              <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                <Clock className="w-3 h-3" />
                <ClientDate date={c.data} />
              </div>
            </div>
          </div>

          {status === 'idle' && (
            <Button variant="outline" size="sm" className="gap-1 text-xs" onClick={() => void carregarDetalheConsulta(c.id)}>
              Carregar detalhes
            </Button>
          )}
          {status === 'loading' && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <RotateCw className="w-3 h-3 animate-spin" /> Carregando…
            </span>
          )}
          {status === 'failed' && (
            <Button variant="outline" size="sm" className="gap-1 text-xs text-red-600 border-red-200" onClick={() => void carregarDetalheConsulta(c.id)}>
              <RotateCw className="w-3 h-3" /> Falhou — tentar novamente
            </Button>
          )}
        </div>

        {status === 'idle' && (
          <p className="text-xs text-slate-500 mt-3">Prescrição registrada no servidor — detalhes da prescrição ainda não carregados.</p>
        )}
        {status === 'failed' && (
          <p className="text-xs text-red-500 mt-3">Não foi possível carregar os detalhes desta prescrição.</p>
        )}
        {status === 'loaded' && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {(c.prescricoesRecuperadas ?? []).flatMap((p) => p.medicamentos).map((m, i) => (
              <div key={i} className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">{m.molecula}</span> — {formatarDose(m.dose)} · {m.duracao}
                {m.observacoes && <span className="text-slate-400"> ({m.observacoes})</span>}
              </div>
            ))}
            {(c.prescricoesRecuperadas ?? []).map((p) => {
              const doc = p.documento ? documentoParaImpressao(p.documento) : null;
              return (
                <div key={p.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-700" data-testid={`emitida-${p.id}`}>
                  <span className="font-medium">{p.substituida_por_id ? 'Substituída' : ROTULO_STATUS[p.status] ?? p.status}</span>
                  {p.integridade === 'invalida' && <span role="alert" className="font-semibold text-red-700">O conteúdo guardado não confere com o registro de integridade.</span>}
                  {doc ? (
                    <BotaoReceita
                      patient={doc.patient} items={doc.items} medico={doc.medico} dataEmissao={doc.data} orientacoes={p.documento!.orientacoes_gerais} retorno={p.documento!.retorno}
                      bloqueio={p.status === 'cancelada' ? 'Prescrição cancelada ou substituída: não pode ser impressa.' : p.integridade === 'invalida' ? 'A integridade do documento não confere. Refaça a prescrição.' : null}
                    />
                  ) : <span>O servidor não tem cópia da receita deste registro.</span>}
                  {doc && p.integridade !== 'invalida' && <RepetirReceita nome={doc.patient.nome} diagnostico={doc.patient.diagnostico} orientacoes={p.documento!.orientacoes_gerais} retorno={p.documento!.retorno} itens={doc.items} doses={p.medicamentos} />}
                  {p.status === 'finalizada' && !p.substituida_por_id && <CancelarReceita consulta={c} prescricaoId={p.id} />}
                </div>
              );
            })}
            {(c.prescricoesRecuperadas ?? []).flatMap((p) => p.medicamentos).length === 0 && (
              <p className="text-xs text-slate-400">Nenhum medicamento registrado nesta prescrição.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Leva os medicamentos para uma receita nova na Prescrição rápida. */
function RepetirReceita(props: Parameters<typeof rascunhoParaRepetir>[0]) {
  const { state, dispatch } = useApp();
  const router = useRouter();
  return (
    <Button variant="outline" size="sm" className="gap-1 text-xs" data-testid="repetir-receita" onClick={() => {
      const aberto = state.rascunhoRapida as { emissao?: unknown } | undefined;   // já emitida não é trabalho a perder
      if (aberto && !aberto.emissao && !window.confirm('Há uma prescrição rápida em preenchimento. Substituir por esta?')) return;
      dispatch({ type: 'SAVE_QUICK_DRAFT', payload: rascunhoParaRepetir(props) });
      router.push('/prescricao-rapida');
    }}><Copy className="w-3 h-3" /> Repetir receita</Button>
  );
}

export default function Prescricoes() {
  const { state, auth } = useApp();
  const [busca, setBusca] = useState('');
  const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // RM-43: inclui tanto prescrições criadas NESTA sessão (`c.prescricao`,
  // objeto completo) quanto consultas históricas cujo backend confirma
  // uma prescrição real (`temPrescricaoNoBackend`) — mesmo antes do
  // detalhe ter sido carregado. Nunca inclui uma consulta sem nenhum dos
  // dois sinais (isso seria assumir prescrição onde não há confirmação).
  const comPrescricao = state.consultations.filter(c => (c.prescricao || c.temPrescricaoNoBackend) && semAcento(c.paciente_nome).includes(semAcento(busca.trim())));

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-6 h-6 text-purple-600" />
              Prescrições Emitidas
            </h1>
            <p className="text-slate-500 text-sm mt-1">{comPrescricao.length === 1 ? '1 receita na lista' : `${comPrescricao.length} receitas na lista`}</p>
          </div>
          <Link href="/consulta/nova">
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2">
              <FilePlus2 className="w-4 h-4" />
              Nova Consulta
            </Button>
          </Link>
        </div>

        {/* RM-107.1.1-E2.4: prescrições finalizadas somente neste dispositivo (bloqueadas/falha/não confirmadas) — recuperação e revisão */}
        <PrescricoesLocaisPendentes />

        <Input className="mb-4 max-w-md" aria-label="Buscar receita por paciente" placeholder="Buscar por nome do paciente" value={busca} onChange={e => setBusca(e.target.value)} />
        <div className="space-y-3">
          {comPrescricao.map(c => c.prescricao && !c.prescricoesRecuperadas?.some(p => p.status === 'cancelada') ? (
            <Card key={c.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="pt-4 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                      <FileText className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{c.paciente_nome}</p>
                      <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <ClientDate date={c.data} />
                      </div>
                      {c.prescricao && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {c.prescricao.itens.length} medicamento(s) •{' '}
                          {[...new Set(separarDocumentos(c.prescricao.itens.map(itemDaConsulta)).map(d => REGRAS_TIPO[d.tipo].rotulo))].join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <BotaoReceita
                      patient={pacienteDaPrescricao(c.prescricao)} items={c.prescricao.itens.map(itemDaConsulta)} medico={c.prescricao.medico}
                      dataEmissao={c.prescricao.data_emissao} orientacoes={c.prescricao.orientacoes_gerais} retorno={c.prescricao.retorno}
                      justificativas={c.prescricao.alertas_justificados} bloqueio={auth.cadastro?.pode_emitir === false ? CADASTRO_EM_ANALISE : null}
                    />
                    <RepetirReceita nome={c.paciente_nome} diagnostico={c.prescricao.diagnostico} orientacoes={c.prescricao.orientacoes_gerais} retorno={c.prescricao.retorno} itens={c.prescricao.itens.map(itemDaConsulta)} doses={c.prescricao.itens.map(i => ({ molecula: i.medicamento, dose: i.dose_estruturada }))} />
                    {c.sync?.prescricao?.status === 'synced' && c.sync.prescricao.backend_id && <CancelarReceita consulta={c} prescricaoId={c.sync.prescricao.backend_id} />}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <PrescricaoRecuperadaCard key={c.id} c={c} />
          ))}

          {comPrescricao.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">{busca.trim() ? 'Nenhuma receita desse paciente entre as carregadas' : 'Nenhuma prescrição emitida ainda'}</p>
              <Link href="/consulta/nova">
                <Button variant="outline" className="mt-4 gap-2">
                  <FilePlus2 className="w-4 h-4" />
                  Iniciar Nova Consulta
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
