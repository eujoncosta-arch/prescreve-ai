'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CloudOff, FilePlus2, RotateCw, Search, Zap } from 'lucide-react';
import { consultaEmAndamento, consultaTemPendenciaLocal, useApp } from '@/lib/store';
import { linkDeRetomada } from './AtendimentoAberto';
import { drugRepository } from '@/lib/pharma-core';
import type { Consultation } from '@/lib/types';
import { ClientDate } from '@/components/ui/client-date';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const ETAPA: Record<Consultation['status'], string> = {
  anamnese: 'Na anamnese',
  diagnostico: 'No diagnóstico',
  terapeutico: 'No plano terapêutico',
  prescricao: 'Na prescrição',
  concluida: 'Concluída',
};

function saudacao(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export function InicioDoMedico() {
  const { state, auth, carregarPrimeiraPagina } = useApp();
  // Relógio lido só no cliente: evita divergência de hidratação (RM-52).
  const cumprimento = useSyncExternalStore(() => () => {}, saudacao, () => 'Olá');

  const ativa = consultaEmAndamento(state.activeConsultation) ? state.activeConsultation : null;
  const naoEnviadas = state.consultations.filter(consultaTemPendenciaLocal);
  const recentes = state.consultations.slice(0, 6);
  const { isLoading, error, currentPage } = state.consultationsPagination;
  const buscaRemota = auth.backendMode && !auth.demoMode;
  const carregando = buscaRemota && isLoading && currentPage === 0;
  const falhou = buscaRemota && !!error && currentPage === 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <h1 className="text-2xl font-semibold text-foreground">{cumprimento}. O que vamos fazer?</h1>

      <div className="grid gap-3 md:grid-cols-2">
        <AcaoPrincipal href="/consulta/nova" icon={FilePlus2} titulo="Nova consulta" texto="Anamnese, hipóteses, conduta e receita em sequência." destaque />
        <AcaoPrincipal href="/prescricao-rapida" icon={Zap} titulo="Prescrição rápida" texto="Direto ao medicamento, com cálculo de dose e checagem de segurança." />
      </div>

      <BuscaMedicamento />

      {(ativa || naoEnviadas.length > 0) && (
        <section aria-labelledby="pendencias">
          <h2 id="pendencias" className="text-base font-semibold text-foreground">Pendências</h2>
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
            {ativa && (
              <Pendencia
                icon={ArrowRight}
                titulo={`Consulta em andamento: ${ativa.paciente_nome || 'paciente sem nome'}`}
                texto={ETAPA[ativa.status]}
                href={linkDeRetomada(ativa.id)}
                acao="Continuar"
              />
            )}
            {naoEnviadas.length > 0 && (
              <Pendencia
                icon={CloudOff}
                atencao
                titulo={naoEnviadas.length === 1 ? '1 registro ainda não confirmado pelo servidor' : `${naoEnviadas.length} registros ainda não confirmados pelo servidor`}
                texto="Estão guardados neste navegador. Confira e reenvie."
                href="/prescricoes"
                acao="Revisar"
              />
            )}
          </ul>
        </section>
      )}

      <section aria-labelledby="recentes">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="recentes" className="text-base font-semibold text-foreground">Consultas recentes</h2>
          {recentes.length > 0 && <Link href="/historico" className="py-2 text-sm font-medium text-brand hover:underline">Ver todas</Link>}
        </div>
        <div className="mt-3 rounded-xl border border-border bg-card">
          {carregando ? (
            <p className="flex items-center gap-2 p-6 text-sm text-muted-foreground"><RotateCw className="h-4 w-4 animate-spin" aria-hidden="true" /> Carregando suas consultas…</p>
          ) : falhou ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 md:p-6">
              <p className="text-sm text-foreground">Não foi possível carregar suas consultas. Verifique a conexão.</p>
              <Button variant="outline" size="lg" onClick={() => void carregarPrimeiraPagina()}>Tentar novamente</Button>
            </div>
          ) : recentes.length === 0 ? (
            <div className="p-6 md:p-8">
              <p className="font-medium text-foreground">Nenhuma consulta registrada ainda</p>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground">
                Antes da primeira receita, confira seu nome e CRM em{' '}
                <Link href="/configuracoes" className="font-medium text-brand underline underline-offset-2">Configurações</Link>: são eles que saem impressos.
                Depois, comece por uma nova consulta.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentes.map(c => (
                <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{c.paciente_nome || 'Paciente sem nome'}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      <ClientDate date={c.data} />
                      {c.diagnostico_selecionado && <> · {c.diagnostico_selecionado}</>}
                    </p>
                  </div>
                  <span className="flex-shrink-0 text-xs text-muted-foreground">{ETAPA[c.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function AcaoPrincipal({ href, icon: Icon, titulo, texto, destaque = false }: {
  href: string; icon: React.ElementType; titulo: string; texto: string; destaque?: boolean;
}) {
  return (
    <Link
      href={href}
      className={destaque
        ? 'group flex items-center gap-4 rounded-xl bg-brand p-5 text-brand-foreground transition-opacity hover:opacity-90'
        : 'group flex items-center gap-4 rounded-xl border border-border bg-card p-5 text-foreground transition-colors hover:border-brand'}
    >
      <Icon aria-hidden="true" className={destaque ? 'h-6 w-6 flex-shrink-0' : 'h-6 w-6 flex-shrink-0 text-brand'} />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{titulo}</span>
        <span className={destaque ? 'mt-0.5 block text-sm opacity-90' : 'mt-0.5 block text-sm text-muted-foreground'}>{texto}</span>
      </span>
      <ArrowRight aria-hidden="true" className="h-5 w-5 flex-shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function Pendencia({ icon: Icon, titulo, texto, href, acao, atencao = false }: {
  icon: React.ElementType; titulo: string; texto: string; href: string; acao: string; atencao?: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <Icon aria-hidden="true" className={atencao ? 'h-5 w-5 flex-shrink-0 text-warning' : 'h-5 w-5 flex-shrink-0 text-brand'} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium text-foreground">{titulo}</p>
        <p className="text-sm text-muted-foreground">{texto}</p>
      </div>
      <Button variant="outline" size="lg" nativeButton={false} render={<Link href={href} />}>{acao}</Button>
    </li>
  );
}

function BuscaMedicamento() {
  const router = useRouter();
  const [termo, setTermo] = useState('');
  const resultados = useMemo(() => (termo.trim().length >= 2 ? drugRepository.search(termo.trim(), 5) : []), [termo]);
  const total = useMemo(() => new Set(drugRepository.getAll().map(d => d.activeIngredient.name)).size, []);

  return (
    <section aria-labelledby="buscar-medicamento">
      <h2 id="buscar-medicamento" className="text-base font-semibold text-foreground">Buscar medicamento</h2>
      <form
        className="relative mt-3"
        onSubmit={e => { e.preventDefault(); if (termo.trim()) router.push(`/biblioteca?q=${encodeURIComponent(termo.trim())}`); }}
      >
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-labelledby="buscar-medicamento"
          value={termo}
          onChange={e => setTermo(e.target.value)}
          placeholder="Molécula, marca ou classe"
          className="h-12 rounded-xl bg-card pl-11 text-base md:text-base"
        />
      </form>
      {termo.trim().length >= 2 ? (
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-card" aria-live="polite">
          {resultados.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">Nada encontrado para “{termo}”. A ausência na base não significa ausência de risco ou de registro.</li>}
          {resultados.map(d => (
            <li key={d.id}>
              <Link href={`/biblioteca?q=${encodeURIComponent(d.activeIngredient.name)}`} className="flex min-h-11 items-center justify-between gap-4 px-4 py-2 hover:bg-muted">
                <span className="truncate text-sm font-medium text-foreground">{d.activeIngredient.name}{d.clinicalContext && <span className="font-normal text-muted-foreground"> · {d.clinicalContext}</span>}</span>
                <span className="hidden truncate text-sm text-muted-foreground sm:block">{d.therapeuticClass}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{total} moléculas na base.</p>
      )}
    </section>
  );
}
