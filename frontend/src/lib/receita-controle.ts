/**
 * Classificacao do receituario por molecula.
 *
 * Fontes oficiais abertas em 29/12/2026 (portal AnvisaLegis):
 *  - Listas A1, A2, A3, B1, B2, C1, C2, C3 e C5: Anexo I da Portaria SVS/MS 344/1998,
 *    Atualizacao n. 102, publicada pela RDC 1.052, de 18/12/2026 (DOU n. 240, de 22/12/2026).
 *  - Antimicrobianos e agonistas de GLP-1: Instrucao Normativa 360, de 23/04/2025,
 *    que define a lista da RDC 471/2021 (alterada pela RDC 973/2025).
 *  - Regras de receituario (arts. 35, 36, 40, 41, 43, 45, 46, 50, 52, 55, 57, 59 e 60 da Portaria 344).
 *
 * Regra de seguranca: o que nao foi comparado com as listas devolve 'verificar', nunca 'simples'.
 * As listas abaixo foram extraidas do texto oficial por programa; nao as edite de memoria.
 */

export const FONTES_CONTROLE = {
  portaria344: {
    norma: 'Portaria SVS/MS nº 344/1998, Anexo I, Atualização nº 102 (RDC nº 1.052/2026)',
    data_lista: '2026-12-18',
    publicada_em: '2026-12-22',
    url: 'https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=RDC&numeroAto=00001052&seqAto=000&valorAno=2026&orgao=RDC/DC/ANVISA/MS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true',
    url_regras: 'https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=POR&numeroAto=00000344&seqAto=000&valorAno=1998&orgao=SVS/MS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true',
  },
  rdc471: {
    norma: 'RDC nº 471/2021 (alterada pela RDC nº 973/2025) e IN nº 360/2025',
    data_lista: '2025-04-23',
    url: 'https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=RDC&numeroAto=00000471&seqAto=000&valorAno=2021&orgao=RDC/DC/ANVISA/MS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true',
    url_lista: 'https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=INM&numeroAto=00000360&seqAto=000&valorAno=2025&orgao=DC/ANVISA/MS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true',
  },
  consultado_em: '2026-12-30',
} as const;

export type ListaControle = 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'C1' | 'C2' | 'C3' | 'C5' | 'ANTIMICROBIANO' | 'GLP1';

export type TipoReceita =
  | 'simples'
  | 'antimicrobiano'
  | 'retencao_glp1'
  | 'controle_especial'
  | 'notificacao_a'
  | 'notificacao_b'
  | 'notificacao_b2'
  | 'notificacao_retinoide'
  | 'notificacao_c3'
  | 'verificar';

export interface RegraTipoReceita {
  rotulo: string;
  vias: 1 | 2;
  /** null = a norma aberta nao fixa prazo para este tipo. */
  validade_dias: number | null;
  /** false = depende de talonario/numeracao oficial; o sistema nao imprime como receita. */
  imprimivel: boolean;
  /** Limite de dias de tratamento por receita; null = sem limite nas normas abertas. */
  max_dias_tratamento: number | null;
  max_itens: number | null;
  quantidade_por_extenso: boolean;
  aviso: string;
}

export const REGRAS_TIPO: Record<TipoReceita, RegraTipoReceita> = {
  simples: { rotulo: 'Receita simples', vias: 1, validade_dias: null, imprimivel: true, max_dias_tratamento: null, max_itens: null, quantidade_por_extenso: false, aviso: '' },
  antimicrobiano: { rotulo: 'Receita de antimicrobiano (retenção da 2ª via)', vias: 2, validade_dias: 10, imprimivel: true, max_dias_tratamento: null, max_itens: null, quantidade_por_extenso: false, aviso: 'Duas vias; a farmácia retém a 2ª. Validade de 10 dias (IN nº 360/2025). Em tratamento acima de 30 dias, indique uso contínuo e a quantidade para cada 30 dias; a receita serve para novas compras por até 90 dias da emissão (RDC nº 471/2021, art. 9º).' },
  retencao_glp1: { rotulo: 'Receita com retenção (agonista de GLP-1)', vias: 2, validade_dias: 90, imprimivel: true, max_dias_tratamento: null, max_itens: null, quantidade_por_extenso: false, aviso: 'Duas vias; a farmácia retém a 2ª. Validade de 90 dias (IN nº 360/2025).' },
  controle_especial: { rotulo: 'Receita de Controle Especial', vias: 2, validade_dias: 30, imprimivel: true, max_dias_tratamento: 60, max_itens: 3, quantidade_por_extenso: true, aviso: 'Duas vias. Validade de 30 dias. Até 60 dias de tratamento e 3 substâncias por receita, salvo justificativa com CID ou diagnóstico (Portaria nº 344/1998, arts. 52, 57, 59 e 60). Anticonvulsivantes e antiparkinsonianos: até 6 meses. Injetáveis: no máximo 5 ampolas por receita, salvo justificativa com CID ou diagnóstico.' },
  notificacao_a: { rotulo: 'Notificação de Receita A (amarela)', vias: 1, validade_dias: 30, imprimivel: false, max_dias_tratamento: 30, max_itens: 1, quantidade_por_extenso: true, aviso: 'Exige Notificação de Receita A com numeração oficial. Injetáveis: no máximo 5 ampolas por receita, salvo justificativa com CID ou diagnóstico. O sistema não emite esse documento.' },
  notificacao_b: { rotulo: 'Notificação de Receita B (azul)', vias: 1, validade_dias: 30, imprimivel: false, max_dias_tratamento: 60, max_itens: 1, quantidade_por_extenso: true, aviso: 'Exige Notificação de Receita B com numeração oficial. Injetáveis: no máximo 5 ampolas por receita, salvo justificativa com CID ou diagnóstico. O sistema não emite esse documento.' },
  notificacao_b2: { rotulo: 'Notificação de Receita B2 (azul)', vias: 1, validade_dias: 30, imprimivel: false, max_dias_tratamento: 30, max_itens: 1, quantidade_por_extenso: true, aviso: 'Exige Notificação de Receita B2 com numeração oficial e Termo de Responsabilidade do Prescritor (RDC nº 50/2014). Até 30 dias de tratamento; sibutramina, até 60 dias. O sistema não emite esse documento.' },
  notificacao_retinoide: { rotulo: 'Notificação de Receita Especial de Retinoides', vias: 1, validade_dias: 30, imprimivel: false, max_dias_tratamento: 30, max_itens: 1, quantidade_por_extenso: true, aviso: 'Exige Notificação de Receita Especial com numeração oficial. O sistema não emite esse documento.' },
  notificacao_c3: { rotulo: 'Notificação de Receita Especial (lista C3)', vias: 1, validade_dias: 20, imprimivel: false, max_dias_tratamento: 30, max_itens: 1, quantidade_por_extenso: true, aviso: 'Exige Notificação de Receita Especial própria e Termo de Responsabilidade e Esclarecimento (RDC nº 11/2011 e nº 191/2017). Validade de 20 dias; lenalidomida em mulher que pode engravidar, 7 dias a partir do teste de gravidez. Até 30 dias de tratamento. O sistema não emite esse documento.' },
  verificar: { rotulo: 'Tipo de receita a confirmar', vias: 1, validade_dias: null, imprimivel: false, max_dias_tratamento: null, max_itens: null, quantidade_por_extenso: true, aviso: 'O sistema não conseguiu classificar este item. Confirme o tipo de receita antes de emitir.' },
};

