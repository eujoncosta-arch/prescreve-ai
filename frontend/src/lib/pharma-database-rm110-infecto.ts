// ============================================================
// RM-110 — fosfomicina trometamol e norfloxacino.
// Só entra o que foi lido na fonte citada. A gravidade das interações é
// classificação nossa: as bulas não graduam.
// Códigos ATC conferidos em https://atcddd.fhi.no/atc_ddd_index/
//
// NORFLOXACINO — pendências:
// - A vigência da bula NÃO foi confirmada na ANVISA: foram lidas só cópias de terceiros.
// - Norxacin (Globo) foi visto só no consultaremedios (por isso `verificado: false`).
// - Omitidos de propósito, por contrariarem a EMA 2018 ou a diretriz atual: profilaxia da
//   gastroenterite do viajante, ITU crônica recorrente, gonorreia e cistite.
// - A bula ajusta com ClCr ≤ 30; o motor usa [mínimo inclusivo, máximo exclusivo), daí 31.
// - `dialisavel: false` é preenchimento do campo obrigatório: a bula não informa.
// ============================================================
import type { QuickDrug } from './pharma-database';

const F = {
  monuril: 'https://databaseprodotti.zambon.com/sites/default/files/product_downloads/Bula%20do%20Profissional%20de%20Sa%C3%BAde%20-%20Monuril.pdf',
  consensoITU: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9392033/',
  norfloxacino: 'https://bula.com.br/original/norfloxacina',
} as const;

