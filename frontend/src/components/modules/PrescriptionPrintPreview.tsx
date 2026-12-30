'use client';

// ============================================================
// RM-105.2/105.2.1 — Impressão em DUAS PARTES INDEPENDENTES (opção B)
//   Parte 1: receita do paciente (`ReceitaPaciente`, sem dados técnicos) — comportamento PADRÃO.
//   Parte 2: anexo técnico do prescritor — NUNCA incluído automaticamente.
//
// RM-105.2.1: são dois comandos de impressão independentes, cada um gerando um trabalho de
// impressão próprio (`data-print-mode`): a receita e o anexo NUNCA saem no mesmo documento, então
// a proteção contra entrega indevida do anexo não depende de o usuário separar páginas à mão.
// O anexo só existe no DOM depois de uma ação explícita do prescritor (ver/imprimir anexo).
// O conteúdo é renderizado num portal em <body> (#print-root) para que a regra de impressão de
// globals.css oculte o resto da aplicação.
//
// RM-108: usado pela consulta, pela Prescrição Rápida e pela reimpressão em Prescrições. Alerta
// grave só libera a impressão com justificativa digitada, que vai para o anexo técnico.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import Link from 'next/link';
import { Download, Printer, X, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SEVERITY_CONFIG, type QuickSafetyAlert, type SafetyCheckResult } from '@/lib/safety-rules';
import { SafetyCoverageNotice } from './SafetyCoverageNotice';
import { AlergiasNotice } from './AlergiasNotice';
import type { AlertaJustificado } from '@/lib/types';
import { ROTULO_IDENTIFICACAO_NAO_RETIDA } from '@/lib/pendencias-locais';
import { montarAnexoTecnico } from '@/lib/safety-annex';
import { alertasGraves, avisosDoDocumento, documentoImprimivel, montarJustificativas, separarDocumentos, validarReceita, MIN_JUSTIFICATIVA } from '@/lib/receita';
import { ReceitaPaciente, type ReceitaItem, type ReceitaMedico, type ReceitaPacienteInfo } from './ReceitaPaciente';
import { AnexoTecnicoPrescritor } from './AnexoTecnicoPrescritor';

export type ModoImpressao = 'receita' | 'anexo';

/** Lista os alertas graves e pede, para cada um, o motivo de manter a prescrição. */
export function JustificativaAlertas({ alertas, textos, onChange }: {
  alertas: QuickSafetyAlert[];
  textos: Record<string, string>;
  onChange: (id: string, texto: string) => void;
}) {
  if (alertas.length === 0) return null;
  return (
    <div role="alert" data-testid="justificativa-alertas" className="rounded-lg border-2 border-red-300 bg-red-50 p-3 space-y-3 text-red-950">
      <p className="text-sm font-semibold">
        {alertas.length === 1 ? 'Há 1 alerta grave.' : `Há ${alertas.length} alertas graves.`} Retire o medicamento ou escreva por que vai mantê-lo.
      </p>
      {alertas.map((a) => (
        <div key={a.id}>
          <p className="text-xs font-semibold">{a.titulo}</p>
          <p className="text-xs">{a.descricao}{a.acao ? ` ${a.acao}` : ''}</p>
          <label className="block mt-1 text-xs font-medium" htmlFor={`just-${a.id}`}>Justificativa (mínimo de {MIN_JUSTIFICATIVA} caracteres)</label>
          <textarea
            id={`just-${a.id}`} data-testid={`justificativa-${a.id}`} rows={2} maxLength={2000}
            className="mt-0.5 w-full rounded border border-red-300 bg-white p-1.5 text-xs text-slate-900"
            value={textos[a.id] ?? ''} onChange={(e) => onChange(a.id, e.target.value)}
          />
        </div>
      ))}
    </div>
  );
}

/** Resultado do motor de segurança na tela do médico. Lista vazia nunca é apresentada como "seguro". */
export function AlertasDaPrescricao({ resultado }: { resultado: SafetyCheckResult | null }) {
  if (!resultado) return null;
  return (
    <div data-testid="alertas-prescricao" className="space-y-2">
      <SafetyCoverageNotice result={resultado} itensNaReceita={resultado.moleculas_verificadas.length + resultado.moleculas_nao_verificadas.length} />
      <AlergiasNotice result={resultado} itensNaReceita={resultado.moleculas_verificadas.length + resultado.moleculas_nao_verificadas.length} />
      {resultado.alertas.map((a) => (
        <div key={a.id} className={`rounded-lg border p-3 text-xs ${SEVERITY_CONFIG[a.severidade].color}`}>
          <p className="font-semibold text-slate-900">{a.titulo}</p>
          <p className="mt-0.5 text-slate-700">{a.descricao}</p>
          <p className="mt-1 font-medium text-slate-800">{a.acao}</p>
        </div>
      ))}

    </div>
  );
}