export const LISTAS_OFICIAIS: Record<ListaControle, readonly string[]> = {
  A1: [
    'Acetilmetadol',
    'Alfacetilmetadol',
    'Alfameprodina',
    'Alfametadol',
    'Alfaprodina',
    'Alfentanila',
    'Alilprodina',
    'Anileridina',
    'Bezitramida',
    'Benzetidina',
    'Benzilmorfina',
    'Benzoilmorfina',
    'Betacetilmetadol',
    'Betameprodina',
    'Betametadol',
    'Betaprodina',
    'Buprenorfina',
    'Butorfanol',
    'Clonitazeno',
    'Codoxima',
    'Concentrado de palha de dormideira',
    'Dextromoramida',
    'Diampromida',
    'Dietiltiambuteno',
    'Difenoxilato',
    'Difenoxina',
    'Diidromorfina',
    'Dimefeptanol (metadol)',
    'Dimenoxadol',
    'Dimetiltiambuteno',
    'Dioxafetila',
    'Dipipanona',
    'Drotebanol',
    'Etilmetiltiambuteno',
    'Etonitazeno',
    'Etoxeridina',
    'Fenadoxona',
    'Fenampromida',
    'Fenazocina',
    'Fenomorfano',
    'Fenoperidina',
    'Fentanila',
    'Furetidina',
    'Hidrocodona',
    'Hidromorfinol',
    'Hidromorfona',
    'Hidroxipetidina',
    'Intermediário da metadona (4-ciano-2-dimetilamina-4,4-difenilbutano)',
    'Intermediário da moramida (ácido 2-metil-3-morfolina-1,1-difenilpropano carboxílico)',
    'Intermediário "a" da petidina (4-ciano-1-metil-4-fenilpiperidina)',
    'Intermediário "b" da petidina (éster etílico do ácido 4-fenilpiperidina-4-carboxilíco)',
    'Intermediário "c" da petidina (ácido-1-metil-4-fenilpiperidina-4-carboxílico)',
    'Isometadona',
    'Levofenacilmorfano',
    'Levometorfano',
    'Levomoramida',
    'Levorfanol',
    'Metadona',
    'Metazocina',
    'Metildesorfina',
    'Metildiidromorfina',
    'Metopona',
    'Mirofina',
    'Morferidina',
    'Morfina',
    'Morinamida',
    'Nicomorfina',
    'Noracimetadol',
    'Norlevorfanol',
    'Normetadona',
    'Normorfina',
    'Norpipanona',
    'N-oxicodeína',
    'N-oximorfina',
    'Ópio',
    'Oripavina',
    'Oxicodona',
    'Oximorfona',
    'Petidina',
    'Piminodina',
    'Piritramida',
    'Proeptazina',
    'Properidina',
    'Racemetorfano',
    'Racemoramida',
    'Racemorfano',
    'Remifentanila',
    'Sufentanila',
    'Tapentadol',
    'Tebacona',
    'Tebaína',
    'Tilidina',
    'Trimeperidina',
    'Viminol',
  ],
  A2: [
    'Acetildiidrocodeina',
    'Codeína',
    'Dextropropoxifeno',
    'Diidrocodeína',
    'Etilmorfina',
    'Folcodina',
    'Nalbufina',
    'Nalorfina',
    'Nicocodina',
    'Nicodicodina',
    'Norcodeína',
    'Propiram',
    'Tramadol',
  ],
  A3: [
    'Anfetamina',
    'Catina',
    'Clorfentermina',
    'Dexanfetamina',
    'Dronabinol',
    'Femetrazina',
    'Fenciclidina',
    'Fenetilina',
    'Fenfluramina',
    'Levanfetamina',
    'Lisdexanfetamina',
    'Metilfenidato',
    'Metilsinefrina',
    'Tanfetamina',
  ],
  B1: [
    'Alfaxalona',
    'Alobarbital',
    'Alprazolam',
    'Amineptina',
    'Amobarbital',
    'Aprobarbital',
    'Armodafinila',
    'Barbexaclona',
    'Barbital',
    'Bromazepam',
    'Bromazolam',
    'Brotizolam',
    'Butabarbital',
    'Butalbital',
    'Camazepam',
    'Carisoprodol',
    'Cetamina',
    'Cetazolam',
    'Ciclobarbital',
    'Clobazam',
    'Clonazepam',
    'Clonazolam',
    'Clorazepam',
    'Clorazepato',
    'Clordiazepóxido',
    'Cloreto de etila',
    'Cloreto de metileno/diclorometano',
    'Clotiazepam',
    'Cloxazolam',
    'Delorazepam',
    'Diazepam',
    'Diclazepam',
    'Escetamina',
    'Estazolam',
    'Eszopiclona',
    'Etclorvinol',
    'Etilanfetamina (N-etilanfetamina)',
    'Etinamato',
    'Etizolam',
    'Fenazepam',
    'Fenobarbital',
    'Flualprazolam',
    'Flubromazolam',
    'Fludiazepam',
    'Flunitrazepam',
    'Flunitrazolam',
    'Flurazepam',
    'GBL',
    'GHB - (ácido gama - hidroxibutírico)',
    'Glutetimida',
    'Halazepam',
    'Haloxazolam',
    'Lefetamina',
    'Lemborexante',
    'Loflazepato de etila',
    'Loprazolam',
    'Lorazepam',
    'Lormetazepam',
    'Medazepam',
    'Meprobamato',
    'Mesocarbo',
    'Metilfenobarbital (prominal)',
    'Metiprilona',
    'Midazolam',
    'Modafinila',
    'Nimetazepam',
    'Nitrazepam',
    'Norcanfano (fencanfamina)',
    'Nordazepam',
    'Oxazepam',
    'Oxazolam',
    'Pemolina',
    'Pentazocina',
    'Pentobarbital',
    'Perampanel',
    'Pinazepam',
    'Pipradrol',
    'Pirovalerona',
    'Prazepam',
    'Prolintano',
    'Propilexedrina',
    'Remimazolam',
    'Secbutabarbital',
    'Secobarbital',
    'Temazepam',
    'Tetrazepam',
    'Tiamilal',
    'Tiopental',
    'Triazolam',
    'Tricloroetileno',
    'Triexifenidil',
    'Vinilbital',
    'Zaleplona',
    'Zolpidem',
    'Zopiclona',
  ],
  B2: [
    'Aminorex',
    'Anfepramona',
    'Femproporex',
    'Fendimetrazina',
    'Fentermina',
    'Mazindol',
    'Mefenorex',
    'Sibutramina',
  ],
  C1: [
    'Acepromazina',
    'Ácido valpróico',
    'Agomelatina',
    'Amantadina',
    'Amissulprida',
    'Amitriptilina',
    'Amoxapina',
    'Aripiprazol',
    'Asenapina',
    'Atomoxetina',
    'Azaciclonol',
    'Beclamida',
    'Benactizina',
    'Benfluorex',
    'Benzidamina',
    'Benzoctamina',
    'Benzoquinamida',
    'Biperideno',
    'Brexpiprazol',
    'Brivaracetam',
    'Bupropiona',
    'Buspirona',
    'Butaperazina',
    'Butriptilina',
    'Canabidiol (CBD)',
    'Captodiamo',
    'Carbamazepina',
    'Caroxazona',
    'Celecoxibe',
    'Cenobamato',
    'Ciclarbamato',
    'Ciclexedrina',
    'Ciclopentolato',
    'Cisaprida',
    'Citalopram',
    'Clomacrano',
    'Clometiazol',
    'Clomipramina',
    'Clorexadol',
    'Clorpromazina',
    'Clorprotixeno',
    'Clotiapina',
    'Clozapina',
    'Dapoxetina',
    'Desflurano',
    'Desipramina',
    'Desvenlafaxina',
    'Deutetrabenazina',
    'Dexetimida',
    'Dexmedetomidina',
    'Dibenzepina',
    'Dimetracrina',
    'Disopiramida',
    'Dissulfiram',
    'Divalproato de sódio',
    'Dixirazina',
    'Donepezila',
    'Doxepina',
    'Droperidol',
    'Duloxetina',
    'Ectiluréia',
    'Emilcamato',
    'Enflurano',
    'Entacapona',
    'Escitalopram',
    'Estiripentol',
    'Etomidato',
    'Etoricoxibe',
    'Etossuximida',
    'Facetoperano',
    'Femprobamato',
    'Fenaglicodol',
    'Fenelzina',
    'Feniprazina',
    'Fenitoina',
    'Flufenazina',
    'Flumazenil',
    'Fluoxetina',
    'Flupentixol',
    'Fluvoxamina',
    'Gabapentina',
    'Galantamina',
    'Haloperidol',
    'Halotano',
    'Hidrato de cloral',
    'Hidroclorbezetilamina',
    'Hidroxidiona',
    'Homofenazina',
    'Imicloprazina',
    'Imipramina',
    'Imipraminóxido',
    'Iproclozida',
    'Isocarboxazida',
    'Isoflurano',
    'Isopropil-crotonil-uréia',
    'Lacosamida',
    'Lamotrigina',
    'Leflunomida',
    'Levetiracetam',
    'Levomepromazina',
    'Levomilnaciprana',
    'Lisurida',
    'Lítio',
    'Loperamida',
    'Loxapina',
    'Lumiracoxibe',
    'Lurasidona',
    'Mavacanteno',
    'Maprotilina',
    'Meclofenoxato',
    'Mefenoxalona',
    'Mefexamida',
    'Memantina',
    'Mepazina',
    'Mesoridazina',
    'Metilnaltrexona',
    'Metilpentinol',
    'Metisergida',
    'Metixeno',
    'Metopromazina',
    'Metoxiflurano',
    'Mianserina',
    'Milnaciprana',
    'Miltefosina',
    'Minaprina',
    'Mirtazapina',
    'Misoprostol',
    'Moclobemida',
    'Molnupiravir',
    'Moperona',
    'Naloxona',
    'Naltrexona',
    'Nefazodona',
    'Nialamida',
    'Nitrito de isobutila',
    'Nitrito de isopentila',
    'Nitrito de isopropila',
    'Nomifensina',
    'Nortriptilina',
    'Noxiptilina',
    'Olanzapina',
    'Opipramol',
    'Oxcarbazepina',
    'Oxibuprocaína (benoxinato)',
    'Oxifenamato',
    'Oxipertina',
    'Paliperidona',
    'Parecoxibe',
    'Paroxetina',
    'Penfluridol',
    'Perfenazina',
    'Pergolida',
    'Periciazina (propericiazina)',
    'Pimozida',
    'Pipamperona',
    'Pipotiazina',
    'Pramipexol',
    'Pregabalina',
    'Primidona',
    'Proclorperazina',
    'Promazina',
    'Propanidina',
    'Propiomazina',
    'Propofol',
    'Protipendil',
    'Protriptilina',
    'Proximetacaina',
    'Quetiapina',
    'Ramelteona',
    'Rasagilina',
    'Reboxetina',
    'Ribavirina',
    'Rimonabanto',
    'Risperidona',
    'Rivastigmina',
    'Rofecoxibe',
    'Ropinirol',
    'Rotigotina',
    'Rufinamida',
    'Selegilina',
    'Sertralina',
    'Sevoflurano',
    'Sulpirida',
    'Sultoprida',
    'Tacrina',
    'Teriflunomida',
    'Tetrabenazina',
    'Tetracaína',
    'Tiagabina',
    'Tianeptina',
    'Tiaprida',
    'Tioproperazina',
    'Tioridazina',
    'Tiotixeno',
    'Tolcapona',
    'Topiramato',
    'Tranilcipromina',
    'Trazodona',
    'Triclofós',
    'Trifluoperazina',
    'Trifluperidol',
    'Trimipramina',
    'Troglitazona',
    'Valdecoxibe',
    'Valproato sódico',
    'Venlafaxina',
    'Veraliprida',
    'Vigabatrina',
    'Vilazodona',
    'Vortioxetina',
    'Ziprasidona',
    'Zotepina',
    'Zuclopentixol',
  ],
  C2: [
    'Acitretina',
    'Adapaleno',
    'Bexaroteno',
    'Isotretinoína',
    'Tretinoína',
  ],
  C3: [
    'Ftalimidoglutarimida (talidomida)',
    'Lenalidomida',
    'Pomalidomida',
  ],
  C5: [
    'Androstanolona',
    'Bolasterona',
    'Boldenona',
    'Cloroxomesterona',
    'Clostebol',
    'Deidroclormetiltestosterona',
    'Drostanolona',
    'Estanolona',
    'Estanozolol',
    'Etilestrenol',
    'Fluoximesterona ou fluoximetiltestosterona',
    'Formebolona',
    'Gestrinona',
    'Mesterolona',
    'Metandienona ou metandrostenolona',
    'Metandranona',
    'Metandriol',
    'Metenolona',
    'Metiltestosterona',
    'Mibolerona',
    'Nandrolona',
    'Noretandrolona',
    'Oxandrolona',
    'Oximesterona',
    'Oximetolona',
    'Prasterona (deidroepiandrosterona - DHEA)',
    'Somapacitana',
    'Somatrogona',
    'Somatropina (hormônio do crescimento humano)',
    'Testosterona',
    'Trembolona',
  ],
  ANTIMICROBIANO: [
    'ácido clavulânico',
    'ácido fusídico',
    'ácido nalidíxico',
    'ácido oxolínico',
    'ácido pipemídico',
    'amicacina',
    'amoxicilina',
    'ampicilina',
    'axetilcefuroxima',
    'azitromicina',
    'aztreonam',
    'bacitracina',
    'besifloxacino',
    'brodimoprima',
    'capreomicin',
    'carbenicilina',
    'cefaclor',
    'cefadroxil',
    'cefalexina',
    'cefalotina',
    'cefazolina',
    'cefepima',
    'cefodizima',
    'cefoperazona',
    'cefotaxima',
    'cefoxitina',
    'cefpodoxima',
    'cefefpiroma',
    'cefprozil',
    'ceftadizima',
    'ceftarolina fosamila',
    'ceftobiprol',
    'ceftriaxona',
    'cefuroxima',
    'ciprofloxacina',
    'claritromicina',
    'clindamicina',
    'clofazimina',
    'clorfenesina',
    'cloranfenicol',
    'cloxacilina',
    'dactinomicina',
    'daptomicina',
    'dapsona',
    'delamanide',
    'dicloxacilina',
    'difenilsulfona',
    'diidroestreptomicina',
    'diritromicina',
    'doripenem',
    'doxiciclina',
    'eritromicina',
    'ertapenem',
    'espectinomicina',
    'espiramicina',
    'estreptomicina',
    'etambutol',
    'etionamida',
    'fosfomicina',
    'ftalilsulfatiazol',
    'gatifloxacina',
    'gemifloxacino',
    'gentamicina',
    'gramicidina',
    'imipenem',
    'isoniazida',
    'levofloxacina',
    'linezolida',
    'limeciclina',
    'lincomicina',
    'lomefloxacina',
    'loracarbef',
    'mandelamina',
    'meropenem',
    'metampicilina',
    'metronidazol',
    'minociclina',
    'miocamicina',
    'mitomicina',
    'moxifloxacino',
    'mupirocina',
    'neomicina',
    'netilmicina',
    'nitrofural',
    'nitrofurantoína',
    'nitroxolina',
    'norfloxacina',
    'ofloxacina',
    'oxacilina',
    'oxitetraciclina',
    'pefloxacina',
    'penicilina G',
    'penicilina V',
    'piperacilina',
    'pirazinamida',
    'polimixina B',
    'pristinamicina',
    'protionamida',
    'retapamulina',
    'rifabutina',
    'rifamicina',
    'rifampicina',
    'rifapentina',
    'rosoxacina',
    'roxitromicina',
    'sulbactam',
    'sulfacetamida',
    'sulfadiazina',
    'sulfadoxina',
    'sulfaguanidina',
    'sulfamerazina',
    'sulfanilamida',
    'sulfametizol',
    'sulfametoxazol',
    'sulfametoxipiridazina',
    'sulfametoxipirimidina',
    'sulfatiazol',
    'sultamicilina',
    'tazobactam',
    'tedizolida',
    'teicoplanina',
    'telitromicina',
    'tetraciclina',
    'tianfenicol',
    'ticarcilina',
    'tigeciclina',
    'tirotricina',
    'tobramicina',
    'trimetoprima',
    'trovafloxacina',
    'vancomicina',
  ],
  GLP1: [
    'semaglutida',
    'liraglutida',
    'dulaglutida',
    'tirzepatida',
    'lixisenatida',
  ],
};

