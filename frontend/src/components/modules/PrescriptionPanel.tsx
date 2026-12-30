'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import type { Anamnesis, Prescription, PrescriptionItem } from '@/lib/types';
import { apresentacaoParaItem, chave, frascosDoItem, marcaPreferida, marcasDaMolecula, quantidadesDaEmbalagem, reconhecerMarca, sugerirMedicamentos, type ApresentacaoOpcao, type MarcaOpcao } from '@/lib/marcas';
import { useGuardarRascunho } from '@/lib/use-rascunho';
import { mapFrequenciaParaContrato, mapUnidadeParaContrato } from '@/lib/dose-calculator';
import { drugRepository } from '@/lib/pharma-core';
import {
  classificarItem, doseEstruturadaDoTexto, doseForaDaApresentacao, faltasDoMedico, formatarCrm, idadeEmAnos, itemDaConsulta, montarJustificativas,
  pacienteDaPrescricao, quantidadeDoItem, tipoLegado, validarReceita, type ReceitaMedico,
} from '@/lib/receita';
import { REGRAS_TIPO, TIPOS_CONFIRMAVEIS, type TipoReceita } from '@/lib/receita-controle';
import { duracaoDoPlano, escolhidosDoPlano, gravesDaReceita, motivoParaNaoPreencher, posologiaEmAberto, verificarPrescricao } from '@/lib/receita-fluxo';
import { AlertasDaPrescricao, JustificativaAlertas, PrescriptionPrintPreview } from './PrescriptionPrintPreview';
import { registroDeRecomendacaoTexto, registroDeInclusaoManual, registrarEdicaoPosologica, prepararItemParaStore, reconfirmarDoseEstruturada, doseEstruturadaDesatualizada } from '@/lib/prescricao-proveniencia';
import { avaliarIntegridadeDto } from '@/lib/posologia-consistencia';
import { registrarEventoSessao } from '@/lib/trilha-sessao-posologia';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { Switch } from '@/components/ui/switch';

import {
  FileText,
  Eye,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  CloudOff,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils';

interface PrescriptionPanelProps {
  onComplete: () => void;
  onConcluirSemReceita?: () => void;
}

/**
 * Estado REAL de persistência da prescrição no backend — nunca inferido do
 * estado local. Enquanto não houver confirmação do servidor, a prescrição
 * NÃO deve ser tratada pelo médico como "emitida"/persistida.
 */
function PrescriptionSyncBadge() {
  const { state, auth, retrySync } = useApp();
  const consultaId = state.activeConsultation?.id;
  const sync = state.activeConsultation?.sync?.prescricao;

  if (!auth.backendMode) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-slate-500">
        <CloudOff className="w-3.5 h-3.5" />
        {auth.demoMode
          ? 'MODO DEMONSTRAÇÃO — esta prescrição é simulada e nunca é enviada a um servidor real'
          : 'Modo local — backend não configurado; prescrição salva apenas neste dispositivo'}
      </div>
    );
  }
  if (!sync || sync.status === 'local') return null;

  if (sync.status === 'syncing') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-blue-600">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        Sincronizando com o servidor{sync.attempts > 1 ? ` (tentativa ${sync.attempts})` : ''}...
      </div>
    );
  }
  if (sync.status === 'synced') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-green-600">
        <Cloud className="w-3.5 h-3.5" />
        Prescrição confirmada no servidor
      </div>
    );
  }
  // failed — NUNCA sugerir que foi salva no servidor.
  return (
    <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-2 py-1.5">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      <span>
        Falha ao sincronizar com o servidor — a prescrição existe SÓ neste
        dispositivo até a sincronização ter sucesso.
        {sync.error ? ` (${sync.error})` : ''}
      </span>
      <button
        type="button"
        onClick={() => consultaId && void retrySync(consultaId)}
        className="ml-auto shrink-0 flex items-center gap-1 font-medium underline hover:no-underline"
      >
        <RefreshCw className="w-3 h-3" /> Tentar novamente
      </button>
    </div>
  );
}

const MAPEAR = { unidade: mapUnidadeParaContrato, frequencia: mapFrequenciaParaContrato };

/** Marca do catálogo com este nome, para esta molécula. */
const marcaDoCatalogo = (molecula: string, marca?: string): MarcaOpcao | undefined => marca ? marcasDaMolecula(molecula).find(m => chave(m.nome) === chave(marca)) : undefined;

/** Apresentações cadastradas da molécula (ou só da marca escolhida). */
function apresentacoesDe(molecula: string, marca?: string): ApresentacaoOpcao[] {
  if (!molecula.trim()) return [];
  const doCatalogo = marcaDoCatalogo(molecula, marca);
  if (doCatalogo) return doCatalogo.apresentacoes;
  const pares = drugRepository.getByActiveIngredient(molecula.trim()).flatMap(d => {
    const daMarca = marca && new Set(d.brands.filter(b => b.name.toLowerCase() === marca.toLowerCase()).map(b => b.brandId));
    // Sem embalagem cadastrada, a forma do repositório é presumida ("comprimido"): só a concentração é aproveitada.
    return d.presentations.filter(p => !daMarca || (p.brandId && daMarca.has(p.brandId))).map(p => ({ concentracao: p.concentration, forma: p.packaging ? p.form : '' }));
  });
  return pares.filter((p, i) => pares.findIndex(q => q.concentracao === p.concentracao && q.forma === p.forma) === i);
}

/** Quantidade calculada só com dose, apresentação, frequência e duração exatas; senão `''` e o médico digita. */
const quantidadeExata = (i: PrescriptionItem) => (doseEstruturadaDesatualizada(i) ? null : quantidadeDoItem(i) ?? frascosDoItem(i, embalagemDe(i))) ?? '';

const doseNaoFecha = (i: PrescriptionItem) => !!i.dose_estruturada && doseForaDaApresentacao({ dose: `${String(i.dose_estruturada.valor).replace('.', ',')} ${i.dose_estruturada.unidade}`, concentracao: i.concentracao, forma: i.forma_farmaceutica });

function embalagemDe(i: PrescriptionItem): string | undefined {
  return apresentacoesDe(i.medicamento, i.marca).find(a => a.concentracao === i.concentracao && a.forma === i.forma_farmaceutica)?.embalagem;
}

