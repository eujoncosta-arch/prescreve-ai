'use client';

// ============================================================
// DoseCalcCard — Card visual de cálculo de dose automático
// Exibe cálculo transparente + posologia sugerida
// ============================================================

import { useMemo, useState } from 'react';
import {
  calcFullDose, parseConcentration,
  type FullDoseInput, type FullDoseResult,
} from '@/lib/dose-calculator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Calculator, User, Pill, AlertTriangle,
  ArrowRight, Beaker, Zap, Droplets, Activity, Clock, Info,
} from 'lucide-react';
import { ROTULO_ESTADO_AVALIACAO } from '@/lib/dose-estados';

interface DoseCalcCardProps {
  drug: FullDoseInput;
  concentracaoSelecionada: string;
  idadeAnos: number;
  pesoKg: number;
  alturaM?: number;
  crcl?: number;
  childPugh?: 'A' | 'B' | 'C' | '';
  gestante?: boolean;
  lactante?: boolean;
  evidencia?: {
    nivel: 'A' | 'B' | 'C' | 'D';
    diretriz?: string;
    classe?: string;
  };
  duracaoDefault?: string;
  onApply: (result: FullDoseResult, duracao: string) => void;
  /** RM-108: quando o motor bloqueia, o médico pode prescrever escrevendo ele mesmo dose e frequência, depois de confirmar que leu os alertas. */
  onManual?: (p: { dose: string; frequencia: string; duracao: string; motivos?: string[] }) => void;
}

const POPULATION_COLORS: Record<string, string> = {
  neonato:     'bg-purple-100 text-purple-700 border-purple-200',
  lactente:    'bg-blue-100 text-blue-700 border-blue-200',
  pre_escolar: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  escolar:     'bg-teal-100 text-teal-700 border-teal-200',
  adolescente: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  adulto:      'bg-slate-100 text-slate-700 border-slate-200',
  geriatrico:  'bg-orange-100 text-orange-700 border-orange-200',
};

const EVIDENCIA_COLORS: Record<string, string> = {
  A: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  B: 'bg-blue-100 text-blue-800 border-blue-300',
  C: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  D: 'bg-red-100 text-red-800 border-red-300',
};

const FONTE_LABELS: Record<string, string> = {
  pediatrica_mg_kg:   'Regra pediátrica cadastrada (mg/kg)',
  pediatrica_mg_m2:   'Regra pediátrica cadastrada (superfície corporal)',
  pediatrica_mcg_kg:  'Regra pediátrica cadastrada (mcg/kg)',
  pediatrica_UI_kg:   'Regra pediátrica cadastrada (UI/kg)',
  pediatrica_fixa:    'Regra pediátrica cadastrada',
  adulto_fixo:        'Dose de adulto cadastrada',
  adulto_mg_kg:       'Dose de adulto cadastrada (por kg)',
  bsa:                'Dose de adulto cadastrada (por m²)',
};