/** Componentes do catalogo comparados nome a nome com as listas acima e ausentes delas. */
export const MOLECULAS_FORA_DAS_LISTAS: readonly string[] = [
  'acarbose',
  'aceclofenaco',
  'acetato de ciproterona',
  'acetato de clormadinona',
  'acetato de medroxiprogesterona',
  'aciclovir',
  'acido acetilsalicilico',
  'acido folico',
  'acido ibandronico',
  'acido tranexamico',
  'aclidinio',
  'adenosina',
  'albendazol',
  'alendronato',
  'alopurinol',
  'alteplase',
  'ambroxol',
  'amiodarona',
  'anfotericina b',
  'anlodipino',
  'apixabana',
  'aprepitanto',
  'atenolol',
  'atorvastatina',
  'atropina',
  'azatioprina',
  'beclometasona',
  'benralizumabe',
  'betaistina',
  'betametasona',
  'bevacizumabe',
  'bicarbonato de sodio',
  'bicarbonato de sodio oral',
  'bisacodil',
  'bisoprolol',
  'budesonida',
  'cabergolina',
  'cafeina citrato',
  'calcitriol',
  'capecitabina',
  'carbocisteina',
  'carbonato de calcio',
  'carbonato de lantanio',
  'carboplatina',
  'carvedilol',
  'caspofungina',
  'cetoconazol',
  'cetoprofeno',
  'cetorolaco de trometamol',
  'ciclesonida',
  'ciclosporina',
  'cimetidina',
  'cinacalcete',
  'cisatracurio',
  'cisplatina',
  'clopidogrel',
  'cloridrato de levocetirizina',
  'clortalidona',
  'colecalciferol',
  'dabigatrana',
  'dapagliflozina',
  'darbepoetina alfa',
  'denosumabe',
  'desogestrel',
  'dexametasona',
  'dicloridrato de levocetirizina',
  'dienogeste',
  'digoxina',
  'diltiazem',
  'diosmina',
  'dipirona',
  'dipropionato de betametasona',
  'dobutamina',
  'docetaxel',
  'domperidona',
  'dopamina',
  'dornase alfa',
  'doxazosina',
  'doxorrubicina',
  'dupilumabe',
  'ebastina',
  'empagliflozina',
  'enalapril',
  'enoxaparina',
  'epinefrina',
  'eplerenona',
  'epoetina alfa',
  'esomeprazol magnesico',
  'espironolactona',
  'estradiol',
  'etinilestradiol',
  'ezetimiba',
  'famotidina',
  'fenofibrato',
  'fenoterol',
  'ferro intravenoso',
  'fexofenadina',
  'filgrastim',
  'finerenona',
  'finasterida',
  'fitomenadiona',
  'fluconazol',
  'fludrocortisona',
  'fluorouracil',
  'fluticasona',
  'fluticasona furoato',
  'fluticasona propionato',
  'formoterol',
  'fosfato dissodico de betametasona',
  'fumarato de formoterol diidratado',
  'furoato de mometasona',
  'furosemida',
  'gencitabina',
  'glibenclamida',
  'glicazida',
  'glicopirronio',
  'glimepirida',
  'gluconato de calcio',
  'granisetrona',
  'helio-oxigenio',
  'hesperidina',
  'hidralazina',
  'hidroclorotiazida',
  'hidrocortisona',
  'hidroxicloroquina',
  'hidroxido de aluminio',
  'hidroxizina',
  'hidroxocobalamina',
  'hioscina butilbrometo',
  'ibuprofeno',
  'imatinibe',
  'indacaterol',
  'indapamida',
  'insulina asparte',
  'insulina degludeca',
  'insulina glargina',
  'insulina lispro',
  'insulina nph',
  'insulina regular',
  'ipilimumabe',
  'ipratropio',
  'irbesartana',
  'isossorbida mononitrato',
  'ivabradina',
  'ivermectina',
  'lactulose',
  'lansoprazol',
  'leucovorin',
  'levonorgestrel',
  'levotiroxina',
  'losartana',
  'losartana potassica',
  'macrogol',
  'maleato de trimebutina',
  'meloxicam',
  'mepolizumabe',
  'mesilato de doxazosina',
  'mesna',
  'metformina',
  'metildopa',
  'metimazol',
  'metoclopramida',
  'metotrexato',
  'micofenolato mofetil',
  'milrinona',
  'montelucaste',
  'montelucaste sodico',
  'n-acetilcisteina',
  'nebivolol',
  'nifedipino',
  'nitazoxanida',
  'nitrato de fenticonazol',
  'nitrato de miconazol',
  'nitroglicerina',
  'nivolumabe',
  'norepinefrina',
  'ocitocina',
  'octreotida',
  'olmesartana',
  'olmesartana medoxomila',
  'olodaterol',
  'omalizumabe',
  'omeprazol',
  'ondansetrona',
  'orlistate',
  'oseltamivir',
  'osimertinibe',
  'oxaliplatina',
  'oxigenio',
  'paclitaxel',
  'palbociclibe',
  'nirsevimabe',
  'palivizumabe',
  'palonossetrona',
  'pantoprazol',
  'paracetamol',
  'paricalcitol',
  'patiromer sorbitex calcio',
  'pegfilgrastim',
  'pembrolizumabe',
  'pemetrexede',
  'perindopril',
  'picossulfato de sodio',
  'pioglitazona',
  'poliestireno sulfonato de calcio',
  'polietilenoglicol 3350',
  'poractant alfa',
  'prednisolona',
  'prednisona',
  'progesterona micronizada',
  'promestrieno',
  'propiltiouracil',
  'propionato de fluticasona',
  'rabeprazol sodico',
  'racecadotrila',
  'ramipril',
  'ranitidina',
  'rasburicase',
  'risedronato',
  'rituximabe',
  'rivaroxabana',
  'rocuronio',
  'roflumilaste',
  'rosuvastatina',
  'sacubitril',
  'salbutamol',
  'salmeterol',
  'sevelamer',
  'sildenafil',
  'sitagliptina',
  'succinato de metoprolol',
  'succinilcolina',
  'sugamadex',
  'sulfato de magnesio',
  'sulfato ferroso',
  'tacrolimo',
  'tadalafila',
  'telmisartana',
  'teofilina',
  'tezepelumabe',
  'tibolona',
  'ticagrelor',
  'tinidazol',
  'tiotropio',
  'trastuzumabe',
  'trimetazidina',
  'umeclidinio',
  'valaciclovir',
  'valsartana',
  'varfarina',
  'vasopressina',
  'verapamil',
  'vilanterol',
  'voriconazol',
  'zafirlucaste',
  'zileutona',
  // Conferidas em 30/12/2026, por programa, contra o texto integral da Atualização 102 da Portaria 344 (RDC 1.052/2026) e da IN 360/2025
  'adalimumabe',
  'anastrozol',
  'bupivacaina',
  'captopril',
  'carbidopa',
  'ciclofosfamida',
  'clotrimazol',
  'colchicina',
  'dolutegravir',
  'edoxabana',
  'fator viii de coagulacao',
  'heparina',
  'hidroxiureia',
  'isoconazol',
  'lamivudina',
  'latanoprosta',
  'levodopa',
  'lidocaina',
  'loratadina',
  'mesalazina',
  'naproxeno',
  'nistatina',
  'permetrina',
  'propranolol',
  'sais para reidratacao oral',
  'simeticona',
  'sinvastatina',
  'sumatriptana',
  'tamoxifeno',
  'tenofovir',
  'timolol',
];

