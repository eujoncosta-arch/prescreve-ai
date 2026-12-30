'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { consultaApi } from '@/lib/api-client';
import { useApp } from '@/lib/store';
import type { Consultation, PrescricaoRecuperada } from '@/lib/types';
import { toast } from 'sonner';

/** Cancela no servidor uma receita já emitida. O motivo é obrigatório e fica no registro; o cancelamento não se desfaz. */
export function CancelarReceita({ consulta, prescricaoId }: { consulta: Consultation; prescricaoId: string }) {
  const { dispatch } = useApp();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const backendId = consulta.sync?.consulta?.backend_id;
  if (!backendId) return null;

  const cancelar = async () => {
    setEnviando(true);
    try {
      const r = await consultaApi.cancelarPrescricao(prescricaoId, motivo.trim());
      const atual = { ...r, status: 'cancelada' } as unknown as PrescricaoRecuperada;
      const lista = consulta.prescricoesRecuperadas ?? [];
      dispatch({
        type: 'HYDRATE_CONSULTATION_DETAIL',
        payload: {
          backendId,
          prescricoesRecuperadas: lista.some(p => p.id === prescricaoId) ? lista.map(p => (p.id === prescricaoId ? { ...p, status: 'cancelada' } : p)) : [...lista, atual],
          riscosRecuperados: consulta.riscosRecuperados ?? [],
        },
      });
      dispatch({ type: 'SET_CONSULTATION_DETAIL_STATUS', payload: { backendId, status: 'loaded' } });
      toast.success('Receita cancelada.');
    } catch {
      toast.error('A receita não foi cancelada. Confira a conexão e tente de novo.');
      setEnviando(false);
    }
  };

  if (!aberto) return <Button variant="outline" size="sm" className="text-xs text-red-700 border-red-300" onClick={() => setAberto(true)}>Cancelar receita</Button>;
  return (
    <form className="w-full space-y-2 rounded-lg border border-red-300 bg-red-50 p-3" onSubmit={e => { e.preventDefault(); void cancelar(); }}>
      <label htmlFor={`motivo-${prescricaoId}`} className="block text-sm font-medium text-red-900">Motivo do cancelamento</label>
      <textarea id={`motivo-${prescricaoId}`} className="w-full rounded-md border border-red-300 bg-white p-2 text-sm text-slate-900" rows={2} maxLength={1000} value={motivo} onChange={e => setMotivo(e.target.value)} />
      <p className="text-xs text-red-900">O cancelamento não se desfaz. Se a receita já foi entregue, avise o paciente: a via impressa continua com ele.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="destructive" disabled={enviando || motivo.trim().length < 5}>{enviando ? 'Cancelando…' : 'Confirmar cancelamento'}</Button>
        <Button type="button" size="sm" variant="outline" disabled={enviando} onClick={() => setAberto(false)}>Voltar</Button>
      </div>
    </form>
  );
}
