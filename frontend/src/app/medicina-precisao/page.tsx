'use client';

import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { FARMACOGENOMICA_DB, type FenotipoMetabolizador } from '@/lib/precision-medicine';
import { cn } from '@/lib/utils';

// RM-108: a tela abria com o genótipo de um paciente fictício (CYP2C19 *2/*2),
// presumia "metabolizador normal" para gene não testado e mostrava eficácia
// estimada e escore global sem fonte. Ficou só a parte real: a tabela de
// recomendações por fenótipo. O médico escolhe o resultado do laudo; sem
// escolha, nada é destacado.
const ROTULO_CYP: Record<FenotipoMetabolizador, string> = {
  poor: 'Metabolizador lento', intermediate: 'Metabolizador intermediário', normal: 'Metabolizador normal',
  rapid: 'Metabolizador rápido', ultrarapid: 'Metabolizador ultrarrápido',
};
const ROTULO_HLA: Partial<Record<FenotipoMetabolizador, string>> = { poor: 'Alelo presente', normal: 'Alelo ausente' };
const ROTULO_VKORC1: Partial<Record<FenotipoMetabolizador, string>> = {
  poor: 'Alta sensibilidade (AA)', intermediate: 'Sensibilidade intermediária (AG)', normal: 'Sensibilidade habitual (GG)',
};
const ROTULO_SLCO1B1: Partial<Record<FenotipoMetabolizador, string>> = {
  poor: 'Função reduzida (duas cópias)', intermediate: 'Função diminuída (uma cópia)', normal: 'Função normal',
};

function rotulos(gene: string): Partial<Record<FenotipoMetabolizador, string>> {
  if (gene.startsWith('HLA')) return ROTULO_HLA;
  if (gene === 'VKORC1') return ROTULO_VKORC1;
  if (gene === 'SLCO1B1') return ROTULO_SLCO1B1;
  return ROTULO_CYP;
}

export default function FarmacogeneticaPage() {
  const [indice, setIndice] = useState(0);
  const [resultado, setResultado] = useState<FenotipoMetabolizador | ''>('');
  const entradas = useMemo(() => [...FARMACOGENOMICA_DB].sort((a, b) => a.molecula.localeCompare(b.molecula, 'pt-BR')), []);
  const e = entradas[indice];
  const opcoes = Object.entries(rotulos(e.gene)) as [FenotipoMetabolizador, string][];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        titulo="Farmacogenética"
        descricao="Consulta de recomendações por resultado de teste genético. Informe o que está no laudo do paciente; o sistema não presume resultado."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-foreground">
          Medicamento e gene
          <select value={indice} onChange={ev => { setIndice(Number(ev.target.value)); setResultado(''); }} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-card px-3 text-sm font-normal">
            {entradas.map((x, i) => <option key={`${x.molecula}-${x.gene}`} value={i}>{x.molecula[0].toUpperCase() + x.molecula.slice(1)} ({x.gene})</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-foreground">
          Resultado no laudo
          <select value={resultado} onChange={ev => setResultado(ev.target.value as FenotipoMetabolizador | '')} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-card px-3 text-sm font-normal">
            <option value="">Não informado</option>
            {opcoes.map(([f, r]) => <option key={f} value={f}>{r}</option>)}
          </select>
        </label>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">{e.mecanismo}.</p>

      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {opcoes.map(([f, r]) => {
          const x = e.impacto_por_fenotipo[f];
          const grave = x.impacto === 'critico';
          return (
            <li key={f} aria-current={resultado === f || undefined} className={cn('p-4', resultado === f && 'bg-brand-subtle', resultado && resultado !== f && 'opacity-60')}>
              <h2 className={cn('text-sm font-semibold', grave ? 'text-danger' : 'text-foreground')}>{r}{grave && ' · risco crítico'}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{x.descricao}</p>
              <p className="mt-2 text-sm text-foreground">{x.recomendacao}</p>
              {x.ajuste_dose && <p className="mt-1 text-sm text-foreground"><strong className="font-medium">Dose:</strong> {x.ajuste_dose}</p>}
              {x.alternativa && <p className="mt-1 text-sm text-foreground"><strong className="font-medium">Alternativa:</strong> {x.alternativa}</p>}
            </li>
          );
        })}
      </ul>

      {e.aviso_hla && <p className="rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 text-sm text-warning">{e.aviso_hla}</p>}

      <p className="text-sm text-muted-foreground">
        Referência: CPIC, nível {e.evidencia_cpic}{e.doi_referencia && <>. DOI <a className="break-all text-brand underline underline-offset-2" href={`https://doi.org/${e.doi_referencia}`} target="_blank" rel="noreferrer">{e.doi_referencia}</a></>}. Confira a diretriz vigente antes de mudar a conduta.
      </p>
    </div>
  );
}