/** Marca e, quando só uma apresentação serve para a idade e a dose, a apresentação. Troca de marca descarta a apresentação que ela não tem. */
function comMarca(item: PrescriptionItem, marca: { nome: string; laboratorio?: string } | null, idade: number | undefined): PrescriptionItem {
  const lista = marca ? apresentacoesDe(item.medicamento, marca.nome) : [];
  const mantem = !marca || lista.length === 0 || lista.some(a => a.concentracao === item.concentracao && a.forma === item.forma_farmaceutica);
  const nova = mantem ? null : apresentacaoParaItem(lista, idade, item);
  const depois: PrescriptionItem = {
    ...item, marca: marca?.nome, laboratorio: marca?.laboratorio,
    ...(mantem ? {} : { concentracao: nova?.concentracao ?? '', forma_farmaceutica: nova?.forma ?? '' }),
  };
  return comQuantidade(item, item.concentracao && !mantem && nova?.concentracao !== item.concentracao
    ? { ...depois, posologia_registrada: registrarEdicaoPosologica(item.posologia_registrada, 'concentracao', item.concentracao, depois.concentracao) }
    : depois);
}

/** Refaz a quantidade apenas quando ela está vazia ou era a calculada pelo sistema. */
function comQuantidade(antes: PrescriptionItem, depois: PrescriptionItem): PrescriptionItem {
  if (depois.quantidade !== antes.quantidade || (antes.quantidade !== '' && antes.quantidade !== quantidadeExata(antes))) return depois;

  return { ...depois, quantidade: quantidadeExata(depois) };
}

/** Campo confirmado ao sair: completar "500 mg" letra a letra não conta como várias alterações da apresentação. */
function CampoAoSair({ id, valor, onConfirmar, lista, placeholder }: { id: string; valor: string; onConfirmar: (v: string) => void; lista: string[]; placeholder: string }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  return (
    <>
      <Input
        id={id} className="mt-1" list={`${id}-lista`} placeholder={placeholder} value={rascunho ?? valor}
        onChange={e => setRascunho(e.target.value)}
        onBlur={() => { if (rascunho !== null && rascunho.trim() !== valor) onConfirmar(rascunho.trim()); setRascunho(null); }}
      />
      <datalist id={`${id}-lista`}>{[...new Set(lista)].filter(Boolean).map(o => <option key={o} value={o} />)}</datalist>
    </>
  );
}

/** Marca comercial: lista do catálogo, com o laboratório preferido primeiro, ou texto livre. */
function CampoMarca({ item, preferencia, onMarca }: { item: PrescriptionItem; preferencia: string | undefined; onMarca: (m: { nome: string; laboratorio?: string } | null) => void }) {
  const [livre, setLivre] = useState(false);
  const marcas = marcasDaMolecula(item.medicamento, preferencia);
  const id = `marca-${item.id}`;
  if (livre || marcas.length === 0) return <CampoAoSair id={id} valor={item.marca ?? ''} placeholder="Opcional" lista={marcas.map(m => m.nome)} onConfirmar={v => { onMarca(v ? marcas.find(m => chave(m.nome) === chave(v)) ?? { nome: v } : null); setLivre(false); }} />;
  return (
    <select id={id} className="mt-1 h-9 w-full rounded-md border border-input bg-white px-2 text-sm" value={item.marca ?? ''}
      onChange={e => { if (e.target.value === '__outra') setLivre(true); else onMarca(marcas.find(m => m.nome === e.target.value) ?? null); }}>
      <option value="">Sem marca (genérico)</option>
      {item.marca && !marcas.some(m => m.nome === item.marca) && <option value={item.marca}>{item.marca}</option>}
      {marcas.map(m => <option key={m.nome} value={m.nome}>{m.nome} ({m.laboratorio})</option>)}
      <option value="__outra">Outra marca (escrever)</option>
    </select>
  );
}

/** "500 mg a cada 8 horas" ⇒ dose e frequência, só quando o texto inteiro diz isso e nada mais. Preenche os campos; quem confirma é o médico. */
export function doseEscrita(texto: string): { dose: string; frequencia: string } | null {
  const m = (texto ?? '').trim().match(/^(\d+(?:,\d+)?\s*(?:mg|mcg|g|ml|gotas?|ui|comprimidos?|c[áa]psulas?))\s*,?\s*(?:(?:VO|por via oral|via oral)\s*,?\s*)?(?:(?:a cada|de)\s+(\d{1,2})(?:\s+em\s+\2)?\s*h(?:oras?)?|(\d{1,2}\s*\/\s*\d{1,2}\s*h|\d\s*x\s*\/\s*dia))\.?$/i);
  return m ? { dose: m[1], frequencia: m[2] ? `${m[2]}/${m[2]}h` : m[3].replace(/\s/g, '') } : null;
}

/** Dose digitada pelo médico para item sem dose estruturada, ou com texto alterado depois dela. */
export function DefinirDose({ item, onDefinir }: { item: Pick<PrescriptionItem, 'id' | 'via'> & { posologia?: string }; onDefinir: (dose: string, frequencia: string) => void }) {
  const escrita = doseEscrita(item.posologia ?? '');
  const [dose, setDose] = useState(escrita?.dose ?? '');
  const [freq, setFreq] = useState(escrita?.frequencia ?? '');
  const pronta = doseEstruturadaDoTexto(dose, freq, item.via, MAPEAR) !== null;
  return (
    <div className="rounded-md border border-slate-300 bg-slate-50 p-2 text-xs text-slate-800 space-y-2" data-testid={`definir-dose-${item.id}`}>
      <p>Escreva a dose para registrar a prescrição no servidor. Sem ela, a prescrição fica só neste dispositivo.</p>
      <div className="flex flex-wrap items-end gap-2">
        <div><Label htmlFor={`dose-${item.id}`} className="text-xs">Dose por tomada</Label><Input id={`dose-${item.id}`} className="mt-1 w-32" placeholder="Ex.: 500 mg" value={dose} onChange={e => setDose(e.target.value)} /></div>
        <div><Label htmlFor={`freq-${item.id}`} className="text-xs">Frequência</Label><Input id={`freq-${item.id}`} className="mt-1 w-36" placeholder="Ex.: 8/8h" value={freq} onChange={e => setFreq(e.target.value)} /></div>
        <Button type="button" size="sm" variant="outline" disabled={!pronta} onClick={() => onDefinir(dose.trim(), freq.trim())}>Usar esta dose</Button>
      </div>
    </div>
  );
}

