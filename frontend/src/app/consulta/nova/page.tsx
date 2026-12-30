'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { consultaEmAndamento, useApp } from '@/lib/store';
import type { EtapaConsulta } from '@/lib/types';
import { ClientDate } from '@/components/ui/client-date';
import { AnamneseForm } from '@/components/modules/AnamneseForm';
import { DiagnosticPanel } from '@/components/modules/DiagnosticPanel';
import { TherapeuticPanel } from '@/components/modules/TherapeuticPanel';
import { PrescriptionPanel } from '@/components/modules/PrescriptionPanel';
import { StatusRegistroPrescricao } from '@/components/modules/StatusRegistroPrescricao';
import { BotaoReceita } from '@/components/modules/PrescriptionPrintPreview';
import { faltasDoMedico, itemDaConsulta, pacienteDaPrescricao } from '@/lib/receita';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
  ClipboardList, Stethoscope, Pill, Shield, FileText, CheckCircle2,
  ChevronRight, User, ArrowLeft, Brain, AlertTriangle, Activity,
  ShieldCheck, GitBranch, Target, Award,
  Heart, FlaskConical, ChevronDown, ChevronUp, Info,
  Lock, BarChart3, Microscope, MessageSquare,
  
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { newIdempotencyKey } from '@/lib/sync-engine';

// ── Engine imports ──────────────────────────────────────────────
import type { AvaliacaoRiscoClinico, NivelRisco } from '@/lib/clinical-risk-engine';
import { dadosQueFaltam, dimensoesAcimaDoRiscoGlobal } from '@/lib/clinical-risk-engine';
import type { ConflitoGuideline, GrauConflito } from '@/lib/guideline-conflict-engine';
import { chave } from '@/lib/marcas';
import { avaliarRiscoSeguro, avaliarConflitosSeguro } from '@/lib/clinical-panel-safety';
import {
  calcularScoresPlano, scoreGlobalPlano,
  type MedicalTrustScore, type TrustClassification,
} from '@/lib/medical-trust-score';
import { registrarRecomendacao } from '@/lib/recommendation-registry';
import {
  registrarReview, type VeredictoConcordancia, VEREDICTO_META,
} from '@/lib/physician-validation-engine';
import { EVIDENCE_DB, type DiagnosticoEvidencia } from '@/lib/evidence-engine';

// ══════════════════════════════════════════════════════════════
// TYPES & CONSTANTS
// ══════════════════════════════════════════════════════════════

type Step = EtapaConsulta;

const STEPS: { id: Step; label: string; icon: React.ElementType; description: string }[] = [
  { id: 'paciente',     label: 'Paciente',      icon: User,          description: 'Identificação' },
  { id: 'anamnese',     label: 'Anamnese',       icon: ClipboardList, description: 'História e exame' },
  { id: 'diagnostico',  label: 'Diagnóstico',    icon: Stethoscope,   description: 'Hipóteses' },
  { id: 'inteligencia', label: 'Inteligência',   icon: Brain,         description: 'Risco e evidências' },
  { id: 'terapeutico',  label: 'Terapêutico',    icon: Pill,          description: 'Medicamentos' },
  { id: 'prescricao',   label: 'Prescrição',     icon: FileText,      description: 'Receita' },
  { id: 'validacao',    label: 'Validação',      icon: ShieldCheck,   description: 'Sua avaliação' },
  { id: 'concluida',    label: 'Concluída',      icon: CheckCircle2,  description: 'Finalizada' },
];

// ── UI helpers ──────────────────────────────────────────────────