export const RM110_INFECTO: QuickDrug[] = [
  // ── Fonte: bula do profissional Monuril (Zambon); SBI/FEBRASGO/SBU/SBPC-ML 2020; EAU 2026 ──
  {
    id: 'fosfomicina',
    molecula: 'Fosfomicina trometamol',
    nome_generico: 'Fosfomicina Trometamol',
    sinonimos: ['monuril', 'fosfomicina', 'fosfomycin', 'fosfomicina trometamina'],
    categoria: 'antibiotico',
    classe: 'Derivado do ácido fosfônico',
    atc_code: 'J01XX01',
    indicacoes_principais: [
      'Cistite aguda não complicada (1ª linha)',
      'Bacteriúria assintomática na gestação',
      'Uretrite inespecífica e ITU pós-operatória (bula)',
      'Profilaxia em cirurgia ou instrumentação urológica (bula)',
    ],
    dose_adulto: {
      habitual: '3 g', max: '3 g por dose', unidade: 'g', via: 'VO', frequencias: ['Dose única'],
      instrucoes: 'Dissolver 1 envelope em 50 a 75 mL de água e tomar logo, em jejum ou 2 a 3 h após refeição, de preferência ao deitar e após urinar.',
    },
    esquemas: [
      { rotulo: 'Cistite aguda não complicada', via: 'VO', habitual: '3 g', max: '3 g', unidade: 'g', frequencias: ['Dose única'], instrucoes: '1 envelope, em jejum, ao deitar e após urinar.', fonte: F.monuril },
      { rotulo: 'Bacteriúria assintomática na gestação', via: 'VO', habitual: '3 g', max: '3 g', unidade: 'g', frequencias: ['Dose única'], instrucoes: 'Conforme urocultura.', fonte: F.consensoITU },
      { rotulo: 'Infecção por Pseudomonas, Proteus ou Enterobacter', via: 'VO', habitual: '3 g', max: '6 g no total', unidade: 'g', frequencias: ['Dose única'], instrucoes: 'Repetir 1 envelope 24 h depois (2 envelopes no total).', fonte: F.monuril },
      { rotulo: 'Profilaxia em cirurgia ou instrumentação urológica', via: 'VO', habitual: '3 g', max: '6 g no total', unidade: 'g', frequencias: ['Dose única'], instrucoes: '1 envelope 3 h antes e repetir 1 envelope 24 h depois do procedimento (2 envelopes no total).', fonte: F.monuril },
    ],
    uso_pediatrico: 'nao_aplicavel',
    ajuste_renal: { normal: '3 g dose única', tfg_60_30: 'Sem ajuste descrito na bula', tfg_30_15: 'Sem ajuste descrito na bula', tfg_lt_15: 'ClCr < 10 ou hemodiálise: contraindicado', dialisavel: true },
    ajuste_hepatico: { child_a: 'Sem ajuste', child_b: 'Sem ajuste', child_c: 'Sem ajuste' },
    contraindicacoes_rapidas: ['Hipersensibilidade à fosfomicina', 'ClCr < 10 mL/min ou hemodiálise'],
    interacoes_importantes: [
      { com: 'Metoclopramida', severidade: 'moderada', descricao: 'Reduz os níveis de fosfomicina; outros procinéticos podem ter efeito semelhante' },
      { com: 'Varfarina e outros antagonistas da vitamina K', severidade: 'moderada', descricao: 'Pode alterar o INR; monitorar' },
    ],
    alertas_especiais: [
      'Não usar para pielonefrite ou infecção sistêmica: a indicação é ITU baixa',
      'Contém sacarose: cautela em diabetes e intolerância à frutose',
      'Diarreia intensa: investigar C. difficile',
      'Menores de 12 anos: segurança e eficácia não estabelecidas',
    ],
    uso_gestante: 'avaliar',
    uso_lactante: 'avaliar',
    marcas: [
      { nome: 'Monuril', laboratorio: 'Zambon', concentracoes: ['3 g'], formas: ['Granulado para solução oral (envelope)'], verificado: true },
    ],
    guidelines_referencia: ['SBI/FEBRASGO/SBU/SBPC-ML 2020', 'EAU 2026'],
  },

  // ── Fonte: cópias da bula (bula.com.br; Uni Norflox em saudedireta.com.br); EMA 2018; ANVISA/Bayer 2019 (aorta) ──
  {
    id: 'norfloxacino',
    molecula: 'Norfloxacino',
    nome_generico: 'Norfloxacino',
    sinonimos: ['norfloxacina', 'norfloxacin', 'uni norflox'],
    categoria: 'antibiotico',
    classe: 'Fluoroquinolona',
    atc_code: 'J01MA06',
    indicacoes_principais: [
      'ITU conforme cultura, quando não houver alternativa adequada',
      'Gastroenterite bacteriana aguda (bula)',
    ],
    dose_adulto: {
      habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', via: 'VO', frequencias: ['12/12h'],
      instrucoes: '1 h antes ou 2 h depois das refeições ou de leite. Separar em 2 h de antiácido, ferro, zinco, sucralfato e polivitamínico.',
    },
    esquemas: [
      { rotulo: 'ITU (com cultura, sem alternativa adequada)', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 7 a 10 dias.', clcr: [31, null], fonte: F.norfloxacino },
      { rotulo: 'Gastroenterite bacteriana aguda', via: 'VO', habitual: '400 mg', max: '800 mg/dia', unidade: 'mg', frequencias: ['12/12h'], instrucoes: 'Por 5 dias. Não usar em quadro leve ou autolimitado.', clcr: [31, null], fonte: F.norfloxacino },
      { rotulo: 'ITU, ClCr até 30', via: 'VO', habitual: '400 mg', max: '400 mg/dia', unidade: 'mg', frequencias: ['1x/dia'], instrucoes: 'Mesma duração da infecção tratada.', clcr: [0, 31], fonte: F.norfloxacino },
    ],
    uso_pediatrico: 'nao_aplicavel',
    ajuste_renal: { normal: '400 mg 12/12h', tfg_60_30: 'Sem ajuste', tfg_30_15: '400 mg 1x/dia', tfg_lt_15: '400 mg 1x/dia', dialisavel: false },
    ajuste_hepatico: { child_a: 'Sem ajuste descrito na bula', child_b: 'Sem ajuste descrito na bula', child_c: 'Sem ajuste descrito na bula' },
    contraindicacoes_rapidas: ['Hipersensibilidade a quinolonas', 'Menores de 18 anos'],
    interacoes_importantes: [
      { com: 'Corticosteroides', severidade: 'grave', descricao: 'Maior risco de ruptura de tendão; evitar a associação' },
      { com: 'Varfarina', severidade: 'grave', descricao: 'Pode aumentar o INR; monitorar' },
      { com: 'Teofilina', severidade: 'grave', descricao: 'Aumenta o nível de teofilina' },
      { com: 'Ciclosporina', severidade: 'moderada', descricao: 'Pode aumentar a ciclosporinemia' },
      { com: 'Glibenclamida', severidade: 'grave', descricao: 'Hipoglicemia grave' },
      { com: 'Antiácidos, ferro, zinco, sucralfato, didanosina e polivitamínicos', severidade: 'moderada', descricao: 'Reduzem a absorção; separar em pelo menos 2 h' },
      { com: 'Nitrofurantoína', severidade: 'moderada', descricao: 'Antagonismo; não associar' },
      { com: 'Antiarrítmicos classe Ia ou III', severidade: 'grave', descricao: 'Prolongamento do QT' },
    ],
    alertas_especiais: [
      'NÃO usar em cistite não complicada: preferir fosfomicina ou nitrofurantoína (SBI/FEBRASGO/SBU 2020; EAU 2026)',
      'TENDÃO: risco de tendinite e ruptura, maior com corticoide e em > 60 anos. Suspender ao primeiro sinal de dor',
      'AORTA: risco de aneurisma e dissecção. Evitar em paciente de risco, salvo falta de alternativa',
      'Efeitos incapacitantes e potencialmente permanentes em tendão, músculo, nervo e sistema nervoso central (EMA 2018)',
      'Convulsão, fotossensibilidade, hemólise na deficiência de G6PD e prolongamento do QT',
      'Miastenia gravis: pode piorar a fraqueza muscular',
      'Conferir a disponibilidade e a bula vigente antes de prescrever',
    ],
    uso_gestante: 'risco',
    uso_lactante: 'risco',
    marcas: [
      { nome: 'Norxacin', laboratorio: 'Globo', concentracoes: ['400 mg'], formas: ['Comprimido'], verificado: false },
    ],
    guidelines_referencia: ['SBI/FEBRASGO/SBU/SBPC-ML 2020', 'EAU 2026', 'EMA 2018'],
  },
];
