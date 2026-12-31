// ============================================================
// RM-105.2 — Avaliação EXPLÍCITA de alergias na verificação de segurança
//
// Princípio: ausência de informação sobre alergias NÃO é ausência de alergia.
// Estados distintos (nunca um booleano):
//   nao_informado      — nenhuma informação foi fornecida (a avaliação NÃO ocorreu)
//   ausencia_informada — declaração explícita de "sem alergias conhecidas" (é uma declaração, não uma verificação)
//   avaliada           — há registros e todos os cruzamentos foram conclusivos
//   parcial            — há registros, mas algum cruzamento NÃO foi conclusivo
//   invalida           — registro/estrutura inválida ou contraditória
//   nao_avaliada       — a avaliação falhou ou não foi executada
//
// O CRUZAMENTO (`cruzamentos`) é só por identidade molecular: mesma molécula, ou componente de uma
// combinação prescrita. Classe, alérgeno desconhecido ou medicamento não identificado resultam em
// `nao_conclusivo` — nunca em "sem risco" nem em alergia confirmada.
// RM-110: REGRAS_GRUPO_ALERGIA acrescenta avisos entre moléculas do mesmo grupo, graduados pela reação
// informada. Os que exigem justificativa (danger) saem por alergia-pendente.ts; os demais (warning)
// entram em `alertas`. A tabela é parcial: ausência de aviso não exclui reação.
// ============================================================

import type { QuickSafetyAlert } from './safety-rules';
import { componentesDeNome, normalizarAlvo } from './safety-targets';

export type StatusAlergiasInformado = 'nao_informado' | 'sem_alergias_conhecidas' | 'informadas';
export type TipoAlergia = 'medicamento' | 'alimento' | 'ambiental' | 'outro';
export type GravidadeAlergia = 'leve' | 'moderada' | 'grave';

export interface RegistroAlergia {
  /** Substância ou medicamento (texto livre, nome ativo, sinônimo ou marca). */
  substancia: string;
  tipo?: TipoAlergia;
  gravidade?: GravidadeAlergia;
  reacao?: string;
  /** Quem informou (ex.: prescritor, paciente, prontuário). Não é inventado: fica vazio se não informado. */
  origem?: string;
  /** Data/hora do registro, quando suportada (ISO 8601). */
  registrado_em?: string;
  /** ID de entidade farmacológica, quando o registro já a identifica. */
  entidade_id?: string | null;
}

export interface AlergiasInput {
  status: StatusAlergiasInformado;
  registros?: RegistroAlergia[];
}

export type EstadoAvaliacaoAlergias = 'nao_informado' | 'ausencia_informada' | 'avaliada' | 'parcial' | 'invalida' | 'nao_avaliada';

export type IdentificacaoAlergeno = 'confirmada' | 'nao_confirmada' | 'classe_farmacologica' | 'desconhecida' | 'nao_aplicavel';

export interface RegistroAlergiaAvaliado {
  indice: number;
  substancia: string;
  valido: boolean;
  motivo_invalido?: string;
  escopo: 'medicamentosa' | 'nao_medicamentosa' | 'indeterminado';
  identificacao_molecular: IdentificacaoAlergeno;
  entidade_id?: string;
  molecula?: string;
  tipo?: TipoAlergia;
  gravidade?: GravidadeAlergia;
  reacao?: string;
  origem?: string;
  registrado_em?: string;
}

export type ResultadoCruzamento =
  | 'correspondencia_molecular'      // mesma molécula (ou componente) — identificação confirmada
  | 'correspondencia_nao_confirmada' // mesma molécula, mas a identificação do alérgeno NÃO está confirmada
  | 'sem_correspondencia_molecular'  // moléculas distintas (reatividade cruzada NÃO avaliada)
  | 'nao_conclusivo';

export type MotivoNaoConclusivo =
  | 'alergeno_nao_identificado'
  | 'alergeno_classe_sem_regra_documentada'
  | 'alergeno_combinacao_componente_indefinido'
  | 'alergeno_ambiguo'
  | 'medicamento_nao_identificado';

export interface CruzamentoAlergia {
  registro_indice: number;
  substancia: string;
  /** Texto do medicamento prescrito (null quando o cruzamento não pôde ser feito por item). */
  item: string | null;
  resultado: ResultadoCruzamento;
  via?: 'mesma_molecula' | 'componente_combinacao';
  motivo?: MotivoNaoConclusivo;
}

export interface AlertaAlergia extends QuickSafetyAlert {
  /** true só quando a identificação do alérgeno E do medicamento está confirmada. */
  confirmada: boolean;
  registro_indice: number;
  item: string;
}

export interface AvaliacaoAlergias {
  estado: EstadoAvaliacaoAlergias;
  registros: RegistroAlergiaAvaliado[];
  cruzamentos: CruzamentoAlergia[];
  alertas: AlertaAlergia[];
  pendencias: string[];
  limitacoes: string[];
  mensagem: string;
}

/** Item prescrito, já resolvido pela verificação molecular. */
export interface ItemPrescritoAlergia {
  texto: string;
  entidade_id?: string;
  molecula?: string;
  /** false quando a molécula não foi identificada com certeza (não reconhecida, ambígua entre moléculas, ID divergente). */
  identificado: boolean;
}

export type SubstanciaResolvida =
  | { tipo: 'molecula'; entidade_id: string; molecula: string; confirmada: boolean; ambigua: boolean }
  | { tipo: 'classe' }
  | { tipo: 'desconhecida' };

