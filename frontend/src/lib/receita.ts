/**
 * Regras do documento de receita, comuns ao fluxo de consulta, à Prescrição Rápida e à reimpressão.
 *
 * Nada aqui preenche dado ausente: o que falta vira uma pendência com nome, e a receita não é gerada.
 * Os campos exigidos seguem a Portaria SVS/MS 344/1998 (arts. 52 e 55) e a RDC 471/2021 (art. 6º);
 * as normas e datas consultadas estão em `receita-controle.ts`.
 */
import { alertasDeAlergiaPendente } from './alergia-pendente';
import { parseFrequencia } from './dose-calculator';
import { numeroBR, paraMg } from './dose-adulto';
import { ATE_SEIS_MESES, classificarReceita, normalizarNome, REGRAS_TIPO, type ClassificacaoReceita, type TipoReceita } from './receita-controle';
import type { AlertaJustificado, DoseEstruturada, Prescription, PrescriptionItem } from './types';
import type { QuickSafetyAlert, SafetyCheckResult } from './safety-rules';

export interface ReceitaMedico {
  nome: string;
  crm: string;
  uf?: string;
  especialidade?: string;
  endereco?: string;
  telefone?: string;
}

export interface ReceitaPacienteInfo {
  nome: string;
  idade: string;
  diagnostico: string;
  sexo?: string;
  cpf?: string;
  endereco?: string;
}

export interface ReceitaItem {
  id: string;
  /** Princípio ativo (DCB). Sempre impresso, mesmo com marca. */
  molecula: string;
  nome_comercial: string;
  concentracao: string;
  forma_farmaceutica: string;
  quantidade?: string;
  dose: string;
  via: string;
  frequencia: string;
  /** Texto completo; quando presente, é impresso no lugar de dose + via + frequência. */
  posologia?: string;
  duracao: string;
  instrucoes: string;
  uso_continuo: boolean;
  tipo_receita_confirmado?: TipoReceita;
}

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'] as const;

/**
 * A dose não se obtém com esta apresentação sólida: "875 mg" com comprimido de 500/125 mg. Associação aceita inteiros e metades; molécula única, também quartos.
 * `false` quando não dá para comparar (líquido, unidade diferente, texto livre).
 */
export function doseForaDaApresentacao(e: { dose: string; concentracao: string; forma: string }): boolean {
  if (!/comprimid|c[áa]psula|dr[áa]gea/i.test(e.forma ?? '')) return false;
  const ler = (s: string) => {
    const m = s.trim().match(/^(\d+(?:[.,]\d+)*)\s*(mg|mcg|g)(?:\s*\(.*\))?$/i);
    return m ? paraMg(numeroBR(m[1]), m[2].toLowerCase()) : undefined;
  };
  const composta = primeiroComponente((e.concentracao ?? '').trim());
  const c = composta ?? ler(e.concentracao ?? '');
  const d = ler(e.dose ?? '');
  if (!c || !d) return false;
  const partes = (d / c) * (composta === null ? 4 : 2);
  return partes < 0.98 || Math.abs(partes - Math.round(partes)) > 0.02;
}

const VIAS_POR_EXTENSO: Record<string, string> = { VO: 'via oral', IM: 'via intramuscular', SC: 'via subcutânea', IV: 'via intravenosa', SL: 'via sublingual' };

/** Abreviações da posologia por extenso, como o paciente lê: "3x/dia (8/8h)" ⇒ "3 vezes ao dia (de 8 em 8 horas)". Números não mudam. */
export function posologiaPorExtenso(texto: string): string {
  return texto
    .replace(/(?<![\p{L}\d])(\d+)\s*x\s*\/\s*(dia|semana|m[êe]s)(?!\p{L})/giu, (_, n: string, p: string) => `${n} ${n === '1' ? 'vez' : 'vezes'} ${/^s/i.test(p) ? 'por semana' : /^m/i.test(p) ? 'por mês' : 'ao dia'}`)
    .replace(/(?<![\d/])(\d{1,2})\s*\/\s*\1\s*h(?:oras?)?(?!\p{L})/giu, 'de $1 em $1 horas')
    .replace(/(a cada \d+)\s*h(?!\p{L})/giu, '$1 horas')
    .replace(/(?<![\p{L}])(VO|IM|SC|IV|SL)(?![\p{L}])/gu, (v) => VIAS_POR_EXTENSO[v]);
}

