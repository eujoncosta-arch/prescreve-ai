'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useApp } from '@/lib/store';
import { LABORATORIOS } from '@/lib/utils';
import { avisoApixabana, avisoEdoxabana, notaEdoxabana } from '@/lib/criterios-dose';
import { CONDICOES_MEC, metodoContraceptivo } from '@/lib/contraceptivos-mec';
import { comContraceptivos } from '@/lib/receita-fluxo';
import { apresentacoesDaMarca, chave, frascosParaTratamento, labCorresponde, marcasDaMolecula, quantidadesDaEmbalagem, reconhecerMarca, sugerirMedicamentos } from '@/lib/marcas';

import {
  searchDrugs, getBrandsForLab, getPreferredBrandForPatient, getPreferredConcentration, formaParaConcentracao, getAllDrugs,
  GESTANTE_LABELS,
  type QuickDrug, type QuickBrand, type EsquemaPosologico,
} from '@/lib/pharma-database';
import {
  calcCrCl, calcBSA, calcIMC, convertDose, mapFrequenciaParaContrato, mapUnidadeParaContrato,
  getAdjustmentForCrCl, checkBeersCriteria,
  type CrClResult, type FullDoseResult,
} from '@/lib/dose-calculator';
import { interpretarDoseAdulto } from '@/lib/dose-adulto';
import { DoseCalcCard } from '@/components/modules/DoseCalcCard';
import { runSafetyCheck, SEVERITY_CONFIG, type QuickSafetyAlert, type SafetyCheckResult } from '@/lib/safety-rules';
import { coberturaIncompleta, rotuloAlertaNaoConfirmado, descreverClassificacaoAlerta } from '@/lib/safety-coverage';
import { SafetyCoverageNotice } from '@/components/modules/SafetyCoverageNotice';
import { AlergiasNotice } from '@/components/modules/AlergiasNotice';
import { normalizarIdade, formatarIdade, type UnidadeIdade } from '@/lib/age-contract';
import { dadosClinicosPreenchidos } from '@/lib/patient-session';
import { type PosologiaRegistrada, type OrigemDetalhe } from '@/lib/dose-contract';
import { registroDeResultadoMotorC, registroDeInclusaoComDosePreenchida, registroDeInclusaoComFonteDaDose, registrarEdicaoPosologica, semRegistroParaPersistir, prepararItemParaStore } from '@/lib/prescricao-proveniencia';
import { alertasGraves, calcularQuantidade, classificarItem, doseComUnidades, doseEstruturadaDoTexto, doseForaDaApresentacao, faltasDoMedico, tipoLegado, validarReceita } from '@/lib/receita';
import { REGRAS_TIPO, TIPOS_CONFIRMAVEIS, type TipoReceita } from '@/lib/receita-controle';
import { especialidadesComMedicamentos, filtrarPorEspecialidade, type EspecialidadeCFM } from '@/lib/especialidades';
import { newIdempotencyKey } from '@/lib/sync-engine';
import type { AlertaJustificado, Prescription, PrescriptionItem } from '@/lib/types';
import { ROTULO_CAMPO } from '@/lib/safety-context';
import { PrescriptionPrintPreview } from '@/components/modules/PrescriptionPrintPreview';
import type { StatusAlergiasInformado, TipoAlergia, GravidadeAlergia, AlergiasInput } from '@/lib/safety-allergy';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import {
  Zap, Search, Pill, Calculator, Shield, Star, History,
  Plus, Trash2, Printer, ChevronDown, ChevronUp, AlertTriangle,
  Building2, User, BookOpen,
  X, FileText, ExternalLink,
  Library, FileCheck,
} from 'lucide-react';
import { toast } from 'sonner';

// ─── TIPOS LOCAIS ─────────────────────────────────────────────

interface PatientInfo {
  nome: string;
  idade: string;
  /** RM-105.2.2: unidade explícita da idade; '' = não escolhida (o valor NÃO é interpretado). */
  idade_unidade: '' | UnidadeIdade;
  sexo: 'M' | 'F' | '';
  peso: string;
  altura: string;
  creatinina: string;
  child_pugh: '' | 'A' | 'B' | 'C';
  diagnostico: string;
  observacoes: string;
  /** Potássio sérico, mEq/L. */
  potassio: string;
  cpf: string;
  endereco: string;
  /** Medicamentos que o paciente já usa, separados por vírgula: entram só na verificação de segurança. */
  em_uso: string;
  /** Perguntas que só aparecem com anticoncepcional na receita ou em uso. Vazio = não informado. */
  condicoes: string[];
  fumante: '' | 'sim' | 'nao';
  cigarros: string;
  pas: string;
  pad: string;
  semanas_parto: string;
  /** RM-105.2: tri-state — '' = NÃO informado (nunca interpretado como "não"). */
  gestante: '' | 'sim' | 'nao';
  lactante: '' | 'sim' | 'nao';
  /** RM-105.2: estado explícito das alergias. */
  alergias_status: StatusAlergiasInformado;
  alergias: AlergiaUI[];
}

interface AlergiaUI {
  id: string;
  substancia: string;
  tipo: TipoAlergia;
  gravidade: '' | GravidadeAlergia;
  reacao: string;
  registrado_em: string;
}

/** RM-105.2: monta o estado explícito de alergias para o motor de segurança. */
const ROTULO_UNIDADE: Record<UnidadeIdade, string> = { dias: 'Dias', meses: 'Meses', anos: 'Anos' };
const ROTULO_TRI: Record<string, string> = { nao_informado: 'Não informado', nao: 'Não', sim: 'Sim' };
const ROTULO_ALERGIAS: Record<StatusAlergiasInformado, string> = { nao_informado: 'Não informado', sem_alergias_conhecidas: 'Sem alergias conhecidas (informado)', informadas: 'Alergias informadas' };
const ROTULO_TIPO: Record<TipoAlergia, string> = { medicamento: 'Medicamento', alimento: 'Alimento', ambiental: 'Ambiental', outro: 'Outro' };
const ROTULO_GRAVIDADE: Record<string, string> = { nao_informada: 'Gravidade n/i', leve: 'Leve', moderada: 'Moderada', grave: 'Grave' };

function montarAlergiasInput(p: PatientInfo): AlergiasInput {
  if (p.alergias_status !== 'informadas') return { status: p.alergias_status };
  return {
    status: 'informadas',
    registros: p.alergias.map(a => ({
      substancia: a.substancia,
      tipo: a.tipo,
      gravidade: a.gravidade || undefined,
      reacao: a.reacao.trim() || undefined,
      origem: 'informado pelo prescritor na tela de prescrição rápida',
      registrado_em: a.registrado_em,
    })),
  };
}

interface RxItem {
  id: string;
  molecula: string;
  /** RM-105.1: ID da entidade farmacológica escolhida (QuickDrug.id). Ausente em protocolos antigos: identidade não confirmada. */
  entidade_id?: string;
  nome_comercial: string;
  laboratorio: string;
  concentracao: string;
  forma_farmaceutica: string;
  dose: string;
  via: string;
  frequencia: string;
  duracao: string;
  instrucoes: string;
  uso_continuo: boolean;
  /** Vazia até haver conta exata ou até o médico digitar. Ausente em protocolos antigos. */
  quantidade?: string;
  tipo_receita_confirmado?: TipoReceita;
  produto_id?: string;
  bula_profissional?: string;
  bula_paciente?: string;
  /** Recado para o médico (ex.: ajuste renal). Aparece no item e nunca é impresso nem salvo em protocolo. */
  aviso_medico?: string;
  /** Esquema da ficha escolhido (para conferir critérios de dose com os dados atuais do paciente). */
  esquema?: string;
  /** Sem laboratório preferido e sem marca tocada pelo médico: a receita sai só com o princípio ativo. */
  sem_marca?: boolean;
  /** Motivos do bloqueio quando a posologia foi digitada com o cálculo bloqueado. */
  motivos_bloqueio?: string[];
  /**
   * RM-107.1.1-E2: proveniência/avaliação da posologia, SOMENTE em memória. Ausente (item legado/de protocolo) ⇒ interpretado como `nao_avaliada`.
   * Nunca é gravado em favoritos (ver `saveFavorite`).
   */
  posologia_registrada?: PosologiaRegistrada;
}

interface FavoriteProtocol {
  id: string;
  nome: string;
  descricao: string;
  itens: RxItem[];
  criado_em: string;
}

const BLANK_PATIENT: PatientInfo = {
  nome: '', idade: '', idade_unidade: '', sexo: '', peso: '', altura: '',
  creatinina: '', child_pugh: '', diagnostico: '', observacoes: '', cpf: '', endereco: '', em_uso: '', potassio: '',
  condicoes: [], fumante: '', cigarros: '', pas: '', pad: '', semanas_parto: '',
  gestante: '', lactante: '', alergias_status: 'nao_informado', alergias: [],
};

const BLANK_ITEM: Omit<RxItem, 'id'> = {
  molecula: '', nome_comercial: '', laboratorio: '', concentracao: '',
  forma_farmaceutica: '', dose: '', via: 'VO', frequencia: '1x/dia',
  duracao: '', instrucoes: '', uso_continuo: false, quantidade: '',
};

/** Apresentações do catálogo para a marca do item. */
const apresentacoesDoItem = (i: RxItem) => marcasDaMolecula(i.molecula).find(m => chave(m.nome) === chave(i.nome_comercial))?.apresentacoes ?? [];
const embalagemDoItem = (i: RxItem) => apresentacoesDoItem(i).find(a => a.concentracao === i.concentracao && (!i.forma_farmaceutica || a.forma === i.forma_farmaceutica || chave(a.forma) === chave(i.forma_farmaceutica)))?.embalagem;

/** Peso que parece erro de digitação para a idade (85 em vez de 8,5). Limites largos de conferência, não referência de crescimento. */
function pesoImplausivel(anos: number | undefined, kg: number): boolean {
  if (!(kg > 0)) return false;
  if (kg > 300 || kg < 0.4) return true;
  if (anos === undefined) return false;
  const [min, max] = anos < 1 / 12 ? [0.4, 7] : anos < 1 ? [1.5, 20] : anos < 5 ? [5, 45] : anos < 12 ? [10, 110] : anos < 18 ? [18, 250] : [25, 300];
  return kg < min || kg > max;
}

const quantidadeExata = (i: RxItem) => calcularQuantidade({ dose: i.dose, concentracao: i.concentracao, forma: i.forma_farmaceutica, frequencia: i.frequencia, duracao: i.duracao })
  ?? frascosParaTratamento({ dose: i.dose, frequencia: i.frequencia, duracao: i.duracao, embalagem: embalagemDoItem(i) }) ?? '';

/** Refaz a quantidade só quando ela está vazia ou era a calculada; a digitada pelo médico fica. */
function comQuantidade(antes: RxItem, depois: RxItem): RxItem {
  const q = antes.quantidade ?? '';
  if ((depois.quantidade ?? '') !== q || (q !== '' && q !== quantidadeExata(antes))) return depois;
  return { ...depois, quantidade: quantidadeExata(depois) };
}

/**
 * Item no formato da consulta. A dose estruturada sai do texto atual, e só quando ele é inequívoco;
 * sem ela, a prescrição fica no dispositivo e o servidor não recebe dose adivinhada.
 */
function itemParaConsulta(i: RxItem): PrescriptionItem {
  const dose = doseEstruturadaDoTexto(i.dose, i.frequencia, i.via, { unidade: mapUnidadeParaContrato, frequencia: mapFrequenciaParaContrato }) ?? undefined;
  const registro = i.posologia_registrada && { ...i.posologia_registrada, dose: dose ?? null, dose_divergente: undefined };
  const temMarca = !i.sem_marca && i.nome_comercial.trim() !== '' && i.nome_comercial.trim().toLowerCase() !== i.molecula.trim().toLowerCase();
  return prepararItemParaStore({
    id: i.id, medicamento: i.molecula, concentracao: i.concentracao, forma_farmaceutica: i.forma_farmaceutica, quantidade: i.quantidade ?? '',
    posologia: `${doseComUnidades({ dose: i.dose, concentracao: i.concentracao, forma: i.forma_farmaceutica })}, ${i.frequencia}`, via: i.via, duracao: i.duracao || 'Uso contínuo', uso_continuo: i.uso_continuo,
    ...(temMarca ? { marca: i.nome_comercial, laboratorio: i.laboratorio } : {}),
    ...(i.instrucoes ? { instrucoes_especiais: i.instrucoes } : {}),
    ...(i.tipo_receita_confirmado ? { tipo_receita_confirmado: i.tipo_receita_confirmado } : {}),
    dose_estruturada: dose, posologia_registrada: registro,
  }) as PrescriptionItem;
}