export type ResolverSubstancia = (texto: string, entidadeId?: string | null) => SubstanciaResolvida;

export const LIMITACOES_ALERGIA: readonly string[] = Object.freeze([
  'O cruzamento é feito apenas por identidade molecular (mesma molécula ou componente de combinação).',
  'Reatividade cruzada NÃO é avaliada por completo: entre moléculas diferentes há avisos só para alguns grupos, e a ausência de aviso não exclui reação.',
  'Alergias não medicamentosas (alimento, ambiental, outro) não são cruzadas com excipientes.',
]);

// ─── Grupos de alergia (RM-110) ─────────────────────────────

/** Sem acento, minúsculo, pontuação vira espaço (mantém o limite de palavra). */
const textoSimples = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export type TipoReacaoAlergia = 'grave_tardia' | 'grave_imediata' | 'leve' | 'desconhecida';

const TARDIA_GRAVE = /steven|\bsjs\b|\bnet\b|\bten\b|necrol|\bdress\b|\bpega\b|pustulos|bolh|descola|descama|mucosa|hepatit|nefrit|citopeni|agranulocit|anemia hemol/;
const IMEDIATA_GRAVE = /anafil|choque|glote|laring|angioedema|edema|inchac|broncoesp|falta de ar|dispne|chiado|hipotens|pressao baixa|desmai|sincop/;

/** Só é leve quando o registro diz "leve" e a descrição não traz sinal de gravidade. Na dúvida, fica como desconhecida. */
export function classificarReacao(r: { gravidade?: GravidadeAlergia; reacao?: string }): TipoReacaoAlergia {
  const t = textoSimples(r.reacao ?? '');
  if (TARDIA_GRAVE.test(t)) return 'grave_tardia';
  if (r.gravidade === 'grave' || IMEDIATA_GRAVE.test(t)) return 'grave_imediata';
  return r.gravidade === 'leve' ? 'leve' : 'desconhecida';
}

type NivelGrupo = 'danger' | 'warning';
export interface RegraGrupoAlergia {
  grupo: string;
  /** Texto da alergia (como escrito e, quando reconhecida, a molécula). */
  alergia: RegExp;
  /** Nome da molécula prescrita. */
  item: RegExp;
  /** Classe cadastrada: só usada quando nenhum nome da tabela casou com o medicamento. */
  classe?: RegExp;
  /** Um nível para tudo, ou por tipo de reação (o que faltar é danger). */
  nivel: NivelGrupo | Partial<Record<TipoReacaoAlergia, NivelGrupo>>;
  aviso: string;
  conduta: string;
}

const PENICILINAS = /penicilin|benzetacil|(amoxi|ampi|oxa|pipera|ticar|dicloxa)cilin|clavulan|sulbactam|tazobactam/;
const BETALACTAMICOS = new RegExp(PENICILINAS.source + '|\\bcef|penem\\b|carbapen|aztreonam|beta ?lactam');
const AMINOPEN_AMINOCEF = /(amoxi|ampi)cilin|aminopenicilin|cefalexin|cefadroxil|cefaclor|cefprozil/;
const SULFA_ANTIMICROBIANA = /\bsulfas?\b|sulfonamid|sulfamet|sulfadiaz|sulfassal|sulfasal|sulfapirid|sulfadox|cotrimox|bactrim/;
const AINE_FORTE = /salicil|\baas\b|aspirina|(ibu|ceto|loxo|flurbi)profeno|naproxeno|diclofenaco|cetorolaco|indometacina|piroxicam|tenoxicam|mefenamico|etodolaco/;
const AINE_QUALQUER = new RegExp(AINE_FORTE.source + '|\\baines?\\b|anti ?inflamat|meloxicam|nimesulid|coxibe?\\b');
const PIRAZOLONA = /dipiron|metamizol|novalgina|pirazolon|fenilbutazon|propifenazon/;
const AROMATICOS = /anticonvuls|carb(am)?azepin|fenitoin|hidantoin|fenobarbital|barbituric|primidona|lamotrigin/;
const IECA = /\biecas?\b|enzima conversora|(enala|capto|rami|perindo|lisino|benaze|quina|fosino|trandola|cilaza)pril/;
const BRA = /\bbras?\b|receptor (de|da) angiotensina|sartana?\b/;
const QUINOLONA = /quinolon|floxacin/;
const MACROLIDEO = /macrolid|(azitro|claritro|eritro|roxitro|espira)micina/;
const OPIOIDE_NATURAL = /morfina|codeina|hidromorfona/;
const FENTANILAS = /fentanil/;
const OPIOIDE_INFERIDO = /oxicodona|buprenorfina|tramadol|metadona|petidina|meperidina/;
const OPIOIDE_GENERICO = /opioid|opiac|opiace/;
const ANESTESICO_AMIDA = /(lido|bupiva|ropiva|mepiva|prilo|arti)caina/;
const HEPARINA = /heparin|(enoxa|dalte|nadro)parin/;
const ou = (...rs: RegExp[]) => new RegExp(rs.map((x) => x.source).join('|'));

/**
 * Tabela única de grupos (RM-110). Vale o maior nível entre as regras que casam; no empate, a primeira.
 * Fontes completas em cada bloco. "Precaução" no aviso = sem fonte direta para aquela molécula.
 */