/** "500 mg" com comprimido de 500 mg ⇒ "500 mg (1 comprimido)". Só quando a conta é exata. */
export function doseComUnidades(e: { dose: string; concentracao: string; forma: string }): string {
  const n = /\(|comprimid|c[áa]psul|dr[áa]gea/i.test(e.dose ?? '') ? null : calcularQuantidade({ ...e, frequencia: '1x/dia', duracao: '1 dia' });
  return n ? `${e.dose} (${n})` : e.dose;
}

export const AVISO_NAO_ASSINADA = 'Documento não assinado digitalmente: só vale com assinatura do médico.';

// ─── Médico ──────────────────────────────────────────────────

const vazio = (s: string | undefined | null) => !s || s.trim() === '';

/** Dados do médico que faltam para emitir. Lista vazia = pode emitir. */
export function faltasDoMedico(m: ReceitaMedico | null | undefined): string[] {
  const f: string[] = [];
  if (vazio(m?.nome)) f.push('nome');
  if (!/\d/.test(m?.crm ?? '')) f.push('CRM');
  if (!(UFS as readonly string[]).includes((m?.uf ?? '').trim().toUpperCase())) f.push('UF do CRM');
  return f;
}

export function formatarCrm(m: ReceitaMedico): string {
  const numero = (m.crm ?? '').replace(/[^\d]/g, '');
  return numero && m.uf ? `CRM/${m.uf.toUpperCase()} ${numero}` : '';
}

// ─── Quantidade ──────────────────────────────────────────────

const UNI = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEM = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

/** Inteiros de 1 a 9999 por extenso. `null` fora da faixa. */
export function numeroPorExtenso(n: number, feminino = false): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 9999) return null;
  const ate999 = (x: number): string => {
    if (x === 100) return 'cem';
    const partes: string[] = [];
    if (x >= 100) partes.push(feminino && x >= 200 ? CEM[Math.floor(x / 100)].replace(/os$/, 'as') : CEM[Math.floor(x / 100)]);
    const r = x % 100;
    const unidade = (u: number) => (feminino && u === 1 ? 'uma' : feminino && u === 2 ? 'duas' : UNI[u]);
    if (r > 0 && r < 20) partes.push(unidade(r));
    else if (r >= 20) partes.push(r % 10 ? `${DEZ[Math.floor(r / 10)]} e ${unidade(r % 10)}` : DEZ[Math.floor(r / 10)]);
    return partes.join(' e ');
  };
  const mil = Math.floor(n / 1000);
  const resto = n % 1000;
  if (mil === 0) return ate999(resto);
  const prefixo = mil === 1 ? 'mil' : `${ate999(mil)} mil`;
  if (resto === 0) return prefixo;
  return `${prefixo}${resto < 100 || resto % 100 === 0 ? ' e' : ''} ${ate999(resto)}`;
}

const FEMININAS = /^(c[áa]psulas?|dr[áa]geas?|ampolas?|caixas?|bisnagas?|canetas?|seringas?|unidades?|embalage(m|ns)|gotas?|cartelas?|doses?|aplica[çc][õo]es|aplica[çc][ãa]o)\b/i;

/** "30 comprimidos" => "30 (trinta) comprimidos". `null` quando o texto não começa por um número inteiro. */
export function quantidadeComExtenso(texto: string | undefined): string | null {
  const m = (texto ?? '').trim().match(/^(\d+)(?![.,]\d)\s*(?:\([^)]*\)\s*)?(.*)$/);
  if (!m) return null;
  const n = Number(m[1]);
  const ext = numeroPorExtenso(n, FEMININAS.test(m[2]));
  return ext && m[2] ? `${n} (${ext}) ${m[2]}` : null;
}

