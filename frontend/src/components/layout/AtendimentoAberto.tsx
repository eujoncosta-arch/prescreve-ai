'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { consultaEmAndamento, useApp } from '@/lib/store';
import { useAvisoAoFechar } from '@/lib/use-rascunho';

export const linkDeRetomada = (id: string) => `/consulta/nova?retomar=${encodeURIComponent(id)}`;

/** Faixa com o atendimento aberto, em qualquer tela fora da própria consulta. */
export function AtendimentoAberto() {
  const { state } = useApp();
  const caminho = usePathname();
  useAvisoAoFechar();
  const c = state?.activeConsultation;
  if (!consultaEmAndamento(c) || caminho?.startsWith('/consulta/nova')) return null;
  return (
    <div data-testid="atendimento-aberto" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand bg-card px-4 py-3">
      <p className="flex min-w-0 items-center gap-2 text-sm text-foreground">
        <ClipboardList aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-brand" />
        <span className="min-w-0">Atendimento aberto: <strong>{c.paciente_nome || 'paciente sem nome'}</strong></span>
      </p>
      <Link href={linkDeRetomada(c.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-foreground hover:opacity-90">
        Continuar de onde parei <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </div>
  );
}
