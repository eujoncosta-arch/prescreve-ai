// ============================================================
// RM-110 — nistatina, clotrimazol, isoconazol, simeticona e nirsevimabe.
// Só entra o que foi lido na fonte citada. Dose infantil em FAIXA ("1 a 6 mL", "3 a 5 gotas") ou por faixa de peso fica em TEXTO: o motor não calcula.
// Via vaginal é registrada como 'Tópico' com "VIA VAGINAL" nas instruções. A gravidade das interações é classificação nossa.
// ============================================================
import type { QuickDrug } from './pharma-database';

const F = {
  nistatinaVO: 'Bula profissional nistatina suspensão oral (Cristália) — https://www.cristalia.com.br/produto/266/bula-profissional',
  nistatinaEMS: 'Bula nistatina suspensão oral (EMS) — https://www.precopopular.com.br/_v/leaflet/download/MzczNDE1',
  nistatinaVag: 'Bula nistatina creme vaginal (Geolab, 2025) — https://www.precopopular.com.br/_v/leaflet/download/MzcxNjkx',
  nistatinaMedley: 'Bula nistatina creme vaginal (Medley, 2024) — https://www.precopopular.com.br/_v/leaflet/download/MzY5NTU0',
  canesten: 'Bulas Canesten creme e Gino-Canesten creme vaginal (Bayer, paciente) — https://img.drogasil.com.br/raiadrogasil_bula/GinoCanestenCremeVaginal-Bayer.pdf',
  canestenCaps: 'Bula profissional Gino-Canesten cápsula vaginal 500 mg (Bayer) — https://bula.gratis/pdfs/bula_1697160746159.pdf',
  isoconazolVag: 'Bula Gyno-Icaden (cópia) — https://www.saudedireta.com.br/catinc/drugs/bulas/gynoicaden.pdf',
  isoconazolDerm: 'Bula Icaden (Bayer/LEO Pharma, cópia) — https://consultaremedios.com.br/icaden/bula',
  simeticonaCp: 'Bula simeticona 40 mg (Medley, 2019) — https://img.drogasil.com.br/raiadrogasil_bula/SimeticonaMedley.pdf',
  simeticonaGotas: 'Bula simeticona gotas 75 mg/mL (Prati-Donaduzzi) — https://img.drogasil.com.br/raiadrogasil_bula/Simeticona75mgPrati.pdf',
  simeticonaCaps: 'Bula simeticona cápsula mole 125 mg (Aché, 2022) — https://www.ache.com.br/wp-content/uploads/application/pdf/bula-paciente-simeticona-capsula-mole.pdf',
  pcdtIST: 'PCDT IST, Ministério da Saúde (2022) — https://www.saude.sp.gov.br/resources/crt/assistencia/pcdt/pcdtists2022.pdf',
  febrasgo: 'FEBRASGO Position Statement 3, vulvovaginites na gestação (2024) — https://journalrbgo.org/wp-content/uploads/sites/4/articles_xml/1806-9339-rbgo-46-e-FPS03/1806-9339-rbgo-46-e-FPS03.pdf',
  guiaVSR: 'Ministério da Saúde, estratégia contra o VSR para prematuros e crianças com comorbidades (2026) — https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/guias-e-manuais/2026/guia-de-estrategia-contra-virus-sincicial-para-criancas-prematuras.pdf',
  nt31: 'Ministério da Saúde, Nota Técnica 31/2026-CGICI/DPNI — https://www.gov.br/saude/pt-br/composicao/svsa/pni/notas-tecnicas/2026/nota-tecnica-no-31-2026-cgici-dpni-svsa-ms',
} as const;

const TOPICO_SEM_AJUSTE = { child_a: 'Não descrito em bula (uso local)', child_b: 'Não descrito em bula (uso local)', child_c: 'Não descrito em bula (uso local)' };
const LATEX = 'Pode danificar preservativo de látex e diafragma: orientar outro método durante o tratamento';