export const REGRAS_GRUPO_ALERGIA: readonly RegraGrupoAlergia[] = [
  // AAAAI/ACAAI 2022 (tabela XII, cadeia lateral R1); DGAKI 2025; EAACI DRESS 2025; bulas de piperacilina e meropeném.
  { grupo: 'betalactâmicos com cadeia lateral igual ou parecida', alergia: ou(AMINOPEN_AMINOCEF, /\bpenicilinas?\b(?! (g|v|benz|crist|proc|pot))/), item: AMINOPEN_AMINOCEF, nivel: 'danger',
    aviso: 'As cadeias laterais são iguais ou parecidas, o que aumenta o risco de reação cruzada.', conduta: 'Evite. Escolha outra opção ou discuta com alergista.' },
  { grupo: 'penicilinas', alergia: ou(PENICILINAS, /beta ?lactam/), item: PENICILINAS, classe: /penicilin/, nivel: 'danger',
    aviso: 'Os dois são penicilinas.', conduta: 'Evite até esclarecer a alergia. Se for indispensável, encaminhe ao alergista.' },
  { grupo: 'cefalosporinas com cadeia lateral igual ou parecida', alergia: /ceftriaxon|cefotaxim|cefpodoxim|cefuroxim|ceftazidim|cefepim/, item: /ceftriaxon|cefotaxim|cefpodoxim|cefuroxim|ceftazidim|cefepim/, nivel: 'danger',
    aviso: 'As cadeias laterais são iguais ou parecidas, o que aumenta o risco de reação cruzada.', conduta: 'Evite. Escolha outra opção ou discuta com alergista.' },
  { grupo: 'ceftazidima e aztreonam', alergia: /ceftazidim|aztreonam/, item: /ceftazidim|aztreonam/, nivel: 'danger',
    aviso: 'Os dois têm a mesma cadeia lateral.', conduta: 'Evite. Escolha outra opção ou discuta com alergista.' },
  { grupo: 'cefalosporinas', alergia: /cefalosporin|beta ?lactam/, item: /\bcef/, classe: /cefalosporin/, nivel: 'danger',
    aviso: 'A alergia foi registrada pela classe, sem dizer qual medicamento causou a reação.', conduta: 'Descubra qual medicamento causou a reação antes de manter este.' },
  { grupo: 'carbapenêmicos', alergia: /penem\b|carbapen|beta ?lactam/, item: /penem\b/, classe: /carbapen/, nivel: 'danger',
    aviso: 'Os dois são carbapenêmicos, ou a alergia foi registrada para todos os betalactâmicos.', conduta: 'Evite. Escolha outra opção ou discuta com alergista.' },
  { grupo: 'betalactâmicos com cadeia lateral diferente', alergia: BETALACTAMICOS, item: BETALACTAMICOS, classe: /penicilin|cefalosporin|carbapen|beta ?lactam/, nivel: { leve: 'warning' },
    aviso: 'Os dois são betalactâmicos. Com cadeia lateral diferente a reação cruzada é menos frequente, mas não está excluída.', conduta: 'Confirme qual foi a reação. Após SJS, NET, DRESS ou lesão de órgão, não use nenhum betalactâmico. Após anafilaxia, prefira outra classe ou decida com alergista.' },

  // NHS SPS 09/2026; AAAAI/ACAAI 2022 (tabela XIV). Bulas de celecoxibe, glimepirida e hidroclorotiazida contraindicam.
  { grupo: 'sulfas antimicrobianas', alergia: SULFA_ANTIMICROBIANA, item: /sulfamet|sulfadiaz|sulfassal|sulfasal|sulfadox/, classe: /^sulfonamida/, nivel: 'danger',
    aviso: 'O medicamento é uma sulfa antimicrobiana ou libera uma.', conduta: 'Evite. Se for indispensável, encaminhe ao alergista.' },
  { grupo: 'sulfonamidas não antimicrobianas', alergia: SULFA_ANTIMICROBIANA, item: /tiazida|clortalidona|indapamida|furosemida|bumetanida|celecoxibe|parecoxibe|glic(azida|lazida)|glimepirida|glibenclamida|glipizida/, nivel: { grave_tardia: 'danger', grave_imediata: 'warning', leve: 'warning', desconhecida: 'warning' },
    aviso: 'O medicamento tem grupo sulfonamida, mas não é antimicrobiano. A reação cruzada é considerada improvável, sem estar excluída. As bulas de celecoxibe, glimepirida e hidroclorotiazida contraindicam o uso em alérgicos a sulfonamidas.', conduta: 'Confirme a reação e confira a bula. Após reação grave, considere primeiro uma opção sem sulfonamida.' },
  { grupo: 'sulfas e dapsona', alergia: SULFA_ANTIMICROBIANA, item: /dapsona/, nivel: { leve: 'warning' },
    aviso: 'Parte dos alérgicos a sulfa também reage à dapsona.', conduta: 'Após reação grave à sulfa, evite dapsona.' },

  // WAO 2025 (AINE); AAAAI/ACAAI 2022 (tabela XVIII); Agondi 2020 (dipirona, coorte brasileira); bula de celecoxibe.
  { grupo: 'anti-inflamatórios que inibem a COX-1', alergia: AINE_QUALQUER, item: AINE_FORTE, classe: /\baines?\b|nao esteroid/, nivel: 'danger',
    aviso: 'Parte dos pacientes reage a mais de um anti-inflamatório.', conduta: 'Evite até saber se a reação é a um só anti-inflamatório ou a vários. Asma com pólipo nasal: não use.' },
  { grupo: 'anti-inflamatórios com seletividade parcial para COX-2', alergia: AINE_QUALQUER, item: /meloxicam|nimesulid/, nivel: 'danger',
    aviso: 'O medicamento ainda inibe a COX-1 em parte.', conduta: 'Evite sem teste supervisionado.' },
  { grupo: 'anti-inflamatórios e coxibes', alergia: AINE_QUALQUER, item: /coxibe?\b/, nivel: { leve: 'warning' },
    aviso: 'A maioria dos alérgicos a anti-inflamatórios tolera coxibe, mas há reações. A bula contraindica após asma ou urticária com AAS ou anti-inflamatório.', conduta: 'Avalie com alergista. Se usar, dê a primeira dose com observação.' },
  { grupo: 'anti-inflamatórios e dipirona', alergia: AINE_QUALQUER, item: PIRAZOLONA, nivel: 'danger',
    aviso: 'Dipirona e anti-inflamatórios podem causar reação no mesmo paciente.', conduta: 'Evite até esclarecer. Não use dipirona como troca automática.' },
  { grupo: 'dipirona e anti-inflamatórios', alergia: PIRAZOLONA, item: ou(AINE_FORTE, /meloxicam|nimesulid|fenilbutazon/), classe: /\baines?\b|nao esteroid/, nivel: 'danger',
    aviso: 'Dipirona e anti-inflamatórios podem causar reação no mesmo paciente.', conduta: 'Evite até saber se a reação é só à dipirona.' },
  { grupo: 'anti-inflamatórios ou dipirona e paracetamol', alergia: ou(AINE_QUALQUER, PIRAZOLONA), item: /paracetamol/, nivel: { grave_tardia: 'danger', grave_imediata: 'warning', leve: 'warning', desconhecida: 'warning' },
    aviso: 'A maioria tolera paracetamol, mas doses de 1 g ou mais podem causar reação em parte dos pacientes.', conduta: 'Pergunte se o paciente já usou paracetamol sem reação e prefira dose baixa.' },

  // EAACI DRESS 2025 (50 a 70% entre algumas moléculas); bulas FDA 2026 de oxcarbazepina, fenitoína e lamotrigina.
  { grupo: 'anticonvulsivantes aromáticos', alergia: AROMATICOS, item: AROMATICOS, nivel: 'danger',
    aviso: 'Os dois são anticonvulsivantes aromáticos, grupo com reação cruzada frequente.', conduta: 'Evite o grupo, sobretudo após DRESS, SJS ou NET. Troque com orientação do neurologista e não suspenda anticonvulsivante de forma abrupta.' },

  // Bula Entresto (Anvisa 04/11/2026); bula FDA de enalapril 2026; Haymore 2008 (recorrência de 2 a 17% com BRA).
  { grupo: 'IECA', alergia: IECA, item: IECA, nivel: 'danger',
    aviso: 'Os dois são IECA. Angioedema com um IECA contraindica os outros.', conduta: 'Não use se houve angioedema. Se a queixa foi só tosse, ela também é efeito da classe.' },
  { grupo: 'IECA ou BRA e sacubitril/valsartana', alergia: ou(IECA, BRA, /sacubitril/), item: /sacubitril/, nivel: 'danger',
    aviso: 'Angioedema prévio com IECA ou BRA contraindica sacubitril/valsartana.', conduta: 'Confirme qual foi a reação. Não prescreva se houve angioedema.' },
  { grupo: 'BRA', alergia: BRA, item: BRA, nivel: 'danger',
    aviso: 'Os dois são BRA.', conduta: 'Evite a classe até esclarecer a reação.' },
  { grupo: 'IECA e BRA', alergia: IECA, item: BRA, nivel: { leve: 'warning' },
    aviso: 'Parte dos pacientes que tiveram angioedema com IECA volta a ter com BRA.', conduta: 'Prefira outra classe se houve angioedema. Se o BRA for necessário, oriente os sinais de alarme.' },
  { grupo: 'BRA e IECA', alergia: ou(BRA, /sacubitril/), item: IECA, nivel: 'warning',
    aviso: 'Precaução: angioedema por outra causa pode aumentar o risco de angioedema com IECA.', conduta: 'Confirme qual foi a reação. Prefira outra classe se houve angioedema.' },

  // Bula de levofloxacino e de azitromicina (Eurofarma); AAAAI/ACAAI 2022.
  { grupo: 'quinolonas', alergia: QUINOLONA, item: QUINOLONA, classe: QUINOLONA, nivel: 'danger',
    aviso: 'Os dois são quinolonas. A bula do levofloxacino contraindica o uso após alergia a outra quinolona.', conduta: 'Evite a classe. Escolha outra opção.' },
  { grupo: 'macrolídeos', alergia: MACROLIDEO, item: MACROLIDEO, classe: /macrolid/, nivel: 'danger',
    aviso: 'Os dois são macrolídeos. A bula da azitromicina contraindica o uso após alergia a qualquer macrolídeo.', conduta: 'Evite a classe. Escolha outra opção.' },

  // SBA/ASBAI 2020; coorte de 2025 (PMID 39745818). Oxicodona, buprenorfina, tramadol e metadona: inferência química.
  { grupo: 'opioides naturais', alergia: ou(OPIOIDE_NATURAL, OPIOIDE_GENERICO), item: OPIOIDE_NATURAL, nivel: { leve: 'warning' },
    aviso: 'São opioides relacionados. Coceira e rubor costumam ser efeito do opioide, mas existe alergia verdadeira.', conduta: 'Pergunte se houve falta de ar, queda de pressão ou angioedema. Se sim, evite o grupo.' },
  { grupo: 'fentanilas', alergia: ou(FENTANILAS, OPIOIDE_GENERICO), item: FENTANILAS, nivel: { leve: 'warning' },
    aviso: 'São opioides relacionados, ou a alergia foi registrada para a classe toda.', conduta: 'Pergunte se houve falta de ar, queda de pressão ou angioedema. Se sim, evite o grupo.' },
  { grupo: 'opioides naturais e fentanilas', alergia: ou(OPIOIDE_NATURAL, FENTANILAS), item: ou(OPIOIDE_NATURAL, FENTANILAS), nivel: { leve: 'warning', desconhecida: 'warning' },
    aviso: 'São opioides de grupos químicos diferentes. A reação cruzada parece rara, mas não está excluída.', conduta: 'Confirme a reação. Se houve anafilaxia, decida com monitorização.' },
  { grupo: 'outros opioides', alergia: ou(OPIOIDE_NATURAL, FENTANILAS, OPIOIDE_INFERIDO, OPIOIDE_GENERICO), item: ou(OPIOIDE_NATURAL, FENTANILAS, OPIOIDE_INFERIDO), nivel: 'warning',
    aviso: 'Precaução: os dois são opioides e não há dado específico sobre reação cruzada entre eles.', conduta: 'Confirme a reação. Se houve anafilaxia, discuta a escolha antes de usar.' },

  // Bula FDA de lidocaína 2026; SBA/ASBAI 2020.
  { grupo: 'anestésicos locais do tipo amida', alergia: ou(ANESTESICO_AMIDA, /anestesicos? loca/), item: ANESTESICO_AMIDA, nivel: 'danger',
    aviso: 'O medicamento é anestésico local do tipo amida.', conduta: 'Encaminhe para teste antes de novo uso. A reação pode ter sido vasovagal, ou ao vasoconstritor ou conservante.' },
  { grupo: 'anestésicos locais do tipo éster e amida', alergia: /(benzo|tetra|\bpro|cloropro)caina\b/, item: ANESTESICO_AMIDA, nivel: 'warning',
    aviso: 'São anestésicos locais de tipos diferentes. O conservante também pode ter causado a reação.', conduta: 'Confirme a substância e o conservante envolvidos.' },

  // Bula FDA de enoxaparina 05/2026 (contraindicações).
  { grupo: 'heparinas', alergia: ou(HEPARINA, /\bhit\b|\btih\b/), item: HEPARINA, nivel: 'danger',
    aviso: 'Os dois são heparinas.', conduta: 'Se foi trombocitopenia induzida por heparina, não use nenhuma heparina sem o hematologista, nem para lavar cateter.' },
];