export function diasDaDuracao(duracao: string | undefined): number | null {
  const m = (duracao ?? '').trim().match(/^(?:por\s+)?(\d+)\s*(dias?|semanas?)\b/i);
  if (!m || /\d\s*(?:a|-|–|ou)\s*\d/.test(duracao ?? '')) return null;
  return Number(m[1]) * (/^s/i.test(m[2]) ? 7 : 1);
}

const UNIDADES_CONTAVEIS: [RegExp, string, string, boolean][] = [
  // reconhece a forma, singular, plural, pode ser partido ao meio
  [/^comprimidos?\b/, 'comprimido', 'comprimidos', true],
  [/^c[áa]psulas?\b/, 'cápsula', 'cápsulas', false],
  [/^dr[áa]geas?\b/, 'drágea', 'drágeas', false],
];

/** "875/125 mg" ⇒ 875. Só associações sólidas escritas "x/y mg" ou "x mg + y mg"; `null` no resto. */
function primeiroComponente(conc: string): number | null {
  const m = conc.match(/^(\d+(?:[.,]\d+)?)\s*(?:mg)?\s*[/+]\s*\d+(?:[.,]\d+)?\s*mg$/i);
  return m ? numeroBR(m[1]) : null;
}

/**
 * Quantidade total, só quando dose, apresentação, frequência e duração permitem conta exata
 * (comprimido, cápsula ou drágea; frequência diária fixa; duração em dias). Senão, `null` e o médico digita.
 */
export function calcularQuantidade(e: { dose: string; concentracao: string; forma: string; frequencia: string; duracao: string }): string | null {
  const forma = UNIDADES_CONTAVEIS.find(([re]) => re.test((e.forma ?? '').trim().toLowerCase()));
  if (!forma) return null;
  const [, singular, plural] = forma;
  const divisivel = forma[3] && !/revestid|liberação|liberacao|orodispers|gastrorr|mastig/i.test(e.forma);

  const dose = (e.dose ?? '').trim();
  const conc = (e.concentracao ?? '').trim();
  let unidades: number | null = null;
  const contada = dose.match(/^(\d+(?:[.,]\d+)?)\s*(comprimidos?|c[áa]psulas?|dr[áa]geas?)$/i);
  const massa = (s: string) => {
    const m = s.match(/^(\d+(?:[.,]\d+)*)\s*(mg|mcg|g)$/i);
    return m ? paraMg(numeroBR(m[1]), m[2].toLowerCase()) : undefined;
  };
  if (contada) {
    unidades = numeroBR(contada[1]);
  } else if (dose && dose.replace(/\s/g, '').toLowerCase() === conc.replace(/\s/g, '').toLowerCase()) {
    unidades = 1;
  } else if (primeiroComponente(conc) !== null && massa(dose) === primeiroComponente(conc)) {
    unidades = 1;   // "875 mg" com comprimido de 875/125 mg: a dose da associação é escrita pelo primeiro componente
  } else {
    const d = massa(dose);
    const c = massa(conc);
    if (d && c) unidades = d / c;
  }
  if (unidades === null || !(unidades > 0)) return null;
  unidades = Math.round(unidades * 1e6) / 1e6;
  if (!Number.isInteger(unidades) && !(divisivel && Number.isInteger(unidades * 2))) return null;

  const freq = parseFrequencia(e.frequencia ?? '');
  let total: number | null = null;
  if (freq.tipo === 'unica') {
    total = unidades;
  } else if ((freq.tipo === 'fixa_diaria' || freq.tipo === 'intervalo_horas') && freq.calculavel && freq.tomadasDia) {
    // 24/N só é exato quando N divide 24 ("a cada 10h" não dá um número inteiro de tomadas por dia)
    if (freq.intervaloHoras && 24 % freq.intervaloHoras !== 0) return null;
    const dias = diasDaDuracao(e.duracao);
    if (dias) total = unidades * freq.tomadasDia * dias;
  }
  if (total === null || !Number.isInteger(total) || total < 1) return null;
  return `${total} ${total === 1 ? singular : plural}`;
}

const FREQ_TEXTO: Record<string, string> = {
  a_cada_4h: 'a cada 4h', a_cada_6h: 'a cada 6h', a_cada_8h: 'a cada 8h', a_cada_12h: 'a cada 12h',
  dose_unica: 'dose única', uso_continuo: 'uso contínuo', sos: 'se necessário',
};