export const RM110_GINECO: QuickDrug[] = [
  // ── Fonte: F.nistatinaVO, F.nistatinaEMS (apresentações) ──
  {
    id: 'nistatina-suspensao-oral', molecula: 'nistatina', nome_generico: 'Nistatina suspensão oral', sinonimos: ['nistatina oral', 'candidíase oral', 'sapinho'], categoria: 'antifungico', classe: 'Antifúngico poliênico',
    indicacao_contexto: 'Suspensão oral: candidíase da boca e do trato digestivo superior',
    indicacoes_principais: ['Candidíase da cavidade bucal', 'Candidíase do trato digestivo superior'],
    dose_adulto: { habitual: '100.000–600.000 UI', min: '100.000 UI', max: '600.000 UI (6 mL) por tomada', unidade: 'UI', via: 'VO', frequencias: ['4x/dia'], instrucoes: '1 a 6 mL da suspensão de 100.000 UI/mL. Agitar, bochechar e manter na boca por alguns minutos antes de engolir. Manter por pelo menos 48 h após a melhora. Reavaliar se persistir após 14 dias.' },
    dose_pediatrica: { calculo: 'dose por faixa', dose_por_kg: 0, unidade: 'mL', frequencia_divisoes: 4, max_dose_dia: 24, max_dose_dia_unidade: 'mL/dia', faixa_etaria: 'Prematuros e baixo peso: 1 mL 4x/dia | Lactentes: 1 a 2 mL 4x/dia | Crianças: 1 a 6 mL 4x/dia', observacao: 'Suspensão 100.000 UI/mL. Em lactentes, metade da dose em cada lado da boca. O volume dentro da faixa é escolha do médico.' },
    ajuste_hepatico: { child_a: 'Não descrito em bula', child_b: 'Não descrito em bula', child_c: 'Não descrito em bula' },
    contraindicacoes_rapidas: ['Hipersensibilidade à nistatina', 'Má absorção de glicose-galactose (contém sacarose)', 'Insuficiência de sacarase-isomaltase (contém sacarose)'], interacoes_importantes: [],
    alertas_especiais: ['Não usar para micose sistêmica', 'Produto Cristália contém sacarose (500 mg/mL): cautela em diabetes', 'Produto Cristália contém etanol'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Nistatina', laboratorio: 'Cristália', concentracoes: ['100.000 UI/mL'], formas: ['Suspensão oral 50 mL'] }, { nome: 'Nistatina EMS (genérico)', laboratorio: 'EMS', concentracoes: ['100.000 UI/mL'], formas: ['Suspensão oral 40 mL', 'Suspensão oral 50 mL'] }],
    guidelines_referencia: [F.nistatinaVO, F.nistatinaEMS],
  },
  // ── Fonte: F.nistatinaVag, F.nistatinaMedley, F.pcdtIST ──
  {
    id: 'nistatina-creme-vaginal', molecula: 'nistatina', nome_generico: 'Nistatina creme vaginal', sinonimos: ['nistatina vaginal', 'candidíase vaginal'], categoria: 'antifungico', classe: 'Antifúngico poliênico',
    indicacao_contexto: 'Creme vaginal: candidíase vulvovaginal',
    indicacoes_principais: ['Candidíase vulvovaginal'],
    dose_adulto: { habitual: '100.000 UI', max: '2 aplicadores/dia em casos graves', unidade: 'UI', via: 'Tópico', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL: 1 aplicador cheio (4 g do creme de 25.000 UI/g) por dia, por 14 dias. Não interromper na menstruação.' },
    uso_pediatrico: 'nao_aplicavel', ajuste_hepatico: TOPICO_SEM_AJUSTE,
    contraindicacoes_rapidas: ['Hipersensibilidade à nistatina'], interacoes_importantes: [], alertas_especiais: [LATEX, 'Na gestação, evitar pressão do aplicador sobre o colo do útero', 'O PCDT IST (2022) orienta tratar gestante e lactante só por via vaginal'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Nistatina Geolab (genérico)', laboratorio: 'Geolab', concentracoes: ['25.000 UI/g'], formas: ['Creme vaginal 60 g + 14 aplicadores'] }, { nome: 'Nistatina Medley (genérico)', laboratorio: 'Medley', concentracoes: ['25.000 UI/g'], formas: ['Creme vaginal 60 g + 14 aplicadores'] }],
    guidelines_referencia: [F.nistatinaVag, F.nistatinaMedley, F.pcdtIST],
  },
  // ── Fonte: F.canesten ──
  {
    id: 'clotrimazol-creme-dermatologico', molecula: 'clotrimazol', nome_generico: 'Clotrimazol creme dermatológico', sinonimos: ['Canesten', 'micose de pele', 'frieira', 'tinha'], categoria: 'antifungico', classe: 'Antifúngico imidazólico tópico',
    indicacao_contexto: 'Creme dermatológico: micoses da pele',
    indicacoes_principais: ['Micose do pé, da mão, do corpo e da virilha', 'Pitiríase versicolor', 'Candidíase da pele', 'Vulvite e balanite por Candida'],
    dose_adulto: { habitual: 'Camada fina na área afetada (cerca de 0,5 cm de creme cobre a área da palma da mão)', max: '3 aplicações/dia', unidade: 'mg', via: 'Tópico', frequencias: ['2x/dia', '3x/dia'], instrucoes: 'Uso adulto e pediátrico. Micoses por dermatófitos: 3 a 4 semanas. Manter até 2 semanas após o fim dos sintomas.' },
    dose_pediatrica: { calculo: 'aplicação tópica', dose_por_kg: 0, unidade: 'aplicação', frequencia_divisoes: 2, max_dose_dia: 3, max_dose_dia_unidade: 'aplicações/dia', faixa_etaria: 'Uso pediátrico previsto em bula, sem dose própria: camada fina 2 a 3x/dia' },
    ajuste_hepatico: TOPICO_SEM_AJUSTE,
    contraindicacoes_rapidas: ['Hipersensibilidade ao clotrimazol ou ao álcool cetoestearílico'], interacoes_importantes: [],
    alertas_especiais: ['Na área genital, reduz a eficácia de preservativo de látex, diafragma e espermicida', 'Reavaliar se persistir por mais de 4 semanas', 'Evitar contato com os olhos', 'Não usar nos 3 primeiros meses de gravidez sem orientação médica'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Canesten', laboratorio: 'Bayer', concentracoes: ['10 mg/g'], formas: ['Creme dermatológico 20 g'] }],
    guidelines_referencia: [F.canesten],
  },
  // ── Fonte: F.canesten, F.canestenCaps, F.febrasgo ──
  {
    id: 'clotrimazol-vaginal', molecula: 'clotrimazol', nome_generico: 'Clotrimazol vaginal', sinonimos: ['Gino-Canesten', 'candidíase vaginal'], categoria: 'antifungico', classe: 'Antifúngico imidazólico vaginal',
    indicacao_contexto: 'Creme ou cápsula vaginal: candidíase vulvovaginal',
    indicacoes_principais: ['Candidíase vulvovaginal'],
    dose_adulto: { habitual: 'Creme 10 mg/g: 5 g por 6 noites | Creme 20 mg/g: 5 g por 3 noites | Cápsula 500 mg: dose única', max: '1 aplicação/dia', unidade: 'g', via: 'Tópico', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL, à noite, ao deitar. Não tratar durante a menstruação.' },
    esquemas: [
      { rotulo: 'Creme vaginal 10 mg/g, 6 noites', via: 'Tópico', habitual: '5 g', max: '1 aplicação/dia', unidade: 'g', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL: 1 aplicador cheio (5 g), à noite, 6 dias seguidos.', fonte: F.canesten },
      { rotulo: 'Creme vaginal 20 mg/g, 3 noites', via: 'Tópico', habitual: '5 g', max: '1 aplicação/dia', unidade: 'g', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL: 1 aplicador cheio (5 g), à noite, 3 dias seguidos.', fonte: F.canesten },
      { rotulo: 'Cápsula vaginal 500 mg, dose única', via: 'Tópico', habitual: '500 mg', max: '500 mg (dose única)', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'VIA VAGINAL, profundamente, à noite. Na gestação, inserir sem aplicador.', fonte: F.canestenCaps },
      { rotulo: 'Gestante: creme 10 mg/g (1%), 7 noites', via: 'Tópico', habitual: '5 g', max: '1 aplicação/dia', unidade: 'g', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL por 7 dias (FEBRASGO 2024). A bula do creme orienta não usar aplicador na gestação.', fonte: F.febrasgo },
    ],
    uso_pediatrico: 'nao_aplicavel', ajuste_hepatico: TOPICO_SEM_AJUSTE,
    contraindicacoes_rapidas: ['Hipersensibilidade ao clotrimazol'],
    interacoes_importantes: [{ com: 'tacrolimo', severidade: 'moderada', descricao: 'Clotrimazol vaginal pode elevar o nível do tacrolimo oral: monitorar.' }, { com: 'sirolimo', severidade: 'moderada', descricao: 'Clotrimazol vaginal pode elevar o nível do sirolimo oral: monitorar.' }],
    alertas_especiais: ['Reduz a eficácia de preservativo de látex e diafragma', 'Reavaliar se persistir por mais de 7 dias', 'Não usar nos 3 primeiros meses de gravidez sem orientação médica', 'Lactação: a bula da cápsula permite; a do creme manda suspender a amamentação. O PCDT IST (2022) aceita a via vaginal'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Gino-Canesten', laboratorio: 'Bayer', concentracoes: ['10 mg/g'], formas: ['Creme vaginal 35 g'] }, { nome: 'Gino-Canesten 3', laboratorio: 'Bayer', concentracoes: ['20 mg/g'], formas: ['Creme vaginal 20 g'] }, { nome: 'Gino-Canesten cápsula', laboratorio: 'Bayer', concentracoes: ['500 mg'], formas: ['Cápsula vaginal'] }],
    guidelines_referencia: [F.canesten, F.canestenCaps, F.febrasgo, F.pcdtIST],
  },
  // ── Fonte: F.isoconazolVag (texto integral lido em cópia; o PDF do fabricante não foi encontrado) ──
  {
    id: 'isoconazol-vaginal', molecula: 'nitrato de isoconazol', nome_generico: 'Isoconazol vaginal', sinonimos: ['isoconazol', 'Gyno-Icaden', 'candidíase vaginal'], categoria: 'antifungico', classe: 'Antifúngico imidazólico vaginal',
    indicacao_contexto: 'Creme ou óvulo vaginal: infecção fúngica da vagina',
    indicacoes_principais: ['Infecções fúngicas da vagina'],
    dose_adulto: { habitual: 'Creme 10 mg/g: 1 aplicador por 7 noites | Óvulo 600 mg: dose única', max: '1 aplicação/dia', unidade: 'g', via: 'Tópico', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL, profundamente, à noite, ao deitar. Não tratar durante a menstruação.' },
    esquemas: [
      { rotulo: 'Creme vaginal 10 mg/g, 7 noites', via: 'Tópico', habitual: '5 g', max: '1 aplicação/dia', unidade: 'g', frequencias: ['1x/dia'], instrucoes: 'VIA VAGINAL: 1 aplicador (5 g), 7 dias seguidos.', fonte: F.isoconazolVag },
      { rotulo: 'Óvulo 600 mg, dose única', via: 'Tópico', habitual: '600 mg', max: '600 mg (dose única)', unidade: 'mg', frequencias: ['Dose única'], instrucoes: 'VIA VAGINAL, profundamente, com a luva ou dedeira da embalagem.', fonte: F.isoconazolVag },
    ],
    uso_pediatrico: 'nao_aplicavel', ajuste_hepatico: TOPICO_SEM_AJUSTE,
    contraindicacoes_rapidas: ['Hipersensibilidade ao isoconazol'], interacoes_importantes: [],
    alertas_especiais: ['Pode danificar preservativo de látex e diafragma', 'Evitar ducha vaginal durante o tratamento e na semana seguinte', 'Na gestação, usar o aplicador com cautela', 'Conferir na bula do produto vendido: a dose foi lida em cópia da bula, não no site do fabricante'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Gyno-Icaden', laboratorio: 'Laboratório a conferir na bula', concentracoes: ['10 mg/g', '600 mg'], formas: ['Creme vaginal 40 g', 'Óvulo vaginal'] }],
    guidelines_referencia: [F.isoconazolVag],
  },
  // ── Fonte: F.isoconazolDerm ──
  {
    id: 'isoconazol-dermatologico', molecula: 'nitrato de isoconazol', nome_generico: 'Isoconazol dermatológico', sinonimos: ['Icaden', 'micose de pele', 'frieira'], categoria: 'antifungico', classe: 'Antifúngico imidazólico tópico',
    indicacao_contexto: 'Creme, solução ou spray: micoses da pele',
    indicacoes_principais: ['Micoses superficiais da pele'],
    dose_adulto: { habitual: 'Aplicar na área afetada', max: '1 aplicação/dia', unidade: 'mg', via: 'Tópico', frequencias: ['1x/dia'], instrucoes: '2 a 3 semanas; até 4 semanas nas formas resistentes ou entre os dedos. Manter ao menos 2 semanas após a cura clínica.' },
    dose_pediatrica: { calculo: 'aplicação tópica', dose_por_kg: 0, unidade: 'aplicação', frequencia_divisoes: 1, max_dose_dia: 1, max_dose_dia_unidade: 'aplicação/dia', faixa_etaria: 'Uso pediátrico previsto em bula, sem dose própria: 1 aplicação/dia' },
    ajuste_hepatico: TOPICO_SEM_AJUSTE,
    contraindicacoes_rapidas: ['Hipersensibilidade ao isoconazol'], interacoes_importantes: [], alertas_especiais: ['Não aplicar nas mamas durante a lactação', 'Conferir na bula do produto vendido: a dose foi lida em cópia da bula, não no site do fabricante'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Icaden', laboratorio: 'Bayer', concentracoes: ['10 mg/g'], formas: ['Creme dermatológico 20 g'] }, { nome: 'Icaden solução', laboratorio: 'Bayer', concentracoes: ['10 mg/mL'], formas: ['Solução tópica 30 mL', 'Solução tópica spray 60 mL'] }],
    guidelines_referencia: [F.isoconazolDerm],
  },
  // ── Fonte: F.simeticonaCp, F.simeticonaGotas, F.simeticonaCaps ──
  {
    id: 'simeticona', molecula: 'simeticona', nome_generico: 'Simeticona', sinonimos: ['dimeticona', 'antigases', 'gases', 'Luftal'], categoria: 'gastroenterologia', classe: 'Antiflatulento',
    indicacoes_principais: ['Gases em excesso no aparelho digestivo', 'Preparo para endoscopia ou colonoscopia (auxiliar)'],
    dose_adulto: { habitual: '40 mg', max: '500 mg/dia', unidade: 'mg', via: 'VO', frequencias: ['3x/dia'], instrucoes: 'Comprimido de 40 mg junto às refeições.' },
    esquemas: [
      { rotulo: 'Comprimido 40 mg', via: 'VO', habitual: '40 mg', max: '500 mg/dia', unidade: 'mg', frequencias: ['3x/dia'], instrucoes: 'Junto às refeições.', fonte: F.simeticonaCp },
      { rotulo: 'Gotas 75 mg/mL (30 gotas/mL), adulto e acima de 12 anos', via: 'VO', habitual: '13 gotas', max: '200 gotas (500 mg) por dia', unidade: 'gotas', frequencias: ['3x/dia'], instrucoes: 'Direto na boca ou em um pouco de água. Gotas por mL mudam com a marca: conferir a bula do frasco.', fonte: F.simeticonaGotas },
      { rotulo: 'Cápsula 125 mg, adulto', via: 'VO', habitual: '125 mg', max: '500 mg/dia', unidade: 'mg', frequencias: ['6/6h'], instrucoes: 'Se necessário, repetir com intervalo de 6 horas. No máximo 4 cápsulas por dia. Não indicada para crianças.', fonte: F.simeticonaCaps },
    ],
    dose_pediatrica: { calculo: 'dose por faixa', dose_por_kg: 0, unidade: 'gotas', frequencia_divisoes: 3, max_dose_dia: 72, max_dose_dia_unidade: 'gotas/dia', faixa_etaria: 'Lactentes: 3 a 5 gotas 3x/dia | Até 12 anos: 5 a 10 gotas 3x/dia', observacao: 'Gotas 75 mg/mL com 30 gotas/mL (Prati-Donaduzzi), máximo de 72 gotas/dia até 12 anos. Outra marca tem outra contagem de gotas por mL e outro máximo: seguir a bula do frasco.' },
    ajuste_hepatico: { child_a: 'Não descrito em bula', child_b: 'Não descrito em bula', child_c: 'Não descrito em bula' },
    contraindicacoes_rapidas: ['Hipersensibilidade à simeticona', 'Distensão abdominal grave', 'Cólica grave', 'Dor por mais de 36 horas', 'Massa abdominal palpável', 'Suspeita de obstrução ou perfuração intestinal'],
    interacoes_importantes: [{ com: 'levotiroxina', severidade: 'leve', descricao: 'Pode prejudicar a absorção da levotiroxina.' }],
    alertas_especiais: ['Gotas por mL mudam entre marcas: definir a marca antes de prescrever em gotas', 'Reavaliar se os sintomas passarem de 14 dias'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Simeticona (genérico)', laboratorio: 'Medley', concentracoes: ['40 mg'], formas: ['Comprimido'] }, { nome: 'Simeticona (genérico)', laboratorio: 'Prati-Donaduzzi', concentracoes: ['75 mg/mL'], formas: ['Emulsão oral (gotas)'] }, { nome: 'Simeticona', laboratorio: 'Aché', concentracoes: ['125 mg'], formas: ['Cápsula gelatinosa mole'] }],
    guidelines_referencia: [F.simeticonaCp, F.simeticonaGotas, F.simeticonaCaps],
  },
  // ── Fonte: F.guiaVSR, F.nt31 ──
  {
    id: 'nirsevimabe', molecula: 'nirsevimabe', nome_generico: 'Nirsevimabe', sinonimos: ['VSR', 'vírus sincicial', 'bronquiolite', 'anti-VSR'], categoria: 'pediatria', classe: 'Anticorpo monoclonal contra o VSR',
    indicacoes_principais: ['Prevenção de infecção respiratória por VSR em prematuros (até 36 semanas e 6 dias) com menos de 6 meses', 'Prevenção de VSR em crianças com comorbidade elegível, com menos de 24 meses'],
    dose_adulto: { habitual: 'Não aplicável — uso pediátrico', max: 'Ver dose pediátrica', unidade: 'mg', via: 'IM', frequencias: ['Dose única'], instrucoes: 'Aplicar no vasto lateral da coxa. Prematuros: o ano todo, de preferência antes da alta da maternidade. Demais elegíveis: na sazonalidade, de fevereiro a agosto.' },
    dose_pediatrica: { calculo: 'dose por faixa de peso', dose_por_kg: 0, unidade: 'mg', frequencia_divisoes: 1, max_dose_dia: 200, max_dose_dia_unidade: 'mg (dose única)', faixa_etaria: '1ª sazonalidade, menos de 5 kg: 50 mg (0,5 mL) dose única | 5 kg ou mais: 100 mg (1 mL) dose única | Comorbidade, sazonalidades seguintes, menos de 24 meses: 200 mg', observacao: 'Solução 100 mg/mL. Os 200 mg são 2 injeções de 1 mL em locais diferentes. Dose por faixa de peso, não por kg.' },
    contraindicacoes_rapidas: ['Hipersensibilidade grave ou anafilaxia prévia ao nirsevimabe ou aos excipientes'], interacoes_importantes: [],
    alertas_especiais: ['Via IM: cautela em plaquetas baixas, distúrbio de coagulação ou uso de anticoagulante', 'Observar a criança por 15 a 30 minutos após a aplicação', 'O PNI não recomenda alternar palivizumabe e nirsevimabe'], uso_gestante: 'avaliar', uso_lactante: 'avaliar',
    marcas: [{ nome: 'Nirsevimabe (SUS)', laboratorio: 'Sanofi Medley Farmacêutica Ltda.', concentracoes: ['100 mg/mL'], formas: ['Solução injetável IM'] }],
    guidelines_referencia: [F.guiaVSR, F.nt31],
  },
];