/**
 * Anticonvulsivantes e antiparkinsonianos: até 6 meses por receita (Portaria 344, art. 59, parágrafo único).
 * A norma não lista nomes; estes são os dos grupos N03 e N04 da ATC/OMS. Gabapentina e pregabalina não estão no N03 atual e seguem com 60 dias.
 */
export const ATE_SEIS_MESES: ReadonlySet<string> = new Set([
  'acido valproico', 'valproato sodico', 'divalproato de sodio', 'beclamida', 'brivaracetam', 'carbamazepina', 'cenobamato', 'estiripentol', 'etossuximida', 'fenitoina', 'lacosamida', 'lamotrigina', 'levetiracetam', 'oxcarbazepina', 'primidona', 'rufinamida', 'tiagabina', 'topiramato', 'vigabatrina', 'fenobarbital', 'metilfenobarbital', 'barbexaclona', 'perampanel',
  'amantadina', 'biperideno', 'dexetimida', 'entacapona', 'metixeno', 'pergolida', 'pramipexol', 'rasagilina', 'ropinirol', 'rotigotina', 'selegilina', 'tolcapona',
]);

const SINONIMOS: Record<string, string> = {
  // grafia usada no app -> grafia da lista oficial
  fentanil: 'fentanila',
  remifentanil: 'remifentanila',
  sufentanil: 'sufentanila',
  alfentanil: 'alfentanila',
  ketamina: 'cetamina',
  esketamina: 'escetamina',
  levomilnaciprano: 'levomilnaciprana',
  milnaciprano: 'milnaciprana',
  modafinil: 'modafinila',
  dexmetilfenidato: 'metilfenidato',
  ciprofloxacino: 'ciprofloxacina',
  levofloxacino: 'levofloxacina',
  norfloxacino: 'norfloxacina',
  ofloxacino: 'ofloxacina',
  moxifloxacina: 'moxifloxacino',
  gemifloxacina: 'gemifloxacino',
  valproato: 'valproato sodico',
  'valproato de sodio': 'valproato sodico',
  clavulanato: 'acido clavulanico',
  'acetilcefuroxima': 'axetilcefuroxima',
  benzilpenicilina: 'penicilina g',
  fenoximetilpenicilina: 'penicilina v',
  dhea: 'prasterona',
  // a IN 360/2025 grafa assim
  delamanida: 'delamanide',
  capreomicina: 'capreomicin',
};