export function DoseCalcCard({
  drug,
  concentracaoSelecionada,
  idadeAnos,
  pesoKg,
  alturaM,
  crcl,
  childPugh,
  gestante,
  lactante,
  evidencia,
  duracaoDefault = '',
  onApply,
  onManual,
}: DoseCalcCardProps) {

  const [mostrarGotas, setMostrarGotas] = useState(false);
  const [duracao, setDuracao] = useState(duracaoDefault);
  // RM-84: frequência confirmada manualmente pelo médico quando a frequência
  // cadastrada é uma faixa (ex.: "3–4x/dia") e não pode ser assumida
  // automaticamente. Reseta sempre que o medicamento/concentração muda —
  // nunca deve "vazar" a confirmação de um medicamento para outro.
  const [freqConfirmada, setFreqConfirmada] = useState<number | undefined>(undefined);
  // RM-108: dose escolhida pelo médico dentro da faixa cadastrada e prescrição manual quando o motor bloqueia.
  const [doseEscolhida, setDoseEscolhida] = useState<number | undefined>(undefined);
  const [manual, setManual] = useState({ dose: '', frequencia: '', ciente: false });
  // RM-84: reseta a confirmação manual quando o medicamento/concentração muda
  // (padrão React de "ajustar estado quando props mudam" — setState direto
  // no corpo do render, não em efeito, para não disparar re-render em cascata).
  const doseKey = `${drug.molecula}|${concentracaoSelecionada}|${idadeAnos}|${pesoKg}`;
  const [prevDoseKey, setPrevDoseKey] = useState(doseKey);
  if (doseKey !== prevDoseKey) {
    setPrevDoseKey(doseKey);
    setFreqConfirmada(undefined);
    setDoseEscolhida(undefined);
    setManual({ dose: '', frequencia: '', ciente: false });
  }

  const result = useMemo(() => calcFullDose(
    drug, idadeAnos, pesoKg, concentracaoSelecionada,
    crcl, childPugh, gestante, lactante, alturaM, freqConfirmada, doseEscolhida,
  ), [drug, idadeAnos, pesoKg, concentracaoSelecionada, crcl, childPugh, gestante, lactante, alturaM, freqConfirmada, doseEscolhida]);

  const conc = useMemo(() => parseConcentration(concentracaoSelecionada), [concentracaoSelecionada]);

  const hasCritical = result.alertas.some(a => a.startsWith('🚨'));
  const hasWarning  = result.alertas.some(a => a.startsWith('⚠'));

  const popColor = POPULATION_COLORS[result.population.population] ?? POPULATION_COLORS['adulto'];

  const hasGotas = result.gotas_por_tomada !== undefined && result.gotas_por_tomada > 0;
  const hasBSA   = result.bsa_m2 !== undefined;

  return (
    <div className={`rounded-xl border-2 overflow-hidden ${hasCritical ? 'border-red-200' : hasWarning ? 'border-amber-200' : 'border-slate-200'}`}>

      {/* Header */}
      <div className={`px-4 py-2.5 flex items-center justify-between ${hasCritical ? 'bg-red-50' : hasWarning ? 'bg-amber-50' : 'bg-slate-50'}`}>
        <div className="flex items-center gap-2">
          <Calculator className={`w-4 h-4 ${hasCritical ? 'text-red-600' : hasWarning ? 'text-amber-600' : 'text-slate-600'}`} />
          <span className={`text-sm font-bold ${hasCritical ? 'text-red-800' : hasWarning ? 'text-amber-800' : 'text-slate-800'}`}>
            Cálculo de Dose Automático
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {evidencia && (
            <Badge variant="outline" className={`text-[10px] font-bold border ${EVIDENCIA_COLORS[evidencia.nivel]}`}>
              Evidência {evidencia.nivel}
            </Badge>
          )}
          <Badge variant="outline" className={`text-[10px] font-medium border ${popColor}`}>
            {result.population.label}
          </Badge>
        </div>
      </div>

      <div className="bg-white p-4 space-y-3">

        {/* Linha paciente + medicamento */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-start gap-2">
            <div className="w-7 h-7 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <User className="w-3.5 h-3.5 text-slate-600" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Paciente</p>
              <p className="text-xs font-semibold text-slate-800">{idadeAnos < 1 / 12 ? `${Math.round(idadeAnos * 365.25)} dias` : idadeAnos < 1 ? `${Math.floor(idadeAnos * 12 + 0.02)} ${Math.floor(idadeAnos * 12 + 0.02) === 1 ? 'mês' : 'meses'}` : `${idadeAnos} anos`} — {pesoKg} kg</p>
              {hasBSA && (
                <p className="text-[10px] text-violet-600 font-medium">
                  SC: {result.bsa_m2!.toFixed(2)} m²
                </p>
              )}
              {crcl !== undefined && (
                <p className={`text-[10px] font-medium ${crcl >= 60 ? 'text-green-600' : crcl >= 30 ? 'text-yellow-600' : 'text-red-600'}`}>
                  CrCl: {crcl} mL/min
                </p>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-7 h-7 bg-violet-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Pill className="w-3.5 h-3.5 text-violet-600" />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">Medicamento</p>
              <p className="text-xs font-semibold text-slate-800">{drug.molecula}</p>
              <p className="text-[10px] text-slate-500">{concentracaoSelecionada}</p>
            </div>
          </div>
        </div>

        {/* Separador */}
        <div className="border-t border-dashed border-slate-100" />

        {/* Cálculo passo a passo */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Beaker className="w-3.5 h-3.5 text-slate-400" />
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Cálculo</p>
          </div>
          <div className="bg-slate-50 rounded-lg px-3 py-2 space-y-0.5 font-mono">
            {result.passo_a_passo.map((step, i) => (
              <p
                key={i}
                className={`text-[11px] leading-relaxed ${
                  step.startsWith('→') ? 'text-emerald-700 font-semibold text-xs' :
                  step.startsWith('⚠') ? 'text-amber-700' :
                  step.startsWith('✓') ? 'text-emerald-600' :
                  'text-slate-600'
                }`}
              >
                {step}
              </p>
            ))}
          </div>
        </div>

        {/* Resultado visual */}
        <div className={`rounded-lg p-3 border ${hasCritical ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-200'}`}>
          <div className="flex items-center gap-2 mb-2">
            {hasCritical
              ? <AlertTriangle className="w-4 h-4 text-red-500" />
              : <Pill className="w-4 h-4 text-slate-500" />
            }
            <p className="text-xs font-bold text-slate-800">{result.dose_por_tomada > 0 ? 'Posologia calculada — conferir' : 'Dose não calculada'}</p>
            {hasGotas && (
              <button
                type="button"
                onClick={() => setMostrarGotas(g => !g)}
                className={`ml-auto flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                  mostrarGotas
                    ? 'bg-blue-100 border-blue-300 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600'
                }`}
              >
                <Droplets className="w-3 h-3" />
                Gotas
              </button>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ArrowRight className="w-3.5 h-3.5 text-violet-500 flex-shrink-0" />
              <p className="text-sm font-bold text-slate-900">{result.posologia_sugerida}</p>
            </div>

            {result.volume_por_tomada !== undefined && !mostrarGotas && (
              <div className="flex items-center gap-2 pl-5">
                <p className="text-xs text-slate-600">
                  {result.periodicidade === 'nao_diaria' || result.periodicidade === 'unica'
                    ? `${result.volume_por_tomada} mL por administração — ${result.frequencia}`
                    : result.frequencia_indeterminada
                    ? `${result.volume_por_tomada} mL por dose (frequência a confirmar — total diário não calculado)`
                    : `${result.volume_por_tomada} mL por dose × ${result.tomadas_dia}x/dia = ${Math.round(result.volume_por_tomada * result.tomadas_dia * 10) / 10} mL/dia`}
                </p>
              </div>
            )}

            {mostrarGotas && hasGotas && (
              <div className="flex items-center gap-2 pl-5">
                <Droplets className="w-3 h-3 text-blue-500 flex-shrink-0" />
                <p className="text-xs text-blue-700 font-semibold">
                  {result.frequencia_indeterminada
                    ? `${result.gotas_por_tomada} gotas por dose (frequência a confirmar)`
                    : `${result.gotas_por_tomada} gotas por dose — ${result.frequencia}`}
                </p>
              </div>
            )}

            {/* RM-108: a dose cadastrada é uma FAIXA — o médico escolhe; o motor nunca assume o mínimo. */}
            {result.dose_faixa && (
              <div className="flex items-center gap-2 pl-5 flex-wrap" data-testid="dose-faixa">
                <p className="text-[11px] text-amber-700 font-semibold">Dose cadastrada: {result.dose_faixa.min}–{result.dose_faixa.max} {result.dose_faixa.rotulo}. Escolher:</p>
                {[result.dose_faixa.min, result.dose_faixa.max].map(v => (
                  <button key={v} type="button" onClick={() => setDoseEscolhida(v)} aria-pressed={doseEscolhida === v}
                    className={`text-[11px] px-2 py-0.5 rounded-full border transition-colors font-medium ${doseEscolhida === v ? 'border-amber-500 bg-amber-100 text-amber-900' : 'border-amber-300 bg-white text-amber-700 hover:bg-amber-100'}`}>
                    {v} {result.dose_faixa!.rotulo}
                  </button>
                ))}
                <input type="number" step="any" min={result.dose_faixa.min} max={result.dose_faixa.max} aria-label="Outra dose dentro da faixa" placeholder="outra"
                  onChange={e => setDoseEscolhida(e.target.value === '' ? undefined : Number(e.target.value))}
                  className="w-20 text-[11px] border border-amber-300 rounded-md px-1.5 py-0.5" />
              </div>
            )}

            {/* RM-84: frequência cadastrada é uma faixa (ex.: "3–4x/dia") — o médico
                confirma explicitamente qual valor usar; nunca escolhido automaticamente. */}
            {result.frequencia_indeterminada && result.tomadas_faixa && (
              <div className="flex items-center gap-2 pl-5 flex-wrap">
                <Clock className="w-3 h-3 text-amber-500 flex-shrink-0" />
                <p className="text-[11px] text-amber-700 font-semibold">Confirmar frequência real:</p>
                {Array.from(
                  { length: result.tomadas_faixa[1] - result.tomadas_faixa[0] + 1 },
                  (_, i) => result.tomadas_faixa![0] + i,
                ).map(n => (
                  <button
                    key={n}
                    onClick={() => setFreqConfirmada(n)}
                    className="text-[11px] px-2 py-0.5 rounded-full border border-amber-300 bg-white text-amber-700 hover:bg-amber-100 transition-colors font-medium"
                  >
                    {n}x/dia
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 pl-5 mt-1">
              <p className="text-[11px] text-slate-500">
                {result.dose_por_tomada <= 0 ? null : result.periodicidade === 'nao_diaria' || result.periodicidade === 'unica' ? (
                  <span className="text-amber-700 font-semibold">Periodicidade: {result.frequencia} — NÃO é uso diário</span>
                ) : result.frequencia_indeterminada ? (
                  <span className="text-amber-600 font-semibold">Total diário não calculado — confirme a frequência antes de aplicar</span>
                ) : (
                  <>
                    Total diário: <strong>{result.dose_total_dia} {result.dose_unidade}</strong>
                    {result.limitado_por_dose_max && <span className="text-amber-600 ml-1">(limitado ao máximo)</span>}
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Ajustes renal/hepático */}
        {(result.ajuste_renal_texto || result.ajuste_hepatico_texto) && (
          <div className="grid grid-cols-1 gap-1.5">
            {result.ajuste_renal_texto && (
              <div className={`text-[11px] px-2.5 py-1.5 rounded-md border ${crcl !== undefined && crcl < 60 ? 'bg-yellow-50 border-yellow-200 text-yellow-800' : 'bg-blue-50 border-blue-100 text-blue-700'}`}>
                🫁 <strong>Renal:</strong> {result.ajuste_renal_texto}
              </div>
            )}
            {result.ajuste_hepatico_texto && (
              <div className="text-[11px] px-2.5 py-1.5 rounded-md bg-orange-50 border border-orange-200 text-orange-800">
                🫀 <strong>Hepático:</strong> {result.ajuste_hepatico_texto}
              </div>
            )}
          </div>
        )}

        {/* Alertas */}
        {result.alertas.length > 0 && (
          <div className="space-y-1">
            {result.alertas.map((alerta, i) => (
              <div
                key={i}
                className={`text-[11px] px-2.5 py-1.5 rounded-md border ${
                  alerta.startsWith('🚨')
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {alerta}
              </div>
            ))}
          </div>
        )}

        {/* Evidência clínica */}
        {evidencia?.diretriz && (
          <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-100">
            <Activity className="w-3 h-3 text-slate-400 mt-0.5 flex-shrink-0" />
            <p className="text-[10px] text-slate-500">
              <strong className="text-slate-600">Diretriz:</strong> {evidencia.diretriz}
              {evidencia.classe && <span className="ml-1">— {evidencia.classe}</span>}
            </p>
          </div>
        )}

        {/* Duração do tratamento */}
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">Duração</label>
          <input
            type="text"
            value={duracao}
            onChange={e => setDuracao(e.target.value)}
            placeholder="ex: 7 dias, 30 dias…"
            className="flex-1 text-xs border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-400 placeholder:text-slate-300"
          />
        </div>

        {/* RM-107.1.1-A — Estado e limitações da avaliação (INFORMATIVO; neutro: sem verde, sem selo de aprovação/segurança).
            Não altera nenhum rótulo clínico existente (política de linguagem depende de D13). */}
        <div data-testid="dose-estado-avaliacao" data-estado={result.estado_avaliacao} className="rounded-md border border-slate-300 bg-slate-50 p-2 text-slate-700">
          <div className="flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-slate-500" />
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold">Estado da avaliação: {ROTULO_ESTADO_AVALIACAO[result.estado_avaliacao]}</p>
              {result.estados_adicionais.length > 0 && (
                <p className="text-[10px]" data-testid="dose-estados-adicionais">Também aplicável: {result.estados_adicionais.map(e => ROTULO_ESTADO_AVALIACAO[e]).join('; ')}</p>
              )}
              {result.limitacoes.map(l => <p key={l.codigo} className="text-[10px] text-slate-600" data-testid="dose-limitacao" data-codigo={l.codigo}>• {l.mensagem}</p>)}
            </div>
          </div>
        </div>

        {/* Fonte */}
        <p className="text-[10px] text-slate-400 text-right">
          Fonte: {FONTE_LABELS[result.fonte] ?? result.fonte}
          {conc.tipo === 'liquido' && ` | Concentração: ${conc.mg_por_mL} mg/mL`}
        </p>

        {/* Botão aplicar */}
        <Button
          onClick={() => onApply(result, duracao)}
          className={`w-full gap-2 h-9 text-sm font-semibold ${hasCritical ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
          disabled={hasCritical}
        >
          <Zap className="w-4 h-4" />
          {hasCritical ? 'Bloqueado — verifique os alertas' : 'Aplicar esta posologia'}
        </Button>

        {/* RM-108: o bloqueio do motor não impede o médico de prescrever, mas a posologia passa a ser DELE, digitada e assumida. */}
        {hasCritical && onManual && (
          <div className="rounded-md border border-slate-300 p-2.5 space-y-2" data-testid="prescricao-manual">
            <p className="text-[11px] font-semibold text-slate-700">Prescrever manualmente (sem cálculo do sistema)</p>
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Dose manual" placeholder="Dose e unidade (ex.: 5 mL)" value={manual.dose} onChange={e => setManual(m => ({ ...m, dose: e.target.value }))} className="text-xs border border-slate-300 rounded-md px-2 py-1" />
              <input aria-label="Frequência manual" placeholder="Frequência (ex.: 1x/semana)" value={manual.frequencia} onChange={e => setManual(m => ({ ...m, frequencia: e.target.value }))} className="text-xs border border-slate-300 rounded-md px-2 py-1" />
            </div>
            <label className="flex items-start gap-1.5 text-[11px] text-slate-700">
              <input type="checkbox" checked={manual.ciente} onChange={e => setManual(m => ({ ...m, ciente: e.target.checked }))} className="mt-0.5" />
              Li os alertas acima e defini esta posologia por minha conta.
            </label>
            <Button variant="outline" className="w-full h-8 text-xs" disabled={!manual.ciente || !/\d/.test(manual.dose) || !/[a-zA-Zµ]/.test(manual.dose) || !manual.frequencia.trim()}
              onClick={() => onManual({ dose: manual.dose.trim(), frequencia: manual.frequencia.trim(), duracao, motivos: result.alertas.filter(a => a.startsWith('🚨')) })}>
              Adicionar posologia digitada
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