export function PrescriptionPrintPreview({
  patient, items, medico, onClose, avisoSeguranca, safetyResult, avaliadoEm,
  dataEmissao, orientacoes, retorno, justificativas, alertasExtras, onEmitir, somenteVisualizar, bloqueioEmissao,
}: {
  patient: ReceitaPacienteInfo;
  items: ReceitaItem[];
  medico: ReceitaMedico;
  onClose: () => void;
  /** RM-104: só preenchido quando a verificação NÃO foi completa. Aparece na tela, nunca na receita impressa. */
  avisoSeguranca?: string | null;
  /** Resultado da avaliação de segurança: usado SOMENTE no anexo técnico do prescritor. */
  safetyResult: SafetyCheckResult | null;
  avaliadoEm: string | null;
  /** Data da emissão (ISO). Ausente = hoje. */
  dataEmissao?: string;
  orientacoes?: string;
  retorno?: string;
  /** Presente quando a receita já foi emitida: os alertas já foram justificados e não são pedidos de novo. */
  justificativas?: AlertaJustificado[];
  /** Alertas da própria tela que também pedem justificativa (ex.: dose digitada com o cálculo bloqueado). */
  alertasExtras?: QuickSafetyAlert[];
  /** Chamado uma vez, na primeira impressão, para registrar a emissão. */
  onEmitir?: (justificativas: AlertaJustificado[]) => void;
  /** Mensagem que explica por que esta pré-visualização ainda não imprime. */
  somenteVisualizar?: string;
  /** Ex.: cadastro do médico em análise. */
  bloqueioEmissao?: string | null;
}) {
  /** Qual parte o próximo comando de impressão imprime. Sempre volta a 'receita' depois. */
  const [modo, setModo] = useState<ModoImpressao>('receita');
  /** O anexo só entra no DOM após ação explícita do prescritor. */
  const [anexoAberto, setAnexoAberto] = useState(false);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [emitidas, setEmitidas] = useState<AlertaJustificado[] | null>(justificativas ?? null);
  const [aberturaEm] = useState(() => new Date().toISOString());
  const emissao = dataEmissao ?? aberturaEm;
  const hoje = new Date(emissao).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const anexo = montarAnexoTecnico(safetyResult, avaliadoEm);

  const graves = emitidas ? [] : [...alertasGraves(safetyResult), ...(alertasExtras ?? [])];
  const justificadas = emitidas ?? montarJustificativas(graves, textos, emissao);
  const pendencias = useMemo(() => validarReceita({ medico, paciente: patient, itens: items }), [medico, patient, items]);
  const docs = useMemo(() => separarDocumentos(items), [items]);
  const haImprimivel = docs.some(documentoImprimivel);
  const avisos = docs.flatMap(avisosDoDocumento);
  const podeImprimir = pendencias.length === 0 && justificadas !== null && haImprimivel && !somenteVisualizar && !bloqueioEmissao;

  useEffect(() => {
    const aoTerminar = () => setModo('receita');
    window.addEventListener('afterprint', aoTerminar);
    return () => window.removeEventListener('afterprint', aoTerminar);
  }, []);

  const imprimir = useCallback((alvo: ModoImpressao) => {
    // O DOM precisa refletir o modo ANTES de abrir a impressão.
    flushSync(() => {
      if (alvo === 'anexo') setAnexoAberto(true);
      setModo(alvo);
    });
    window.print();
  }, []);

  /** Registra a emissão uma única vez; reimprimir não cria outro registro. */
  const registrar = () => {
    if (emitidas || !justificadas) return;
    onEmitir?.(justificadas);
    setEmitidas(justificadas);
  };
  const imprimirReceita = () => {
    if (!podeImprimir) return;
    registrar();
    imprimir('receita');
  };

  const conteudo = (
    <div
      id="print-root"
      data-print-mode={modo}
      role="dialog"
      aria-modal="true"
      aria-label="Pré-visualização da receita"
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
    >
      <div className="print-sheet bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-b border-slate-200 print:hidden">
          <p className="font-semibold text-slate-800">Pré-visualização da Receita</p>
          {avisoSeguranca && (
            <p role="alert" data-testid="print-safety-warning" className="basis-full order-last text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded px-2 py-1 mt-2">
              Verificação de segurança incompleta: {avisoSeguranca}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1 text-xs" data-testid="print-receita" disabled={!podeImprimir} onClick={imprimirReceita}>
              <Printer className="w-3.5 h-3.5" />Imprimir receita do paciente
            </Button>
            <Button size="sm" variant="outline" className="gap-1 text-xs" data-testid="pdf-receita" disabled={!podeImprimir} onClick={imprimirReceita} title='Na janela de impressão, escolha "Salvar como PDF"'>
              <Download className="w-3.5 h-3.5" />Salvar em PDF
            </Button>
            <Button size="sm" variant="outline" onClick={onClose} aria-label="Fechar"><X className="w-4 h-4" /></Button>
          </div>

          <div className="basis-full space-y-2">
            {!haImprimivel && onEmitir && pendencias.length === 0 && !bloqueioEmissao && (
              <div className="flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
                <p>Este medicamento exige talonário ou formulário oficial: escreva a receita nele. Você pode registrar a prescrição no histórico.</p>
                <Button size="sm" variant="outline" data-testid="registrar-sem-imprimir" disabled={!!emitidas || !justificadas} onClick={registrar}>{emitidas ? 'Registrada' : 'Registrar no histórico'}</Button>
              </div>
            )}
            {somenteVisualizar && <p className="text-xs text-slate-600">{somenteVisualizar}</p>}
            {bloqueioEmissao && <p role="alert" data-testid="bloqueio-emissao" className="text-xs text-red-800 bg-red-50 border border-red-300 rounded px-2 py-1">{bloqueioEmissao}</p>}
            {pendencias.length > 0 && (
              <div role="alert" data-testid="pendencias-receita" className="text-xs text-red-900 bg-red-50 border border-red-300 rounded px-2 py-1.5">
                <p className="font-semibold">Falta para imprimir:</p>
                <ul className="list-disc ml-4">{pendencias.map((p, i) => <li key={i}>{p.mensagem}</li>)}</ul>
                {pendencias.some((p) => p.alvo === 'medico') && <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link>}
              </div>
            )}
            {!somenteVisualizar && <JustificativaAlertas alertas={graves} textos={textos} onChange={(id, t) => setTextos((p) => ({ ...p, [id]: t }))} />}
            {docs.length > 1 && <p className="text-xs text-slate-700">A prescrição foi separada em {docs.length} documentos, um para cada tipo de receita.</p>}
            {avisos.map((a, i) => <p key={i} className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded px-2 py-1">{a}</p>)}
            <p className="text-[11px] text-slate-500">O sistema não assina digitalmente (ICP-Brasil). Imprima, assine e carimbe. Para PDF, escolha &quot;Salvar como PDF&quot; na janela de impressão.</p>
          </div>

          <div className="basis-full order-last border-t border-dashed border-slate-300 pt-2 mt-1">
            <p className="text-[11px] text-slate-500 mb-1">
              Anexo técnico do prescritor: não é impresso com a receita. Use os comandos abaixo apenas para o seu registro; ele não se destina ao paciente.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1 text-xs" data-testid="toggle-annex" onClick={() => setAnexoAberto(a => !a)}>
                <FileText className="w-3.5 h-3.5" />{anexoAberto ? 'Ocultar anexo técnico' : 'Ver anexo técnico do prescritor'}
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-xs border-amber-400 text-amber-900" data-testid="print-anexo" onClick={() => imprimir('anexo')}>
                <Printer className="w-3.5 h-3.5" />Imprimir anexo técnico (uso exclusivo do prescritor)
              </Button>
            </div>
          </div>
        </div>

        {/* Parte 1 — receita do paciente */}
        <ReceitaPaciente patient={patient} items={items} medico={medico} hoje={hoje} orientacoes={orientacoes} retorno={retorno} />

        {/* Parte 2 — anexo técnico: só existe após ação explícita */}
        {anexoAberto && <AnexoTecnicoPrescritor anexo={anexo} justificativas={justificadas ?? []} />}
      </div>
    </div>
  );

  return typeof document === 'undefined' ? conteudo : createPortal(conteudo, document.body);
}

/** Botão que reabre a receita já emitida, com os mesmos dados, para imprimir ou salvar em PDF. */
export function BotaoReceita({ patient, items, medico, dataEmissao, orientacoes, retorno, justificativas, bloqueio }: {
  patient: ReceitaPacienteInfo; items: ReceitaItem[]; medico: ReceitaMedico; dataEmissao: string;
  orientacoes?: string; retorno?: string; justificativas?: AlertaJustificado[]; bloqueio?: string | null;
}) {
  const [aberta, setAberta] = useState(false);
  // Prescrições antigas saíam com um médico de exemplo fixo no código e não podem ser impressas como receita.
  const medicoDeExemplo = /^Dr\. João Silva$/i.test(medico.nome.trim()) && /\b123456$/.test(medico.crm.trim());
  const nome = patient.nome === ROTULO_IDENTIFICACAO_NAO_RETIDA ? '' : patient.nome;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAberta(true)} className="gap-1 text-xs"><Printer className="w-3 h-3" /> Imprimir ou salvar PDF</Button>
      {aberta && (
        <PrescriptionPrintPreview
          patient={{ ...patient, nome }} items={items} medico={medico} onClose={() => setAberta(false)} safetyResult={null} avaliadoEm={null}
          dataEmissao={dataEmissao} orientacoes={orientacoes} retorno={retorno} justificativas={justificativas ?? []}
          bloqueioEmissao={medicoDeExemplo ? 'Esta prescrição foi gravada com dados de um médico de exemplo. Refaça a prescrição com os seus dados.' : bloqueio}
        />
      )}
    </>
  );
}