const TODOS_MEDICAMENTOS = getAllDrugs();
const ESPECIALIDADES_NAV = especialidadesComMedicamentos(TODOS_MEDICAMENTOS.map(d => d.id));

const FREQUENCIAS = ['1x/semana', '1x/mês', '1x/dia', '2x/dia (12/12h)', '3x/dia (8/8h)', '4x/dia (6/6h)', 'A cada 6h', 'A cada 8h', 'A cada 12h', 'A cada 6h, se febre ou dor', 'A cada 8h, se febre ou dor', 'Dose única', 'Se necessário', 'À noite', 'Pela manhã', 'Com as refeições'];
const DURACOES = ['3 dias', '5 dias', '7 dias', '10 dias', '14 dias', '30 dias', '60 dias', '90 dias', 'Uso contínuo', 'Até retorno'];
const VIAS = ['VO', 'Sublingual', 'Inalatório', 'Tópico', 'IV', 'IM', 'SC', 'Retal', 'Vaginal', 'Nasal', 'Ocular'];

/** O cadastro guarda creme e óvulo vaginais como "Tópico"; na receita a via é a da apresentação. */
const viaDaApresentacao = (via: string, forma: string) => (/^t[óo]pic/i.test(via) && /vaginal|[óo]vulo/i.test(forma) ? 'Vaginal' : via);

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────

interface RascunhoRapida {
  patient: PatientInfo; rxItems: RxItem[]; orientacoes: string; retorno: string;
  emissao: { assinatura: string; em: string; justificativas: AlertaJustificado[] } | null;
}