/** O que originou os itens vindos do plano: se mudar, eles são refeitos na volta. */
const baseDoPlano = (a: unknown, selecionados: unknown) => JSON.stringify([a ?? null, selecionados ?? null]);

/**
 * Texto final da posologia quando o médico escreve a dose por tomada: mantém o que ele já tinha escrito. `null` = o texto diz outra dose.
 */
export function textoComDose(texto: string, dose: string, frequencia: string): string | null {
  const junto = (s: string) => s.toLowerCase().replace(/\s/g, '');
  if (!texto) return `${dose}, ${frequencia}`;
  // Limite à esquerda: "5 mg" não está dentro de "25 mg".
  const alvo = junto(dose); const t = junto(texto);
  for (let p = t.indexOf(alvo); p >= 0; p = t.indexOf(alvo, p + 1)) if (!/[\d.,/]/.test(t[p - 1] ?? '')) return texto;
  return /\d\s*(?:mg|mcg|µg|g|ml|ui)\b/i.test(texto) ? null : `${dose}, ${frequencia}. ${texto}`;
}

export function PrescriptionPanel({ onComplete, onConcluirSemReceita }: PrescriptionPanelProps) {
  const { state, dispatch, auth } = useApp();
  const plano = state.activeConsultation?.plano_terapeutico;
  const anamnese = state.activeConsultation?.anamnese;
  const medico: ReceitaMedico = state.settings?.medico ?? { nome: '', crm: '' };
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [tentou, setTentou] = useState(false);
  const rascunho = state.activeConsultation?.rascunho;
  const base = baseDoPlano(anamnese, plano?.selecionados);
  const preferencia = plano?.preferencia_laboratorio && plano.preferencia_laboratorio !== 'sem_preferencia' ? plano.preferencia_laboratorio : state.settings?.preferencia_laboratorio;
  const nomeAoEntrar = useRef('');
  const [busca, setBusca] = useState('');
  const [textosJustificativa, setTextosJustificativa] = useState<Record<string, string>>(rascunho?.justificativas ?? {});
  const [confirmandoLocal, setConfirmandoLocal] = useState(false);
  const [prescricao, setPrescricao] = useState<Prescription>(() => {
    const guardada = rascunho?.prescricao;
    if (guardada && rascunho?.base === base) return { ...guardada, medico };
    // RM-108: só entram os medicamentos que o médico marcou no plano.
    const itens: PrescriptionItem[] = escolhidosDoPlano(plano).map(({ med: m, escolha }) => {
      const sugerida = (dose?: PrescriptionItem['dose_estruturada'], posologia = '') => {
        const a = escolha.marca ? apresentacaoParaItem(apresentacoesDe(m.molecula, escolha.marca), anamnese?.idade, { posologia, dose_estruturada: dose }) : null;
        return { concentracao: a?.concentracao ?? '', forma_farmaceutica: a?.forma ?? '' };
      };
      const base = {
        id: m.id, medicamento: m.molecula, ...sugerida(), quantidade: '', via: m.dose.via,
        ...(escolha.marca ? { marca: escolha.marca, laboratorio: escolha.laboratorio } : {}),
        ...duracaoDoPlano(m.dose.duracao),
      };
      if (motivoParaNaoPreencher(m, anamnese)) return { ...base, posologia: '', posologia_registrada: registroDeInclusaoManual({ texto: '', campos_padrao: ['via'] }) };
      // RM-36/RM-108: dose estruturada só quando o texto do plano é um valor único com unidade simples.
      // Antes, `parseFloat` transformava "1,6 mcg/kg/dia" em "1,6 mcg" e enviava ao servidor.
      const texto = /[a-zµ]/i.test(m.dose.dose_padrao) ? m.dose.dose_padrao : `${m.dose.dose_padrao} ${m.dose.unidade}`;
      const doseEstruturada = doseEstruturadaDoTexto(texto, m.dose.frequencia, m.dose.via, MAPEAR) ?? undefined;
      const item: PrescriptionItem = {
        ...base,
        ...sugerida(doseEstruturada, m.posologia_completa),
        posologia: m.posologia_completa,
        dose_estruturada: doseEstruturada,
        // RM-107.1.1-E2 (F2): texto de recomendação ⇒ não avaliada; nada é promovido nem inferido como confirmado.
        posologia_registrada: registroDeRecomendacaoTexto({
          texto: m.posologia_completa,
          dose: doseEstruturada,
        }),
      };
      return comQuantidade(item, item);
    });

    if (guardada) {
      // A anamnese ou as escolhas mudaram: itens do plano refeitos; o que o médico incluiu à mão e os dados da receita ficam.
      const doPlano = new Set(plano?.farmacologico.map(m => m.id));
      return { ...guardada, medico, diagnostico: plano?.diagnostico_selecionado ?? state.activeConsultation?.diagnostico_selecionado, itens: [...itens, ...guardada.itens.filter(i => !doPlano.has(i.id) && i.id.startsWith('m-'))] };
    }
    return {
      tipo: 'simples',
      paciente: {
        nome: state.activeConsultation?.paciente_nome ?? '',
        data_nascimento: anamnese?.data_nascimento,
        idade: anamnese?.idade === undefined ? undefined : `${anamnese.idade} anos`,
        sexo: anamnese?.sexo === 'F' ? 'Feminino' : anamnese?.sexo === 'M' ? 'Masculino' : undefined,
      },
      medico,
      itens,
      data_emissao: new Date().toISOString(),
      diagnostico: plano?.diagnostico_selecionado ?? state.activeConsultation?.diagnostico_selecionado,
    };
  });
  useGuardarRascunho(() => ({ prescricao, justificativas: textosJustificativa, base }));

  /** Nascimento e sexo corrigidos na receita também valem para os alertas e para a idade usada na dose. */
  const idadeAtual = idadeEmAnos(prescricao.paciente.data_nascimento) ?? anamnese?.idade;
  const sexoAtual = prescricao.paciente.sexo === 'Feminino' ? 'F' as const : prescricao.paciente.sexo === 'Masculino' ? 'M' as const : undefined;
  const contexto = useMemo<Anamnesis | undefined>(() => anamnese && ({
    ...anamnese, idade: idadeAtual, sexo: sexoAtual, ...(sexoAtual === 'M' ? { gestante: undefined, lactante: undefined } : {}),
  }), [anamnese, idadeAtual, sexoAtual]);
  const doPlano = new Map(escolhidosDoPlano(plano).map(({ med }) => [med.id, med]));
  /** Motivo pelo qual a dose do plano não serve para este paciente. */
  const avisoDoItem = (i: PrescriptionItem) => {
    const med = doPlano.get(i.id);
    return med && med.molecula === i.medicamento ? motivoParaNaoPreencher(med, contexto) : null;
  };

  const itensReceita = prescricao.itens.map(itemDaConsulta);
  const paciente = pacienteDaPrescricao(prescricao);
  const pendencias = [...validarReceita({ medico, paciente, itens: itensReceita }), ...prescricao.itens.filter(doseNaoFecha).map(i => ({ alvo: 'itens' as const, item_id: i.id, mensagem: `${i.medicamento}: a dose de ${i.dose_estruturada!.valor} ${i.dose_estruturada!.unidade} não se obtém com ${i.concentracao}. Troque a apresentação ou a dose.` }))];
  /** Texto do plano ainda intocado que oferece faixa ou alternativas: o médico precisa escolher. */
  const emAberto = (i: PrescriptionItem) => plano?.farmacologico.some(m => m.id === i.id && m.posologia_completa === i.posologia) === true && (posologiaEmAberto(i.posologia) || avisoDoItem(i) !== null);
  const abertas = prescricao.itens.filter(emAberto);
  const moleculas = JSON.stringify(prescricao.itens.map(i => i.medicamento));
  const seguranca = useMemo(() => verificarPrescricao(JSON.parse(moleculas) as string[], contexto), [moleculas, contexto]);
  const { exigem: graves, jaEmUso } = useMemo(() => gravesDaReceita(JSON.parse(moleculas) as string[], contexto), [moleculas, contexto]);
  const semEmissao = auth?.cadastro?.pode_emitir === false;

  const updateItem = (id: string, field: string, value: string | boolean | null) => {
    if (value === null) return;
    setConfirmandoLocal(false);   // qualquer alteração invalida uma decisão de finalização local pendente
    setPrescricao(prev => ({
      ...prev,
      // RM-107.1.1-E2 (F3c): valor gravado idêntico ao anterior; a proveniência é invalidada só se a posologia mudou.
      itens: prev.itens.map(item => item.id === id
        // Completar a apresentação que estava em branco não altera a dose; trocar uma já preenchida altera.
        ? comQuantidade(item, (field === 'concentracao' || field === 'forma_farmaceutica') && !item[field]
          ? { ...item, [field]: value }
          : { ...item, [field]: value, posologia_registrada: registrarEdicaoPosologica(item.posologia_registrada, field, (item as unknown as Record<string, unknown>)[field], value) })
        : item),
    }));
  };

  /** Dose e frequência digitadas pelo médico viram a dose estruturada do item. */
  const definirDose = (id: string, dose: string, frequencia: string) => {
    setConfirmandoLocal(false);
    const alvo = prescricao.itens.find(i => i.id === id);
    const texto = alvo && !emAberto(alvo) ? alvo.posologia.trim() : '';
    const conferir = textoComDose(texto, dose, frequencia);
    if (conferir === null) { toast.error('O texto da posologia diz outra dose. Corrija o texto ou a dose para ficarem iguais.'); return; }
    setPrescricao(prev => ({
      ...prev,
      itens: prev.itens.map(item => {
        if (item.id !== id) return item;
        const doseEstruturada = doseEstruturadaDoTexto(dose, frequencia, item.via, MAPEAR);
        if (!doseEstruturada) return item;
        const posologia = conferir;   // o que o médico já escreveu é mantido
        return comQuantidade(item, {
          ...item, posologia,
          dose_estruturada: doseEstruturada,
          posologia_registrada: { ...registroDeInclusaoManual({ texto: posologia }), dose: doseEstruturada },
        });
      }),
    }));
  };

  // RM-107.1.1-E2.2: reconfirmação explícita (ação do prescritor). Não recalcula nem edita o DTO e não promove a avaliação.
  const reconfirmarDose = (id: string) => {
    setConfirmandoLocal(false);
    setPrescricao(prev => ({
      ...prev,
      itens: prev.itens.map(item => item.id === id ? { ...item, posologia_registrada: reconfirmarDoseEstruturada(item.posologia_registrada) } : item),
    }));
  };

  const mudarItem = (id: string, f: (i: PrescriptionItem) => PrescriptionItem) => {
    setConfirmandoLocal(false);
    setPrescricao(prev => ({ ...prev, itens: prev.itens.map(i => i.id === id ? f(i) : i) }));
  };

  /** Ao sair do campo: marca digitada vira princípio ativo + marca; trocar de medicamento descarta marca, apresentação e dose do anterior. */
  const confirmarMedicamento = (item: PrescriptionItem) => {
    const antes = nomeAoEntrar.current.trim();
    const nome = item.medicamento.trim();
    if (nome === antes || !nome) return;
    const marcaDigitada = reconhecerMarca(nome);
    const molecula = marcaDigitada?.molecula ?? nome;
    const marca = marcaDigitada?.marca ?? marcaPreferida(molecula, preferencia);
    const tinhaDados = !!antes && [item.marca, item.concentracao, item.forma_farmaceutica, item.posologia, item.quantidade].some(Boolean);
    mudarItem(item.id, i => {
      const limpo: PrescriptionItem = tinhaDados
        ? { id: i.id, via: i.via, duracao: i.duracao, uso_continuo: i.uso_continuo, medicamento: molecula, marca: undefined, laboratorio: undefined, concentracao: '', forma_farmaceutica: '', quantidade: '', posologia: '', posologia_registrada: registroDeInclusaoManual({ texto: '', campos_padrao: ['via'] }) }
        : { ...i, medicamento: molecula };
      return marca && !limpo.marca ? comMarca(limpo, marca, idadeAtual) : limpo;
    });
    if (tinhaDados) toast.info('Medicamento trocado: marca, apresentação e dose do anterior foram retiradas.');
  };

  const escolherApresentacao = (id: string, a: ApresentacaoOpcao) => mudarItem(id, i => {
    if (i.concentracao === a.concentracao && i.forma_farmaceutica === a.forma) return i;
    const trocou = (i.concentracao !== '' && i.concentracao !== a.concentracao) || (i.forma_farmaceutica !== '' && i.forma_farmaceutica !== a.forma);
    // Quantidade em comprimidos não vale para frasco (e vice-versa): recomeça vazia ao trocar.
    const depois = { ...i, concentracao: a.concentracao, forma_farmaceutica: a.forma, ...(trocou ? { posologia_registrada: registrarEdicaoPosologica(i.posologia_registrada, 'concentracao', `${i.concentracao} ${i.forma_farmaceutica}`, `${a.concentracao} ${a.forma}`) } : {}) };
    return trocou ? { ...depois, quantidade: quantidadeExata(depois) } : comQuantidade(i, depois);
  });

  const addItem = () => {
    setPrescricao(prev => ({
      ...prev,
      itens: [
        ...prev.itens,
        {
          id: `m-${Date.now()}`,
          medicamento: '',
          concentracao: '',
          forma_farmaceutica: '',
          quantidade: '',
          posologia: '',
          via: 'Oral',
          duracao: '',
          uso_continuo: false,
          // RM-107.1.1-E2 (F3b): inclusão manual ⇒ sempre não avaliada; sem dose estruturada fabricada.
          posologia_registrada: registroDeInclusaoManual({ texto: '', campos_padrao: ['via'] }),
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setPrescricao(prev => ({ ...prev, itens: prev.itens.filter(i => i.id !== id) }));
  };


  // RM-107.1.1-E2.3: itens cuja dose estruturada é DIVERGENTE do texto editado e não foi reconfirmada (política central de integridade).
  const itensDivergentes = prescricao.itens.filter(doseEstruturadaDesatualizada);
  /** Sem dose estruturada o servidor não recebe a prescrição: o médico precisa saber antes de finalizar. */
  const itensSemDose = prescricao.itens.filter(i => !i.dose_estruturada);
  const itensRetidos = itensDivergentes.length + itensSemDose.length;

  // Finaliza de fato. "somenteLocal" só é true após a decisão EXPLÍCITA do prescritor de finalizar sem enviar o DTO divergente.
  const finalizar = async (somenteLocal: boolean) => {
    const emissao = new Date().toISOString();
    const justificados = montarJustificativas(graves, textosJustificativa, emissao);
    if (!justificados || pendencias.length > 0 || abertas.length > 0 || semEmissao) return;
    const consultaId = state.activeConsultation?.id;
    if (!consultaId) { toast.error('Este atendimento não está mais aberto nesta aba. Nada foi emitido. Copie o que precisar e abra o atendimento de novo.'); return; }
    setLoading(true);
    await new Promise(r => setTimeout(r, 300));
    // O registro nunca sai do estado local. Item com DTO divergente segue com a dose estruturada PRESERVADA e marcada (bloqueio_dto):
    // a sincronização a recusa. Texto e demais campos legados seguem inalterados.
    for (const item of prescricao.itens) {
      const bloqueado = doseEstruturadaDesatualizada(item);
      registrarEventoSessao({ tipo: 'finalizacao_local', consulta_id: consultaId, item_id: item.id, detalhe: bloqueado ? 'dto_divergente_nao_reconfirmado' : 'sem_bloqueio_de_dto' });
      if (bloqueado) registrarEventoSessao({ tipo: 'bloqueio_dto', consulta_id: consultaId, item_id: item.id, detalhe: avaliarIntegridadeDto(item).motivo });
    }
    dispatch({
      type: 'UPDATE_PRESCRIPTION',
      payload: {
        ...prescricao, itens: prescricao.itens.map(prepararItemParaStore), id: Date.now().toString(),
        medico, tipo: tipoLegado(itensReceita), data_emissao: emissao, emitida: true, ...(justificados.length ? { alertas_justificados: justificados } : {}),
      },
    });
    setLoading(false);
    setConfirmandoLocal(false);
    if (somenteLocal) {
      // Distinção explícita: finalizada LOCALMENTE ≠ registrada no servidor. Não afirma registro nem sincronização.
      toast.warning('Prescrição finalizada SOMENTE neste dispositivo. Ela NÃO será enviada ao servidor enquanto a dose estruturada divergente do texto não for reconfirmada ou a dose que falta não for escrita.', { duration: 10000 });
    } else {
      // Honesto quanto ao estado real: o dado só está confirmado localmente neste momento. A sincronização com o backend acontece em
      // seguida (ver AppProvider.sincronizarConsulta) — o resultado real é refletido pelo <PrescriptionSyncBadge>, nunca por este toast.
      toast.success('Prescrição registrada. Sincronizando com o servidor...');
    }
    onComplete();
  };

  const handleFinalize = async () => {
    setTentou(true);
    if (semEmissao) { toast.error('Seu cadastro ainda não foi aprovado. A emissão fica liberada depois da conferência do CRM.'); return; }
    if (pendencias.length > 0 || abertas.length > 0) { toast.error('Complete os campos indicados antes de finalizar.'); return; }
    if (!montarJustificativas(graves, textosJustificativa, '')) { toast.error('Escreva a justificativa de cada alerta grave ou retire o medicamento.'); return; }
    if (itensRetidos > 0) {
      // Nada é despachado: o estado local fica preservado no painel e o prescritor decide (reutilizar a estrutura anterior ou finalizar só localmente).
      setConfirmandoLocal(true);
      return;
    }
    await finalizar(false);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Prescrição Digital</h3>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreview(true)} disabled={prescricao.itens.length === 0} className="gap-2 text-xs">
            <Eye className="w-3 h-3" /> Pré-visualizar receita
          </Button>
        </div>
      </div>

      {preview && (
        <PrescriptionPrintPreview
          patient={paciente} items={itensReceita} medico={medico} onClose={() => setPreview(false)}
          safetyResult={seguranca} avaliadoEm={null} orientacoes={prescricao.orientacoes_gerais} retorno={prescricao.retorno}
          somenteVisualizar="A impressão é liberada depois de finalizar a prescrição."
        />
      )}

      <AlertasDaPrescricao resultado={seguranca} />
      {jaEmUso > 0 && <p className="text-xs text-slate-600" data-testid="alertas-ja-em-uso">{jaEmUso === 1 ? 'Um alerta grave é' : `${jaEmUso} alertas graves são`} entre medicamentos que o paciente já usa e não depende desta receita: não exige justificativa.</p>}

      {/* Edição da receita */}
      <div>
        <Card className="border-2 border-slate-200">
          <CardContent className="pt-6 space-y-6">
            {/* Cabeçalho da receita */}
            <div className="border-b border-slate-200 pb-4 flex justify-between items-start">
              <div>
                {faltasDoMedico(medico).length > 0 ? (
                  <p role="alert" data-testid="medico-incompleto" className="text-sm text-red-700">
                    Faltam seus dados: {faltasDoMedico(medico).join(', ')}. <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link>
                  </p>
                ) : (
                  <>
                    <p className="font-bold text-lg text-slate-900">{medico.nome}</p>
                    <p className="text-sm text-slate-600">{medico.especialidade}</p>
                    <p className="text-sm text-slate-600">{formatarCrm(medico)}</p>
                  </>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-medium text-slate-700">PRESCRIÇÃO MÉDICA</p>

                <p className="text-xs text-slate-500 mt-1">{formatDate(prescricao.data_emissao)}</p>
              </div>
            </div>

            {/* Dados do paciente */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-slate-500">Paciente</Label>
                <Input
                  className="mt-1"
                  value={prescricao.paciente.nome}
                  onChange={e => setPrescricao(prev => ({
                    ...prev,
                    paciente: { ...prev.paciente, nome: e.target.value },
                  }))}
                />
              </div>
              <div>
                <Label className="text-xs text-slate-500">Data de Nascimento</Label>
                <Input
                  type="date"
                  className="mt-1"
                  value={prescricao.paciente.data_nascimento ?? ''}
                  onChange={e => setPrescricao(prev => ({
                    ...prev,
                    paciente: { ...prev.paciente, data_nascimento: e.target.value, idade: undefined },
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="rx-cpf" className="text-xs text-slate-500">CPF ou passaporte</Label>
                <Input id="rx-cpf" className="mt-1" placeholder="Obrigatório para controlados" value={prescricao.paciente.cpf ?? ''}
                  onChange={e => setPrescricao(prev => ({ ...prev, paciente: { ...prev.paciente, cpf: e.target.value } }))} />
              </div>
              <div>
                <Label htmlFor="rx-sexo" className="text-xs text-slate-500">Sexo</Label>
                <select id="rx-sexo" className="mt-1 h-9 w-full rounded-md border border-input bg-white px-2 text-sm" value={prescricao.paciente.sexo ?? ''}
                  onChange={e => setPrescricao(prev => ({ ...prev, paciente: { ...prev.paciente, sexo: e.target.value || undefined } }))}>
                  <option value="">Não informado</option><option value="Feminino">Feminino</option><option value="Masculino">Masculino</option>
                </select>
              </div>
              <div className="col-span-2">
                <Label htmlFor="rx-endereco" className="text-xs text-slate-500">Endereço do paciente</Label>
                <Input id="rx-endereco" className="mt-1" value={prescricao.paciente.endereco ?? ''}
                  onChange={e => setPrescricao(prev => ({ ...prev, paciente: { ...prev.paciente, endereco: e.target.value } }))} />
              </div>
            </div>

            {/* Diagnóstico */}
            {prescricao.diagnostico && (
              <div className="p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">Diagnóstico (opcional)</p>
                  <button type="button" className="text-xs text-brand underline" onClick={() => setPrescricao(prev => ({ ...prev, diagnostico: undefined }))}>Não imprimir na receita</button>
                </div>
                <p className="text-sm text-slate-700">{prescricao.diagnostico}</p>
              </div>
            )}

            {/* Itens da prescrição */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-slate-700">Medicamentos Prescritos</p>
                <Button variant="outline" size="sm" onClick={addItem} className="gap-1 text-xs">
                  <Plus className="w-3 h-3" /> Adicionar Item
                </Button>
              </div>

              {prescricao.itens.length === 0 && (
                <p className="mb-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">Nenhum medicamento escolhido no plano. Use &quot;Adicionar Item&quot; para escrever{onConcluirSemReceita ? ' ou conclua sem receita no fim da página' : ''}.</p>
              )}
              <div className="space-y-4">
                {prescricao.itens.map((item, index) => {
                  const apresentacoes = apresentacoesDe(item.medicamento, item.marca);
                  const cls = classificarItem(itensReceita[index]);
                  return (
                  <div key={item.id} data-testid={`item-${index}`} className="p-4 border border-slate-200 rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">ITEM {index + 1}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeItem(item.id)}
                        className="text-red-400 hover:text-red-600 h-6 w-6 p-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                    {item.medicamento.trim() && (
                      <div className="text-xs text-slate-700">
                        <span className="font-semibold" data-testid={`tipo-${index}`}>{REGRAS_TIPO[cls.tipo].rotulo}</span>
                        {item.marca && <span> · Marca: {item.marca}</span>}
                        {cls.tipo !== 'simples' && <span className="block text-amber-900">{REGRAS_TIPO[cls.tipo].aviso}</span>}
                        {cls.classificacao.tipo === 'verificar' && (
                          <span className="mt-1 block">
                            <label htmlFor={`tipo-conf-${item.id}`} className="font-medium">Confirme o tipo de receita: </label>
                            <select id={`tipo-conf-${item.id}`} className="rounded border border-amber-400 bg-white p-1" value={item.tipo_receita_confirmado ?? ''}
                              onChange={e => { const t = (e.target.value || undefined) as TipoReceita | undefined; setPrescricao(prev => ({ ...prev, itens: prev.itens.map(i => i.id === item.id ? { ...i, tipo_receita_confirmado: t } : i) })); }}>
                              <option value="">Escolha</option>
                              {TIPOS_CONFIRMAVEIS.map(t => <option key={t} value={t}>{REGRAS_TIPO[t].rotulo}</option>)}
                            </select>
                          </span>
                        )}
                      </div>
                    )}
                    {avisoDoItem(item) && <p role="alert" data-testid={`dose-nao-preenchida-${index}`} className="rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">{avisoDoItem(item)}</p>}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <Label className="text-xs text-slate-500">Medicamento (princípio ativo)</Label>
                        <Input
                          className="mt-1 font-medium"
                          aria-label={`Medicamento do item ${index + 1}`}
                          placeholder="Princípio ativo ou marca"
                          list={`med-${item.id}-lista`}
                          value={item.medicamento}
                          onFocus={() => { nomeAoEntrar.current = item.medicamento; setBusca(''); }}
                          onChange={e => { setBusca(e.target.value); updateItem(item.id, 'medicamento', e.target.value); }}
                          onBlur={() => confirmarMedicamento(item)}
                        />
                        <datalist id={`med-${item.id}-lista`}>{busca === item.medicamento && sugerirMedicamentos(busca).map(s => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}</datalist>
                      </div>
                      <div>
                        <Label htmlFor={`marca-${item.id}`} className="text-xs text-slate-500">Marca</Label>
                        <CampoMarca item={item} preferencia={preferencia} onMarca={m => mudarItem(item.id, i => comMarca(i, m, idadeAtual))} />
                      </div>
                    </div>
                    {apresentacoes.length > 0 && apresentacoes.length <= 12 && (
                      <div data-testid={`apresentacoes-${index}`}>
                        <p className="text-xs text-slate-500">Apresentação{item.marca ? ` de ${item.marca}` : ''}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {apresentacoes.map(a => {
                            const ativa = a.concentracao === item.concentracao && (!a.forma || a.forma === item.forma_farmaceutica);
                            return (
                              <button key={`${a.concentracao}|${a.forma}`} type="button" aria-pressed={ativa} onClick={() => escolherApresentacao(item.id, a)}
                                className={`rounded-lg border px-3 py-2 text-left text-xs ${ativa ? 'border-brand bg-brand text-brand-foreground' : 'border-slate-300 bg-white text-slate-800 hover:border-brand'}`}>
                                <span className="font-medium">{[a.forma, a.concentracao].filter(Boolean).join(' ')}</span>
                                {a.embalagem && <span className="block">{a.embalagem}</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <Label htmlFor={`conc-${item.id}`} className="text-xs text-slate-500">Concentração</Label>
                        <CampoAoSair
                          id={`conc-${item.id}`} valor={item.concentracao} placeholder="Escolha ou digite" lista={apresentacoes.map(a => a.concentracao)}
                          onConfirmar={v => {
                            updateItem(item.id, 'concentracao', v);
                            const formas = [...new Set(apresentacoes.filter(a => a.concentracao === v).map(a => a.forma))];
                            if (!item.forma_farmaceutica && formas.length === 1 && formas[0]) updateItem(item.id, 'forma_farmaceutica', formas[0]);
                          }}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`forma-${item.id}`} className="text-xs text-slate-500">Forma Farmacêutica</Label>
                        <CampoAoSair
                          id={`forma-${item.id}`} valor={item.forma_farmaceutica} placeholder="Escolha ou digite"
                          lista={[...apresentacoes.map(a => a.forma), 'Comprimido', 'Cápsula', 'Solução oral', 'Suspensão', 'Gotas', 'Injetável', 'Creme', 'Pomada', 'Inalatório', 'Colírio']}
                          onConfirmar={v => updateItem(item.id, 'forma_farmaceutica', v)}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`qtd-${item.id}`} className="text-xs text-slate-500">Quantidade</Label>
                        <Input
                          id={`qtd-${item.id}`}
                          className="mt-1"
                          placeholder="Ex.: 30 comprimidos"
                          value={item.quantidade}
                          onChange={e => updateItem(item.id, 'quantidade', e.target.value)}
                        />
                        {quantidadesDaEmbalagem(embalagemDe(item)).filter(q => q !== item.quantidade).map(q => (
                          <button key={q} type="button" className="mr-2 mt-1 text-xs text-brand underline" onClick={() => updateItem(item.id, 'quantidade', q)}>Usar 1 embalagem: {q}</button>
                        ))}
                      </div>
                      <div>
                        <Label className="text-xs text-slate-500">Via</Label>
                        <Input
                          className="mt-1"
                          value={item.via}
                          onChange={e => updateItem(item.id, 'via', e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-slate-500">Posologia completa</Label>
                      <Textarea
                        className="mt-1 text-sm"
                        rows={2}
                        value={item.posologia}
                        onChange={e => updateItem(item.id, 'posologia', e.target.value)}
                      />
                      {emAberto(item) && <p data-testid={`posologia-aberta-${index}`} className="mt-1 text-xs text-amber-900">O texto oferece mais de uma dose ou frequência. Escreva exatamente o que o paciente vai tomar.</p>}
                    </div>
                    {!item.dose_estruturada && item.medicamento.trim() && <DefinirDose key={item.posologia} item={item} onDefinir={(d, f) => definirDose(item.id, d, f)} />}
                    {doseNaoFecha(item) && <p role="alert" data-testid={`dose-nao-fecha-${index}`} className="rounded border border-red-300 bg-red-50 p-2 text-xs text-red-900">A dose de {item.dose_estruturada!.valor} {item.dose_estruturada!.unidade} não se obtém com {item.concentracao}. Troque a apresentação ou a dose.</p>}
                    {doseEstruturadaDesatualizada(item) && item.dose_estruturada && (
                      <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 space-y-1.5" role="alert" data-testid="aviso-dto-divergente">
                        <p className="font-semibold">A posologia foi editada depois de a dose estruturada ser registrada.</p>
                        <dl className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
                          <dt className="font-medium">Texto atual da posologia:</dt>
                          <dd data-testid="dto-texto-atual" className="break-words">{item.posologia || '(vazio)'}</dd>
                          <dt className="font-medium">Dose estruturada anterior (seria reutilizada):</dt>
                          <dd data-testid="dto-anterior" className="break-words">
                            {item.dose_estruturada.valor} {item.dose_estruturada.unidade} · {item.dose_estruturada.frequencia}
                            {item.dose_estruturada.frequencia_detalhe ? ` (${item.dose_estruturada.frequencia_detalhe})` : ''} · via {item.dose_estruturada.via}
                          </dd>
                        </dl>
                        <p>
                          O sistema <strong>não verificou</strong> se o texto atual e essa dose estruturada correspondem. Ela
                          <strong> não será enviada ao servidor</strong> enquanto você não decidir reutilizá-la.
                          Reutilizar é uma decisão sua e não equivale a validar clinicamente a dose.
                        </p>
                        <Button type="button" variant="outline" size="sm" className="h-auto min-h-7 whitespace-normal text-left text-xs" onClick={() => reconfirmarDose(item.id)}>
                          Reutilizar a dose estruturada anterior
                        </Button>
                        <p>Se a dose mudou, escreva a nova:</p>
                        <DefinirDose key={item.posologia} item={item} onDefinir={(d, f) => definirDose(item.id, d, f)} />
                      </div>
                    )}
                    <div className="flex items-center gap-4">
                      <div>
                        <Label className="text-xs text-slate-500">Duração</Label>
                        <Input
                          className="mt-1 w-32"
                          value={item.duracao}
                          onChange={e => updateItem(item.id, 'duracao', e.target.value)}
                        />
                      </div>
                      <label className="flex items-center gap-2 mt-5">
                        <Switch
                          checked={item.uso_continuo}
                          onCheckedChange={v => mudarItem(item.id, i => ({ ...i, uso_continuo: v, duracao: v ? i.duracao.trim() || 'Uso contínuo' : /^uso cont/i.test(i.duracao) ? '' : i.duracao, posologia_registrada: registrarEdicaoPosologica(i.posologia_registrada, 'uso_continuo', i.uso_continuo, v) }))}
                        />
                        <span className="text-xs font-medium text-slate-600">Uso contínuo</span>
                      </label>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>

            {/* Orientações gerais */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="rx-orientacoes" className="text-xs text-slate-500">Orientações ao Paciente</Label>
                {!!plano?.nao_farmacologico?.length && !prescricao.orientacoes_gerais?.includes(plano.nao_farmacologico[0]) && (
                  <button type="button" className="text-xs text-brand underline" onClick={() => setPrescricao(prev => ({ ...prev, orientacoes_gerais: [prev.orientacoes_gerais?.trim(), ...plano.nao_farmacologico].filter(Boolean).join('\n') }))}>Trazer medidas não farmacológicas do plano</button>
                )}
              </div>
              <Textarea
                id="rx-orientacoes"
                className="mt-1"
                rows={3}
                value={prescricao.orientacoes_gerais ?? ''}
                onChange={e => setPrescricao(prev => ({ ...prev, orientacoes_gerais: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-slate-500">Retorno em</Label>
                <Input
                  className="mt-1"
                  value={prescricao.retorno ?? ''}
                  placeholder="Ex: 4 semanas"
                  onChange={e => setPrescricao(prev => ({ ...prev, retorno: e.target.value }))}
                />
              </div>
            </div>

            {/* Assinatura */}
            <div className="border-t border-slate-200 pt-4 flex justify-end">
              <div className="text-center">
                <div className="w-48 border-t border-slate-400 pt-1">
                  <p className="text-xs text-slate-600">{medico.nome}</p>
                  <p className="text-xs text-slate-400">{formatarCrm(medico)}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Estado real de persistência no backend — nunca inferido do estado local */}
      <PrescriptionSyncBadge />

      {/* RM-107.1.1-E2.3: decisão explícita quando há dose estruturada divergente do texto e não reutilizada. Nada foi despachado ainda. */}
      {confirmandoLocal && itensRetidos > 0 && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900 space-y-2" role="alertdialog" aria-label="Dose estruturada divergente" data-testid="confirmacao-finalizacao-local">
          {itensDivergentes.length > 0 && <p className="font-semibold">
            {itensDivergentes.length} medicamento(s) com dose estruturada divergente do texto editado.
          </p>}
          {itensSemDose.length > 0 && <p className="font-semibold" data-testid="itens-sem-dose">Sem dose por tomada e frequência: {itensSemDose.map(i => i.medicamento).join(', ')}. Volte e preencha &quot;Dose por tomada&quot; e &quot;Frequência&quot; para enviar ao servidor.</p>}
          <p>
            Se você finalizar agora, a prescrição ficará finalizada <strong>somente neste dispositivo</strong> e <strong>não será enviada ao servidor</strong>.
            Seus dados continuam preservados. Para enviá-la, volte e use &quot;Reutilizar a dose estruturada anterior&quot; em cada item indicado.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmandoLocal(false)}>Voltar e revisar</Button>
            <Button type="button" size="sm" className="bg-red-700 hover:bg-red-800 text-white" disabled={loading} onClick={() => void finalizar(true)}>
              Finalizar somente neste dispositivo
            </Button>
          </div>
        </div>
      )}

      <JustificativaAlertas alertas={graves} textos={textosJustificativa} onChange={(id, t) => setTextosJustificativa(p => ({ ...p, [id]: t }))} />

      {tentou && (pendencias.length > 0 || abertas.length > 0) && (
        <div role="alert" data-testid="pendencias-prescricao" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">
          <p className="font-semibold">Falta para finalizar:</p>
          <ul className="list-disc ml-4">
            {pendencias.map((p, i) => <li key={i}>{p.mensagem}</li>)}
            {abertas.map(i => <li key={`a-${i.id}`}>{i.medicamento}: escreva a dose e a frequência exatas.</li>)}
          </ul>
          {pendencias.some(p => p.alvo === 'medico') && <Link href="/configuracoes" className="underline font-medium">Abrir Configurações</Link>}
        </div>
      )}

      {onConcluirSemReceita && prescricao.itens.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-700">Atendimento sem medicamento? Conclua sem receita. Fica guardado o atendimento; orientações escritas aqui não são impressas nem guardadas.</p>
          <Button variant="outline" size="sm" onClick={() => { dispatch({ type: 'FINISH_CONSULTATION' }); onConcluirSemReceita(); }}>Concluir sem receita</Button>
        </div>
      )}

      {/* Finalizar */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2 text-xs text-amber-600">
          <AlertTriangle className="w-3 h-3" />
          Revise todos os itens antes de finalizar. A prescrição é de sua responsabilidade.
        </div>
        <Button
          onClick={handleFinalize}
          disabled={loading}
          className="bg-green-600 hover:bg-green-700 gap-2"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Finalizando...</>
          ) : (
            <><CheckCircle2 className="w-4 h-4" /> Finalizar e Emitir Prescrição</>
          )}
        </Button>
      </div>
    </div>
  );
}
