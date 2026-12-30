'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { BulaViewer } from '@/components/modules/BulaViewer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORIA_LABELS, GESTANTE_LABELS, getAllDrugs, searchAllDrugs, type QuickDrug } from '@/lib/pharma-database';
import { cn } from '@/lib/utils';

// RM-108: une /biblioteca, /farmalib e /eurofarma. A tela anterior mostrava
// só o catálogo Eurofarma e um estado de "sincronizado com portal oficial"
// que era fixo no código; aqui aparece a mesma base usada na prescrição.
const POR_PAGINA = 30;

export default function BibliotecaPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando medicamentos…</p>}>
        <Biblioteca />
      </Suspense>
    </AppShell>
  );
}

function Biblioteca() {
  const params = useSearchParams();
  const daUrl = params.get('q') ?? '';
  const [ultimaUrl, setUltimaUrl] = useState(daUrl);
  const [termo, setTermo] = useState(daUrl);
  const [categoria, setCategoria] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  if (daUrl !== ultimaUrl) { setUltimaUrl(daUrl); setTermo(daUrl); setLimite(POR_PAGINA); }

  const todos = useMemo(() => [...getAllDrugs()].sort((a, b) => a.molecula.localeCompare(b.molecula, 'pt-BR')), []);
  const lista = useMemo(() => {
    const base = termo.trim().length >= 2 ? searchAllDrugs(termo.trim()) : todos;
    return categoria ? base.filter(d => d.categoria === categoria) : base;
  }, [termo, categoria, todos]);
  const categorias = useMemo(() => [...new Set(todos.map(d => d.categoria))].sort((a, b) => CATEGORIA_LABELS[a].localeCompare(CATEGORIA_LABELS[b], 'pt-BR')), [todos]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        titulo="Medicamentos e bulas"
        descricao="Apresentações, contraindicações, gestação e função renal. É a mesma base usada na prescrição; confirme sempre na bula vigente."
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search" aria-label="Buscar medicamento" value={termo}
            onChange={e => { setTermo(e.target.value); setLimite(POR_PAGINA); }}
            placeholder="Molécula, marca ou indicação" className="h-11 bg-card pl-10"
          />
        </div>
        <select
          aria-label="Filtrar por categoria" value={categoria}
          onChange={e => { setCategoria(e.target.value); setLimite(POR_PAGINA); }}
          className="h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground sm:w-60"
        >
          <option value="">Todas as categorias</option>
          {categorias.map(c => <option key={c} value={c}>{CATEGORIA_LABELS[c]}</option>)}
        </select>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {lista.length === 1 ? '1 medicamento' : `${lista.length} medicamentos`}
      </p>

      {lista.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="font-medium text-foreground">Nada encontrado para “{termo}”</p>
          <p className="mt-1 text-sm text-muted-foreground">Tente a molécula em vez da marca. A base não cobre todos os medicamentos registrados no Brasil.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {lista.slice(0, limite).map(d => <Medicamento key={d.id} d={d} abertoDeInicio={lista.length === 1} />)}
        </ul>
      )}

      {lista.length > limite && (
        <div className="text-center">
          <Button variant="outline" size="lg" onClick={() => setLimite(l => l + POR_PAGINA)}>Mostrar mais</Button>
        </div>
      )}
    </div>
  );
}

const TOM_GESTACAO: Record<string, string> = {
  contraindicado: 'text-danger', risco: 'text-warning', avaliar: 'text-warning', seguro: 'text-foreground',
};