export function frequenciaLegivel(d: Pick<DoseEstruturada, 'frequencia' | 'frequencia_detalhe'>): string {
  if (d.frequencia === 'outro' || d.frequencia === 'nao_diaria') return d.frequencia_detalhe ?? '';
  return FREQ_TEXTO[d.frequencia] ?? d.frequencia;
}

/** Quantidade do item do fluxo de consulta; só com dose estruturada coerente com o texto. */
export function quantidadeDoItem(i: Pick<PrescriptionItem, 'dose_estruturada' | 'concentracao' | 'forma_farmaceutica' | 'duracao'>): string | null {
  const d = i.dose_estruturada;
  if (!d) return null;
  const unidade = d.unidade === 'capsula' ? 'cápsula' : d.unidade;
  return calcularQuantidade({
    dose: `${String(d.valor).replace('.', ',')} ${unidade}`, concentracao: i.concentracao, forma: i.forma_farmaceutica,
    frequencia: frequenciaLegivel(d), duracao: i.duracao,
  });
}

// ─── Classificação e separação em documentos ─────────────────

export interface ItemClassificado {
  item: ReceitaItem;
  classificacao: ClassificacaoReceita;
  /** Tipo aplicado: a escolha do médico só vale quando a classificação automática é "verificar". */
  tipo: TipoReceita;
}

export interface DocumentoReceita {
  id: string;
  tipo: TipoReceita;
  itens: ItemClassificado[];
}

export function classificarItem(item: ReceitaItem): ItemClassificado {
  const classificacao = classificarReceita({ molecula: item.molecula, via: item.via, forma: item.forma_farmaceutica, concentracao: item.concentracao });
  const tipo = classificacao.tipo === 'verificar' ? (item.tipo_receita_confirmado || 'verificar') : classificacao.tipo;
  return { item, classificacao, tipo };
}

const ORDEM: TipoReceita[] = ['simples', 'antimicrobiano', 'retencao_glp1', 'controle_especial', 'notificacao_a', 'notificacao_b', 'notificacao_b2', 'notificacao_retinoide', 'notificacao_c3', 'verificar'];

/** Tipos diferentes nunca dividem a mesma receita; o limite de itens por receita vem da norma. */
export function separarDocumentos(itens: ReceitaItem[]): DocumentoReceita[] {
  const classificados = itens.map(classificarItem);
  return ORDEM.flatMap((tipo) => {
    const doTipo = classificados.filter((c) => c.tipo === tipo);
    const max = REGRAS_TIPO[tipo].max_itens ?? doTipo.length;
    const docs: DocumentoReceita[] = [];
    for (let i = 0; i < doTipo.length; i += max) docs.push({ id: `${tipo}-${docs.length + 1}`, tipo, itens: doTipo.slice(i, i + max) });
    return docs;
  });
}

/** Avisos que não impedem a emissão (o médico decide). */
export function avisosDoDocumento(doc: DocumentoReceita): string[] {
  const regra = REGRAS_TIPO[doc.tipo];
  const avisos: string[] = [];
  for (const { item, classificacao } of doc.itens) {
    if (classificacao.restricao_estabelecimento) avisos.push(`${item.molecula}: ${classificacao.restricao_estabelecimento}`);
    const dias = diasDaDuracao(item.duracao);
    const limite = regra.max_dias_tratamento && classificacao.substancia === 'sibutramina' ? 60
      : regra.max_dias_tratamento && doc.tipo === 'controle_especial' && ATE_SEIS_MESES.has(normalizarNome(classificacao.substancia ?? '')) ? 180 : regra.max_dias_tratamento;
    if (limite && dias && dias > limite) {
      avisos.push(`${item.molecula}: ${dias} dias passa do limite de ${limite} dias por receita. Acima dele a norma exige justificativa com CID ou diagnóstico, datada e assinada nas vias.`);
    }
  }
  return avisos;
}

/** O sistema imprime como receita só os tipos sem numeração oficial e sem restrição a estabelecimento de saúde. */
export function documentoImprimivel(doc: DocumentoReceita): boolean {
  return REGRAS_TIPO[doc.tipo].imprimivel && !doc.itens.some((i) => i.classificacao.restricao_estabelecimento);
}