export interface GrupoEncontrado { regra: RegraGrupoAlergia; nivel: NivelGrupo; reacao: TipoReacaoAlergia }

/** A alergia registrada casa com algum grupo da tabela (independe da receita). */
export function alergiaTemGrupo(textos: string[]): boolean {
  const t = textos.map(textoSimples);
  return REGRAS_GRUPO_ALERGIA.some((g) => t.some((x) => g.alergia.test(x)));
}

/** Regra de maior nível entre a alergia e um medicamento. `null` = nenhuma regra cadastrada, não ausência de risco. */
export function grupoEntre(reg: { substancia: string; molecula?: string; gravidade?: GravidadeAlergia; reacao?: string }, nomes: string[], classes: string[] = []): GrupoEncontrado | null {
  const alergia = [reg.substancia, reg.molecula ?? ''].map(textoSimples).filter(Boolean);
  const item = nomes.map(textoSimples).filter(Boolean);
  const classe = classes.map(textoSimples).filter(Boolean);
  const reacao = classificarReacao(reg);
  const peloNome = REGRAS_GRUPO_ALERGIA.some((g) => item.some((x) => g.item.test(x)));
  let melhor: GrupoEncontrado | null = null;
  for (const regra of REGRAS_GRUPO_ALERGIA) {
    if (!alergia.some((x) => regra.alergia.test(x))) continue;
    const casa = peloNome ? item.some((x) => regra.item.test(x)) : !!regra.classe && classe.some((x) => regra.classe!.test(x));
    if (!casa) continue;
    const nivel = typeof regra.nivel === 'string' ? regra.nivel : regra.nivel[reacao] ?? 'danger';
    if (!melhor || (nivel === 'danger' && melhor.nivel === 'warning')) melhor = { regra, nivel, reacao };
  }
  return melhor;
}