function Medicamento({ d, abertoDeInicio }: { d: QuickDrug; abertoDeInicio: boolean }) {
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const aberto = escolha ?? abertoDeInicio;
  return (
    <li>
      <button
        type="button" aria-expanded={aberto} onClick={() => setEscolha(!aberto)}
        className="flex min-h-14 w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-muted/60"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-foreground">
            {d.molecula}{d.indicacao_contexto && <span className="font-normal text-muted-foreground"> · {d.indicacao_contexto}</span>}
          </span>
          <span className="block truncate text-sm text-muted-foreground">{d.classe}</span>
        </span>
        <span className="hidden text-sm text-muted-foreground sm:block">{CATEGORIA_LABELS[d.categoria]}</span>
        <ChevronDown aria-hidden="true" className={cn('h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-180')} />
      </button>
      {aberto && <Detalhe d={d} />}
    </li>
  );
}

function Detalhe({ d }: { d: QuickDrug }) {
  return (
    <div className="space-y-6 px-4 pb-6 pt-2">
      <div className="grid gap-6 md:grid-cols-2">
        <Bloco titulo="Indicações principais"><Lista itens={d.indicacoes_principais} /></Bloco>
        <Bloco titulo="Contraindicações" perigo><Lista itens={d.contraindicacoes_rapidas} vazio="Não registradas nesta base. Consulte a bula." /></Bloco>
        <Bloco titulo="Gestação e lactação">
          <p className="text-sm text-foreground">Gestação: <span className={cn('font-medium', TOM_GESTACAO[d.uso_gestante])}>{GESTANTE_LABELS[d.uso_gestante]?.label ?? 'Não informado'}</span></p>
          <p className="mt-1 text-sm text-foreground">Lactação: <span className={cn('font-medium', TOM_GESTACAO[d.uso_lactante])}>{GESTANTE_LABELS[d.uso_lactante]?.label ?? 'Não informado'}</span></p>
        </Bloco>
        <Bloco titulo="Função renal (TFG em mL/min)">
          {d.ajuste_renal ? (
            <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 text-sm">
              {([['60 a 30', d.ajuste_renal.tfg_60_30], ['30 a 15', d.ajuste_renal.tfg_30_15], ['Menor que 15', d.ajuste_renal.tfg_lt_15]] as const).map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="text-foreground">{v}</dd></div>
              ))}
            </dl>
          ) : <p className="text-sm text-muted-foreground">Sem orientação de ajuste nesta base. Consulte a bula.</p>}
        </Bloco>
        {d.alertas_especiais.length > 0 && <Bloco titulo="Atenção"><Lista itens={d.alertas_especiais} /></Bloco>}
        {d.interacoes_importantes.length > 0 && (
          <Bloco titulo="Interações registradas">
            <Lista itens={d.interacoes_importantes.map(i => `${i.com}: ${i.descricao}`)} />
          </Bloco>
        )}
      </div>

      <Bloco titulo="Marcas e apresentações">
        {d.marcas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma marca cadastrada.</p> : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {d.marcas.map(m => (
              <li key={`${m.nome}-${m.laboratorio}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                <span className="font-medium text-foreground">{m.nome}</span>
                <span className="text-muted-foreground">{m.laboratorio}</span>
                <span className="basis-full text-foreground sm:basis-auto sm:flex-1">{m.concentracoes.join(' · ')} <span className="text-muted-foreground">({m.formas.join(', ').toLowerCase()})</span></span>
                {m.produto_id && <BulaViewer produtoId={m.produto_id} trigger="Resumo da bula" />}
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <div className="flex flex-wrap gap-2">
        <Button size="lg" nativeButton={false} render={<Link href="/prescricao-rapida" />}>Abrir prescrição rápida</Button>
        <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/dosagem" />}>Calcular dose</Button>
      </div>
    </div>
  );
}

function Bloco({ titulo, perigo = false, children }: { titulo: string; perigo?: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h3 className={cn('mb-2 text-sm font-semibold', perigo ? 'text-danger' : 'text-foreground')}>{titulo}</h3>
      {children}
    </section>
  );
}

function Lista({ itens, vazio }: { itens: string[]; vazio?: string }) {
  if (itens.length === 0) return <p className="text-sm text-muted-foreground">{vazio}</p>;
  return <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-foreground marker:text-muted-foreground">{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}