// ─── Validação ───────────────────────────────────────────────

export interface Pendencia {
  alvo: 'medico' | 'paciente' | 'itens';
  item_id?: string;
  mensagem: string;
}

/** Aceita CPF com dígitos verificadores corretos ou um número de passaporte (letras e números). */
export function documentoPacienteValido(doc: string | undefined): boolean {
  const s = (doc ?? '').trim();
  if (/[A-Za-z]/.test(s)) return /^[A-Za-z0-9]{6,12}$/.test(s);
  const d = s.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export function validarReceita(r: { medico: ReceitaMedico | null | undefined; paciente: ReceitaPacienteInfo; itens: ReceitaItem[] }): Pendencia[] {
  const p: Pendencia[] = [];
  const faltas = faltasDoMedico(r.medico);
  if (faltas.length) p.push({ alvo: 'medico', mensagem: `Complete em Configurações: ${faltas.join(', ')}.` });
  if (vazio(r.paciente.nome)) p.push({ alvo: 'paciente', mensagem: 'Informe o nome do paciente.' });
  if (r.itens.length === 0) p.push({ alvo: 'itens', mensagem: 'Inclua ao menos um medicamento.' });

  const classificados = r.itens.map(classificarItem);
  for (const { item, classificacao, tipo } of classificados) {
    const f: string[] = [];
    if (vazio(item.molecula)) f.push('princípio ativo');
    if (vazio(item.concentracao)) f.push('concentração');
    if (vazio(item.forma_farmaceutica)) f.push('forma farmacêutica');
    if (vazio(item.via)) f.push('via');
    if (item.posologia !== undefined) {
      if (vazio(item.posologia)) f.push('posologia');
    } else {
      if (!/\d/.test(item.dose)) f.push('dose');
      if (vazio(item.frequencia)) f.push('frequência');
      if (doseForaDaApresentacao({ dose: item.dose, concentracao: item.concentracao, forma: item.forma_farmaceutica })) p.push({ alvo: 'itens', item_id: item.id, mensagem: `${item.molecula}: a dose de ${item.dose} não se obtém com ${item.concentracao}. Troque a apresentação ou a dose.` });
    }
    if (vazio(item.duracao) && !item.uso_continuo) f.push('duração');
    if (vazio(item.quantidade)) f.push('quantidade');
    else if (!/[1-9]/.test(item.quantidade!)) f.push('quantidade em algarismos');
    else if (REGRAS_TIPO[tipo].quantidade_por_extenso && !quantidadeComExtenso(item.quantidade)) f.push('quantidade no formato "número + unidade" (ex.: 30 comprimidos)');
    const nome = item.molecula || 'Medicamento sem nome';
    if (f.length) p.push({ alvo: 'itens', item_id: item.id, mensagem: `${nome}: falta ${f.join(', ')}.` });
    if (tipo === 'verificar' && !vazio(item.molecula)) p.push({ alvo: 'itens', item_id: item.id, mensagem: `${nome}: confirme o tipo de receita. ${classificacao.motivo}` });
  }

  const tipos = new Set(classificados.map((c) => c.tipo));
  const controlada = [...tipos].some((t) => REGRAS_TIPO[t].quantidade_por_extenso && t !== 'verificar');
  const retencao = tipos.has('antimicrobiano') || tipos.has('retencao_glp1');
  if (controlada && !documentoPacienteValido(r.paciente.cpf)) p.push({ alvo: 'paciente', mensagem: 'Informe um CPF válido ou o passaporte do paciente (exigido em receita de medicamento controlado).' });
  if (retencao) {
    const f = [vazio(r.paciente.idade) && 'idade', vazio(r.paciente.sexo) && 'sexo'].filter(Boolean);
    if (f.length) p.push({ alvo: 'paciente', mensagem: `Informe ${f.join(' e ')} do paciente (exigido em receita de antimicrobiano ou GLP-1).` });
  }
  if (controlada || retencao) {
    const f = [vazio(r.medico?.endereco) && 'endereço', vazio(r.medico?.telefone) && 'telefone'].filter(Boolean);
    if (f.length) p.push({ alvo: 'medico', mensagem: `Complete em Configurações: ${f.join(' e ')} do consultório (exigido neste tipo de receita).` });
  }
  return p;
}

// ─── Alertas que exigem justificativa ────────────────────────

export function alertasGraves(r: SafetyCheckResult | null | undefined): QuickSafetyAlert[] {
  // Inclui a alergia que só dá para comparar por grupo, ou que não foi reconhecida: antes passava sem nenhuma confirmação.
  return [...(r?.alertas ?? []).filter((a) => a.severidade === 'critical' || a.severidade === 'danger'), ...alertasDeAlergiaPendente(r)];
}

export const MIN_JUSTIFICATIVA = 10;

/** `null` enquanto algum alerta grave estiver sem justificativa. */
export function montarJustificativas(graves: QuickSafetyAlert[], textos: Record<string, string>, em: string): AlertaJustificado[] | null {
  if (graves.some((a) => (textos[a.id] ?? '').trim().length < MIN_JUSTIFICATIVA)) return null;
  return graves.map((a) => ({
    codigo: a.id.slice(0, 100), gravidade: a.severidade, mensagem: `${a.titulo}. ${a.descricao}`.slice(0, 1000),
    justificativa: textos[a.id].trim().slice(0, 2000), confirmado_em: em,
  }));
}

// ─── Conversões entre o tipo da consulta e o documento ───────

export function itemDaConsulta(i: PrescriptionItem): ReceitaItem {
  return {
    id: i.id, molecula: i.medicamento, nome_comercial: i.marca ?? '', concentracao: i.concentracao, forma_farmaceutica: i.forma_farmaceutica,
    quantidade: i.quantidade, dose: '', via: i.via, frequencia: '', posologia: i.posologia, duracao: i.duracao,
    instrucoes: i.instrucoes_especiais ?? '', uso_continuo: i.uso_continuo, tipo_receita_confirmado: i.tipo_receita_confirmado,
  };
}

/** Idade em anos completos na data da emissão, a partir de AAAA-MM-DD. */
export function idadeEmAnos(nascimento: string | undefined, em: Date = new Date()): number | null {
  const m = (nascimento ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  let anos = em.getFullYear() - Number(m[1]);
  if (em.getMonth() + 1 < Number(m[2]) || (em.getMonth() + 1 === Number(m[2]) && em.getDate() < Number(m[3]))) anos--;
  return anos >= 0 && anos <= 130 ? anos : null;
}

export function pacienteDaPrescricao(p: Prescription): ReceitaPacienteInfo {
  const calculada = idadeEmAnos(p.paciente.data_nascimento, new Date(p.data_emissao));
  return {
    nome: p.paciente.nome, idade: p.paciente.idade ?? (calculada === null ? '' : `${calculada} anos`), diagnostico: p.diagnostico ?? '',
    sexo: p.paciente.sexo, cpf: p.paciente.cpf, endereco: p.paciente.endereco,
  };
}

/** Rótulo legado de `Prescription.tipo`, a partir do documento mais restritivo. */
export function tipoLegado(itens: ReceitaItem[]): Prescription['tipo'] {
  const tipos = itens.map((i) => classificarItem(i).tipo);
  if (tipos.includes('notificacao_a')) return 'especial_amarela';
  if (tipos.includes('notificacao_b') || tipos.includes('notificacao_b2')) return 'especial_azul';
  return tipos.every((t) => t === 'simples') ? 'simples' : 'especial_branca';
}

// ─── Documento emitido (contrato do servidor) ────────────────

export interface DocumentoEmitido {
  tipo: string;
  data_emissao: string;
  validade?: string;
  paciente: { nome: string; data_nascimento?: string; cpf?: string; endereco?: string; idade?: string; sexo?: string; peso?: string };
  medico: { nome: string; crm: string; uf?: string; especialidade?: string; endereco?: string; telefone?: string };
  itens: {
    medicamento: string; posologia: string; concentracao?: string; forma_farmaceutica?: string; quantidade?: string; via?: string; duracao?: string;
    instrucoes_especiais?: string; uso_continuo?: boolean; adicionais?: Record<string, unknown>;
  }[];
  orientacoes_gerais?: string;
  retorno?: string;
  diagnostico?: string;
  adicionais?: Record<string, unknown>;
}

/** Omite campos vazios (o servidor recusa `null`). */
function semVazios<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')) as T;
}

/**
 * Cópia do que foi emitido. É função só da prescrição gravada: o reenvio produz o mesmo documento,
 * condição para a chave de idempotência continuar valendo.
 */
export function montarDocumentoEmitido(p: Prescription): DocumentoEmitido {
  const itens = p.itens.map(itemDaConsulta);
  const docs = separarDocumentos(itens);
  return semVazios({
    tipo: docs.length === 1 ? docs[0].tipo : 'multiplos',
    data_emissao: p.data_emissao,
    validade: p.validade,
    paciente: semVazios({ ...p.paciente }),
    medico: semVazios({ ...p.medico }),
    itens: p.itens.map((i) => {
      const extras = semVazios({ marca: i.marca, laboratorio: i.laboratorio, tipo_receita: classificarItem(itemDaConsulta(i)).tipo });
      return semVazios({
        medicamento: i.medicamento, posologia: i.posologia, concentracao: i.concentracao, forma_farmaceutica: i.forma_farmaceutica,
        quantidade: i.quantidade, via: i.via, duracao: i.duracao, instrucoes_especiais: i.instrucoes_especiais, uso_continuo: i.uso_continuo,
        adicionais: extras,
      });
    }),
    orientacoes_gerais: p.orientacoes_gerais,
    retorno: p.retorno,
    diagnostico: p.diagnostico,
    adicionais: { assinatura: 'nao_assinado_digitalmente' },
  });
}

/** Reconstrói itens, paciente e médico para reimprimir um documento guardado no servidor. */
export function documentoParaImpressao(d: DocumentoEmitido): { patient: ReceitaPacienteInfo; items: ReceitaItem[]; medico: ReceitaMedico; data: string } {
  return {
    patient: { nome: d.paciente.nome, idade: d.paciente.idade ?? '', diagnostico: d.diagnostico ?? '', sexo: d.paciente.sexo, cpf: d.paciente.cpf, endereco: d.paciente.endereco },
    medico: { ...d.medico },
    data: d.data_emissao,
    items: d.itens.map((i, n) => {
      const extra = (i.adicionais ?? {}) as { marca?: string; tipo_receita?: TipoReceita };
      return {
        id: String(n), molecula: i.medicamento, nome_comercial: extra.marca ?? '', concentracao: i.concentracao ?? '', forma_farmaceutica: i.forma_farmaceutica ?? '',
        quantidade: i.quantidade, dose: '', via: i.via ?? '', frequencia: '', posologia: i.posologia, duracao: i.duracao ?? '',
        instrucoes: i.instrucoes_especiais ?? '', uso_continuo: i.uso_continuo ?? false,
        tipo_receita_confirmado: extra.tipo_receita && extra.tipo_receita !== 'verificar' ? extra.tipo_receita : undefined,
      };
    }),
  };
}

/**
 * Converte "500 mg" + "8/8h" digitados em dose estruturada. `null` quando o texto não é inequívoco:
 * a prescrição fica salva no dispositivo e não vai para o servidor com dose adivinhada.
 */
export function doseEstruturadaDoTexto(
  dose: string, frequencia: string, via: string,
  mapear: { unidade: (u: string) => DoseEstruturada['unidade'] | null; frequencia: (f: string) => Pick<DoseEstruturada, 'frequencia' | 'frequencia_detalhe'> },
): DoseEstruturada | null {
  const m = (dose ?? '').trim().match(/^(\d+(?:[.,]\d+)*)\s*([^\s\d(]+)(?:\s*\(.*\))?$/);
  if (!m || vazio(frequencia) || vazio(via)) return null;
  const unidade = mapear.unidade(m[2]);
  const valor = numeroBR(m[1]);
  if (!unidade || !Number.isFinite(valor) || valor <= 0) return null;
  return { valor, unidade, via, ...mapear.frequencia(frequencia) };
}