/** Texto comum aos avisos de grupo. Nunca diz que o uso é seguro. */
export function textoDoGrupo(reg: { substancia: string; gravidade?: GravidadeAlergia; reacao?: string }, item: string, g: GrupoEncontrado): Pick<QuickSafetyAlert, 'titulo' | 'descricao' | 'acao'> {
  const detalhe = `${reg.gravidade ? ` (${reg.gravidade})` : ''}${reg.reacao ? `, reação: ${reg.reacao}` : ''}`;
  const semReacao = g.reacao === 'desconhecida' ? ' A gravidade da reação não ficou clara no registro.' : '';
  return {
    titulo: `Alergia informada a ${reg.substancia} × ${item}`,
    descricao: `O paciente informou alergia a "${reg.substancia}"${detalhe}.${semReacao} Grupo: ${g.regra.grupo}. ${g.regra.aviso} O sistema não avalia a reação cruzada por completo.`,
    acao: `Confirme a alergia com o paciente. ${g.regra.conduta}`,
  };
}

/** "penicilina e dipirona" são duas alergias. O que está entre parênteses descreve, não separa. */
function separarAlergenos(texto: string): string[] {
  const partes = texto.replace(/\([^)]*\)?/g, ' ').split(/\s*[,;/+\n]\s*|\s+e\s+/i).map((p) => p.trim()).filter(Boolean);
  return partes.length > 1 ? partes : [texto];
}

