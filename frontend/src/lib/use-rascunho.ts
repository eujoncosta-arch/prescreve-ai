'use client';

import { useEffect, useRef } from 'react';
import { consultaEmAndamento, useApp } from './store';
import type { RascunhoConsulta } from './types';

/** Guarda na consulta aberta o que a etapa tem na tela, quando o médico sai dela (outra etapa, Configurações, Histórico). */
export function useGuardarRascunho(montar: () => RascunhoConsulta | null) {
  const { state, dispatch } = useApp();
  const id = state.activeConsultation?.id;
  const atual = useRef(montar);
  useEffect(() => { atual.current = montar; });
  useEffect(() => () => {
    const rascunho = id ? atual.current() : null;
    if (id && rascunho) dispatch({ type: 'SAVE_DRAFT', payload: { id, rascunho } });
  }, [id, dispatch]);
}

/** Avisa antes de recarregar ou fechar a página com atendimento aberto: o que foi digitado só existe na memória. */
export function useAvisoAoFechar() {
  const { state } = useApp();
  const aberto = consultaEmAndamento(state.activeConsultation) || state.consultations.some(consultaEmAndamento) || (!!state.rascunhoRapida && !(state.rascunhoRapida as { emissao?: unknown }).emissao);
  useEffect(() => {
    if (!aberto) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [aberto]);
}