export default function PrescricaoRapida() {
  const { state, dispatch, auth } = useApp();
  const labPref = state.settings.preferencia_laboratorio;
  const medico = state.settings.medico;
  /** Última receita emitida nesta tela: reabrir sem mudar nada reimprime, não emite de novo. */
  const rascunho = state.rascunhoRapida as RascunhoRapida | undefined;
  const [emissao, setEmissao] = useState<RascunhoRapida['emissao']>(rascunho?.emissao ?? null);
  const [orientacoes, setOrientacoes] = useState(rascunho?.orientacoes ?? '');
  const [retorno, setRetorno] = useState(rascunho?.retorno ?? '');
  const [especialidade, setEspecialidade] = useState<EspecialidadeCFM | null>(null);

  // ── State ──────────────────────────────────────────────────
  const [patient, setPatient] = useState<PatientInfo>({ ...BLANK_PATIENT, ...rascunho?.patient });
  const [patientExpanded, setPatientExpanded] = useState(true);
  // RM-105.2.2: a idade só é interpretada com UNIDADE explícita (dias | meses | anos). Valor sem unidade não vale.
  const idadeRes = useMemo(
    () => normalizarIdade(patient.idade.trim() === '' ? undefined : { valor: Number(patient.idade), unidade: patient.idade_unidade || undefined }),
    [patient.idade, patient.idade_unidade],
  );
  const idadeAnos: number | undefined = idadeRes.estado === 'informada' ? idadeRes.idade.anos : undefined;
  const idadeTexto = idadeRes.estado === 'informada' ? formatarIdade(idadeRes.idade) : '';
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<QuickDrug[]>([]);
  const [selectedDrug, setSelectedDrug] = useState<QuickDrug | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<QuickBrand | null>(null);
  const [selectedConcentration, setSelectedConcentration] = useState('');
  const [customDose, setCustomDose] = useState('');
  // RM-108: esquema posológico escolhido pelo médico (indicação + via + dose + periodicidade). Nunca pré-selecionado.
  const [esquemaIdx, setEsquemaIdx] = useState<number | null>(null);
  const esquema: EsquemaPosologico | undefined = esquemaIdx === null ? undefined : selectedDrug?.esquemas?.[esquemaIdx];
  const doseAdulto = useMemo(() => selectedDrug && (esquema
    ? { habitual: esquema.habitual, max: esquema.max, unidade: esquema.unidade, via: esquema.via, frequencias: esquema.frequencias, instrucoes: esquema.instrucoes, clcr: esquema.clcr }
    : selectedDrug.dose_adulto), [selectedDrug, esquema]);
  const drugParaCalculo = useMemo(() => selectedDrug && doseAdulto ? { ...selectedDrug, dose_adulto: doseAdulto, formas_apresentacao: selectedBrand?.formas } : null, [selectedDrug, doseAdulto, selectedBrand]);
  // RM-107.1.1-E2.3: fonte TECNICAMENTE comprovada do valor atual do campo de dose (preenchido pelo sistema × alterado no campo pelo prescritor).
  const [customDoseFonte, setCustomDoseFonte] = useState<OrigemDetalhe | 'digitada' | null>(null);
  const [rxItems, setRxItems] = useState<RxItem[]>(rascunho?.rxItems ?? []);

  // Sair da tela (Configurações, Biblioteca) não perde o que foi digitado: volta igual, só em memória.
  const atual = useRef<RascunhoRapida | null>(null);
  const despachar = useRef(dispatch);
  useEffect(() => { atual.current = { patient, rxItems, orientacoes, retorno, emissao }; despachar.current = dispatch; });
  useEffect(() => () => {
    const r = atual.current;
    const vazio = !r || (r.rxItems.length === 0 && JSON.stringify(r.patient) === JSON.stringify(BLANK_PATIENT));
    despachar.current({ type: 'SAVE_QUICK_DRAFT', payload: vazio ? undefined : r });
  }, []);
  // RM-104: guarda o RESULTADO com cobertura (não só a lista de alertas): lista vazia ≠ "seguro".
  const [safetyResult, setSafetyResult] = useState<SafetyCheckResult | null>(null);
  const [avaliadoEm, setAvaliadoEm] = useState<string | null>(null);
  /** RM-105.2.1: aviso de que o protocolo recuperado traz só os itens — nunca alergias, contexto nem avaliação. */
  const [protocoloRecuperado, setProtocoloRecuperado] = useState<{ nome: string; criadoEm: string; semId: number; descartou: boolean } | null>(null);
  /** RM-105.2.2: protocolo aguardando confirmação para descartar os dados clínicos da sessão atual. */
  const [trocaPendente, setTrocaPendente] = useState<FavoriteProtocol | null>(null);
  const safetyAlerts: QuickSafetyAlert[] = safetyResult?.alertas ?? [];
  const [favorites, setFavorites] = useState<FavoriteProtocol[]>([]);
  const [activeTab, setActiveTab] = useState<'prescricao' | 'calculadora' | 'favoritos' | 'historico'>('prescricao');
  const [drugInfoExpanded, setDrugInfoExpanded] = useState(false);
  const [, setCalcResult] = useState<string[]>([]);
  const [crclResult, setCrclResult] = useState<CrClResult | null>(null);
  const [showPrint, setShowPrint] = useState(false);
  const [convMg, setConvMg] = useState('');
  const [convConc, setConvConc] = useState('');

  // RM-52 (react-hooks/set-state-in-effect): estes 5 efeitos sincronizam
  // estado derivado (busca, marca/concentração preferidas, CrCl, alertas de
  // segurança) a partir de outras props/estado. Como os alvos (`selectedBrand`
  // etc.) também podem ser sobrescritos manualmente em handlers de clique
  // (não são só derivados), não dá para virar useMemo puro — em vez disso, o
  // setState de cada efeito é adiado para um microtask, removendo o
  // "cascading render síncrono" que a regra aponta, sem mudar o
  // comportamento (o auto-recálculo ainda ocorre sempre que as deps mudam).

  /** Instrução da ficha: recado ao médico, que decide o que passar ao paciente (há instruções de uso hospitalar entre elas). */
  const instrucaoDaFicha = doseAdulto?.instrucoes?.trim();
  const avisoDoCadastro = instrucaoDaFicha ? `Cadastro: ${instrucaoDaFicha}` : '';

  // ── Load favorites from localStorage ─────────────────────
  useEffect(() => {
    let cancelado = false;
    try {
      const stored = localStorage.getItem('prescreve-ai-favoritos');
      if (stored) {
        const parsed = JSON.parse(stored);
        queueMicrotask(() => { if (!cancelado) setFavorites(parsed); });
      }
    } catch {
      // ignore
    }
    return () => { cancelado = true; };
  }, []);

  // ── Search ────────────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    const results = searchQuery.length < 2 ? [] : searchDrugs(searchQuery, labPref).slice(0, 8);
    queueMicrotask(() => { if (!cancelado) setSearchResults(results); });
    return () => { cancelado = true; };
  }, [searchQuery, labPref]);

  // ── Re-selecionar forma líquida quando idade ou peso muda (paciente pediátrico) ─
  useEffect(() => {
    if (!selectedDrug) return;
    let cancelado = false;
    const preferred = getPreferredBrandForPatient(selectedDrug, labPref, idadeAnos);
    queueMicrotask(() => {
      if (cancelado) return;
      setSelectedBrand(preferred);
      if (preferred) {
        setSelectedConcentration(getPreferredConcentration(preferred, selectedDrug, idadeAnos));
      }
    });
    return () => { cancelado = true; };
  }, [idadeAnos, labPref, selectedDrug]);

  // ── CrCl auto-calc ────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    const result = (idadeAnos !== undefined && patient.peso && patient.creatinina && patient.sexo)
      ? calcCrCl({
          idade: idadeAnos,
          sexo: patient.sexo as 'M' | 'F',
          peso: Number(patient.peso),
          altura: patient.altura ? Number(patient.altura) : undefined,   // sem altura, o ajuste por obesidade não era aplicado
          creatinina: Number(patient.creatinina),
        })
      : null;
    queueMicrotask(() => { if (!cancelado) setCrclResult(result); });
    return () => { cancelado = true; };
  }, [idadeAnos, patient.peso, patient.altura, patient.creatinina, patient.sexo]);

  // ── Safety check ─────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    const naReceita = new Set(rxItems.map(i => i.molecula.trim().toLowerCase()));
    const emUso = patient.em_uso.split(/[,;\n]/).map(s => s.trim()).filter(Boolean).map(s => reconhecerMarca(s)?.molecula ?? s).filter(s => !naReceita.has(s.toLowerCase()));
    const numero = (s: string) => (s.trim() === '' ? undefined : Number(s));
    const resultado = rxItems.length < 1 ? null : comContraceptivos(runSafetyCheck({
      moleculas: [...rxItems.map(i => i.molecula), ...emUso],
      entidade_ids: [...rxItems.map(i => i.entidade_id), ...emUso.map(() => undefined)],
      // RM-105.2: '' (não informado) vira undefined — nunca "não gestante". Idade/peso vazios também ficam ausentes.
      gestante: patient.gestante === '' ? undefined : patient.gestante === 'sim',
      lactante: patient.lactante === '' ? undefined : patient.lactante === 'sim',
      // RM-105.2.2: idade com unidade explícita; sem unidade o motor marca a idade como inválida (não interpreta).
      idade: patient.idade.trim() === '' ? undefined : { valor: Number(patient.idade), unidade: (patient.idade_unidade || undefined) as UnidadeIdade },
      peso_kg: patient.peso.trim() === '' ? undefined : Number(patient.peso),
      sexo: patient.sexo === '' ? undefined : patient.sexo,
      alergias: montarAlergiasInput(patient),
      crclValue: crclResult?.crcl,
      potassiumLevel: Number(patient.potassio) || undefined,
    }), [
      ...rxItems.map(i => ({ molecula: i.molecula, texto: `${i.nome_comercial} ${i.concentracao}`, via: i.via, forma: i.forma_farmaceutica })),
      ...emUso.map(m => ({ molecula: m, emUso: true })),
    ], {
      condicoes: patient.condicoes, textoLivre: `${patient.diagnostico}\n${patient.observacoes}`, idade: idadeAnos,
      tabagista: patient.fumante === '' ? undefined : patient.fumante === 'sim', cigarros_dia: patient.fumante === 'sim' ? numero(patient.cigarros) : undefined,
      pa_sistolica: numero(patient.pas), pa_diastolica: numero(patient.pad),
      lactante: patient.lactante === '' ? undefined : patient.lactante === 'sim', semanas_pos_parto: numero(patient.semanas_parto),
    });
    queueMicrotask(() => {
      if (cancelado) return;
      setSafetyResult(resultado);
      setAvaliadoEm(resultado ? new Date().toISOString() : null);
    });
    return () => { cancelado = true; };
  }, [rxItems, patient, crclResult, idadeAnos]);

  // ── Select drug ───────────────────────────────────────────
  const selectDrug = useCallback((drug: QuickDrug) => {
    setSelectedDrug(drug);
    setEsquemaIdx(null);
    setSearchQuery(drug.molecula);
    setSearchResults([]);
    setDrugInfoExpanded(false);
    const preferred = getPreferredBrandForPatient(drug, labPref, idadeAnos);
    setSelectedBrand(preferred);
    const defaultConc = preferred
      ? getPreferredConcentration(preferred, drug, idadeAnos)
      : '';   // RM-108: sem apresentação cadastrada, o médico informa; a dose não vira concentração
    setSelectedConcentration(defaultConc);
    // RM-108: a dose só é pré-preenchida para ADULTO com idade informada e cadastro de valor único. Antes: criança recebia a dose de adulto, e "só o peso"
    // calculava a regra pediátrica errada (mg/kg/dose tratado como mg/kg/dia; máximo por kg tratado como absoluto).
    const interp = interpretarDoseAdulto(drug.dose_adulto.habitual, drug.dose_adulto.unidade);
    const dosePronta = idadeAnos !== undefined && idadeAnos >= 18 && interp.calculavel && interp.base === 'absoluta' && !interp.total_do_dia && interp.valor !== undefined;
    setCustomDose(dosePronta ? `${interp.valor} ${interp.unidade}` : '');
    setCustomDoseFonte(dosePronta ? 'catalogo_dose_habitual' : null);
  }, [labPref, idadeAnos]);

  const [marcaTocada, setMarcaTocada] = useState<string | null>(null);
  const extrasDoItem = useMemo(() => ({ ...(esquema ? { esquema: esquema.rotulo } : {}), ...(labPref === 'sem_preferencia' && marcaTocada !== selectedDrug?.id ? { sem_marca: true } : {}) }), [esquema, labPref, marcaTocada, selectedDrug]);

  // ── Add to prescription ───────────────────────────────────
  const addToRx = useCallback(() => {
    if (!selectedDrug) return;
    const brand = selectedBrand ?? selectedDrug.marcas[0];
    const item: RxItem = {
      ...BLANK_ITEM,
      id: Date.now().toString(),
      molecula: selectedDrug.molecula,
      entidade_id: selectedDrug.id,
      ...extrasDoItem,
      nome_comercial: brand?.nome ?? selectedDrug.molecula,
      laboratorio: brand?.laboratorio ?? '',
      concentracao: selectedConcentration,
      forma_farmaceutica: formaParaConcentracao(brand, selectedConcentration),
      produto_id: brand?.produto_id,
      bula_profissional: brand?.bula_profissional,
      bula_paciente: brand?.bula_paciente,
      dose: customDose.trim(),
      via: viaDaApresentacao(doseAdulto?.via ?? selectedDrug.dose_adulto.via, formaParaConcentracao(brand, selectedConcentration)),
      ...(avisoDoCadastro ? { aviso_medico: avisoDoCadastro } : {}),
      frequencia: doseAdulto?.frequencias[0] ?? '',
      duracao: '',
    };
    // RM-107.1.1-E2.1 (F3b): a dose vem pré-preenchida pelo sistema (catálogo/calcWeightDose) e pode ter sido editada no campo —
    // a origem não é determinável ⇒ `desconhecida`; SEMPRE não avaliada; nenhuma dose estruturada fabricada; valores do item inalterados.
    item.posologia_registrada = customDoseFonte
      ? registroDeInclusaoComFonteDaDose({ fonte: customDoseFonte, texto: item.dose, campos_padrao: ['via', 'frequencia'] })
      : registroDeInclusaoComDosePreenchida({ texto: item.dose, campos_padrao: ['via', 'frequencia'] });
    setRxItems(prev => [...prev, comQuantidade(item, item)]);
    toast.success(`${selectedDrug.molecula} adicionado à prescrição`);
    setSelectedDrug(null);
    setSearchQuery('');
    setCustomDose('');
    setCustomDoseFonte(null);
    setCalcResult([]);
  }, [selectedDrug, selectedBrand, selectedConcentration, customDose, customDoseFonte, doseAdulto, avisoDoCadastro, extrasDoItem]);

  // ── Apply dose calc result → add to Rx ───────────────────
  const applyDoseCalc = useCallback((result: FullDoseResult, duracao?: string) => {
    if (!selectedDrug) return;
    const brand = selectedBrand ?? selectedDrug.marcas[0];
    const freqMap: Record<number, string> = {
      1: '1x/dia', 2: '2x/dia (12/12h)', 3: '3x/dia (8/8h)', 4: '4x/dia (6/6h)',
    };
    // Gotas inteiras, que é o que se consegue medir em casa; se arredondar mudar a dose em mais de 5%, fica o valor sem gotas.
    const br = (n: number) => String(n).replace('.', ',');
    const gotas = result.gotas_por_tomada ? Math.round(result.gotas_por_tomada) : 0;
    const gotasServem = gotas > 0 && Math.abs(gotas - result.gotas_por_tomada!) / result.gotas_por_tomada! <= 0.05;
    const doseTexto = gotasServem
      ? `${gotas} gotas (${br(result.dose_por_tomada)} ${result.dose_unidade})`
      : result.volume_por_tomada !== undefined
        ? `${br(result.volume_por_tomada)} mL (${br(result.dose_por_tomada)} ${result.dose_unidade})`
        : `${br(result.dose_por_tomada)} ${result.dose_unidade}`;
    const item: RxItem = {
      ...BLANK_ITEM,
      id: Date.now().toString(),
      molecula: selectedDrug.molecula,
      entidade_id: selectedDrug.id,
      ...extrasDoItem,
      nome_comercial: brand?.nome ?? selectedDrug.molecula,
      laboratorio: brand?.laboratorio ?? '',
      concentracao: selectedConcentration,
      forma_farmaceutica: formaParaConcentracao(brand, selectedConcentration),
      produto_id: brand?.produto_id,
      bula_profissional: brand?.bula_profissional,
      bula_paciente: brand?.bula_paciente,
      dose: doseTexto,
      via: viaDaApresentacao(doseAdulto?.via ?? selectedDrug.dose_adulto.via, formaParaConcentracao(brand, selectedConcentration)),
      // RM-108: semanal, mensal e dose única levam o texto real da periodicidade — antes viravam "1x/dia".
      frequencia: result.tomadas_dia > 0 ? (freqMap[result.tomadas_dia] ?? `${result.tomadas_dia}x/dia`) : result.frequencia,
      duracao: duracao ?? '',
      ...(result.ajuste_renal_texto || avisoDoCadastro ? { aviso_medico: [result.ajuste_renal_texto && `Ajuste renal: ${result.ajuste_renal_texto}.`, avisoDoCadastro].filter(Boolean).join(' ') } : {}),
      uso_continuo: false,
    };
    // RM-107.1.1-E2 (F3): proveniência do motor C. Os campos legados acima permanecem exatamente como antes.
    item.posologia_registrada = registroDeResultadoMotorC(result, { via: doseAdulto?.via ?? selectedDrug.dose_adulto.via }, {
      campos_padrao: [
        'via',
      ],
    });
    setRxItems(prev => [...prev, comQuantidade(item, item)]);
    toast.success(`${selectedDrug.molecula} adicionado — dose calculada automaticamente`);
    setSelectedDrug(null);
    setSearchQuery('');
    setCustomDose('');
    setCustomDoseFonte(null);
    setCalcResult([]);
  }, [selectedDrug, selectedBrand, selectedConcentration, doseAdulto, avisoDoCadastro, extrasDoItem]);

  /** RM-108: o motor bloqueou e o médico digitou a própria posologia (dose com unidade + frequência), confirmando que leu os alertas. */
  const aplicarManual = useCallback((p: { dose: string; frequencia: string; duracao: string; motivos?: string[] }) => {
    if (!selectedDrug) return;
    const brand = selectedBrand ?? selectedDrug.marcas[0];
    const item: RxItem = {
      ...BLANK_ITEM, id: Date.now().toString(), molecula: selectedDrug.molecula, entidade_id: selectedDrug.id,
      ...extrasDoItem,
      nome_comercial: brand?.nome ?? selectedDrug.molecula, laboratorio: brand?.laboratorio ?? '', concentracao: selectedConcentration,
      forma_farmaceutica: formaParaConcentracao(brand, selectedConcentration), produto_id: brand?.produto_id,
      bula_profissional: brand?.bula_profissional, bula_paciente: brand?.bula_paciente,
      dose: p.dose, via: doseAdulto?.via ?? selectedDrug.dose_adulto.via, frequencia: p.frequencia, duracao: p.duracao,
      ...(idadeAnos !== undefined && idadeAnos < 18 && p.motivos?.length ? { motivos_bloqueio: p.motivos } : {}),
    };
    item.posologia_registrada = registroDeInclusaoComFonteDaDose({ fonte: 'digitada', texto: `${p.dose} ${p.frequencia}`, campos_padrao: ['via'] });
    setRxItems(prev => [...prev, comQuantidade(item, item)]);
    toast.success(`${selectedDrug.molecula} adicionado com posologia digitada pelo prescritor`);
    setSelectedDrug(null); setSearchQuery(''); setCustomDose(''); setCustomDoseFonte(null); setCalcResult([]);
  }, [selectedDrug, selectedBrand, selectedConcentration, doseAdulto, idadeAnos, extrasDoItem]);

  const temContraceptivo = [...rxItems.map(i => ({ molecula: i.molecula, texto: `${i.nome_comercial} ${i.concentracao}`, via: i.via, forma: i.forma_farmaceutica })), ...patient.em_uso.split(/[,;\n]/).map(s => ({ molecula: reconhecerMarca(s.trim())?.molecula ?? s, texto: s }))].some(i => metodoContraceptivo(i) !== null);

  /** Criança com dose digitada enquanto o cálculo estava bloqueado: a emissão pede o motivo por escrito. */
  const dadosApixabana = { idade: idadeAnos, peso: Number(patient.peso) || undefined, creatinina: Number(patient.creatinina) || undefined, clcr: crclResult?.crcl };
  const criancaSemPeso = idadeAnos !== undefined && idadeAnos < 18 && !(Number(patient.peso) > 0) && rxItems.length > 0;
  /** Só informa: não entra em `alertasManuais`, que exige justificativa. */
  const notasDeDose: QuickSafetyAlert[] = rxItems.flatMap(i => {
    const nota = i.entidade_id === 'edoxabana' ? notaEdoxabana({ esquema: i.esquema, clcr: crclResult?.crcl }) : null;
    return nota ? [{ id: `nota-${i.id}`, tipo: 'dose', severidade: 'warning', titulo: `${i.molecula}: função renal alta`, descricao: nota, acao: 'Avalie outro anticoagulante.' } as QuickSafetyAlert] : [];
  });
  const alertasManuais: QuickSafetyAlert[] = [...(criancaSemPeso ? [{ id: 'crianca-sem-peso', tipo: 'dose', severidade: 'danger', titulo: 'Menor de 18 anos sem peso informado', descricao: 'Sem o peso, o sistema não confere a dose para a criança.', acao: 'Informe o peso ou justifique.' } as QuickSafetyAlert] : []), ...rxItems.flatMap(i => {
    const aviso = i.entidade_id === 'apixabana' ? avisoApixabana({ ...dadosApixabana, esquema: i.esquema })
      : i.entidade_id === 'edoxabana' ? avisoEdoxabana({ ...dadosApixabana, esquema: i.esquema, medicamentosEmUso: [...rxItems.map(x => x.molecula), ...patient.em_uso.split(/[,;\n]/).map(s => reconhecerMarca(s.trim())?.molecula ?? s)] }) : null;
    return aviso ? [{ id: `criterio-${i.id}`, tipo: 'dose', severidade: 'danger', titulo: `Confira a dose: ${i.molecula} ${i.dose}`, descricao: aviso, acao: 'Troque o esquema ou justifique.' } as QuickSafetyAlert] : [];
  }), ...rxItems.filter(i => i.motivos_bloqueio?.length).map(i => ({
    id: `dose-manual-${i.id}`, tipo: 'dose', severidade: 'danger', titulo: `${i.molecula}: dose escrita à mão com o cálculo bloqueado`,
    descricao: `Dose escrita: ${i.dose}, ${i.frequencia}. Motivo do bloqueio: ${i.motivos_bloqueio!.map(m => m.replace(/^🚨\s*/, '')).join(' ')}`,
    acao: 'Confira a dose para o peso e a idade antes de emitir.',
  }) as QuickSafetyAlert)];
  const pesoSuspeito = pesoImplausivel(idadeAnos, Number(patient.peso));
  const faltaNoPerfil = faltasDoMedico(medico);

  const pacienteReceita = useMemo(() => ({
    nome: patient.nome, idade: idadeTexto, diagnostico: patient.diagnostico, cpf: patient.cpf, endereco: patient.endereco,
    sexo: patient.sexo === 'F' ? 'Feminino' : patient.sexo === 'M' ? 'Masculino' : undefined,
  }), [patient.nome, patient.diagnostico, patient.cpf, patient.endereco, patient.sexo, idadeTexto]);
  const pendencias = validarReceita({ medico, paciente: pacienteReceita, itens: rxItems });
  const [mostrarPendencias, setMostrarPendencias] = useState(false);
  // Alergias, medicamentos em uso, orientações e retorno também contam: mudou, é outra emissão.
  const assinatura = JSON.stringify([pacienteReceita, rxItems, medico, patient.alergias_status, patient.alergias, patient.em_uso, patient.potassio, patient.gestante, patient.lactante, patient.condicoes, patient.fumante, patient.cigarros, patient.pas, patient.pad, patient.semanas_parto, orientacoes, retorno]);
  const jaEmitida = emissao?.assinatura === assinatura ? emissao : null;

  /** RM-108: sem médico, paciente ou item completo a receita não é gerada, e a tela lista o que falta. */
  const gerarReceita = () => {
    setMostrarPendencias(true);
    if (pendencias.length > 0) { toast.error(`Complete antes de gerar a receita. ${pendencias[0].mensagem}`, { duration: 9000 }); return; }
    setShowPrint(true);
  };

  /** Registra a receita pelo mesmo caminho da consulta: histórico, pendências locais e envio ao servidor. */
  const registrarEmissao = (justificativas: AlertaJustificado[]) => {
    const em = new Date().toISOString();
    const prescricao: Prescription = {
      id: newIdempotencyKey(), tipo: tipoLegado(rxItems), data_emissao: em, emitida: true, medico,
      paciente: { nome: patient.nome.trim(), idade: idadeTexto || undefined, sexo: pacienteReceita.sexo, cpf: patient.cpf || undefined, endereco: patient.endereco || undefined },
      itens: rxItems.map(itemParaConsulta), diagnostico: patient.diagnostico || undefined,
      ...(orientacoes.trim() ? { orientacoes_gerais: orientacoes.trim() } : {}), ...(retorno.trim() ? { retorno: retorno.trim() } : {}),
      ...(justificativas.length ? { alertas_justificados: justificativas } : {}),
    };
    dispatch({ type: 'NEW_CONSULTATION', payload: { id: newIdempotencyKey(), status: 'concluida', data: em, paciente_nome: patient.nome.trim(), prescricao } });
    setEmissao({ assinatura, em, justificativas });
    if (!auth?.currentUser) toast.warning('Você não entrou na sua conta: esta receita some do histórico ao recarregar a página.', { duration: 9000 });
    else if (prescricao.itens.some(i => !i.dose_estruturada)) toast.warning('Receita guardada só neste dispositivo: uma das doses não pôde ser convertida para o formato do servidor. Veja em Prescrições.', { duration: 9000 });
  };

  // ── Remove item ───────────────────────────────────────────
  const removeItem = (id: string) => {
    setRxItems(prev => prev.filter(i => i.id !== id));
  };

  const updateItem = (id: string, field: keyof RxItem, value: string | boolean) => {
    // RM-107.1.1-E2 (F3c): o valor gravado é o mesmo de antes; só a proveniência é atualizada (invalida avaliação se a posologia mudou).
    setRxItems(prev => prev.map(i => i.id === id
      ? comQuantidade(i, { ...i, ...(field === 'uso_continuo' && value === true && !i.duracao ? { duracao: 'Uso contínuo' } : {}), ...(field === 'duracao' ? { uso_continuo: value === 'Uso contínuo' } : {}), [field]: value, posologia_registrada: registrarEdicaoPosologica(i.posologia_registrada, field, i[field], value) })
      : i));
  };

  // ── Save favorite ─────────────────────────────────────────
  const saveFavorite = () => {
    if (rxItems.length === 0) return;
    const nome = prompt('Nome do protocolo favorito:');
    if (!nome) return;
    const fav: FavoriteProtocol = {
      id: Date.now().toString(),
      nome,
      descricao: patient.diagnostico || '',
      itens: rxItems,
      criado_em: new Date().toISOString(),
    };
    // RM-107.1.1-E2: a proveniência é só em memória da prescrição atual — nunca entra nos favoritos (memória ou localStorage).
    const updated = [...favorites, { ...fav, itens: fav.itens.map(i => semRegistroParaPersistir({ ...i, aviso_medico: undefined, motivos_bloqueio: undefined })) }];
    setFavorites(updated);
    localStorage.setItem('prescreve-ai-favoritos', JSON.stringify(updated));
    toast.success(`Protocolo "${nome}" salvo`);
  };

  /**
   * RM-105.2.2: aplica o protocolo. Com `descartar`, antes limpa TODOS os dados clínicos da sessão anterior
   * (paciente, contexto, alergias, resultado da avaliação) para que nada de um paciente seja tomado como de outro.
   * O protocolo traz somente itens; a avaliação é recalculada pelo efeito de segurança.
   */
  const aplicarProtocolo = (fav: FavoriteProtocol, descartar: boolean) => {
    if (descartar) {
      setPatient(BLANK_PATIENT);
      setCrclResult(null);
      setSafetyResult(null);
      setAvaliadoEm(null);
    }
    setRxItems(fav.itens);
    setTrocaPendente(null);
    setProtocoloRecuperado({ nome: fav.nome, criadoEm: fav.criado_em, semId: fav.itens.filter(i => !i.entidade_id).length, descartou: descartar });
    setActiveTab('prescricao');
    toast.success(`Protocolo "${fav.nome}" carregado`);
  };

  const loadFavorite = (fav: FavoriteProtocol) => {
    // Há dados clínicos de um paciente na sessão? Pede confirmação ANTES de qualquer descarte.
    if (dadosClinicosPreenchidos(patient).length > 0 || patient.cpf.trim() || patient.endereco.trim()) {
      setTrocaPendente(fav);
      setActiveTab('favoritos');
      return;
    }
    aplicarProtocolo(fav, false);
  };

  /** Tudo em branco para o próximo paciente. Pede confirmação se a receita atual ainda não foi emitida. */
  const novoPaciente = () => {
    if (rxItems.length > 0 && !jaEmitida && !window.confirm('A receita atual ainda não foi emitida. Apagar e começar outro paciente?')) return;
    setPatient(BLANK_PATIENT); setRxItems([]); setOrientacoes(''); setRetorno(''); setEmissao(null); setProtocoloRecuperado(null);
    setMostrarPendencias(false); setSelectedDrug(null); setSearchQuery(''); setPatientExpanded(true); setActiveTab('prescricao');
  };

  const deleteFavorite = (id: string) => {
    const updated = favorites.filter(f => f.id !== id);
    setFavorites(updated);
    localStorage.setItem('prescreve-ai-favoritos', JSON.stringify(updated));
  };

  // ── IMC + BSA ──────────────────────────────────────────────
  const bmi = useMemo(() => {
    if (!patient.peso || !patient.altura) return null;
    return calcIMC(Number(patient.peso), Number(patient.altura));
  }, [patient.peso, patient.altura]);

  const bsa = useMemo(() => {
    if (!patient.peso || !patient.altura) return null;
    return calcBSA(Number(patient.peso), Number(patient.altura));
  }, [patient.peso, patient.altura]);

  // ── Renal adjustment for selected drug ───────────────────
  const renalAdj = useMemo(() => {
    if (!selectedDrug || !crclResult) return null;
    return getAdjustmentForCrCl(selectedDrug.ajuste_renal, crclResult.crcl);
  }, [selectedDrug, crclResult]);

  // ── Beers criteria ────────────────────────────────────────
  const beersAlert = useMemo(() => {
    if (!selectedDrug || !(idadeRes.estado === 'informada' && idadeRes.idade.idoso)) return null;
    return checkBeersCriteria(selectedDrug.molecula);
  }, [selectedDrug, idadeRes]);

  // ── mL conversion ────────────────────────────────────────
  const mlConversion = useMemo(() => {
    if (!convMg || !convConc) return null;
    return convertDose(Number(convMg), 'mg_to_mL', Number(convConc));
  }, [convMg, convConc]);

  const recentes = (state.consultations ?? []).filter(c => c.prescricao).slice(0, 5);

  // ── Critical alerts count ─────────────────────────────────
  const criticalCount = alertasGraves(safetyResult).length;

  return (
    <AppShell>
      <div className="p-4 md:p-6 max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-600 to-purple-700 rounded-xl flex items-center justify-center shadow-sm">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Prescrição Rápida</h1>
              <p className="text-xs text-slate-500">Prescritor inteligente — sem necessidade de consulta completa</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" className="gap-1" onClick={novoPaciente}><User className="w-3.5 h-3.5" />Novo paciente</Button>
            {rxItems.length > 0 && (
              <>
                <Button variant="outline" size="sm" className="gap-1" onClick={saveFavorite}>
                  <Star className="w-3.5 h-3.5 text-yellow-500" />
                  Salvar protocolo
                </Button>
                <Button size="sm" className="bg-violet-600 hover:bg-violet-700 gap-1" onClick={gerarReceita}>
                  <Printer className="w-3.5 h-3.5" />
                  Gerar receita
                </Button>
              </>
            )}
          </div>
        </div>

        {faltaNoPerfil.length > 0 && (
          <p role="alert" data-testid="aviso-perfil-rapida" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            Complete antes de emitir receita: {faltaNoPerfil.join(', ')}. <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link>. O que você digitar aqui continua quando voltar.
          </p>
        )}

        {/* Paciente — Collapsible */}
        <Card className="mb-4 border-violet-100">
          <CardHeader
            className="py-3 cursor-pointer"
            onClick={() => setPatientExpanded(!patientExpanded)}
          >
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <User className="w-4 h-4 text-violet-600" />
                Dados do Paciente
                {patient.nome && <span className="font-normal text-slate-500">— {patient.nome}{idadeTexto ? `, ${idadeTexto}` : ''}{patient.sexo ? ` (${patient.sexo})` : ''}{patient.peso ? `, ${patient.peso} kg` : ''}</span>}
              </CardTitle>
              {patientExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </div>
          </CardHeader>

          {patientExpanded && (
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-3">
                <div className="col-span-2">
                  <Label className="text-xs text-slate-600">Nome do paciente</Label>
                  <Input className="mt-1 h-8 text-sm" placeholder="Nome completo" value={patient.nome} onChange={e => setPatient(p => ({ ...p, nome: e.target.value }))} />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-slate-600">Idade (valor e unidade)</Label>
                  <div className="mt-1 flex gap-1">
                    <Input className="h-8 w-20 text-sm" placeholder="valor" type="number" min={0} data-testid="idade-valor" value={patient.idade} onChange={e => setPatient(p => ({ ...p, idade: e.target.value }))} />
                    <Select value={patient.idade_unidade} onValueChange={v => setPatient(p => ({ ...p, idade_unidade: v as UnidadeIdade }))}>
                      <SelectTrigger className="h-8 w-28 text-xs" data-testid="idade-unidade"><SelectValue>{patient.idade_unidade ? ROTULO_UNIDADE[patient.idade_unidade] : 'unidade'}</SelectValue></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dias">Dias</SelectItem>
                        <SelectItem value="meses">Meses</SelectItem>
                        <SelectItem value="anos">Anos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {patient.idade.trim() !== '' && (
                    <p data-testid="idade-interpretacao" data-idade-estado={idadeRes.estado} className={`mt-1 text-[11px] ${idadeRes.estado === 'informada' ? 'text-slate-500' : 'text-red-600'}`}>
                      {idadeRes.estado === 'informada'
                        ? `Interpretada como ${idadeTexto} (≈ ${Number(idadeRes.idade.anos.toFixed(4))} anos; faixa ${idadeRes.idade.faixa})`
                        : idadeRes.estado === 'invalida' ? idadeRes.detalhe : ''}
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Sexo</Label>
                  <Select value={patient.sexo} onValueChange={v => setPatient(p => ({ ...p, sexo: v as 'M' | 'F' }))}>
                    <SelectTrigger className="mt-1 h-8 text-sm">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Masculino</SelectItem>
                      <SelectItem value="F">Feminino</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Peso (kg)</Label>
                  <Input className="mt-1 h-8 text-sm" placeholder="kg" type="number" value={patient.peso} onChange={e => setPatient(p => ({ ...p, peso: e.target.value }))} />
                  {pesoSuspeito && <p role="alert" data-testid="peso-suspeito" className="mt-1 text-[11px] text-red-700">Confira o peso: {patient.peso} kg não combina com a idade informada.</p>}
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Altura (cm)</Label>
                  <Input className="mt-1 h-8 text-sm" placeholder="cm" type="number" value={patient.altura} onChange={e => setPatient(p => ({ ...p, altura: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div>
                  <Label className="text-xs text-slate-600">Creatinina (mg/dL)</Label>
                  <Input className="mt-1 h-8 text-sm" placeholder="ex.: 1,0" type="number" value={patient.creatinina} onChange={e => setPatient(p => ({ ...p, creatinina: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="pr-potassio" className="text-xs text-slate-600">Potássio (mEq/L)</Label>
                  <Input id="pr-potassio" className="mt-1 h-8 text-sm" type="number" value={patient.potassio} onChange={e => setPatient(p => ({ ...p, potassio: e.target.value }))} />
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Child-Pugh</Label>
                  <Select value={patient.child_pugh || ''} onValueChange={v => setPatient(p => ({ ...p, child_pugh: v as '' | 'A' | 'B' | 'C' }))}>
                    <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="—">—</SelectItem>
                      <SelectItem value="A">A</SelectItem>
                      <SelectItem value="B">B</SelectItem>
                      <SelectItem value="C">C</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label className="text-xs text-slate-600">Diagnóstico / Hipótese</Label>
                  <Input className="mt-1 h-8 text-sm" placeholder="Opcional" value={patient.diagnostico} onChange={e => setPatient(p => ({ ...p, diagnostico: e.target.value }))} />
                </div>
                <div className="col-span-2 flex items-end gap-3 pb-0.5">
                  <div>
                    <Label className="text-xs text-slate-600">Gestante</Label>
                    <Select value={patient.gestante || 'nao_informado'} onValueChange={v => setPatient(p => ({ ...p, gestante: v === 'nao_informado' ? '' : (v as 'sim' | 'nao') }))}>
                      <SelectTrigger className="mt-1 h-8 w-28 text-xs" data-testid="gestante-select"><SelectValue>{ROTULO_TRI[patient.gestante || 'nao_informado']}</SelectValue></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nao_informado">Não informado</SelectItem>
                        <SelectItem value="nao">Não</SelectItem>
                        <SelectItem value="sim">Sim</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-slate-600">Lactante</Label>
                    <Select value={patient.lactante || 'nao_informado'} onValueChange={v => setPatient(p => ({ ...p, lactante: v === 'nao_informado' ? '' : (v as 'sim' | 'nao') }))}>
                      <SelectTrigger className="mt-1 h-8 w-28 text-xs" data-testid="lactante-select"><SelectValue>{ROTULO_TRI[patient.lactante || 'nao_informado']}</SelectValue></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nao_informado">Não informado</SelectItem>
                        <SelectItem value="nao">Não</SelectItem>
                        <SelectItem value="sim">Sim</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {/* IMC + CrCl inline */}
                <div className="col-span-2 flex flex-wrap items-end gap-2 text-xs md:col-span-6">
                  {bmi && <span className="bg-slate-100 px-2 py-1 rounded text-slate-600">IMC: <strong>{bmi.imc}</strong></span>}
                  {bsa && <span className="bg-slate-100 px-2 py-1 rounded text-slate-600">SC: <strong>{bsa.bsa} m²</strong></span>}
                  {crclResult && (
                    <span className={`px-2 py-1 rounded font-medium ${crclResult.crcl >= 60 ? 'bg-green-100 text-green-700' : crclResult.crcl >= 30 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                      CrCl: {crclResult.crcl} mL/min ({crclResult.ckd_stage})
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 md:grid-cols-6 gap-3">
                <div className="col-span-2">
                  <Label htmlFor="pr-cpf" className="text-xs text-slate-600">CPF ou passaporte</Label>
                  <Input id="pr-cpf" className="mt-1 h-8 text-sm" placeholder="Obrigatório para controlados" value={patient.cpf} onChange={e => setPatient(p => ({ ...p, cpf: e.target.value }))} />
                </div>
                <div className="col-span-2 md:col-span-4">
                  <Label htmlFor="pr-endereco" className="text-xs text-slate-600">Endereço do paciente</Label>
                  <Input id="pr-endereco" className="mt-1 h-8 text-sm" value={patient.endereco} onChange={e => setPatient(p => ({ ...p, endereco: e.target.value }))} />
                </div>
              </div>

              <div className="mt-3">
                <Label htmlFor="pr-em-uso" className="text-xs text-slate-600">Medicamentos que o paciente já usa</Label>
                <Input id="pr-em-uso" className="mt-1 h-8 text-sm" placeholder="Separe por vírgula. Ex.: varfarina, losartana" value={patient.em_uso} onChange={e => setPatient(p => ({ ...p, em_uso: e.target.value }))} />
              </div>

              {temContraceptivo && (
                <fieldset className="mt-3 border-t border-slate-100 pt-3" data-testid="contraceptivo-bloco">
                  <legend className="text-xs font-medium text-slate-700">Anticoncepcional: dados que mudam a segurança</legend>
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                    <div>
                      <Label htmlFor="pr-fumante" className="text-xs text-slate-600">Fumante</Label>
                      <select id="pr-fumante" className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs" value={patient.fumante} onChange={e => setPatient(p => ({ ...p, fumante: e.target.value as PatientInfo['fumante'] }))}>
                        <option value="">Não informado</option><option value="nao">Não</option><option value="sim">Sim</option>
                      </select>
                    </div>
                    {([['cigarros', 'Cigarros por dia'], ['pas', 'PA sistólica'], ['pad', 'PA diastólica'], ['semanas_parto', 'Semanas pós-parto']] as const).filter(([k]) => k !== 'cigarros' || patient.fumante === 'sim').map(([k, rotulo]) => (
                      <div key={k}>
                        <Label htmlFor={`pr-${k}`} className="text-xs text-slate-600">{rotulo}</Label>
                        <Input id={`pr-${k}`} className="mt-1 h-8 text-sm" type="number" min={0} value={patient[k]} onChange={e => setPatient(p => ({ ...p, [k]: e.target.value }))} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                    {CONDICOES_MEC.map(c => (
                      <label key={c.id} className="flex items-start gap-2 text-xs text-slate-700">
                        <input type="checkbox" className="mt-0.5" checked={patient.condicoes.includes(c.id)} onChange={e => setPatient(p => ({ ...p, condicoes: e.target.checked ? [...p.condicoes, c.id] : p.condicoes.filter(x => x !== c.id) }))} />
                        {c.rotulo}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              {/* RM-105.2 — Alergias com estado explícito (ausência de informação ≠ ausência de alergia) */}
              <div className="mt-3 border-t border-slate-100 pt-3" data-testid="alergias-bloco">
                <div className="flex items-center gap-3">
                  <Label className="text-xs text-slate-600">Alergias</Label>
                  <Select value={patient.alergias_status} onValueChange={v => setPatient(p => ({ ...p, alergias_status: v as StatusAlergiasInformado }))}>
                    <SelectTrigger className="h-8 w-72 text-xs" data-testid="alergias-status"><SelectValue>{ROTULO_ALERGIAS[patient.alergias_status]}</SelectValue></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nao_informado">Não informado</SelectItem>
                      <SelectItem value="sem_alergias_conhecidas">Sem alergias conhecidas (informado)</SelectItem>
                      <SelectItem value="informadas">Alergias informadas</SelectItem>
                    </SelectContent>
                  </Select>
                  {patient.alergias_status === 'informadas' && (
                    <Button
                      size="sm" variant="outline" className="h-8 text-xs gap-1" data-testid="alergia-adicionar"
                      onClick={() => setPatient(p => ({ ...p, alergias: [...p.alergias, { id: Date.now().toString(), substancia: '', tipo: 'medicamento', gravidade: '', reacao: '', registrado_em: new Date().toISOString() }] }))}
                    >
                      <Plus className="w-3 h-3" />Adicionar alergia
                    </Button>
                  )}
                </div>
                {patient.alergias_status === 'informadas' && (
                  <div className="mt-2 space-y-2">
                    {patient.alergias.length === 0 && <p className="text-xs text-amber-700">Nenhuma alergia listada: adicione ao menos um registro ou altere o estado.</p>}
                    {patient.alergias.map(a => (
                      <div key={a.id} className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center" data-testid="alergia-linha">
                        <Input className="col-span-2 md:col-span-4 h-8 text-xs" placeholder="Substância / medicamento" value={a.substancia}
                          onChange={e => setPatient(p => ({ ...p, alergias: p.alergias.map(x => x.id === a.id ? { ...x, substancia: e.target.value } : x) }))} />
                        <Select value={a.tipo} onValueChange={v => setPatient(p => ({ ...p, alergias: p.alergias.map(x => x.id === a.id ? { ...x, tipo: v as TipoAlergia } : x) }))}>
                          <SelectTrigger className="w-full md:col-span-2 h-8 text-xs"><SelectValue>{ROTULO_TIPO[a.tipo]}</SelectValue></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="medicamento">Medicamento</SelectItem>
                            <SelectItem value="alimento">Alimento</SelectItem>
                            <SelectItem value="ambiental">Ambiental</SelectItem>
                            <SelectItem value="outro">Outro</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={a.gravidade || 'nao_informada'} onValueChange={v => setPatient(p => ({ ...p, alergias: p.alergias.map(x => x.id === a.id ? { ...x, gravidade: v === 'nao_informada' ? '' : (v as GravidadeAlergia) } : x) }))}>
                          <SelectTrigger className="w-full md:col-span-2 h-8 text-xs"><SelectValue>{ROTULO_GRAVIDADE[a.gravidade || 'nao_informada']}</SelectValue></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nao_informada">Gravidade n/i</SelectItem>
                            <SelectItem value="leve">Leve</SelectItem>
                            <SelectItem value="moderada">Moderada</SelectItem>
                            <SelectItem value="grave">Grave</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input className="md:col-span-3 h-8 text-xs" placeholder="Reação (opcional)" value={a.reacao}
                          onChange={e => setPatient(p => ({ ...p, alergias: p.alergias.map(x => x.id === a.id ? { ...x, reacao: e.target.value } : x) }))} />
                        <Button size="sm" variant="ghost" className="md:col-span-1 h-8 text-red-400 hover:text-red-600" aria-label="Remover alergia"
                          onClick={() => setPatient(p => ({ ...p, alergias: p.alergias.filter(x => x.id !== a.id) }))}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          )}
        </Card>

        {mostrarPendencias && pendencias.length > 0 && (
          <div role="alert" data-testid="pendencias-rapida" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
            <p className="font-semibold">Falta para gerar a receita:</p>
            <ul className="list-disc ml-4">{pendencias.map((p, i) => <li key={i}>{p.mensagem}</li>)}</ul>
            {pendencias.some(p => p.alvo === 'medico') && <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link>}
          </div>
        )}

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

          {/* ── Left: Search + Drug info ─────────────────────── */}
          <div className="min-w-0 lg:col-span-5 space-y-3">

            {/* Busca */}
            <Card className="border-violet-100">
              <CardContent className="pt-4 pb-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Buscar molécula, marca, classe... (ex: Losartana, Zart, IECA)"
                    className="pl-9 pr-4 text-sm"
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); if (e.target.value !== selectedDrug?.molecula) setSelectedDrug(null); }}
                  />
                  {searchQuery && (
                    <button onClick={() => { setSearchQuery(''); setSelectedDrug(null); setSearchResults([]); }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Resultados da busca */}
                {searchResults.length > 0 && !selectedDrug && (
                  <div className="mt-2 border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                    {searchResults.map(drug => {
                      const prefBrand = getBrandsForLab(drug, labPref)[0];
                      return (
                        <button
                          key={drug.id}
                          onClick={() => selectDrug(drug)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-violet-50 text-left border-b border-slate-100 last:border-0 transition-colors"
                        >
                          <div className="w-7 h-7 bg-violet-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Pill className="w-3.5 h-3.5 text-violet-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate first-letter:uppercase">{drug.molecula}</p>
                            <p className="text-xs text-slate-500 truncate">{drug.classe}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            {prefBrand && labPref !== 'sem_preferencia' && (
                              <p className="text-xs font-medium text-violet-700">{prefBrand.nome}</p>
                            )}
                            <p className="text-xs text-slate-400">{/[a-zµ]/i.test(drug.dose_adulto.habitual) ? drug.dose_adulto.habitual : `${drug.dose_adulto.habitual} ${drug.dose_adulto.unidade}`}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Navegação por especialidade: não filtra a busca por nome. */}
                <div className="mt-2">
                  <Label htmlFor="pr-especialidade" className="text-xs text-slate-600">Ver por especialidade</Label>
                  <select id="pr-especialidade" className="mt-1 h-8 w-full rounded-md border border-input bg-white px-2 text-xs" value={especialidade ?? ''}
                    onChange={e => setEspecialidade((e.target.value || null) as EspecialidadeCFM | null)}>
                    <option value="">Todas</option>
                    {ESPECIALIDADES_NAV.map(e => <option key={e.nome} value={e.nome}>{e.nome} ({e.total})</option>)}
                  </select>
                </div>
                {especialidade && !selectedDrug && searchQuery.length < 2 && (
                  <ul data-testid="lista-especialidade" className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                    {filtrarPorEspecialidade(TODOS_MEDICAMENTOS, especialidade).map(d => (
                      <li key={d.id} className="border-b border-slate-100 last:border-0">
                        <button type="button" onClick={() => selectDrug(d)} className="w-full px-3 py-2 text-left hover:bg-violet-50">
                          <span className="block text-sm font-semibold text-slate-900 first-letter:uppercase">{d.molecula}</span>
                          <span className="block text-xs text-slate-500">{d.classe}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {searchQuery.length >= 2 && searchResults.length === 0 && !selectedDrug && (
                  <div className="mt-2 py-2 text-center text-xs text-slate-600">
                    <p>Nenhum resultado para &quot;{searchQuery}&quot;</p>
                    {sugerirMedicamentos(searchQuery, 4).map(s => <button key={s.valor} type="button" className="mx-1 mt-1 text-brand underline" onClick={() => setSearchQuery(s.valor)}>{s.rotulo}</button>)}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Medicamento selecionado */}
            {selectedDrug && (
              <Card className="border-violet-200 bg-violet-50/30">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-sm font-bold text-violet-900 first-letter:uppercase">{selectedDrug.molecula}</CardTitle>
                      <p className="text-xs text-violet-600 mt-0.5">{selectedDrug.classe}</p>
                    </div>
                    <button onClick={() => { setSelectedDrug(null); setSearchQuery(''); }}
                      className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">

                  {/* Alertas especiais inline */}
                  {beersAlert && (
                    <Alert className="border-orange-200 bg-orange-50 py-2">
                      <AlertDescription className="text-xs text-orange-700">{beersAlert}</AlertDescription>
                    </Alert>
                  )}
                  {selectedDrug.alertas_especiais.filter(a => a.startsWith('⚠')).map((a, i) => (
                    <Alert key={i} className="border-yellow-200 bg-yellow-50 py-2">
                      <AlertDescription className="text-xs text-yellow-700">{a}</AlertDescription>
                    </Alert>
                  ))}

                  {/* Marca preferida */}
                  <div>
                    <p className="text-xs font-semibold text-slate-700 mb-1.5">
                      <Building2 className="w-3 h-3 inline mr-1" />
                      Marcas disponíveis
                      {labPref !== 'sem_preferencia' && <span className="text-violet-600 ml-1">(preferência: {LABORATORIOS[labPref]})</span>}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {getBrandsForLab(selectedDrug, labPref).map((brand, i) => (
                        <button
                          key={i}
                          onClick={() => { setMarcaTocada(selectedDrug.id); setSelectedBrand(brand); setSelectedConcentration(getPreferredConcentration(brand, selectedDrug, idadeAnos)); }}
                          className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                            selectedBrand?.nome === brand.nome
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                          }`}
                        >
                          {labCorresponde(brand, labPref) ? '★ ' : ''}{brand.nome}
                          <span className="opacity-60 ml-1">({brand.laboratorio})</span>
                        </button>
                      ))}
                    </div>

                    {/* Links para Biblioteca e Bulas — visível quando marca verificada */}
                    {selectedBrand?.produto_id && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link
                          href={`/biblioteca?q=${encodeURIComponent(selectedBrand.nome)}`}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-violet-50 border border-violet-200 text-violet-700 hover:bg-violet-100 transition-colors"
                          target="_blank"
                        >
                          <Library className="w-3 h-3" />
                          Ver na Biblioteca
                          <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                        </Link>
                        {selectedBrand.bula_profissional && (
                          <a
                            href={selectedBrand.bula_profissional}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 transition-colors"
                          >
                            <FileCheck className="w-3 h-3" />
                            Bula Profissional
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </a>
                        )}
                        {selectedBrand.bula_paciente && (
                          <a
                            href={selectedBrand.bula_paciente}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                          >
                            <FileText className="w-3 h-3" />
                            Bula Paciente
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Concentração */}
                  {selectedBrand && (
                    <div>
                      <p className="text-xs font-semibold text-slate-700 mb-1.5">Apresentação</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedBrand.concentracoes.map(c => (
                          <button key={c} onClick={() => setSelectedConcentration(c)}
                            className={`text-xs px-2.5 py-1 rounded border transition-all ${
                              selectedConcentration === c
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                            }`}
                          >{(() => { const a = apresentacoesDaMarca(selectedBrand).find(x => x.concentracao === c); return [a?.forma, c, a?.embalagem && `(${a.embalagem})`].filter(Boolean).join(' '); })()}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* RM-108: esquema posológico */}
                  {selectedDrug.esquemas && selectedDrug.esquemas.length > 0 && (
                    <div data-testid="esquemas">
                      <p className="text-xs font-semibold text-slate-700 mb-1.5">Indicação e esquema {esquemaIdx === null && <span className="text-amber-700">— escolha para calcular</span>}</p>
                      <div className="grid gap-1.5">
                        {selectedDrug.esquemas.map((e, i) => (
                          <button key={i} type="button" aria-pressed={esquemaIdx === i} onClick={() => {
                              setEsquemaIdx(i);
                              // A dose acompanha o esquema: antes o ataque de 300 mg continuava com os 75 mg da manutenção.
                              const d = interpretarDoseAdulto(e.habitual, e.unidade);
                              const pronta = idadeAnos !== undefined && idadeAnos >= 18 && d.calculavel && d.base === 'absoluta' && !d.total_do_dia && d.valor !== undefined;
                              const customDoseDoEsquema = d.calculavel ? `${String(d.valor).replace('.', ',')} ${d.unidade}` : '';
                              setCustomDose(pronta ? customDoseDoEsquema : ''); setCustomDoseFonte(pronta ? 'catalogo_dose_habitual' : null);
                              // Fluconazol 150 mg abria com a cápsula de 100 mg: usa a apresentação da mesma marca que fecha com a dose
                              const naoFecha = (c: string) => doseForaDaApresentacao({ dose: customDoseDoEsquema, concentracao: c, forma: formaParaConcentracao(selectedBrand ?? undefined, c) });
                              if (pronta && selectedConcentration && naoFecha(selectedConcentration)) {
                                const serve = selectedBrand?.concentracoes.find(c => !naoFecha(c));
                                if (serve) setSelectedConcentration(serve);
                              }
                              // Edoxabana 60 mg abria com o comprimido de 15 mg (4 comprimidos): prefere a apresentação igual à dose
                              const igual = pronta ? selectedBrand?.concentracoes.find(c => c.replace(/\s/g, '') === customDoseDoEsquema.replace(/\s/g, '')) : undefined;
                              if (igual) setSelectedConcentration(igual);
                            }}
                            className={`text-left text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${esquemaIdx === i ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}`}>
                            <span className="font-semibold">{e.rotulo}</span>
                            <span className="opacity-75"> · {e.habitual} {e.via} · {e.frequencias[0]}</span>
                          </button>
                        ))}
                      </div>
                      {esquema?.instrucoes && <p className="text-[11px] text-slate-600 mt-1">{esquema.instrucoes}</p>}
                      {esquema?.fonte && <p className="text-[10px] text-slate-400 mt-0.5">Fonte lida: {esquema.fonte}</p>}
                    </div>
                  )}

                  {/* Dose */}
                  <div className="grid grid-cols-2 gap-2">
                    <div hidden={!!patient.peso && idadeAnos !== undefined}>
                      <p className="text-xs font-semibold text-slate-700 mb-1">Dose</p>
                      <div className="flex items-center gap-1">
                        <Input className="h-8 text-sm" value={customDose}
                          onChange={e => { setCustomDose(e.target.value); setCustomDoseFonte('digitada'); }} placeholder="dose e unidade (ex.: 500 mg)" />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Habitual: {doseAdulto?.habitual} | Máx: {doseAdulto?.max}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-700 mb-1">Gestante/Lactante</p>
                      <p className={`text-xs font-medium ${GESTANTE_LABELS[selectedDrug.uso_gestante]?.color}`}>
                        Gestante: {GESTANTE_LABELS[selectedDrug.uso_gestante]?.label}
                      </p>
                      <p className={`text-xs ${GESTANTE_LABELS[selectedDrug.uso_lactante]?.color}`}>
                        Lactante: {GESTANTE_LABELS[selectedDrug.uso_lactante]?.label}
                      </p>
                    </div>
                  </div>

                  {/* Ajuste renal */}
                  {renalAdj && (
                    <div className="p-2 bg-blue-50 border border-blue-100 rounded-lg">
                      <p className="text-xs font-semibold text-blue-800">Ajuste Renal (CrCl {crclResult?.crcl} mL/min)</p>
                      <p className="text-xs text-blue-700 mt-0.5">{renalAdj}</p>
                    </div>
                  )}

                  {selectedDrug.contraindicacoes_rapidas.length > 0 && (
                    <div data-testid="contraindicacoes">
                      <p className="text-xs font-semibold text-red-700 mb-1">Contraindicações</p>
                      <ul className="list-disc pl-4 text-xs text-slate-700">{selectedDrug.contraindicacoes_rapidas.map((c, i) => <li key={i}>{c}</li>)}</ul>
                    </div>
                  )}
                  {/* Info colapsável */}
                  <button
                    onClick={() => setDrugInfoExpanded(!drugInfoExpanded)}
                    className="flex items-center gap-1 text-xs text-violet-600 hover:text-violet-800"
                  >
                    <BookOpen className="w-3 h-3" />
                    {drugInfoExpanded ? 'Ocultar informações' : 'Ver interações'}
                    {drugInfoExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>

                  {drugInfoExpanded && (
                    <div className="space-y-2 pt-1">
                      {selectedDrug.interacoes_importantes.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-orange-700 mb-1">Interações Principais</p>
                          <ul className="space-y-0.5">
                            {selectedDrug.interacoes_importantes.map((inter, i) => (
                              <li key={i} className="text-xs text-slate-600 flex items-start gap-1">
                                <span className={`flex-shrink-0 ${inter.severidade === 'contraindicado' ? 'text-red-500' : inter.severidade === 'grave' ? 'text-orange-500' : 'text-yellow-500'}`}>⇄</span>
                                <span><strong>{inter.com}</strong>: {inter.descricao}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Card de cálculo automático (sempre que idade + peso disponíveis) */}
                  {patient.peso && idadeAnos !== undefined ? (
                    <DoseCalcCard
                      key={`${selectedDrug.id}|${esquemaIdx}`}
                      drug={drugParaCalculo ?? selectedDrug}
                      concentracaoSelecionada={selectedConcentration || (selectedDrug.dose_adulto.habitual + ' ' + selectedDrug.dose_adulto.unidade)}
                      idadeAnos={idadeAnos}
                      pesoKg={Number(patient.peso)}
                      alturaM={patient.altura ? Number(patient.altura) / 100 : undefined}
                      crcl={crclResult?.crcl}
                      childPugh={patient.child_pugh || undefined}
                      gestante={patient.gestante === 'sim'}
                      lactante={patient.lactante === 'sim'}
                      onApply={applyDoseCalc}
                      onManual={aplicarManual}
                    />
                  ) : (
                    <>
                      <Button onClick={addToRx} disabled={(idadeAnos !== undefined && idadeAnos < 18) || !/\d/.test(customDose) || !/[a-zA-Zµ]/.test(customDose)} className="w-full bg-violet-600 hover:bg-violet-700 gap-2 h-9">
                        <Plus className="w-4 h-4" />
                        Adicionar à prescrição
                      </Button>
                      <p className="text-[10px] text-center text-slate-400">
                        {idadeAnos !== undefined && idadeAnos < 18 ? <strong className="text-red-700">Menor de 18 anos: informe o peso para continuar.</strong> : <>Preencha <strong>idade</strong> e <strong>peso</strong> para cálculo automático de dose</>}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Calculadora */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  Calculadora Farmacológica
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">

                {/* CrCl detalhado */}
                {crclResult && (
                  <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-lg">
                    <p className="text-xs font-semibold text-blue-800 mb-1">Clearance de Creatinina (Cockcroft-Gault)</p>
                    {crclResult.passo_a_passo.map((s, i) => (
                      <p key={i} className="text-[10px] text-blue-700 font-mono leading-relaxed">{s}</p>
                    ))}
                  </div>
                )}

                {/* IMC */}
                {bmi && (
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                    <span className="font-semibold text-slate-700">IMC: </span>
                    <span className="text-slate-600">{bmi.imc} kg/m² — {bmi.classificacao}</span>
                    {bsa && <span className="ml-3 text-slate-600">| SC: {bsa.bsa} m²</span>}
                  </div>
                )}

                {/* Conversor mg → mL */}
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1.5">Conversor: mg → mL</p>
                  <div className="flex items-center gap-2">
                    <div>
                      <Input className="h-7 text-xs w-20" placeholder="dose mg" value={convMg} onChange={e => setConvMg(e.target.value)} />
                    </div>
                    <span className="text-xs text-slate-400">÷</span>
                    <div>
                      <Input className="h-7 text-xs w-24" placeholder="conc. mg/mL" value={convConc} onChange={e => setConvConc(e.target.value)} />
                    </div>
                    <span className="text-xs text-slate-400">=</span>
                    {mlConversion && (
                      <span className="text-sm font-bold text-emerald-600">{mlConversion.resultado} mL</span>
                    )}
                  </div>
                  {mlConversion && (
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {mlConversion.passo_a_passo[0]}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Right: Prescrição + Segurança ─────────────────── */}
          <div className="min-w-0 lg:col-span-7 space-y-3">

            <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
              <TabsList className="flex w-full max-w-full justify-start overflow-x-auto md:grid md:grid-cols-4">
                <TabsTrigger value="prescricao" className="text-xs gap-1 text-slate-700 dark:text-slate-200">
                  <FileText className="w-3 h-3" />
                  Prescrição
                  {rxItems.length > 0 && (
                    <span className="bg-violet-600 text-white text-[9px] px-1.5 rounded-full ml-0.5">{rxItems.length}</span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="calculadora" className="text-xs gap-1 text-slate-700 dark:text-slate-200">
                  <Shield className="w-3 h-3" />
                  Segurança
                  {criticalCount > 0 && (
                    <span className="bg-red-500 text-white text-[9px] px-1.5 rounded-full ml-0.5">{criticalCount}</span>
                  )}
                  {coberturaIncompleta(safetyResult) && (
                    <span title="Verificação de segurança incompleta" className="bg-amber-500 text-white text-[9px] px-1.5 rounded-full ml-0.5">!</span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="favoritos" className="text-xs gap-1 text-slate-700 dark:text-slate-200">
                  <Star className="w-3 h-3" />
                  Favoritos
                  {favorites.length > 0 && (
                    <span className="bg-yellow-500 text-white text-[9px] px-1.5 rounded-full ml-0.5">{favorites.length}</span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="historico" className="text-xs gap-1 text-slate-700 dark:text-slate-200">
                  <History className="w-3 h-3" />
                  Histórico
                </TabsTrigger>
              </TabsList>

              {/* Prescrição */}
              <TabsContent value="prescricao" className="mt-3">
                {protocoloRecuperado && rxItems.length > 0 && (
                  <div data-testid="protocolo-recuperado" role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="font-semibold">Protocolo &quot;{protocoloRecuperado.nome}&quot; recuperado (salvo em {new Date(protocoloRecuperado.criadoEm).toLocaleDateString('pt-BR')})</p>
                    {protocoloRecuperado.descartou && <p className="mt-0.5" data-testid="dados-descartados">Os dados clínicos do paciente anterior (paciente, contexto e alergias) foram descartados.</p>}
                    <p className="mt-0.5">Apenas os itens da prescrição fazem parte do protocolo. Alergias, gestação, lactação, idade, função renal e a avaliação de segurança NÃO são recuperados: a avaliação foi refeita agora com os dados atuais da tela.{protocoloRecuperado.descartou ? '' : ' Confirme que os dados do paciente exibidos acima pertencem a este paciente.'}</p>
                    {safetyResult && safetyResult.cobertura_contextual.pendencias.length > 0 && (
                      <p className="mt-0.5" data-testid="a-preencher">Informações a preencher para este paciente: {safetyResult.cobertura_contextual.pendencias.map(p => ROTULO_CAMPO[p]).join(', ')}.</p>
                    )}
                    {protocoloRecuperado.semId > 0 && (
                      <p className="mt-0.5">{protocoloRecuperado.semId} item(ns) sem identificação de entidade (protocolo antigo): a identidade só é confirmada quando o nome corresponde a uma única entidade; reselecione o medicamento para confirmar.</p>
                    )}
                    <button type="button" className="mt-1 underline" onClick={() => setProtocoloRecuperado(null)}>Dispensar aviso</button>
                  </div>
                )}
                {rxItems.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
                    <Pill className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">Nenhum medicamento adicionado</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Use a busca para adicionar medicamentos</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {rxItems.map((item, idx) => (
                      <RxItemCard
                        key={item.id}
                        item={item}
                        idx={idx + 1}
                        onUpdate={updateItem}
                        onRemove={removeItem}
                      />
                    ))}

                    {criticalCount + alertasManuais.length > 0 && (
                      <button type="button" data-testid="alertas-na-prescricao" onClick={() => setActiveTab('calculadora')} className="w-full rounded-lg border-2 border-red-300 bg-red-50 p-3 text-left text-xs text-red-900">
                        <span className="block font-semibold">Alertas graves nesta receita (toque para ver)</span>
                        {[...alertasGraves(safetyResult), ...alertasManuais].map(a => <span key={a.id} className="block">{a.titulo}</span>)}
                      </button>
                    )}
                    <div className="grid gap-3 md:grid-cols-[1fr_12rem]">
                      <div><Label htmlFor="pr-orientacoes" className="text-xs text-slate-600">Orientações ao paciente</Label><Textarea id="pr-orientacoes" rows={2} className="mt-1 text-sm" value={orientacoes} onChange={e => setOrientacoes(e.target.value)} /></div>
                      <div><Label htmlFor="pr-retorno" className="text-xs text-slate-600">Retorno em</Label><Input id="pr-retorno" className="mt-1 h-8 text-sm" placeholder="Ex.: 4 semanas" value={retorno} onChange={e => setRetorno(e.target.value)} /></div>
                    </div>

                    {/* Botões de ação */}
                    <div className="flex gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-1 text-xs border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => { if (window.confirm('Retirar todos os medicamentos desta receita?')) { setRxItems([]); setProtocoloRecuperado(null); } }}
                      >
                        <Trash2 className="w-3 h-3" />
                        Retirar todos
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1 bg-violet-600 hover:bg-violet-700 gap-1 text-xs"
                        onClick={gerarReceita}
                      >
                        <Printer className="w-3 h-3" />
                        Gerar receita
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* Segurança */}
              <TabsContent value="calculadora" className="mt-3">
                <div className="space-y-2">
                  <SafetyCoverageNotice result={safetyResult} itensNaReceita={rxItems.length} />
                  <AlergiasNotice result={safetyResult} itensNaReceita={rxItems.length} />
                  {[...safetyAlerts, ...alertasGraves(safetyResult).filter(g => !safetyAlerts.some(a => a.id === g.id)), ...alertasManuais, ...notasDeDose].map(alert => {
                      const cfg = SEVERITY_CONFIG[alert.severidade];
                      return (
                        <div key={alert.id} className={`p-3 rounded-lg border ${cfg.color}`}>
                          <div className="flex items-start gap-2">
                            <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${cfg.icon}`} />
                            <div>
                              <p className="text-xs font-semibold text-slate-800">{alert.titulo}</p>
                              <p className="text-xs text-slate-600 mt-0.5">{alert.descricao}</p>
                              {rotuloAlertaNaoConfirmado(safetyResult, alert.id) && (
                                <p className="text-[11px] font-medium text-amber-700 mt-1" data-testid="alerta-entrada-nao-verificada">{rotuloAlertaNaoConfirmado(safetyResult, alert.id)}</p>
                              )}
                              {(() => {
                                const cl = descreverClassificacaoAlerta(safetyResult, alert.id);
                                return cl ? (
                                  <div className="mt-1 space-y-0.5" data-testid="alerta-classificacao" data-pendente={cl.pendente ? 'sim' : 'nao'}>
                                    <p className="text-[11px] font-semibold text-slate-700">{cl.rotulo}</p>
                                    {cl.detalhes.map((d, k) => <p key={k} className="text-[11px] text-slate-500">{d}</p>)}
                                  </div>
                                ) : null;
                              })()}
                              <p className="text-xs font-medium text-slate-700 mt-1">→ {alert.acao}</p>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ml-auto flex-shrink-0 ${cfg.icon} bg-white/50`}>
                              {cfg.label}
                            </span>
                          </div>
                        </div>
                      );
                  })}
                </div>
              </TabsContent>

              {/* Favoritos */}
              <TabsContent value="favoritos" className="mt-3">
                {trocaPendente && (
                  <div data-testid="troca-paciente" role="alertdialog" aria-label="Confirmar troca de protocolo" className="mb-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="font-semibold">Há dados clínicos preenchidos nesta sessão: {dadosClinicosPreenchidos(patient).join(', ')}.</p>
                    <p className="mt-1">Carregar o protocolo &quot;{trocaPendente.nome}&quot; vai DESCARTAR esses dados, as alergias e a avaliação de segurança atuais, e substituir a prescrição atual. Os dados do paciente não fazem parte do protocolo: serão pedidos de novo para o próximo paciente.</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" data-testid="confirmar-troca" className="rounded bg-amber-600 px-3 py-1 text-white" onClick={() => aplicarProtocolo(trocaPendente, true)}>Descartar dados e carregar</button>
                      <button type="button" data-testid="mesmo-paciente" className="rounded border border-amber-600 px-3 py-1" onClick={() => aplicarProtocolo(trocaPendente, false)}>É o mesmo paciente: manter os dados</button>
                      <button type="button" data-testid="cancelar-troca" className="rounded border border-amber-600 px-3 py-1" onClick={() => setTrocaPendente(null)}>Cancelar (manter a sessão atual)</button>
                    </div>
                  </div>
                )}
                {favorites.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">
                    <Star className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">Nenhum protocolo salvo</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Monte uma prescrição e clique em &quot;Salvar protocolo&quot;</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {favorites.map(fav => (
                      <div key={fav.id} className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="text-sm font-semibold text-slate-800">{fav.nome}</p>
                          <div className="flex gap-1">
                            <button onClick={() => loadFavorite(fav)} className="text-xs text-violet-600 hover:text-violet-800 font-medium px-2 py-0.5 bg-white rounded border border-violet-200">
                              Carregar
                            </button>
                            <button onClick={() => deleteFavorite(fav.id)} className="text-xs text-red-500 hover:text-red-700 px-1.5">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        {fav.descricao && <p className="text-xs text-slate-500 mb-1">{fav.descricao}</p>}
                        <div className="flex flex-wrap gap-1">
                          {fav.itens.map((item, i) => (
                            <span key={i} className="text-xs bg-white border border-yellow-200 px-2 py-0.5 rounded">
                              {item.molecula}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Salvo em {new Date(fav.criado_em).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Histórico: as mesmas prescrições da tela Prescrições */}
              <TabsContent value="historico" className="mt-3">
                <div className="p-4 border border-slate-200 rounded-xl text-sm text-slate-700 space-y-2">
                  <p className="flex items-center gap-2 font-medium"><History className="w-4 h-4" />Últimas receitas</p>
                  {recentes.length === 0 && <p className="text-xs text-slate-500">Nenhuma receita emitida ainda.</p>}
                  <ul className="text-xs space-y-1">
                    {recentes.map(c => <li key={c.id}>{new Date(c.data).toLocaleDateString('pt-BR')} · {c.paciente_nome} · {c.prescricao!.itens.map(i => i.medicamento).join(', ')}</li>)}
                  </ul>
                  <Link href="/prescricoes" className="text-xs underline">Ver todas em Prescrições</Link>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* ── Print Modal ───────────────────────────────────────── */}
      {showPrint && (
        <PrescriptionPrintPreview
          safetyResult={safetyResult}
          avaliadoEm={avaliadoEm}
          patient={pacienteReceita}
          items={rxItems.map(i => i.sem_marca ? { ...i, nome_comercial: '' } : i)}
          medico={medico}
          dataEmissao={jaEmitida?.em}
          justificativas={jaEmitida?.justificativas}
          orientacoes={orientacoes}
          retorno={retorno}
          alertasExtras={alertasManuais}
          onEmitir={registrarEmissao}
          bloqueioEmissao={auth?.cadastro?.pode_emitir === false ? 'Seu cadastro ainda não foi aprovado. A emissão fica liberada depois da conferência do CRM.' : null}
          avisoSeguranca={coberturaIncompleta(safetyResult) ? safetyResult?.mensagem ?? 'Verificação de segurança incompleta.' : null}
          onClose={() => setShowPrint(false)}
        />
      )}
    </AppShell>
  );
}

// ─── RX ITEM CARD ─────────────────────────────────────────────

function RxItemCard({
  item, idx, onUpdate, onRemove,
}: {
  item: RxItem;
  idx: number;
  onUpdate: (id: string, field: keyof RxItem, value: string | boolean) => void;
  onRemove: (id: string) => void;
}) {
  const cls = classificarItem(item);
  const fora = doseForaDaApresentacao({ dose: item.dose, concentracao: item.concentracao, forma: item.forma_farmaceutica });
  return (
    <Card className="border-slate-200">
      <CardContent className="pt-3 pb-3">
        <div className="flex items-start gap-2 mb-2">
          <span className="w-6 h-6 bg-violet-600 text-white text-xs rounded-full flex items-center justify-center font-bold flex-shrink-0">
            {idx}
          </span>
          <div className="flex-1">
            <p className="text-sm font-bold text-slate-900 first-letter:uppercase">{item.molecula}</p>
            <p className="text-xs text-slate-500">{(item.sem_marca ? [item.concentracao, 'sem marca na receita'] : [item.nome_comercial, item.laboratorio, item.concentracao]).filter(Boolean).join(' · ')}</p>
            {item.sem_marca && item.nome_comercial && item.nome_comercial !== item.molecula && <button type="button" className="text-xs text-brand underline" onClick={() => onUpdate(item.id, 'sem_marca', false)}>Imprimir a marca {item.nome_comercial}</button>}
            {(item.produto_id || item.bula_profissional || item.bula_paciente) && (
              <div className="flex flex-wrap gap-2 mt-1">
                {item.produto_id && (
                  <a href={`/biblioteca?q=${encodeURIComponent(item.nome_comercial || item.molecula)}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] text-violet-600 hover:underline">
                    <Library className="w-2.5 h-2.5" />Biblioteca
                  </a>
                )}
                {item.bula_profissional && (
                  <a href={item.bula_profissional} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 hover:underline">
                    <FileCheck className="w-2.5 h-2.5" />Bula Prof.
                  </a>
                )}
                {item.bula_paciente && (
                  <a href={item.bula_paciente} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 hover:underline">
                    <FileText className="w-2.5 h-2.5" />Bula Pac.
                  </a>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            {cls.tipo !== 'simples' && (
              <span data-testid="tipo-receita" className="text-[10px] bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-semibold">{REGRAS_TIPO[cls.tipo].rotulo}</span>
            )}
            <button onClick={() => onRemove(item.id)} aria-label="Remover medicamento" className="text-slate-500 hover:text-red-600 p-1">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {item.aviso_medico && <p className="mb-2 rounded border border-blue-200 bg-blue-50 p-2 text-xs text-blue-900" data-testid="aviso-medico">{item.aviso_medico} <span className="text-blue-700">(só para você; não é impresso)</span></p>}
        {cls.tipo !== 'simples' && REGRAS_TIPO[cls.tipo].aviso && <p className="mb-2 text-xs text-amber-900">{REGRAS_TIPO[cls.tipo].aviso}</p>}
        {fora && <p role="alert" className="mb-2 text-xs text-red-700">A dose de {item.dose} não se obtém com {item.concentracao}. Troque a apresentação ou a dose.</p>}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div>
            <Label className="text-[10px] text-slate-400">Dose</Label>
            <Input className="h-7 text-xs mt-0.5" value={item.dose}
              onChange={e => onUpdate(item.id, 'dose', e.target.value)} />
          </div>
          <div>
            <Label className="text-[10px] text-slate-400">Via</Label>
            <Select value={item.via} onValueChange={v => v && onUpdate(item.id, 'via', v)}>
              <SelectTrigger className="h-7 text-xs mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>{[...new Set([item.via, ...VIAS])].filter(Boolean).map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[10px] text-slate-400">Frequência</Label>
            <Select value={item.frequencia} onValueChange={v => v && onUpdate(item.id, 'frequencia', v)}>
              <SelectTrigger className="h-7 text-xs mt-0.5"><SelectValue /></SelectTrigger>
              <SelectContent>{[...new Set([item.frequencia, ...FREQUENCIAS])].filter(Boolean).map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[10px] text-slate-400">Duração</Label>
            <Select value={item.duracao} onValueChange={v => v && onUpdate(item.id, 'duracao', v)}>
              <SelectTrigger className={`h-7 text-xs mt-0.5 ${item.duracao || item.uso_continuo ? '' : 'border-red-400'}`}><SelectValue placeholder="definir" /></SelectTrigger>
              <SelectContent>{[...new Set([item.duracao, ...DURACOES])].filter(Boolean).map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
          <div>
            <Label htmlFor={`c-${item.id}`} className="text-[10px] text-slate-500">Concentração</Label>
            <Input id={`c-${item.id}`} className="h-7 text-xs mt-0.5" value={item.concentracao} onChange={e => onUpdate(item.id, 'concentracao', e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`f-${item.id}`} className="text-[10px] text-slate-500">Forma farmacêutica</Label>
            <Input id={`f-${item.id}`} className={`h-7 text-xs mt-0.5 ${item.forma_farmaceutica ? '' : 'border-red-400'}`} value={item.forma_farmaceutica} onChange={e => onUpdate(item.id, 'forma_farmaceutica', e.target.value)} />
          </div>
          <div>
            <Label htmlFor={`q-${item.id}`} className="text-[10px] text-slate-500">Quantidade</Label>
            <Input id={`q-${item.id}`} className={`h-7 text-xs mt-0.5 ${item.quantidade ? '' : 'border-red-400'}`} placeholder="Ex.: 30 comprimidos" value={item.quantidade ?? ''} onChange={e => onUpdate(item.id, 'quantidade', e.target.value)} />
            {quantidadesDaEmbalagem(embalagemDoItem(item)).filter(q => q !== item.quantidade).map(q => <button key={q} type="button" className="mr-2 mt-1 text-xs text-brand underline" onClick={() => onUpdate(item.id, 'quantidade', q)}>Usar 1 embalagem: {q}</button>)}
          </div>
        </div>

        {cls.classificacao.tipo === 'verificar' && (
          <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
            <label htmlFor={`t-${item.id}`} className="font-medium">Confirme o tipo de receita: </label>
            <select id={`t-${item.id}`} className="rounded border border-amber-400 bg-white p-1" value={item.tipo_receita_confirmado ?? ''} onChange={e => onUpdate(item.id, 'tipo_receita_confirmado', e.target.value)}>
              <option value="">Escolha</option>
              {TIPOS_CONFIRMAVEIS.map(t => <option key={t} value={t}>{REGRAS_TIPO[t].rotulo}</option>)}
            </select>
            <p className="mt-1">{cls.classificacao.motivo}</p>
          </div>
        )}

        <div className="mt-2">
          <Input
            className="h-7 text-xs"
            placeholder="Instruções especiais (opcional)"
            value={item.instrucoes}
            onChange={e => onUpdate(item.id, 'instrucoes', e.target.value)}
          />
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2 mt-2">
          <Switch
            checked={item.uso_continuo}
            onCheckedChange={v => onUpdate(item.id, 'uso_continuo', v)}
          />
          <span className="text-xs text-slate-500">Uso contínuo</span>
        </label>
      </CardContent>
    </Card>
  );
}