const TIPOS: readonly string[] = ['medicamento', 'alimento', 'ambiental', 'outro'];
const GRAVIDADES: readonly string[] = ['leve', 'moderada', 'grave'];

function vazia(estado: EstadoAvaliacaoAlergias, mensagem: string, pendencias: string[] = []): AvaliacaoAlergias {
  return { estado, registros: [], cruzamentos: [], alertas: [], pendencias, limitacoes: [...LIMITACOES_ALERGIA], mensagem };
}

/** Avaliação não executada (erro do motor ou entrada inválida). */
export function alergiasNaoAvaliadas(motivo: string): AvaliacaoAlergias {
  return vazia('nao_avaliada', 'Avaliação de alergias NÃO executada: ' + motivo, ['avaliação de alergias não executada']);
}

function validarRegistro(r: unknown): string | null {
  if (!r || typeof r !== 'object') return 'registro não é um objeto';
  const o = r as Record<string, unknown>;
  if (typeof o.substancia !== 'string' || o.substancia.trim() === '') return 'substância ausente ou vazia';
  if (o.substancia.length > 200) return 'substância excede 200 caracteres';
  if (o.tipo !== undefined && (typeof o.tipo !== 'string' || !TIPOS.includes(o.tipo))) return 'tipo inválido';
  if (o.gravidade !== undefined && o.gravidade !== null && (typeof o.gravidade !== 'string' || !GRAVIDADES.includes(o.gravidade))) return 'gravidade inválida';
  if (o.reacao !== undefined && typeof o.reacao !== 'string') return 'reação inválida';
  if (o.origem !== undefined && typeof o.origem !== 'string') return 'origem inválida';
  if (o.entidade_id !== undefined && o.entidade_id !== null && typeof o.entidade_id !== 'string') return 'entidade_id inválido';
  if (o.registrado_em !== undefined) {
    if (typeof o.registrado_em !== 'string' || Number.isNaN(Date.parse(o.registrado_em))) return 'data do registro inválida';
  }
  return null;
}