// RM-52 (RM41-022): `NivelRisco` ganhou `intermediario` (renomeado de
// `moderado`, para bater com o enum real do Prisma) e `critico` (valor do
// backend que o frontend não modelava).
const RISCO_COLOR: Record<NivelRisco, { bg: string; text: string; bar: string; label: string }> = {
  baixo:        { bg: 'bg-green-50  border-green-200',  text: 'text-green-700',  bar: 'bg-green-500',  label: 'BAIXO' },
  intermediario:{ bg: 'bg-yellow-50 border-yellow-200', text: 'text-yellow-700', bar: 'bg-yellow-400', label: 'INTERMEDIÁRIO' },
  alto:         { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', bar: 'bg-orange-500', label: 'ALTO' },
  muito_alto:   { bg: 'bg-red-50    border-red-200',    text: 'text-red-700',    bar: 'bg-red-500',    label: 'MUITO ALTO' },
  critico:      { bg: 'bg-red-100   border-red-300',    text: 'text-red-800',    bar: 'bg-red-700',    label: 'CRÍTICO' },
};

const RISCO_INCOMPLETO = { bg: 'bg-slate-50 border-slate-300', text: 'text-slate-700', bar: 'bg-slate-400', label: 'DADOS INSUFICIENTES' };

const CONFLITO_COLOR: Record<GrauConflito, { bg: string; text: string; dot: string; label: string }> = {
  concordancia:         { bg: 'bg-green-50  border-green-200',  text: 'text-green-700',  dot: 'bg-green-500',  label: 'Concordância' },
  divergencia_leve:     { bg: 'bg-blue-50   border-blue-200',   text: 'text-blue-700',   dot: 'bg-blue-500',   label: 'Divergência leve' },
  divergencia_moderada: { bg: 'bg-yellow-50 border-yellow-200', text: 'text-yellow-700', dot: 'bg-yellow-400', label: 'Divergência moderada' },
  conflito_direto:      { bg: 'bg-red-50    border-red-200',    text: 'text-red-700',    dot: 'bg-red-500',    label: 'Conflito direto' },
};

const TRUST_COLOR: Record<TrustClassification, { bg: string; text: string; bar: string }> = {
  muito_alta:   { bg: 'bg-emerald-100', text: 'text-emerald-700', bar: 'bg-emerald-500' },
  alta:         { bg: 'bg-green-100',   text: 'text-green-700',   bar: 'bg-green-500'   },
  moderada:     { bg: 'bg-blue-100',    text: 'text-blue-700',    bar: 'bg-blue-500'    },
  baixa:        { bg: 'bg-yellow-100',  text: 'text-yellow-700',  bar: 'bg-yellow-400'  },
  insuficiente: { bg: 'bg-red-100',     text: 'text-red-700',     bar: 'bg-red-500'     },
};

function hashCRM(crm: string): string {
  let h = 5381;
  for (let i = 0; i < crm.length; i++) { h = ((h << 5) + h) + crm.charCodeAt(i); h |= 0; }
  return `CRM${Math.abs(h).toString(36).toUpperCase().slice(0, 8)}`;
}

// ══════════════════════════════════════════════════════════════
// SUB-COMPONENT — Intelligence Panel
// ══════════════════════════════════════════════════════════════

function IntelligencePanel({ onComplete }: { onComplete: () => void }) {
  const { state, dispatch } = useApp();
  const consultation = state.activeConsultation;
  const anamnese = consultation?.anamnese;
  const hipotesesRaw = consultation?.apoio_diagnostico?.hipoteses;
  const hipoteses = useMemo(() => hipotesesRaw ?? [], [hipotesesRaw]);
  const suggestionsRaw = consultation?.plano_terapeutico?.farmacologico;
  const suggestions = useMemo(() => suggestionsRaw ?? [], [suggestionsRaw]);
  // RM-108: risco só considera o que o médico escolheu; a lista de opções tem moléculas que nunca seriam usadas juntas.
  const selecionados = consultation?.plano_terapeutico?.selecionados;
  const escolhidos = useMemo(() => suggestions.filter(s => selecionados?.some(e => e.id === s.id)), [suggestions, selecionados]);
  const diagnosticoSelecionado = consultation?.diagnostico_selecionado ?? '';

  const [expanded, setExpanded] = useState<string | null>(null);

  // Find selected hypothesis id
  const selectedHipotese = useMemo(() =>
    hipoteses.find(h => `${h.nome} (${h.cid10 ?? ''})` === diagnosticoSelecionado) ?? (diagnosticoSelecionado ? undefined : hipoteses[0]),
    [hipoteses, diagnosticoSelecionado]
  );
  const diagnosticoId = selectedHipotese?.id ?? '';

  // Compute engines (once, on mount)
  //
  // RM-46-01/02: `avaliarRiscoSeguro`/`avaliarConflitosSeguro`
  // (`@/lib/clinical-panel-safety`) substituem os antigos `try { ... }
  // catch { return null/[] }` inline — uma exceção do motor (bug interno,
  // dado com formato inesperado) NÃO é mais indistinguível de "anamnese
  // incompleta"/"sem conflitos entre diretrizes". Antes, um erro real
  // fazia a UI mostrar um card VERDE afirmando "as principais sociedades
  // científicas apresentam concordância" — fallback clínico silencioso,
  // uma falha de cálculo disfarçada de afirmação de segurança positiva.
  const riscoResultado = useMemo(() => avaliarRiscoSeguro(anamnese, escolhidos), [anamnese, escolhidos]);
  const risco: AvaliacaoRiscoClinico | null = riscoResultado.status === 'ok' ? riscoResultado.dados : null;

  const conflitosResultado = useMemo(() => avaliarConflitosSeguro(diagnosticoId), [diagnosticoId]);
  const conflitos: ConflitoGuideline[] = conflitosResultado.status === 'ok' ? conflitosResultado.dados : [];

  const trustScores: MedicalTrustScore[] = useMemo(() => {
    if (!suggestions.length) return [];
    try { return calcularScoresPlano(suggestions, anamnese ?? undefined); }
    catch { return []; }
  }, [suggestions, anamnese]);

  const globalTrust = useMemo(() =>
    trustScores.length ? scoreGlobalPlano(trustScores) : null,
    [trustScores]
  );

  const evidenciaDiag: DiagnosticoEvidencia | undefined = useMemo(() =>
    diagnosticoId ? EVIDENCE_DB.find(d => d.id === diagnosticoId || d.nome.toLowerCase().includes(diagnosticoId)) : undefined,
    [diagnosticoId]
  );

  const riscoGlobal: NivelRisco | undefined = risco?.risco_global;
  // RM-108: "baixo" só é afirmado quando os dados necessários foram informados.
  const faltam = useMemo(() => (risco ? dadosQueFaltam(risco) : []), [risco]);
  const riscoColors = !riscoGlobal ? null : riscoGlobal === 'baixo' && faltam.length ? RISCO_INCOMPLETO : RISCO_COLOR[riscoGlobal];

  // ACHADO-01 (RM-64): `risco_global` é uma média ponderada das 6 dimensões
  // — uma dimensão isoladamente elevada (ex.: cardiovascular) pode ficar
  // diluída no rótulo agregado. `dimensoesAcimaDoRiscoGlobal` (motor real,
  // não recalculado aqui) identifica isso; a UI nunca exibe `risco_global`
  // sozinho quando a lista não está vazia. O cálculo de `risco_global` em
  // si permanece inalterado — só a apresentação ganhou essa proteção.
  const dimensoesElevadas = useMemo(
    () => (risco ? dimensoesAcimaDoRiscoGlobal(risco) : []),
    [risco],
  );

  return (
    <div className="space-y-4">

      {/* Banner — CDS sovereignty */}
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-violet-50 border border-violet-200">
        <Brain className="w-4 h-4 text-violet-600 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="text-xs font-semibold text-violet-800">Apoio à decisão clínica</span>
          <span className="text-xs text-violet-600 ml-2">· A decisão final é do médico</span>
        </div>
        {riscoGlobal && (
          <Badge className={cn('text-[10px] font-bold border', riscoColors?.bg, riscoColors?.text)}>
            Risco Global: {riscoColors?.label}
          </Badge>
        )}
        {/* ACHADO-01: nunca deixar o rótulo agregado sozinho quando alguma
            dimensão individual está em nível mais alto — visível já no
            banner mais proeminente da página, antes de abrir qualquer aba. */}
        {dimensoesElevadas.length > 0 && (
          <Badge className="text-[10px] font-bold border bg-red-100 text-red-800 border-red-300">
            ⚠ {dimensoesElevadas.map(d => `${d.label}: ${RISCO_COLOR[d.nivel].label}`).join(' · ')}
          </Badge>
        )}
      </div>

      {/* Diagnosis context */}
      {diagnosticoSelecionado && (
        <div className="flex items-center gap-2 p-2.5 bg-blue-50 border border-blue-200 rounded-lg">
          <Stethoscope className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <div className="text-xs">
            <span className="text-blue-700 font-semibold">Diagnóstico ativo: </span>
            <span className="text-blue-800">{diagnosticoSelecionado}</span>
          </div>
        </div>
      )}

      <Tabs defaultValue="risco" className="w-full">
        <TabsList className="flex w-full max-w-full justify-start overflow-x-auto md:grid md:grid-cols-4 h-9 text-xs">
          <TabsTrigger value="risco"     className="gap-1.5"><Activity  className="w-3 h-3" />Risco Clínico</TabsTrigger>
          <TabsTrigger value="conflitos" className="gap-1.5"><GitBranch className="w-3 h-3" />Conflitos</TabsTrigger>
          <TabsTrigger value="trust"     className="gap-1.5"><Award     className="w-3 h-3" />Pontuação</TabsTrigger>
          <TabsTrigger value="evidencia" className="gap-1.5"><Microscope className="w-3 h-3" />Evidência</TabsTrigger>
        </TabsList>

        {/* ═══ TAB 1 — CLINICAL RISK ═══════════════════════════ */}
        <TabsContent value="risco" className="mt-4 space-y-3">
          {riscoResultado.status === 'erro' ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">Erro ao calcular o risco clínico — não confie neste painel; revise manualmente os dados do paciente.</AlertDescription>
            </Alert>
          ) : !risco ? (
            <Alert><AlertDescription className="text-sm">Anamnese incompleta — dados insuficientes para avaliação de risco.</AlertDescription></Alert>
          ) : (
            <>
              {/* Global score */}
              <Card className={cn('border', riscoColors?.bg)}>
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Activity className={cn('w-4 h-4', riscoColors?.text)} />
                      <span className={cn('text-sm font-bold', riscoColors?.text)}>Pontuação global de risco</span>
                    </div>
                    <Badge className={cn('border font-bold', riscoColors?.bg, riscoColors?.text)}>
                      {riscoColors?.label}{riscoColors !== RISCO_INCOMPLETO && ` — ${risco.score_global}/100`}
                    </Badge>
                  </div>
                  {riscoColors !== RISCO_INCOMPLETO && <Progress value={risco.score_global} className="h-2 mb-2" />}
                  {faltam.length > 0 && (
                    <p className="text-xs text-slate-700" data-testid="risco-dados-ausentes">Avaliação parcial. Falta informar: {faltam.join(', ')}.</p>
                  )}
                  {/* ACHADO-01: mesma proteção do banner, mas visível a quem só abre a
                      aba Risco Clínico sem reparar no banner superior — o rótulo
                      agregado nunca aparece sozinho quando uma dimensão individual
                      está em nível mais alto que ele. */}
                  {dimensoesElevadas.length > 0 && (
                    <Alert className="border-red-300 bg-red-100 mt-2">
                      <AlertTriangle className="h-3 w-3 text-red-600" />
                      <AlertDescription className="text-xs text-red-700 font-semibold">
                        Atenção: a pontuação global não reflete a dimensão mais grave — {dimensoesElevadas.map(d => `${d.label}: ${RISCO_COLOR[d.nivel].label}`).join(' · ')}
                      </AlertDescription>
                    </Alert>
                  )}
                  {risco.alerta_vermelho && (
                    <Alert className="border-red-300 bg-red-100 mt-2">
                      <AlertTriangle className="h-3 w-3 text-red-600" />
                      <AlertDescription className="text-xs text-red-700 font-semibold">
                        ALERTA VERMELHO: {risco.justificativa_global}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* 6 dimensions */}
              <div className="grid grid-cols-2 gap-3">
                {([
                  ['risco_cardiovascular',  'Cardiovascular',   Heart,        risco.risco_cardiovascular],
                  ['risco_renal',           'Renal',            FlaskConical, risco.risco_renal],
                  ['risco_hemorragico',     'Hemorrágico',      Activity,     risco.risco_hemorragico],
                  ['risco_farmacologico',   'Farmacológico',    Pill,         risco.risco_farmacologico],
                  ['risco_interacao',       'Interação',        AlertTriangle,risco.risco_interacao],
                  ['risco_terapeutico',     'Terapêutico',      Target,       risco.risco_terapeutico],
                ] as const).map(([key, label, Icon, dim]) => {
                  const incompleto = dim.nivel === 'baixo' && (dim.dados_ausentes?.length ?? 0) > 0;
                  const colors = incompleto ? RISCO_INCOMPLETO : RISCO_COLOR[dim.nivel];
                  const isOpen = expanded === key;
                  return (
                    <Card key={key} className={cn('border cursor-pointer', colors.bg)} onClick={() => setExpanded(isOpen ? null : key)}>
                      <CardContent className="pt-3 pb-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <Icon className={cn('w-3 h-3', colors.text)} />
                            <span className={cn('text-xs font-semibold', colors.text)}>{label}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge className={cn('text-[9px] py-0 px-1.5 border', colors.bg, colors.text)}>{colors.label}</Badge>
                            {isOpen ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
                          </div>
                        </div>
                        {!incompleto && <Progress value={dim.score} className="h-1.5" />}
                        {!incompleto && <p className="text-[10px] text-slate-500 mt-1">{dim.score}/100</p>}
                        {(dim.dados_ausentes?.length ?? 0) > 0 && <p className="text-[10px] text-slate-600 mt-1">Falta: {dim.dados_ausentes!.join(', ')}</p>}
                        {isOpen && (
                          <div className="mt-2 space-y-1.5 border-t pt-2">
                            {dim.fatores.length > 0 && (
                              <div>
                                <p className="text-[10px] font-semibold text-red-700 mb-0.5">Fatores de risco:</p>
                                {dim.fatores.map((f, i) => <p key={i} className="text-[10px] text-red-600">• {f}</p>)}
                              </div>
                            )}
                            {dim.protecoes.length > 0 && (
                              <div>
                                <p className="text-[10px] font-semibold text-green-700 mb-0.5">Fatores protetores:</p>
                                {dim.protecoes.map((p, i) => <p key={i} className="text-[10px] text-green-600">• {p}</p>)}
                              </div>
                            )}
                            {dim.acoes.length > 0 && (
                              <div>
                                <p className="text-[10px] font-semibold text-blue-700 mb-0.5">Recomendações:</p>
                                {dim.acoes.map((a, i) => <p key={i} className="text-[10px] text-blue-600">• {a}</p>)}
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <p className="text-xs text-slate-600">
                O risco cardiovascular em 10 anos não é calculado aqui. Use a calculadora da diretriz vigente, com colesterol, pressão e tabagismo informados.
              </p>
            </>
          )}
        </TabsContent>

        {/* ═══ TAB 2 — GUIDELINE CONFLICTS ═════════════════════ */}
        <TabsContent value="conflitos" className="mt-4 space-y-3">
          {conflitosResultado.status === 'erro' ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-sm">Não foi possível verificar conflitos entre diretrizes para este diagnóstico — a checagem falhou, revise manualmente antes de prescrever.</AlertDescription>
            </Alert>
          ) : conflitos.length === 0 ? (
            <Card className="border-slate-200 bg-slate-50" data-testid="conflitos-nao-avaliados">
              <CardContent className="pt-4 pb-3 flex items-center gap-3">
                <Info className="w-5 h-5 text-slate-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Não avaliado</p>
                  <p className="text-xs text-slate-600">Não há comparação entre diretrizes cadastrada para este diagnóstico. Isso não significa que as sociedades concordem.</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            conflitos.map(c => {
              const colors = CONFLITO_COLOR[c.grau_conflito];
              const isOpen = expanded === c.id;
              return (
                <Card key={c.id} className={cn('border cursor-pointer', colors.bg)} onClick={() => setExpanded(isOpen ? null : c.id)}>
                  <CardContent className="pt-3 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div className={cn('w-2 h-2 rounded-full flex-shrink-0', colors.dot)} />
                          <span className={cn('text-xs font-bold', colors.text)}>{colors.label}</span>
                          <Badge variant="outline" className="text-[9px]">{c.topico}</Badge>
                        </div>
                        <p className="text-xs text-slate-700">{c.resumo}</p>
                      </div>
                      {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" /> : <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />}
                    </div>

                    {isOpen && (
                      <div className="mt-3 space-y-3 border-t pt-3">
                        {/* Guideline positions table */}
                        <div className="space-y-1.5">
                          {c.diretrizes.map((d, i) => (
                            <div key={i} className={cn(
                              'flex items-start gap-2 p-2 rounded border text-xs',
                              d.sigla === c.guideline_preferida ? 'bg-white border-blue-300' : 'bg-white/60 border-slate-200'
                            )}>
                              <div className="flex items-center gap-1.5 w-24 flex-shrink-0">
                                <Badge variant="outline" className="text-[9px] font-bold">{d.sigla}</Badge>
                                {d.sigla === c.guideline_preferida && <Badge className="text-[8px] bg-blue-600 text-white py-0">BR</Badge>}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-slate-700">{d.posicao}</p>
                                <p className="text-[10px] text-slate-500 mt-0.5">Nível {d.nivel} · Grau {d.grau} · {d.ano}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                        {/* Recommendation */}
                        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded">
                          <p className="text-[10px] font-bold text-blue-800 mb-1">Recomendação do sistema (contexto brasileiro):</p>
                          <p className="text-xs text-blue-700">{c.recomendacao_pratica}</p>
                          <p className="text-[10px] text-blue-600 mt-1.5">{c.justificativa_preferencia}</p>
                        </div>
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded">
                          <p className="text-[10px] font-semibold text-amber-800">Impacto clínico: <span className="font-normal">{c.impacto_clinico}</span></p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* ═══ TAB 3 — MEDICAL TRUST SCORE ════════════════════ */}
        <TabsContent value="trust" className="mt-4 space-y-3">
          {trustScores.length === 0 ? (
            <Alert><AlertDescription className="text-sm">Nenhuma sugestão terapêutica disponível para cálculo.</AlertDescription></Alert>
          ) : (
            <>
              <p className="text-xs text-slate-600">Pontuação interna, calculada pelo preenchimento da ficha do medicamento e pelos dados do paciente. Não é probabilidade de benefício nem validação clínica.</p>
              {/* Global score */}
              {globalTrust && (() => {
                const tc = TRUST_COLOR[globalTrust.classificacao];
                return (
                  <Card className={cn('border', tc.bg.replace('100', '50'), 'border-slate-200')}>
                    <CardContent className="pt-4 pb-3">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-slate-700" />
                          <span className="text-sm font-bold text-slate-800">Pontuação interna do plano</span>
                        </div>
                        <div className="text-right">
                          <span className={cn('text-2xl font-extrabold', tc.text)}>{globalTrust.media.toFixed(0)}</span>
                          <span className="text-xs text-slate-500">/100</span>
                        </div>
                      </div>
                      <Progress value={globalTrust.media} className="h-2 mb-2" />
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Mín: {globalTrust.minimo.toFixed(0)}</span>
                        <Badge className={cn('text-[10px] border', tc.bg, tc.text)}>
                          {globalTrust.classificacao.replace('_', ' ').toUpperCase()}
                        </Badge>
                        <span>Máx: {globalTrust.maximo.toFixed(0)}</span>
                      </div>
                      {globalTrust.alerta && (
                        <Alert className="mt-2 border-amber-300 bg-amber-50">
                          <AlertTriangle className="h-3 w-3 text-amber-600" />
                          <AlertDescription className="text-xs text-amber-700">
                            Uma ou mais recomendações apresentam pontuação baixa. Revisar antes de prescrever.
                          </AlertDescription>
                        </Alert>
                      )}
                    </CardContent>
                  </Card>
                );
              })()}

              {/* Per-drug scores */}
              {trustScores.map(ts => {
                const tc = TRUST_COLOR[ts.classificacao];
                const isOpen = expanded === `trust-${ts.medicamento_id}`;
                return (
                  <Card key={ts.medicamento_id} className="border cursor-pointer" onClick={() => setExpanded(isOpen ? null : `trust-${ts.medicamento_id}`)}>
                    <CardContent className="pt-3 pb-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-bold text-slate-800">{ts.molecula}</span>
                            <Badge className={cn('text-[9px] border', tc.bg, tc.text)}>{ts.score_global.toFixed(0)}%</Badge>
                          </div>
                          <p className="text-[10px] text-slate-500">{ts.classe_terapeutica}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Progress value={ts.score_global} className="w-20 h-1.5" />
                          {isOpen ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-3 border-t pt-3 space-y-2">
                          {[ts.score_farmacologico, ts.score_clinico, ts.score_evidencia, ts.score_seguranca, ts.score_guideline, ts.score_confianca].map(dim => (
                            <div key={dim.nome}>
                              <div className="flex items-center justify-between mb-0.5">
                                <span className="text-[10px] text-slate-600">{dim.nome}</span>
                                <span className="text-[10px] font-semibold">{dim.score}/100 <span className="text-slate-400">({(dim.peso * 100).toFixed(0)}%)</span></span>
                              </div>
                              <Progress value={dim.score} className="h-1" />
                              <p className="text-[10px] text-slate-500 mt-0.5">{dim.justificativa}</p>
                            </div>
                          ))}
                          {ts.limitacoes.length > 0 && (
                            <div className="mt-1 p-2 bg-amber-50 border border-amber-200 rounded">
                              {ts.limitacoes.map((a, i) => <p key={i} className="text-[10px] text-amber-700">⚠ {a}</p>)}
                            </div>
                          )}
                          {ts.recomendacao_uso && (
                            <div className="p-2 bg-blue-50 border border-blue-200 rounded">
                              <p className="text-[10px] text-blue-700">→ {ts.recomendacao_uso}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </>
          )}
        </TabsContent>

        {/* ═══ TAB 4 — EVIDENCE ════════════════════════════════ */}
        <TabsContent value="evidencia" className="mt-4 space-y-3">
          {!evidenciaDiag ? (
            <Card className="border-slate-200 bg-slate-50">
              <CardContent className="pt-4 pb-3 flex items-center gap-3">
                <Info className="w-5 h-5 text-slate-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-700">Base de evidências em construção</p>
                  <p className="text-xs text-slate-500">Evidências para <strong>{diagnosticoId.toUpperCase()}</strong> ainda não estão na base. Consulte a página de evidências.</p>
                  <Link href="/evidence" className="text-xs text-blue-600 underline mt-0.5 inline-block">→ Abrir evidências</Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card className="border-slate-200 bg-slate-50">
                <CardContent className="pt-3 pb-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{evidenciaDiag.nome}</p>
                      <p className="text-[10px] text-slate-500">{evidenciaDiag.cid10} · {evidenciaDiag.area}</p>
                    </div>
                    <Badge variant="outline" className="text-[10px]">{evidenciaDiag.diretrizes.length} diretrizes</Badge>
                  </div>
                  <p className="text-xs text-slate-600">{evidenciaDiag.resumo_clinico}</p>
                  {evidenciaDiag.prevalencia_br && (
                    <p className="text-[10px] text-slate-500 mt-1.5">Prevalência BR: {evidenciaDiag.prevalencia_br}</p>
                  )}
                </CardContent>
              </Card>

              {evidenciaDiag.diretrizes.map(dir => (
                <Card key={dir.id} className="border">
                  <CardContent className="pt-3 pb-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge className="text-[9px] bg-slate-700 text-white">{dir.sigla}</Badge>
                        <span className="text-xs font-semibold text-slate-700">{dir.sociedade} {dir.ano}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {dir.terapias.slice(0, 3).map(ter => (
                        <div key={ter.id} className={cn(
                          'p-2.5 rounded border',
                          expanded === `ev-${ter.id}` ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-200'
                        )}>
                          <div className="flex items-center justify-between cursor-pointer" onClick={() => setExpanded(expanded === `ev-${ter.id}` ? null : `ev-${ter.id}`)}>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800">{ter.nome}</span>
                              <Badge variant="outline" className="text-[9px]">{ter.classe}</Badge>
                              <Badge className={cn('text-[9px]', ter.nivel_geral === 'A' ? 'bg-emerald-100 text-emerald-800' : ter.nivel_geral === 'B' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800')}>
                                Nível {ter.nivel_geral} · Grau {ter.grau_geral}
                              </Badge>
                            </div>
                            {expanded === `ev-${ter.id}` ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">{ter.indicacao_principal}</p>

                          {expanded === `ev-${ter.id}` && (
                            <div className="mt-2.5 space-y-2 border-t pt-2.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <div className="bg-white rounded p-1.5 border text-center">
                                  <p className="text-sm font-bold text-slate-800">{ter.total_pacientes.toLocaleString('pt-BR')}</p>
                                  <p className="text-[9px] text-slate-500">Pacientes totais</p>
                                </div>
                                <div className="bg-white rounded p-1.5 border text-center">
                                  <p className="text-sm font-bold text-slate-800">{ter.estudos.length}</p>
                                  <p className="text-[9px] text-slate-500">Estudos principais</p>
                                </div>
                              </div>
                              {ter.estudos.map(est => (
                                <div key={est.id} className="p-2 bg-white border border-slate-200 rounded text-xs space-y-0.5">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-800">{est.nome}</span>
                                    <span className="text-[9px] text-slate-500">{est.ano} · {est.revista}</span>
                                  </div>
                                  {est.n_pacientes && <p className="text-[10px] text-slate-600">N = {est.n_pacientes.toLocaleString('pt-BR')} · {est.duracao_seguimento}</p>}
                                  {est.nnt && <p className="text-[10px] text-emerald-700 font-semibold">NNT = {est.nnt}</p>}
                                  {est.reducao_risco_relativo && <p className="text-[10px] text-blue-700">Redução RR: {est.reducao_risco_relativo}</p>}
                                  {est.doi && <p className="text-[9px] text-slate-400 font-mono">DOI: {est.doi}</p>}
                                  {est.pmid && <p className="text-[9px] text-slate-400 font-mono">PMID: {est.pmid}</p>}
                                </div>
                              ))}
                              <p className="text-[10px] text-green-700 bg-green-50 border border-green-200 rounded p-1.5">{ter.beneficio_resumo}</p>
                              {ter.risco_resumo && <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-1.5">{ter.risco_resumo}</p>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Continue button */}
      <Button
        className="w-full bg-blue-600 hover:bg-blue-700 gap-2"
        onClick={() => {
          // RM-53 (RM41-023): captura o risco calculado nesta etapa —
          // despachado aqui (evento de clique), nunca num efeito, e só se
          // o motor realmente calculou um resultado (nunca fabricado).
          if (risco && riscoColors !== RISCO_INCOMPLETO) dispatch({ type: 'SET_RISCO_CALCULADO', payload: risco });
          onComplete();
        }}
      >
        <Pill className="w-4 h-4" />
        Continuar para Terapêutica
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// SUB-COMPONENT — Physician Validation Panel (Module 6)
// ══════════════════════════════════════════════════════════════

function ValidacaoPanel({ onComplete }: { onComplete: (avaliadas: number) => void }) {
  const { state } = useApp();
  const consultation = state.activeConsultation;
  // RM-108: avalia-se o que foi prescrito. Antes a tela pedia (e registrava) as opções não escolhidas também.
  const suggestionsRaw = consultation?.plano_terapeutico?.farmacologico;
  const escolhidas = consultation?.plano_terapeutico?.selecionados;
  const itensEmitidos = consultation?.prescricao?.itens;
  const suggestions = useMemo(() => (suggestionsRaw ?? []).filter(s => escolhidas?.some(e => e.id === s.id)
    // o que foi retirado da receita não entra na avaliação
    && (!itensEmitidos || itensEmitidos.some(i => chave(i.medicamento) === chave(s.molecula)))), [suggestionsRaw, escolhidas, itensEmitidos]);
  const hipotesesRaw = consultation?.apoio_diagnostico?.hipoteses;
  const hipoteses = useMemo(() => hipotesesRaw ?? [], [hipotesesRaw]);
  const diagnosticoSelecionado = consultation?.diagnostico_selecionado ?? '';
  const anamnese = consultation?.anamnese;
  const crm = [state.settings.medico?.crm, state.settings.medico?.uf].filter(Boolean).join('/');
  const especialidade = (state.settings.medico as { especialidade?: string })?.especialidade ?? 'clinica_medica';

  const [verdicts, setVerdicts] = useState<Record<string, VeredictoConcordancia>>({});
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [justificativas, setJustificativas] = useState<Record<string, string>>({});
  const [registradas, setRegistradas] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const selectedHipotese = useMemo(() =>
    hipoteses.find(h => `${h.nome} (${h.cid10 ?? ''})` === diagnosticoSelecionado) ?? (diagnosticoSelecionado ? undefined : hipoteses[0]),
    [hipoteses, diagnosticoSelecionado]
  );
  const diagnosticoId = selectedHipotese?.id ?? '';

  // Auto-register recommendations on mount
  useEffect(() => {
    if (!suggestions.length || registradas.length > 0) return;
    let cancelado = false;
    const ids: string[] = [];
    let scores: MedicalTrustScore[] = [];
    try { scores = calcularScoresPlano(suggestions, anamnese ?? undefined); } catch { /* sem pontuação não há registro */ }
    for (const sug of suggestions) {
      // RM-108: a pontuação vem do motor. Antes eram 85 e 82 fixos para qualquer medicamento.
      const score = scores.find(s => s.medicamento_id === sug.id);
      if (!score) continue;
      try {
        const rec = registrarRecomendacao({
          diagnostico_id:       diagnosticoId,
          diagnostico_nome:     selectedHipotese?.nome ?? diagnosticoSelecionado,
          molecula:             sug.molecula,
          classe_terapeutica:   sug.classe_terapeutica,
          indicacao:            sug.indicacao,
          guideline_sigla:      sug.evidencia?.diretriz ?? 'N/A',
          guideline_versao:     String(sug.evidencia?.ano ?? '2024'),
          guideline_sociedade:  sug.evidencia?.sociedade ?? 'N/A',
          guideline_ano:        sug.evidencia?.ano ?? 2024,
          evidencias:           [],
          engine:               'clinical-therapeutics',
          score_confianca:      score.score_confianca.score,
          score_seguranca:      score.score_seguranca.score,
          score_evidencia:      score.score_evidencia.score,
          contexto_diagnostico: diagnosticoSelecionado,
        });
        ids.push(rec.id);
      } catch { /* continue */ }
    }
    // RM-52 (react-hooks/set-state-in-effect): o registro em si (write
    // externo via registrarRecomendacao) é o efeito legítimo; o setState que
    // apenas espelha o resultado na UI é adiado para um microtask para não
    // disparar um re-render síncrono dentro do próprio efeito.
    queueMicrotask(() => { if (!cancelado) setRegistradas(ids); });
    return () => { cancelado = true; };
  }, [suggestions, anamnese, diagnosticoId, diagnosticoSelecionado, selectedHipotese, registradas.length]);

  const avaliadas = suggestions.filter(s => verdicts[s.id]);
  const concordancias = avaliadas.filter(s => verdicts[s.id] === 'concordo').length;

  const handleSave = () => {
    if (!crm) { toast.error('Informe seu CRM em Configurações para registrar a avaliação.'); return; }
    const crmHash = hashCRM(crm);
    let falhas = 0;
    // RM-108: recomendação sem resposta não gera registro. Silêncio não é concordância.
    for (const sug of avaliadas) {
      const veredicto = verdicts[sug.id];
      try {
        registrarReview({
          medico_crm_hash:      crmHash,
          especialidade:        especialidade as 'clinica_medica',
          diagnostico_id:       diagnosticoId,
          diagnostico_nome:     selectedHipotese?.nome ?? diagnosticoSelecionado,
          molecula:             sug.molecula,
          classe_terapeutica:   sug.classe_terapeutica,
          guideline_sigla:      sug.evidencia?.diretriz ?? 'N/A',
          veredicto,
          comentario:           comentarios[sug.id],
          justificativa_clinica:justificativas[sug.id],
          perfil_paciente:      anamnese ? `${anamnese.comorbidades?.join(', ') || 'N/I'}` : undefined,
        });
      } catch { falhas++; }
    }
    if (falhas > 0) { toast.error(`${falhas} avaliação(ões) não foram gravadas. Tente de novo.`); return; }
    setSaved(true);
    toast.success(`${avaliadas.length} de ${suggestions.length} recomendações avaliadas.`);
    setTimeout(() => onComplete(avaliadas.length), 800);
  };

  return (
    <div className="space-y-4">

      {/* Banner */}
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200">
        <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
        <div className="flex-1">
          <span className="text-xs font-semibold text-blue-800">Validação médica</span>
          <span className="text-xs text-blue-600 ml-2">· A decisão clínica permanece soberana</span>
        </div>
        {registradas.length > 0 && (
          <Badge className="bg-green-100 text-green-700 border border-green-200 text-[10px]">
            {registradas.length} recomendações registradas
          </Badge>
        )}
      </div>

      {/* Recommendation Registry summary */}
      {registradas.length > 0 && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-3 pb-3">
            <div className="flex items-center gap-2 mb-2">
              <Lock className="w-3.5 h-3.5 text-green-700" />
              <span className="text-xs font-bold text-green-800">Registros criados</span>
            </div>
            <div className="space-y-1">
              {registradas.map((id, i) => (
                <div key={id} className="flex items-center gap-2 text-[10px]">
                  <CheckCircle2 className="w-3 h-3 text-green-600 flex-shrink-0" />
                  <span className="text-green-700 font-mono">{id}</span>
                  {suggestions[i] && <span className="text-green-600">· {suggestions[i].molecula}</span>}
                </div>
              ))}
            </div>
            <p className="text-[10px] text-green-600 mt-1.5">Registro local destas recomendações, com código de integridade.</p>
          </CardContent>
        </Card>
      )}

      {/* Physician validation form */}
      <Card className="border">
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="text-sm flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-600" />
            Avaliação das Recomendações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {suggestions.length === 0 && <p className="text-sm text-slate-600">Nenhuma recomendação do sistema foi usada nesta prescrição. Não há o que avaliar.</p>}
          {suggestions.map(sug => {
            const veredicto = verdicts[sug.id];
            return (
              <div key={sug.id} className="border rounded-lg p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{sug.molecula}</p>
                    <p className="text-[10px] text-slate-500">{sug.classe_terapeutica} · {sug.posologia_completa}</p>
                  </div>
                  <Badge variant="outline" className="text-[10px]">{sug.evidencia?.diretriz}</Badge>
                </div>

                {/* Veredicto buttons */}
                <div>
                  <Label className="text-[10px] text-slate-600 mb-1.5 block">Avaliação médica:</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['concordo', 'concordo_parcialmente', 'discordo', 'nao_aplicavel'] as VeredictoConcordancia[]).map(v => {
                      const meta = VEREDICTO_META[v];
                      const isSelected = veredicto === v;
                      return (
                        <button
                          key={v}
                          onClick={() => setVerdicts(prev => ({ ...prev, [sug.id]: v }))}
                          className={cn(
                            'flex items-center gap-2 px-2.5 py-1.5 rounded border text-xs font-medium transition-all',
                            isSelected
                              ? cn(meta.cls, 'border-current')
                              : 'border-slate-200 text-slate-500 hover:border-slate-300 bg-white'
                          )}
                        >
                          <span className="w-3 h-3 rounded-full flex-shrink-0 border-2 flex items-center justify-center"
                            style={{ borderColor: isSelected ? 'currentColor' : '#d1d5db' }}>
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                          </span>
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Comment fields (shown when partial agree or disagree) */}
                {(veredicto === 'concordo_parcialmente' || veredicto === 'discordo') && (
                  <div className="space-y-2">
                    <div>
                      <Label className="text-[10px] text-slate-600">Justificativa clínica</Label>
                      <Textarea
                        className="mt-1 text-xs h-16 resize-none"
                        placeholder="Descreva a razão clínica para sua posição..."
                        value={justificativas[sug.id] ?? ''}
                        onChange={e => setJustificativas(prev => ({ ...prev, [sug.id]: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-600">Conduta alternativa (opcional)</Label>
                      <Textarea
                        className="mt-1 text-xs h-12 resize-none"
                        placeholder="Ex: Prefiro clortalidona pela maior evidência no ALLHAT..."
                        value={comentarios[sug.id] ?? ''}
                        onChange={e => setComentarios(prev => ({ ...prev, [sug.id]: e.target.value }))}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Metrics preview */}
      <Card className="border-slate-200 bg-slate-50">
        <CardContent className="pt-3 pb-3">
          <p className="text-[10px] font-bold text-slate-700 mb-2 flex items-center gap-1.5">
            <BarChart3 className="w-3 h-3" /> Resumo da avaliação
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-center">
            <div className="bg-white rounded p-2 border">
              <p className="text-lg font-bold text-blue-700">
                {avaliadas.length > 0 ? `${Math.round((concordancias / avaliadas.length) * 100)}%` : '—'}
              </p>
              <p className="text-[9px] text-slate-500">Concordância nas avaliadas</p>
            </div>
            <div className="bg-white rounded p-2 border">
              <p className="text-lg font-bold text-slate-700">{Object.keys(verdicts).length}/{suggestions.length}</p>
              <p className="text-[9px] text-slate-500">Avaliadas</p>
            </div>
            <div className="bg-white rounded p-2 border">
              <p className="text-lg font-bold text-red-600">
                {Object.values(verdicts).filter(v => v === 'discordo').length}
              </p>
              <p className="text-[9px] text-slate-500">Discordâncias</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => { setSaved(false); onComplete(0); }}
        >
          {suggestions.length === 0 ? 'Concluir' : 'Pular avaliação'}
        </Button>
        <Button
          className={cn('flex-1 gap-2', saved ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700')}
          onClick={handleSave}
          disabled={saved || avaliadas.length === 0}
        >
          {saved ? <><CheckCircle2 className="w-4 h-4" /> Salvo!</> : <><ShieldCheck className="w-4 h-4" /> Registrar avaliação</>}
        </Button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════

export default function NovaConsulta() {
  // `useSearchParams` exige um limite de Suspense na página estática.
  return <Suspense fallback={null}><Atendimento /></Suspense>;
}

function Atendimento() {
  const { state, dispatch, auth } = useApp();
  const retomar = useSearchParams()?.get('retomar') ?? null;
  const abertos = state.consultations.filter(consultaEmAndamento);
  const aRetomar = retomar ? abertos.find(c => c.id === retomar) : undefined;
  const prescricao = state.activeConsultation?.prescricao;
  const [avaliadas, setAvaliadas] = useState(0);
  const [step, setStep] = useState<Step>(aRetomar ? aRetomar.rascunho?.etapa ?? 'anamnese' : 'paciente');
  const [pacienteNome, setPacienteNome] = useState('');
  const [consultationId, setConsultationId] = useState<string | null>(aRetomar?.id ?? null);

  // A etapa fica guardada para a retomada. "Concluída" e "paciente" não são pontos de retorno.
  useEffect(() => {
    if (consultationId && step !== 'paciente' && step !== 'concluida') dispatch({ type: 'SAVE_DRAFT', payload: { id: consultationId, rascunho: { etapa: step } } });
  }, [step, consultationId, dispatch]);

  const retomarAtendimento = (c: (typeof abertos)[number]) => {
    dispatch({ type: 'SET_ACTIVE_CONSULTATION', payload: c });
    setConsultationId(c.id);
    setStep(c.rascunho?.etapa ?? 'anamnese');
  };

  // Cada etapa começa no topo; antes o médico caía no meio da tela seguinte.
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [step]);

  const stepIndex = STEPS.findIndex(s => s.id === step);
  const emEdicao = step !== 'paciente' && consultaEmAndamento(state.activeConsultation);
  const medico = state.settings.medico;
  const faltaNoPerfil = [...faltasDoMedico(medico), ...(!medico?.endereco?.trim() ? ['endereço'] : []), ...(!medico?.telefone?.trim() ? ['telefone'] : [])];
  const semEmissao = auth?.cadastro?.pode_emitir === false;

  const initConsultation = () => {
    if (!pacienteNome.trim()) return;
    // RM-46-04: `Date.now().toString()` (resolução de milissegundo) podia
    // colidir entre duas consultas criadas muito próximas no tempo (duplo
    // clique, duplo disparo de evento) — como todo o pipeline de
    // sync/merge (RM-42/44/45) usa `id` como identificador ESTÁVEL para
    // deduplicar/localizar consultas, uma colisão faria duas consultas
    // clínicas DISTINTAS serem tratadas como a mesma (edição de uma
    // sobrescrevendo a outra no array, bloqueio cruzado de sincronização).
    // Reutiliza `newIdempotencyKey()` (já testado para unicidade em
    // `sync-engine.test.ts`) em vez de duplicar a lógica de geração de UUID.
    const id = newIdempotencyKey();
    setConsultationId(id);
    dispatch({
      type: 'NEW_CONSULTATION',
      payload: {
        id,
        status: 'anamnese',
        paciente_nome: pacienteNome,
        data: new Date().toISOString(),
      },
    });
    setStep('anamnese');
  };

  return (
    <AppShell>
      <div className="p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1 text-slate-500">
              <ArrowLeft className="w-3 h-3" /> Início
            </Button>
          </Link>
          <ChevronRight className="w-3 h-3 text-slate-300" />
          <h1 className="text-xl font-bold text-slate-900">Nova Consulta</h1>
          {step !== 'paciente' && state.activeConsultation && (
            <>
              <ChevronRight className="w-3 h-3 text-slate-300" />
              <span className="text-slate-600">{state.activeConsultation.paciente_nome}</span>
            </>
          )}
        </div>

        {/* Progress steps */}
        <div className="flex items-center mb-8 relative overflow-x-auto pb-1">
          <div className="absolute left-0 right-0 top-5 h-0.5 bg-slate-200 z-0" />
          {STEPS.map((s, i) => {
            const done   = i < stepIndex;
            const active = s.id === step;
            const Icon   = s.icon;
            return (
              <div key={s.id} className="flex-1 flex flex-col items-center relative z-10 min-w-[88px] px-1">
                <button type="button" disabled={!done || !emEdicao || s.id === 'paciente'} onClick={() => setStep(s.id)} aria-label={`Voltar para ${s.label}`} className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all',
                  done   ? 'bg-green-500 border-green-500 text-white' :
                  active ? 'bg-blue-600  border-blue-600  text-white' :
                           'bg-white     border-slate-200 text-slate-400'
                )}>
                  {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-3.5 h-3.5" />}
                </button>
                <p className={cn('text-[10px] font-medium mt-1 text-center',
                  active ? 'text-blue-700' : done ? 'text-green-600' : 'text-slate-400')}>{s.label}</p>
                <p className="hidden sm:block text-center text-[9px] text-slate-400">{s.description}</p>
              </div>
            );
          })}
        </div>

        {emEdicao && step !== 'anamnese' && (
          <Button variant="ghost" size="sm" className="mb-3 gap-1" onClick={() => setStep(STEPS[stepIndex - 1].id)}>
            <ArrowLeft className="w-3 h-3" /> Voltar para {STEPS[stepIndex - 1].label}
          </Button>
        )}

        {step === 'paciente' && abertos.length > 0 && (
          <Card className="max-w-lg mx-auto mb-4" data-testid="atendimentos-abertos">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Continuar um atendimento aberto</CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {abertos.map(c => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 text-sm"><strong className="block truncate">{c.paciente_nome}</strong><span className="text-xs text-muted-foreground">{STEPS.find(s => s.id === (c.rascunho?.etapa ?? 'anamnese'))?.label} · <ClientDate date={c.data} /></span></span>
                    <Button size="sm" onClick={() => retomarAtendimento(c)}>Continuar</Button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        {step === 'paciente' && retomar && !aRetomar && (
          <p role="alert" className="max-w-lg mx-auto mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">Este atendimento não está mais aberto. O que foi digitado fica só na memória desta aba e se perde ao recarregar ou fechar a página.</p>
        )}

        {/* ── STEP: paciente ────────────────────────────────── */}
        {step === 'paciente' && (
          <Card className="max-w-lg mx-auto">
            <CardContent className="pt-8 pb-8 space-y-4">
              <div className="text-center mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <User className="w-6 h-6 text-blue-600" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900">Identificação do Paciente</h2>
                <p className="text-sm text-slate-500">Informe o nome do paciente para iniciar a consulta</p>
              </div>
              <div>
                <Label>Nome completo do paciente *</Label>
                <Input
                  className="mt-1"
                  placeholder="Ex: Maria Aparecida Santos"
                  value={pacienteNome}
                  onChange={e => setPacienteNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && initConsultation()}
                  autoFocus
                />
              </div>
              {(faltaNoPerfil.length > 0 || semEmissao) && (
                <p role="alert" data-testid="aviso-perfil" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
                  {semEmissao && <>Seu cadastro ainda não foi aprovado: você pode atender, mas não emitir receita. </>}
                  {faltaNoPerfil.length > 0 && <>Complete antes de emitir receita: {faltaNoPerfil.join(', ')}. Endereço e telefone são exigidos em antibióticos e controlados. <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link></>}
                </p>
              )}
              {!auth.currentUser && (
                <p role="alert" data-testid="aviso-sem-login" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
                  Você não entrou na sua conta. Esta consulta não será guardada: ao recarregar ou fechar a página, ela se perde. <Link href="/login" className="underline font-medium">Entrar</Link>
                </p>
              )}
              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 gap-2"
                onClick={initConsultation}
                disabled={!pacienteNome.trim()}
              >
                <ClipboardList className="w-4 h-4" />
                Iniciar Anamnese
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ── STEP: anamnese ────────────────────────────────── */}
        {step === 'anamnese' && consultationId && (
          <AnamneseForm
            consultationId={consultationId}
            onComplete={() => setStep('diagnostico')}
          />
        )}

        {/* ── STEP: diagnostico ─────────────────────────────── */}
        {step === 'diagnostico' && (
          <DiagnosticPanel onComplete={() => setStep('inteligencia')} />
        )}

        {/* ── STEP: inteligencia (NEW) ──────────────────────── */}
        {step === 'inteligencia' && (
          <IntelligencePanel onComplete={() => setStep('terapeutico')} />
        )}

        {/* ── STEP: terapeutico ─────────────────────────────── */}
        {step === 'terapeutico' && (
          <TherapeuticPanel onComplete={() => setStep('prescricao')} />
        )}

        {/* ── STEP: prescricao ──────────────────────────────── */}
        {step === 'prescricao' && (
          <PrescriptionPanel onComplete={() => setStep('validacao')} onConcluirSemReceita={() => setStep('concluida')} />
        )}

        {/* ── STEP: validacao (NEW) ─────────────────────────── */}
        {step === 'validacao' && prescricao && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4" data-testid="receita-pronta">
            <p className="text-sm text-green-900">Receita finalizada. Você já pode imprimir; a avaliação abaixo é opcional.</p>
            <div className="flex flex-wrap gap-2">
              <BotaoReceita
                patient={pacienteDaPrescricao(prescricao)} items={prescricao.itens.map(itemDaConsulta)} medico={prescricao.medico}
                dataEmissao={prescricao.data_emissao} orientacoes={prescricao.orientacoes_gerais} retorno={prescricao.retorno}
                justificativas={prescricao.alertas_justificados}
              />
              <Button variant="outline" onClick={() => { setAvaliadas(0); setStep('concluida'); }}>Pular avaliação</Button>
            </div>
          </div>
        )}
        {step === 'validacao' && (
          <ValidacaoPanel onComplete={n => { setAvaliadas(n); setStep('concluida'); }} />
        )}

        {/* ── STEP: concluida ───────────────────────────────── */}
        {step === 'concluida' && (
          <Card className="max-w-lg mx-auto">
            <CardContent className="pt-8 pb-8 text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Consulta Concluída!</h2>
              {prescricao
                ? <StatusRegistroPrescricao />   /* RM-107.1.1-E2.3: finalizada localmente ≠ registrada no servidor */
                : <p data-testid="concluida-sem-receita" className="text-sm text-slate-600">Atendimento de <strong>{state.activeConsultation?.paciente_nome}</strong> concluído sem receita. {!auth.backendMode ? 'Ele existe só neste aparelho.' : state.activeConsultation?.sync?.consulta?.status === 'synced' ? 'Confirmado pelo servidor.' : 'Ainda não confirmado pelo servidor.'}</p>}
              {prescricao && <p data-testid="resumo-validacao" className="text-xs text-slate-600">
                {avaliadas > 0 ? `Você avaliou ${avaliadas} recomendação(ões) do sistema.` : 'Você não avaliou as recomendações do sistema.'}
              </p>}
              {prescricao && (
                <BotaoReceita
                  patient={pacienteDaPrescricao(prescricao)} items={prescricao.itens.map(itemDaConsulta)} medico={prescricao.medico}
                  dataEmissao={prescricao.data_emissao} orientacoes={prescricao.orientacoes_gerais} retorno={prescricao.retorno}
                  justificativas={prescricao.alertas_justificados}
                />
              )}
              <div className="flex gap-3 justify-center pt-4">
                <Link href="/prescricoes">
                  <Button variant="outline" className="gap-1.5 text-sm">
                    <Shield className="w-3.5 h-3.5" /> Ver prescrições
                  </Button>
                </Link>
                <Link href="/">
                  <Button variant="outline">Início</Button>
                </Link>
                <Button
                  className="bg-blue-600 hover:bg-blue-700"
                  onClick={() => {
                    setAvaliadas(0);
                    setPacienteNome('');
                    setConsultationId(null);
                    setStep('paciente');
                  }}
                >
                  Nova Consulta
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
