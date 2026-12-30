'use client';

import { useState } from 'react';
import { BULA_DE_ORIGEM } from '@/lib/eurofarma-catalogo-bulas';
import { getProductById } from '@/lib/lab-catalog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  BookOpen,
  AlertTriangle,
  Pill,
  Users,
  ClipboardList,
  Shield,
} from 'lucide-react';

interface BulaViewerProps {
  produtoId: string;
  trigger?: React.ReactNode;
}

const ACENTOS: Record<string, string> = {
  solucao: 'solução', injetavel: 'injetável', suspensao: 'suspensão', capsula: 'cápsula', liberacao: 'liberação',
  sache: 'em sachê', inalatorio: 'inalatório', orodispersivel: 'orodispersível',
};
/** "solucao_oral" (código do catálogo) → "solução oral". */
const nomeDaForma = (forma: string) => forma.split('_').map(p => ACENTOS[p] ?? p).join(' ');

/** RM-108: resumo do catálogo, só para produtos cuja bula foi lida. Não reproduz a bula nem mostra versão ou data sem fonte. */
export function BulaViewer({ produtoId, trigger }: BulaViewerProps) {
  const [open, setOpen] = useState(false);
  const produto = getProductById(produtoId);

  if (!produto || !BULA_DE_ORIGEM[produtoId]?.length) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand underline-offset-2 hover:underline">
        <BookOpen aria-hidden="true" className="w-3 h-3" />
        {trigger ?? 'Resumo da bula'}
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Pill className="w-5 h-5 text-indigo-600" />
            {produto.nome_comercial}
            <span className="text-slate-500 font-normal">({produto.molecula})</span>
          </DialogTitle>
        </DialogHeader>

        {/* Aviso de separação científico vs regulatório */}
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <AlertDescription className="text-xs text-amber-700">
            <strong>Resumo feito a partir da bula profissional do fabricante.</strong> Não substitui a bula
            completa. Confira a versão vigente no bulário da ANVISA antes de prescrever.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="resumo">
          <TabsList className="grid w-full grid-cols-4 text-xs">
            <TabsTrigger value="resumo" className="text-xs">
              <Pill className="hidden w-3 h-3 mr-1 sm:block" />Resumo
            </TabsTrigger>
            <TabsTrigger value="posologia" className="text-xs">
              <ClipboardList className="hidden w-3 h-3 mr-1 sm:block" />Posologia
            </TabsTrigger>
            <TabsTrigger value="seguranca" className="text-xs">
              <Shield className="hidden w-3 h-3 mr-1 sm:block" />Segurança
            </TabsTrigger>
            <TabsTrigger value="populacoes" className="text-xs">
              <Users className="hidden w-3 h-3 mr-1 sm:block" />Populações
            </TabsTrigger>
          </TabsList>

          {/* Aba: Resumo */}
          <TabsContent value="resumo" className="space-y-3 mt-3">
            <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-100">
              <p className="text-xs font-semibold text-indigo-800 mb-1">Classe Terapêutica</p>
              <p className="text-sm text-indigo-700">{produto.classe_terapeutica}</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Apresentações Disponíveis</p>
              <div className="flex flex-wrap gap-2">
                {produto.apresentacoes.map((ap, i) => (
                  <div key={i} className="p-2 bg-white border border-slate-200 rounded-lg text-xs">
                    <span className="font-semibold text-slate-800">{ap.concentracao}</span>
                    <span className="text-slate-500"> — {nomeDaForma(ap.forma_farmaceutica)}</span>
                    <div className="text-slate-500">{ap.embalagem}</div>
                    {ap.registro_anvisa && (
                      <div className="text-slate-500 font-mono text-[11px]">ANVISA: {ap.registro_anvisa}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">CIDs relacionados às indicações</p>
              <div className="flex gap-2 flex-wrap">
                {produto.cids_aprovados.map(cid => (
                  <span key={cid} className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                    {cid}
                  </span>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Aba: Posologia */}
          <TabsContent value="posologia" className="mt-3">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
              <p className="text-xs font-semibold text-blue-800 mb-2 flex items-center gap-1">
                <ClipboardList className="w-3 h-3" />
                Posologia (bula do fabricante)
              </p>
              <p className="text-sm text-blue-900 leading-relaxed whitespace-pre-line">
                {produto.posologia_aprovada}
              </p>
            </div>
          </TabsContent>

          {/* Aba: Segurança */}
          <TabsContent value="seguranca" className="space-y-3 mt-3">
            <div>
              <p className="text-xs font-semibold text-red-700 mb-2 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Contraindicações (Bula)
              </p>
              <ul className="space-y-1">
                {produto.contraindicacoes_bula.map((c, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700">
                    <span className="text-red-400 mt-0.5 flex-shrink-0">•</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold text-orange-700 mb-2">Advertências Principais</p>
              <ul className="space-y-1">
                {produto.advertencias_principais.map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700">
                    <span className="text-amber-600 mt-0.5 flex-shrink-0">•</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold text-yellow-700 mb-2">Interações Medicamentosas</p>
              <ul className="space-y-1">
                {produto.interacoes_principais.map((inter, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-slate-700">
                    <span className="text-amber-600 mt-0.5 flex-shrink-0">•</span>
                    {inter}
                  </li>
                ))}
              </ul>
            </div>
          </TabsContent>

          {/* Aba: Populações Especiais */}
          <TabsContent value="populacoes" className="space-y-2 mt-3">
            {Object.entries(produto.uso_populacoes_especiais).map(([grupo, info]) => {
              const labels: Record<string, { label: string; color: string }> = {
                renal: { label: 'Insuficiência Renal', color: 'bg-slate-50 border-slate-200' },
                hepatico: { label: 'Insuficiência Hepática', color: 'bg-slate-50 border-slate-200' },
                pediatrico: { label: 'Uso Pediátrico', color: 'bg-slate-50 border-slate-200' },
                lactante: { label: 'Lactação', color: 'bg-slate-50 border-slate-200' },
                gestante: { label: 'Gestação', color: 'bg-slate-50 border-slate-200' },
                idoso: { label: 'Idosos', color: 'bg-slate-50 border-slate-200' },
              };
              const cfg = labels[grupo] ?? { label: grupo, color: 'bg-slate-50 border-slate-200' };
              return (
                <div key={grupo} className={`p-3 rounded-lg border ${cfg.color}`}>
                  <p className="text-xs font-semibold text-slate-800 mb-1">{cfg.label}</p>
                  <p className="text-xs text-slate-700 leading-relaxed">{info}</p>
                </div>
              );
            })}
          </TabsContent>
        </Tabs>

      </DialogContent>
    </Dialog>
  );
}