export function normalizarNome(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const INDICE: ReadonlyMap<string, ListaControle> = (() => {
  const m = new Map<string, ListaControle>();
  for (const [lista, nomes] of Object.entries(LISTAS_OFICIAIS) as [ListaControle, readonly string[]][]) {
    for (const n of nomes) m.set(normalizarNome(n.replace(/\(.*?\)/g, '')), lista);
  }
  return m;
})();

/** Remove o sal/ester do nome ("cloridrato de X", "X sodico") para comparar so a substancia. */
function semSal(nome: string): string {
  return nome
    .replace(/^(?:di|mono)?(?:cloridrato|acetato|maleato|mesilato|succinato|fumarato|furoato|propionato|dipropionato|nitrato|fosfato dissodico|besilato|tosilato|tartarato|citrato|valerato)(?: diidratado)? de /, '')
    .replace(/ (?:sodic[oa]|potassic[oa]|magnesic[oa]|calcic[oa]|medoxomila|mofetil|diidratad[oa]|citrato|butilbrometo|de trometamol)$/, '')
    .trim();
}

const CONFERIDAS: ReadonlySet<string> = new Set(
  MOLECULAS_FORA_DAS_LISTAS.map(normalizarNome).flatMap((n) => [n, semSal(n)]),
);

/** Separa associacoes ("A + B", "A/B") em componentes normalizados. */
export function componentesDaMolecula(molecula: string): string[] {
  return normalizarNome(molecula)
    .replace(/\(.*?\)/g, ' ')
    .replace(/\bsc\/iv\b/g, ' ')
    .split(/\s*[+/]\s*/)
    .map((c) => c.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function listaDoComponente(comp: string): { lista: ListaControle; substancia: string } | null {
  const direto = INDICE.get(comp) ?? INDICE.get(SINONIMOS[comp] ?? '');
  if (direto) return { lista: direto, substancia: INDICE.has(comp) ? comp : SINONIMOS[comp] };
  // Sais ("cloridrato de X", "X citrato"): procura a substancia como palavra inteira dentro do nome.
  const texto = ` ${comp} `;
  let achado: { lista: ListaControle; substancia: string } | null = null;
  for (const [nome, lista] of INDICE) {
    if (texto.includes(` ${nome} `) && (!achado || nome.length > achado.substancia.length)) achado = { lista, substancia: nome };
  }
  if (achado) return achado;
  for (const [alias, oficial] of Object.entries(SINONIMOS)) {
    const lista = INDICE.get(oficial);
    if (lista && texto.includes(` ${alias} `)) return { lista, substancia: oficial };
  }
  return null;
}

export interface EntradaClassificacao {
  molecula: string;
  via?: string;
  forma?: string;
  concentracao?: string;
}

export interface ClassificacaoReceita {
  tipo: TipoReceita;
  lista?: ListaControle;
  substancia?: string;
  /** Texto para a tela: por que este tipo. */
  motivo: string;
  norma?: string;
  /** Preenchido quando a norma so permite uso/dispensacao em estabelecimento de saude. */
  restricao_estabelecimento?: string;
}

const P344 = FONTES_CONTROLE.portaria344.norma;
const R471 = FONTES_CONTROLE.rdc471.norma;

/** Primeiro valor em mg quando a apresentacao e so massa por unidade ("50 mg", "37,5 mg + 325 mg"). */
function mgPorUnidade(concentracao: string | undefined, indiceComponente: number): number | null {
  if (!concentracao) return null;
  const partes = concentracao.replace(/\(.*?\)/g, '').split(/\s*\+\s*/);
  const parte = (partes.length > 1 ? partes[indiceComponente] : partes[0])?.trim() ?? '';
  // Aceita "100 mg LP", "30 mg codeína + 500 mg" e "5/2,5 mg"; "mg/mL" não é massa por unidade
  const m = parte.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?\s*mg(?!\s*\/|[a-z])/i);
  if (!m) return null;
  if (partes.length === 1 && indiceComponente > 0) return m[2] ? Number(m[2].replace(',', '.')) : null;
  return Number(m[1].replace(',', '.'));
}

function classificarComponente(comp: string, indice: number, e: EntradaClassificacao): ClassificacaoReceita {
  const achado = listaDoComponente(comp);
  if (!achado) {
    if (CONFERIDAS.has(comp) || CONFERIDAS.has(semSal(comp))) {
      return { tipo: 'simples', motivo: 'Não consta das listas de controle especial nem da lista de retenção de receita conferidas.', norma: `${P344}; ${R471}` };
    }
    return { tipo: 'verificar', motivo: `"${comp}" ainda não foi conferido com as listas oficiais. Confirme o tipo de receita.` };
  }

  const { lista, substancia } = achado;
  const base = { lista, substancia };
  const formaVia = normalizarNome(`${e.forma ?? ''} ${e.via ?? ''}`);
  const topico = /topic|creme|pomada|gel\b|dermatolog/.test(formaVia);
  const solido = /comprimid|capsul|dragea/.test(formaVia);

  if (lista === 'ANTIMICROBIANO') return { ...base, tipo: 'antimicrobiano', motivo: `${substancia}: antimicrobiano de venda com retenção de receita.`, norma: R471 };
  if (lista === 'GLP1') return { ...base, tipo: 'retencao_glp1', motivo: `${substancia}: agonista de GLP-1 de venda com retenção de receita.`, norma: R471 };

  if (lista === 'A1') {
    if (substancia === 'buprenorfina' && /adesivo|transderm|\btd\b/.test(formaVia)) {
      return { ...base, tipo: 'verificar', motivo: 'Buprenorfina em adesivo de matriz polimérica usa Receita de Controle Especial (lista A1, adendo 8); com reservatório, Notificação A. Confirme na embalagem.', norma: P344 };
    }
    if (substancia === 'oxicodona' && /liberacao (controlada|prolongada)|\blp\b/.test(formaVia)) {
      const mg = mgPorUnidade(e.concentracao, indice);
      if (mg !== null && mg <= 40) return { ...base, tipo: 'controle_especial', motivo: 'Oxicodona em comprimido de liberação controlada até 40 mg (lista A1, adendo 5).', norma: P344 };
    }
    return { ...base, tipo: 'notificacao_a', motivo: `${substancia}: lista A1 (entorpecente).`, norma: P344 };
  }

  if (lista === 'A2') {
    if (['tramadol', 'codeina', 'acetildiidrocodeina', 'diidrocodeina', 'etilmorfina', 'folcodina', 'nicodicodina', 'norcodeina', 'dextropropoxifeno'].includes(substancia)) {
      const mg = solido ? mgPorUnidade(e.concentracao, indice) : null;
      if (mg === null) return { ...base, tipo: 'verificar', motivo: `${substancia}: lista A2. Até 100 mg por unidade usa Receita de Controle Especial; acima, Notificação A. Confirme pela apresentação.`, norma: P344 };
      if (mg <= 100) return { ...base, tipo: 'controle_especial', motivo: `${substancia} até 100 mg por unidade (adendo da lista A2).`, norma: P344 };
    }
    return { ...base, tipo: 'notificacao_a', motivo: `${substancia}: lista A2 (entorpecente).`, norma: P344 };
  }

  if (lista === 'A3') return { ...base, tipo: 'notificacao_a', motivo: `${substancia}: lista A3 (psicotrópico).`, norma: P344 };

  if (lista === 'B1') {
    if (['fenobarbital', 'metilfenobarbital', 'barbital', 'barbexaclona', 'perampanel'].includes(substancia)) {
      return { ...base, tipo: 'controle_especial', motivo: `${substancia}: lista B1, com Receita de Controle Especial pelos adendos 2 e 9.`, norma: P344 };
    }
    if (substancia === 'carisoprodol') return { ...base, tipo: 'simples', motivo: 'Carisoprodol: prescrição sem retenção de receita (lista B1, adendo 16).', norma: P344 };
    const restrito = substancia === 'cetamina' || substancia === 'escetamina';
    return {
      ...base, tipo: 'notificacao_b', motivo: `${substancia}: lista B1 (psicotrópico).`, norma: P344,
      ...(restrito ? { restricao_estabelecimento: 'Dispensação e uso permitidos só em estabelecimento de saúde (lista B1, adendo 14).' } : {}),
    };
  }

  if (lista === 'B2') return { ...base, tipo: 'notificacao_b2', motivo: `${substancia}: lista B2 (anorexígeno).`, norma: P344 };

  if (lista === 'C1') {
    if (substancia === 'loperamida') return { ...base, tipo: 'simples', motivo: 'Loperamida: prescrição sem retenção de receita (lista C1, adendo 2).', norma: P344 };
    if (substancia === 'canabidiol') return { ...base, tipo: 'verificar', motivo: 'Canabidiol: o receituário depende da origem e do teor de THC (lista A3, adendos 10 e 12; lista C1, adendo 13). Confirme pelo produto.', norma: P344 };
    if (['tetracaina', 'benzidamina'].includes(substancia)) return { ...base, tipo: 'verificar', motivo: `${substancia}: o receituário depende da forma farmacêutica (adendos da lista C1).`, norma: P344 };
    return {
      ...base, tipo: 'controle_especial', motivo: `${substancia}: lista C1.`, norma: P344,
      ...(substancia === 'misoprostol' ? { restricao_estabelecimento: 'Compra e uso permitidos só em hospital cadastrado (lista C1, adendo 4).' } : {}),
    };
  }

  if (lista === 'C2') {
    if (topico) return { ...base, tipo: 'simples', motivo: `${substancia} de uso tópico: sem retenção de receita (lista C2, adendo 2).`, norma: P344 };
    return { ...base, tipo: 'notificacao_retinoide', motivo: `${substancia}: lista C2 (retinoide de uso sistêmico).`, norma: P344 };
  }
  if (lista === 'C3') return { ...base, tipo: 'notificacao_c3', motivo: `${substancia}: lista C3 (imunossupressor).`, norma: P344 };
  // C5
  if (topico) return { ...base, tipo: 'simples', motivo: `${substancia} de uso tópico: sem retenção de receita (lista C5, adendo 2).`, norma: P344 };
  return { ...base, tipo: 'controle_especial', motivo: `${substancia}: lista C5 (anabolizante).`, norma: P344 };
}

/** Do mais restritivo ao menos; numa associacao prevalece o mais restritivo. */
const PRECEDENCIA: TipoReceita[] = [
  'notificacao_a', 'notificacao_c3', 'notificacao_retinoide', 'notificacao_b', 'notificacao_b2',
  'verificar', 'controle_especial', 'antimicrobiano', 'retencao_glp1', 'simples',
];

export function classificarReceita(entrada: EntradaClassificacao): ClassificacaoReceita {
  const comps = componentesDaMolecula(entrada.molecula);
  if (comps.length === 0) return { tipo: 'verificar', motivo: 'Medicamento sem princípio ativo informado.' };
  return comps
    .map((c, i) => classificarComponente(c, i, entrada))
    .reduce((a, b) => (PRECEDENCIA.indexOf(b.tipo) < PRECEDENCIA.indexOf(a.tipo) ? b : a));
}

/** Tipos que o medico pode escolher quando a classificacao e 'verificar'. */
export const TIPOS_CONFIRMAVEIS: TipoReceita[] = [
  'simples', 'antimicrobiano', 'retencao_glp1', 'controle_especial',
  'notificacao_a', 'notificacao_b', 'notificacao_b2', 'notificacao_retinoide', 'notificacao_c3',
];