export function avaliarAlergias(entrada: unknown, itens: ItemPrescritoAlergia[], resolver: ResolverSubstancia): AvaliacaoAlergias {
  if (entrada === undefined || entrada === null) {
    return vazia('nao_informado', 'Alergias NÃO informadas: a avaliação não ocorreu. Ausência de informação não significa ausência de alergia.', ['alergias não informadas']);
  }
  if (typeof entrada !== 'object') {
    return vazia('invalida', 'Informação de alergias inválida (estrutura não reconhecida): a avaliação não ocorreu.', ['informação de alergias inválida']);
  }
  const e = entrada as Record<string, unknown>;
  const status = e.status;
  const regs = e.registros;
  if (status !== 'nao_informado' && status !== 'sem_alergias_conhecidas' && status !== 'informadas') {
    return vazia('invalida', 'Informação de alergias inválida (status desconhecido): a avaliação não ocorreu.', ['informação de alergias inválida']);
  }
  if (regs !== undefined && !Array.isArray(regs)) {
    return vazia('invalida', 'Informação de alergias inválida (registros não é uma lista): a avaliação não ocorreu.', ['informação de alergias inválida']);
  }
  // Uma linha com várias alergias vira um registro por alergia, salvo quando o texto inteiro já é um medicamento reconhecido.
  const lista = ((regs ?? []) as unknown[]).flatMap((raw): unknown[] => {
    if (validarRegistro(raw)) return [raw];
    const o = raw as RegistroAlergia;
    if (o.entidade_id || (o.tipo && o.tipo !== 'medicamento')) return [raw];
    const partes = separarAlergenos(o.substancia);
    if (partes.length === 1) return [raw];
    const inteiro = resolver(o.substancia, null);
    if (inteiro.tipo === 'molecula' && inteiro.confirmada && !inteiro.ambigua) return [raw];
    return partes.map((substancia) => ({ ...o, substancia }));
  });

  if (status === 'nao_informado') {
    if (lista.length > 0) return vazia('invalida', 'Informação de alergias contraditória: status "não informado" com registros presentes.', ['informação de alergias contraditória']);
    return vazia('nao_informado', 'Alergias NÃO informadas: a avaliação não ocorreu. Ausência de informação não significa ausência de alergia.', ['alergias não informadas']);
  }
  if (status === 'sem_alergias_conhecidas') {
    if (lista.length > 0) return vazia('invalida', 'Informação de alergias contraditória: "sem alergias conhecidas" com registros presentes.', ['informação de alergias contraditória']);
    return vazia('ausencia_informada', 'Ausência de alergias INFORMADA (declaração do informante; não é uma verificação independente).');
  }
  if (lista.length === 0) {
    return vazia('invalida', 'Informação de alergias inválida: status "informadas" sem nenhum registro.', ['informação de alergias inválida']);
  }

  const registros: RegistroAlergiaAvaliado[] = [];
  const cruzamentos: CruzamentoAlergia[] = [];
  const alertas: AlertaAlergia[] = [];

  lista.forEach((raw, indice) => {
    const motivo = validarRegistro(raw);
    if (motivo) {
      const s = raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).substancia === 'string' ? ((raw as Record<string, unknown>).substancia as string) : '';
      registros.push({ indice, substancia: s, valido: false, motivo_invalido: motivo, escopo: 'indeterminado', identificacao_molecular: 'desconhecida' });
      return;
    }
    const r = raw as {
      substancia: string; tipo?: TipoAlergia; gravidade?: GravidadeAlergia; reacao?: string; origem?: string; registrado_em?: string; entidade_id?: string | null;
    };
    const base = { indice, substancia: r.substancia, valido: true, tipo: r.tipo, gravidade: r.gravidade ?? undefined, reacao: r.reacao, origem: r.origem, registrado_em: r.registrado_em };

    if (r.tipo && r.tipo !== 'medicamento') {
      registros.push({ ...base, escopo: 'nao_medicamentosa', identificacao_molecular: 'nao_aplicavel' });
      return;
    }

    const sub = resolver(r.substancia, r.entidade_id);
    if (sub.tipo === 'classe') {
      registros.push({ ...base, escopo: 'medicamentosa', identificacao_molecular: 'classe_farmacologica' });
      cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: null, resultado: 'nao_conclusivo', motivo: 'alergeno_classe_sem_regra_documentada' });
      return;
    }
    if (sub.tipo === 'desconhecida') {
      registros.push({ ...base, escopo: 'indeterminado', identificacao_molecular: 'desconhecida' });
      cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: null, resultado: 'nao_conclusivo', motivo: 'alergeno_nao_identificado' });
      return;
    }
    if (sub.ambigua) {
      registros.push({ ...base, escopo: 'medicamentosa', identificacao_molecular: 'nao_confirmada' });
      cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: null, resultado: 'nao_conclusivo', motivo: 'alergeno_ambiguo' });
      return;
    }

    registros.push({
      ...base, escopo: 'medicamentosa', identificacao_molecular: sub.confirmada ? 'confirmada' : 'nao_confirmada',
      entidade_id: sub.entidade_id, molecula: sub.molecula,
    });

    const alergenoNorm = normalizarAlvo(sub.molecula);
    const alergenoComps = componentesDeNome(alergenoNorm);
    const alergenoEhCombinacao = alergenoComps.length > 1;

    for (const item of itens) {
      if (!item.identificado || !item.molecula) {
        cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: item.texto, resultado: 'nao_conclusivo', motivo: 'medicamento_nao_identificado' });
        continue;
      }
      const itemNorm = normalizarAlvo(item.molecula);
      const itemComps = componentesDeNome(itemNorm);
      let via: 'mesma_molecula' | 'componente_combinacao' | null = null;
      if (itemNorm === alergenoNorm) via = 'mesma_molecula';
      else if (!alergenoEhCombinacao && itemComps.includes(alergenoNorm)) via = 'componente_combinacao';

      if (!via) {
        if (alergenoEhCombinacao && alergenoComps.some(c => itemComps.includes(c))) {
          cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: item.texto, resultado: 'nao_conclusivo', motivo: 'alergeno_combinacao_componente_indefinido' });
        } else {
          cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: item.texto, resultado: 'sem_correspondencia_molecular' });
        }
        continue;
      }

      const confirmada = sub.confirmada;
      cruzamentos.push({ registro_indice: indice, substancia: r.substancia, item: item.texto, resultado: confirmada ? 'correspondencia_molecular' : 'correspondencia_nao_confirmada', via });
      const gravTxt = r.gravidade ? `gravidade ${r.gravidade}` : 'gravidade não informada';
      const reacTxt = r.reacao ? `; reação: ${r.reacao}` : '';
      const origTxt = r.origem ? r.origem : 'não informada';
      alertas.push({
        id: `alergia-${indice}-${item.entidade_id ?? normalizarAlvo(item.texto)}`,
        tipo: 'alergia',
        // RM-110: marca não verificada ainda é o mesmo princípio ativo; como aviso simples, a receita saía sem justificativa.
        severidade: confirmada ? 'critical' : 'danger',
        titulo: confirmada
          ? `Alergia registrada: ${r.substancia} × ${item.texto}`
          : `Possível correspondência com alergia registrada (identificação NÃO confirmada): ${r.substancia} × ${item.texto}`,
        descricao: `Há registro de alergia a "${r.substancia}" (${gravTxt}${reacTxt}). O item prescrito contém o mesmo princípio ativo (${sub.molecula}${via === 'componente_combinacao' ? ', como componente de combinação' : ''}). Origem do registro: ${origTxt}.`
          + (confirmada ? '' : ' A identificação do alérgeno registrado não está confirmada.'),
        acao: 'Confirmar o registro com o paciente e reavaliar a prescrição antes de manter o medicamento.',
        confirmada,
        registro_indice: indice,
        item: item.texto,
      });
    }
  });

  // Avisos de grupo que não exigem justificativa. Os que exigem (danger) saem por alergia-pendente.ts.
  const moleculares = alertas.length;
  for (const reg of registros) {
    if (!reg.valido || reg.identificacao_molecular === 'nao_aplicavel') continue;
    for (const item of itens) {
      if (alertas.some(a => a.registro_indice === reg.indice && a.item === item.texto)) continue;
      const g = grupoEntre(reg, [item.molecula ?? item.texto]);
      if (g?.nivel !== 'warning') continue;
      alertas.push({
        id: `alergia-aviso-${reg.indice}-${item.entidade_id ?? normalizarAlvo(item.texto)}`, tipo: 'alergia', severidade: 'warning',
        ...textoDoGrupo(reg, item.texto, g), confirmada: false, registro_indice: reg.indice, item: item.texto,
      });
    }
  }

  const invalidos = registros.filter(x => !x.valido);
  const naoConclusivos = cruzamentos.filter(c => c.resultado === 'nao_conclusivo');
  const pendencias: string[] = [];
  for (const x of invalidos) pendencias.push(`registro ${x.indice + 1} inválido (${x.motivo_invalido})`);
  for (const c of naoConclusivos) {
    pendencias.push(`"${c.substancia}"${c.item ? ' × ' + c.item : ''}: avaliação não conclusiva (${c.motivo})`);
  }

  let estado: EstadoAvaliacaoAlergias;
  if (invalidos.length) estado = 'invalida';
  else if (naoConclusivos.length) estado = 'parcial';
  else estado = 'avaliada';

  const mensagem = estado === 'invalida'
    ? 'Registros de alergia inválidos: a avaliação não é confiável. ' + pendencias.join('; ') + '.'
    : estado === 'parcial'
      ? 'Alergias avaliadas PARCIALMENTE: há cruzamentos não conclusivos. Ausência de alerta de alergia não indica ausência de risco. ' + pendencias.join('; ') + '.'
      : moleculares
        ? `Alergias avaliadas por identidade molecular: ${moleculares} correspondência(s) encontrada(s).`
        : 'Alergias avaliadas por identidade molecular: nenhuma correspondência encontrada (reatividade cruzada não avaliada).';

  return { estado, registros, cruzamentos, alertas, pendencias, limitacoes: [...LIMITACOES_ALERGIA], mensagem };
}

/**
 * RM-105.2.1 — Rótulos da identificação do alérgeno. Fonte ÚNICA para a tela e para o anexo técnico.
 * Distinguem: identificado molecularmente × não identificado × classe (relevante, ainda não avaliada
 * molecularmente) × não medicamentosa (fora do escopo do cruzamento molecular atual).
 */
export const ROTULO_IDENTIFICACAO_ALERGENO: Record<IdentificacaoAlergeno, string> = {
  confirmada: 'alérgeno identificado molecularmente (identificação confirmada)',
  nao_confirmada: 'identificação molecular NÃO confirmada — avaliação não conclusiva',
  classe_farmacologica: 'alergia a CLASSE farmacológica — informação relevante AINDA NÃO avaliada molecularmente (não há regra de reatividade cruzada)',
  desconhecida: 'alérgeno NÃO identificado molecularmente — não avaliado',
  nao_aplicavel: 'alergia NÃO medicamentosa — fora do escopo do cruzamento molecular atual; excipientes não são avaliados',
};

/**
 * Frases de transparência da avaliação de alergias (nunca confundir "não avaliado" com "sem risco").
 * Só descreve; não cria regra nem altera gravidade.
 */
export function transparenciaAlergias(a: AvaliacaoAlergias): string[] {
  const linhas: string[] = [];
  const naoAvaliados = a.registros.filter(r => r.valido && (r.identificacao_molecular === 'classe_farmacologica' || r.identificacao_molecular === 'desconhecida' || r.identificacao_molecular === 'nao_confirmada'));
  const naoMed = a.registros.filter(r => r.valido && r.identificacao_molecular === 'nao_aplicavel');
  const invalidos = a.registros.filter(r => !r.valido);
  if (a.estado === 'nao_informado') linhas.push('Alergias não informadas: nada foi avaliado. A ausência de avaliação não indica ausência de risco.');
  if (a.estado === 'ausencia_informada') linhas.push('"Sem alergias conhecidas" é uma declaração do informante; não foi verificada de forma independente.');
  if (naoAvaliados.length) linhas.push('Há alergia(s) registrada(s) NÃO avaliada(s) molecularmente: ' + naoAvaliados.map(r => r.substancia).join(', ') + '. A ausência de alerta de alergia não indica ausência de risco.');
  if (invalidos.length) linhas.push('Há registro(s) de alergia inválido(s): a avaliação não é confiável.');
  if (naoMed.length) linhas.push('Alergia(s) não medicamentosa(s) (' + naoMed.map(r => r.substancia).join(', ') + ') ficam fora do cruzamento molecular atual; a avaliação de excipientes não é realizada.');
  return linhas;
}

/** Estado do contexto "alergias" no contrato de cobertura contextual. */
export function estadoContextoDeAlergias(a: AvaliacaoAlergias): { estado: 'informado' | 'nao_informado' | 'invalido' | 'nao_avaliado'; observacao: string } {
  switch (a.estado) {
    case 'ausencia_informada': return { estado: 'informado', observacao: 'Ausência de alergias informada (declaração); nenhum cruzamento necessário.' };
    case 'avaliada': return { estado: 'informado', observacao: 'Alergias registradas e cruzadas por identidade molecular (reatividade cruzada não avaliada).' };
    case 'nao_informado': return { estado: 'nao_informado', observacao: 'Alergias não informadas: a avaliação NÃO ocorreu (ausência de informação ≠ ausência de alergia).' };
    case 'invalida': return { estado: 'invalido', observacao: 'Informação de alergias inválida ou contraditória: a avaliação NÃO ocorreu de forma confiável.' };
    case 'parcial': return { estado: 'nao_avaliado', observacao: 'Cruzamento de alergias NÃO conclusivo para parte dos registros/medicamentos.' };
    default: return { estado: 'nao_avaliado', observacao: 'Avaliação de alergias não executada.' };
  }
}
