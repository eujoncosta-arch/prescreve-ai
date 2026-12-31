// ============================================================
// PRESCREVE-AI — Catálogo Multi-Laboratório
// Arquitetura escalável: começa com Eurofarma, expande sem refatoração
// IMPORTANTE: dados comerciais/regulatórios — separados da evidência científica
// ============================================================

import type { LabInfo, ProdutoComercial } from './types';
import { EUROFARMA_CATALOG, normMol } from './eurofarma-sync';

// ─── LABORATÓRIOS CADASTRADOS ─────────────────────────────────
export const LABS: Record<string, LabInfo> = {
  eurofarma: {
    id: 'eurofarma',
    nome: 'Eurofarma Laboratórios S.A.',
    cnpj: '61.190.096/0001-92',
    site: 'https://eurofarma.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  libbs: {
    id: 'libbs',
    nome: 'Libbs Farmacêutica Ltda.',
    cnpj: '60.692.524/0001-96',
    site: 'https://libbs.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: false,
  },
  biolab: {
    id: 'biolab',
    nome: 'Biolab Sanus Farmacêutica Ltda.',
    cnpj: '51.780.468/0001-87',
    site: 'https://biolab.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: false,
  },
  gsk: {
    id: 'gsk',
    nome: 'GlaxoSmithKline Brasil Ltda.',
    cnpj: '33.247.743/0001-10',
    site: 'https://gsk.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: false,
  },
  ems: {
    id: 'ems',
    nome: 'EMS S.A.',
    cnpj: '57.507.378/0001-01',
    site: 'https://ems.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  sanofi: {
    id: 'sanofi',
    nome: 'Sanofi-Aventis Farmacêutica Ltda.',
    cnpj: '02.685.377/0001-79',
    site: 'https://sanofi.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  novo_nordisk: {
    id: 'novo_nordisk',
    nome: 'Novo Nordisk Farmacêutica do Brasil Ltda.',
    cnpj: '44.066.699/0001-15',
    site: 'https://novonordisk.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  astrazeneca: {
    id: 'astrazeneca',
    nome: 'AstraZeneca do Brasil Ltda.',
    cnpj: '60.643.809/0001-93',
    site: 'https://astrazeneca.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  bayer: {
    id: 'bayer',
    nome: 'Bayer S.A.',
    cnpj: '18.459.628/0001-15',
    site: 'https://bayer.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  bms: {
    id: 'bms',
    nome: 'Bristol-Myers Squibb Farmacêutica S.A.',
    cnpj: '56.998.982/0001-07',
    site: 'https://bms.com/br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  boehringer: {
    id: 'boehringer',
    nome: 'Boehringer Ingelheim do Brasil Química e Farmacêutica Ltda.',
    cnpj: '60.427.180/0001-10',
    site: 'https://boehringer-ingelheim.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  novartis: {
    id: 'novartis',
    nome: 'Novartis Biociências S.A.',
    cnpj: '56.994.502/0001-30',
    site: 'https://novartis.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  msd: {
    id: 'msd',
    nome: 'MSD Brasil - Merck Sharp & Dohme Farmacêutica Ltda.',
    cnpj: '00.246.816/0001-08',
    site: 'https://msd.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  eli_lilly: {
    id: 'eli_lilly',
    nome: 'Eli Lilly do Brasil Ltda.',
    cnpj: '60.229.611/0001-80',
    site: 'https://lilly.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  ache: {
    id: 'ache',
    nome: 'Aché Laboratórios Farmacêuticos S.A.',
    cnpj: '60.659.463/0001-91',
    site: 'https://ache.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  roche: {
    id: 'roche',
    nome: 'Produtos Roche Químicos e Farmacêuticos S.A.',
    cnpj: '33.009.945/0001-27',
    site: 'https://roche.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
  pfizer: {
    id: 'pfizer',
    nome: 'Pfizer Brasil Ltda.',
    cnpj: '46.070.868/0001-69',
    site: 'https://pfizer.com.br',
    portfolio_sync_date: '',
    portfolio_version: '',
    ativo: true,
  },
};

// ─── PORTFÓLIO EUROFARMA ──────────────────────────────────────
// Dados regulatórios/comerciais — NÃO utilizados para recomendação clínica
// A recomendação clínica é sempre: Diretriz → Classe → Molécula
// Marcas são exibidas apenas como informação complementar conforme preferência do médico

// RM-108: fonte única. Antes havia aqui uma segunda cópia do portfólio Eurofarma, com registros e datas sem fonte, que divergia de eurofarma-sync.ts.
export const EUROFARMA_PRODUCTS: ProdutoComercial[] = EUROFARMA_CATALOG;

// ═══════════════════════════════════════════════════════════════
// CATÁLOGOS POR LABORATÓRIO
// ═══════════════════════════════════════════════════════════════

// ─── EMS — Genéricos e Similares ──────────────────────────────
export const EMS_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'ems-clopidogrel-75',
    lab_id: 'ems',
    molecula: 'Bissulfato de Clopidogrel',
    nome_comercial: 'Clopidogrel EMS',
    classe_terapeutica: 'Antiplaquetário — Inibidor do receptor P2Y12',
    cids_aprovados: ['I25', 'I21', 'I63', 'Z95'],
    apresentacoes: [
      { concentracao: '75 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0235.1196' },
    ],
    posologia_aprovada: 'SCA/IAM: 75 mg 1x/dia (manutenção após dose de ataque). AVC isquêmico: 75 mg 1x/dia. Sempre associar a AAS 100 mg em SCA.',
    contraindicacoes_bula: ['Hipersensibilidade ao clopidogrel', 'Sangramento ativo (úlcera péptica, hemorragia intracraniana)', 'Insuficiência hepática grave'],
    advertencias_principais: ['Risco de sangramento aumentado com AAS, AINEs, anticoagulantes', 'CYP2C19 — metabolizadores lentos têm resposta reduzida (IBP interagem)', 'Suspender 5-7 dias antes de cirurgia eletiva'],
    interacoes_principais: ['AAS: dupla antiagregação indicada em SCA, risco GI aumentado — associar IBP', 'Omeprazol/Esomeprazol: reduzem ativação via CYP2C19 — preferir pantoprazol', 'Varfarina: risco hemorrágico aumentado — monitorar INR'],
    uso_populacoes_especiais: { renal: 'Sem ajuste necessário.', hepatico: 'Contraindicado em insuficiência hepática grave.', gestante: 'Evitar — dados insuficientes.', idoso: 'Sem ajuste específico. Monitorar sangramento.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'ems-metformina-500',
    lab_id: 'ems',
    molecula: 'Cloridrato de Metformina',
    nome_comercial: 'Metformina EMS',
    classe_terapeutica: 'Biguanida — Antidiabético Oral',
    cids_aprovados: ['E11', 'E14'],
    apresentacoes: [
      { concentracao: '500 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0235.0659' },
      { concentracao: '850 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0235.0659' },
      { concentracao: '1000 mg', forma_farmaceutica: 'comprimido_liberacao_prolongada', embalagem: '30 comprimidos', registro_anvisa: '1.0235.1135' },
    ],
    posologia_aprovada: 'Iniciar 500 mg 2x/dia com refeições. Titular em 1-2 semanas. Dose usual: 1500-2000 mg/dia. Máximo: 3000 mg/dia.',
    contraindicacoes_bula: ['TFG < 30', 'Acidose metabólica', 'Insuficiência hepática', 'Contraste iodado IV (suspender para o exame; reavaliar a TFGe 48 h depois)'],
    advertencias_principais: ['Acidose lática — risco raro', 'Deficiência vitamina B12 com uso prolongado', 'Suspender antes de cirurgias maiores'],
    interacoes_principais: ['Contraste iodado: suspender para o exame e só reiniciar após reavaliar a TFGe 48 h depois', 'Álcool: risco de acidose lática'],
    uso_populacoes_especiais: { renal: 'TFGe 30-44: até 1000 mg/dia (SBD 2026). TFGe < 30: contraindicado. A bula do Glifage limita a 1000 mg/dia já com TFGe 45-59.', gestante: 'Não recomendado — preferir insulina.', idoso: 'Monitorar função renal.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'ems-losartana-50',
    lab_id: 'ems',
    molecula: 'Losartana Potássica',
    nome_comercial: 'Losartana EMS',
    classe_terapeutica: 'BRA — Bloqueador do Receptor de Angiotensina II',
    cids_aprovados: ['I10', 'I50', 'N18'],
    apresentacoes: [
      { concentracao: '50 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0235.0810' },
      { concentracao: '100 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0235.0810' },
    ],
    posologia_aprovada: 'HAS: 50 mg 1x/dia. Máximo 100 mg/dia. Nefropatia diabética: 50-100 mg/dia.',
    contraindicacoes_bula: ['Gravidez 2º-3º trimestres', 'Hipersensibilidade'],
    advertencias_principais: ['Monitorar K+ e função renal', 'Não associar com IECA ou alisquireno'],
    interacoes_principais: ['IECA: duplo SRAA — contraindicado', 'Espironolactona: hipercalemia'],
    uso_populacoes_especiais: { renal: 'Sem ajuste. TFG < 30: cautela.', gestante: 'Contraindicado 2º-3º tri.', idoso: 'Sem ajuste.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'ems-omeprazol-20',
    lab_id: 'ems',
    molecula: 'Omeprazol',
    nome_comercial: 'Omeprazol EMS',
    classe_terapeutica: 'Inibidor da Bomba de Prótons (IBP)',
    cids_aprovados: ['K21', 'K25', 'K27', 'K29'],
    apresentacoes: [
      { concentracao: '20 mg', forma_farmaceutica: 'capsula', embalagem: '28 cápsulas', registro_anvisa: '1.0235.0616' },
      { concentracao: '40 mg', forma_farmaceutica: 'capsula', embalagem: '28 cápsulas', registro_anvisa: '1.0235.0616' },
    ],
    posologia_aprovada: 'DRGE: 20 mg 1x/dia antes do café, por 4-8 semanas. Úlcera péptica: 20-40 mg 1x/dia. H. pylori: 20 mg 2x/dia (em esquema triplo, texto da bula; o Consenso Brasileiro 2026 prefere a quádrupla com bismuto).',
    contraindicacoes_bula: ['Hipersensibilidade a IBP ou benzimidazóis', 'Uso com nelfinavir'],
    advertencias_principais: ['Uso prolongado: risco de hipomagnesemia, fraturas, C. difficile', 'CYP2C19: interação com clopidogrel — preferir pantoprazol em coronariopatas'],
    interacoes_principais: ['Clopidogrel: reduz ativação — preferir pantoprazol', 'Metotrexato: aumento de toxicidade', 'Citalopram/Escitalopram: pode aumentar concentrações'],
    uso_populacoes_especiais: { renal: 'Sem ajuste.', gestante: 'Categoria C. Usar se necessário.', idoso: 'Sem ajuste. Risco de fraturas com uso prolongado.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── SANOFI ────────────────────────────────────────────────────
export const SANOFI_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'sanofi-plavix-75',
    lab_id: 'sanofi',
    molecula: 'Bissulfato de Clopidogrel',
    nome_comercial: 'Plavix®',
    classe_terapeutica: 'Antiplaquetário — Inibidor do receptor P2Y12',
    cids_aprovados: ['I25', 'I21', 'I63', 'Z95'],
    apresentacoes: [
      { concentracao: '75 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.1300.1002' },
    ],
    posologia_aprovada: 'SCA sem supradesnivelamento: dose de ataque 300 mg, manutenção 75 mg/dia + AAS 75-100 mg/dia. IAM com supradesnivelamento: 300 mg ataque (< 75 anos), 75 mg/dia manutenção por 12 meses. AVC/AIT: 75 mg/dia.',
    contraindicacoes_bula: ['Hipersensibilidade ao clopidogrel', 'Sangramento ativo (úlcera péptica, hemorragia intracraniana)', 'Insuficiência hepática grave (Child-Pugh C)'],
    advertencias_principais: ['CYP2C19 Poor Metabolizers: eficácia reduzida — considerar ticagrelor ou prasugrel', 'Omeprazol/Esomeprazol: inibem ativação — preferir pantoprazol', 'Suspender 5-7 dias antes de cirurgia eletiva', 'TTP (trombocitopenia trombótica trombocitopênica): raro mas grave'],
    interacoes_principais: ['AAS: dupla antiagregação em SCA/stent', 'Omeprazol/Esomeprazol: redução de ~40% da ativação (CYP2C19)', 'Varfarina/DOACs: risco hemorrágico aditivo', 'AINEs: risco hemorrágico GI'],
    uso_populacoes_especiais: { renal: 'Sem ajuste.', hepatico: 'Contraindicado em IH grave.', gestante: 'Evitar — dados insuficientes.', idoso: 'Sem ajuste. Monitorar sangramento.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'sanofi-lantus-100',
    lab_id: 'sanofi',
    molecula: 'Insulina Glargina',
    nome_comercial: 'Lantus®',
    classe_terapeutica: 'Insulina de Ação Prolongada (Análogo basal)',
    cids_aprovados: ['E10', 'E11', 'E13', 'E14'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1300.0285' },
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'SoloStar caneta pré-preenchida 3 mL × 5', registro_anvisa: '1.1300.0285' },
    ],
    posologia_aprovada: 'DM1 e DM2: iniciar 0,2 UI/kg/dia SC 1x/dia (noite). DM2 em insulinização: iniciar 10 UI/dia ao deitar, titular 2 UI a cada 3 dias até glicemia jejum 80-130 mg/dL.',
    contraindicacoes_bula: ['Hipoglicemia em andamento', 'Hipersensibilidade à insulina glargina'],
    advertencias_principais: ['Hipoglicemia — ajustar dose em jejum, exercício, dieta irregular', 'Não misturar com outras insulinas na mesma seringa (precipitação)', 'Monitorar K+ — insulina causa hipocalemia em alta dose', 'Lipodistrofia no local de aplicação — rodízio obrigatório'],
    interacoes_principais: ['Beta-bloqueadores: mascaram sintomas de hipoglicemia', 'Corticosteroides: aumentam necessidade de insulina', 'IECA/ARA-II: potencializam efeito hipoglicemiante', 'Álcool: pode aumentar ou reduzir efeito glicêmico'],
    uso_populacoes_especiais: { renal: 'TFG < 30: reduzir dose (menor clearance de insulina).', hepatico: 'IH grave: reduzir dose.', pediatrico: 'Aprovado para DM1 a partir de 6 anos.', gestante: 'Uso possível — monitorar glicemia rigorosamente.', idoso: 'Iniciar com doses menores. Metas glicêmicas mais liberais.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'sanofi-toujeo-300',
    lab_id: 'sanofi',
    molecula: 'Insulina Glargina',
    nome_comercial: 'Toujeo®',
    classe_terapeutica: 'Insulina de Ação Ultra-Prolongada (Análogo basal concentrado)',
    cids_aprovados: ['E10', 'E11', 'E14'],
    apresentacoes: [
      { concentracao: '300 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Caneta SoloStar 1,5 mL × 1 ou 3', registro_anvisa: '1.1300.1154' },
    ],
    posologia_aprovada: 'DM1: iniciar 80% da dose diária total de insulina basal. DM2: iniciar 0,2 UI/kg/dia ou converter da dose de glargina 100 UI (mesma dose em UI). Injetar SC 1x/dia, mesmo horário.',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade à insulina glargina'],
    advertencias_principais: ['Perfil de ação mais estável que Lantus® 100 UI/mL (menor hipoglicemia noturna)', 'Não transferir para Lantus® na proporção 1:1', 'Curva de ação começa em ~6h, pico ausente, duração > 24h'],
    interacoes_principais: ['Beta-bloqueadores, corticosteroides, diuréticos tiazídicos (hiperglicemia)', 'IECA, álcool, salicilatos (hipoglicemia)'],
    uso_populacoes_especiais: { renal: 'TFG < 30: monitorar e reduzir dose.', idoso: 'Menor risco de hipoglicemia vs Lantus — preferível em geriátricos.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── NOVO NORDISK ──────────────────────────────────────────────
export const NOVO_NORDISK_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'nn-novolin-n',
    lab_id: 'novo_nordisk',
    molecula: 'Insulina Isófana Humana (NPH)',
    nome_comercial: 'Novolin® N',
    classe_terapeutica: 'Insulina de Ação Intermediária (NPH)',
    cids_aprovados: ['E10', 'E11', 'E14'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'suspensao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1766.0004' },
      { concentracao: '100 UI/mL', forma_farmaceutica: 'suspensao_injetavel', embalagem: 'Flexpen caneta 3 mL × 5', registro_anvisa: '1.1766.0004' },
    ],
    posologia_aprovada: 'DM1 (basal): 40-50% da dose diária total, 1-2x/dia (manhã e/ou noite). DM2: iniciar 0,1-0,2 UI/kg ao deitar. Usar SC (não IV).',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade a insulina humana'],
    advertencias_principais: ['Suspensão leitosa — agitar suavemente antes de usar', 'Pico de ação em 4-12h — risco de hipoglicemia noturna', 'Pode ser misturada com insulina regular na mesma seringa'],
    interacoes_principais: ['Beta-bloqueadores: mascaram hipoglicemia', 'Corticosteroides: antagonismo', 'Tiazolidinedionas: retenção hídrica/IC'],
    uso_populacoes_especiais: { renal: 'Reduzir dose em DRC (metabolismo reduzido).', gestante: 'Insulina NPH é segura na gestação.', idoso: 'Menor dose inicial. Metas glicêmicas liberais.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'nn-novolin-r',
    lab_id: 'novo_nordisk',
    molecula: 'Insulina Humana Regular',
    nome_comercial: 'Novolin® R',
    classe_terapeutica: 'Insulina de Ação Rápida (Regular)',
    cids_aprovados: ['E10', 'E11', 'E14', 'E13'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1766.0003' },
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Flexpen 3 mL × 5', registro_anvisa: '1.1766.0003' },
    ],
    posologia_aprovada: 'SC: aplicar 30 min antes das refeições. IV: bomba infusão contínua em UTI (cetoacidose, cirurgia). Dose ajustada conforme protocolo.',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade'],
    advertencias_principais: ['Única insulina que pode ser usada IV (em UTI/emergência)', 'SC: início ~30 min, pico 2-4h, duração 5-7h', 'Compatível para mistura com NPH'],
    interacoes_principais: ['Igual ao NPH — ver acima'],
    uso_populacoes_especiais: { renal: 'Ajustar dose.', gestante: 'Segura — usar conforme necessidade.', idoso: 'Risco maior de hipoglicemia.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'nn-novorapid',
    lab_id: 'novo_nordisk',
    molecula: 'Insulina Asparte',
    nome_comercial: 'NovoRapid®',
    classe_terapeutica: 'Análogo de Insulina de Ação Ultra-Rápida',
    cids_aprovados: ['E10', 'E11', 'E14'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1766.0016' },
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'FlexPen caneta 3 mL × 5', registro_anvisa: '1.1766.0016' },
    ],
    posologia_aprovada: 'Aplicar 0-15 min antes da refeição (ou imediatamente após). Dose: 10-20% da dose diária total por refeição (ajustar pela contagem de carboidratos). SC ou bomba de infusão.',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade à insulina asparte'],
    advertencias_principais: ['Início de ação: 10-20 min. Pico: 1-3h. Duração: 3-5h', 'Menor risco de hipoglicemia pós-prandial tardia vs insulina regular', 'Pode ser usada em bombas de infusão de insulina (CSII)'],
    interacoes_principais: ['Igual demais insulinas'],
    uso_populacoes_especiais: { renal: 'Reduzir dose em DRC.', gestante: 'Segura na gestação.', pediatrico: 'Aprovado a partir de 2 anos.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'nn-ozempic',
    lab_id: 'novo_nordisk',
    molecula: 'Semaglutida',
    nome_comercial: 'Ozempic®',
    classe_terapeutica: 'Agonista do Receptor GLP-1 (AR-GLP-1)',
    cids_aprovados: ['E11', 'I25'],
    apresentacoes: [
      { concentracao: '0,25 mg/dose', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Caneta 1,5 mL (2 mg), libera 0,25 mg e 0,5 mg', registro_anvisa: '1.1766.0036' },
      { concentracao: '0,5 mg/dose', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Caneta 1,5 mL (2 mg), libera 0,25 mg e 0,5 mg', registro_anvisa: '1.1766.0036' },
      { concentracao: '1 mg/dose', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Caneta pré-preenchida 3 mL (4 doses)', registro_anvisa: '1.1766.0036' },
    ],
    posologia_aprovada: 'DM2: iniciar 0,25 mg SC 1x/semana por 4 semanas. Aumentar para 0,5 mg/semana. Máximo: 1 mg/semana. Redução CV (DM2 + DCV): indicação adicional.',
    contraindicacoes_bula: ['Histórico pessoal/familiar de carcinoma medular de tireoide', 'NEM tipo 2', 'Hipersensibilidade à semaglutida'],
    advertencias_principais: ['Pancreatite aguda — suspender se suspeita', 'Náuseas e vômitos frequentes — titular lentamente', 'Retinopatia diabética — monitorar', 'Não recomendado em DM1 ou cetoacidose'],
    interacoes_principais: ['Insulina: reduzir dose de insulina ao iniciar semaglutida', 'Anticoagulantes orais: monitorar INR (possível interação com varfarina)'],
    uso_populacoes_especiais: { renal: 'Sem ajuste necessário.', hepatico: 'Dados limitados em IH grave.', gestante: 'Contraindicado — suspender 2 meses antes de engravidar.', idoso: 'Sem ajuste. Monitorar hidratação.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'nn-victoza',
    lab_id: 'novo_nordisk',
    molecula: 'Liraglutida',
    nome_comercial: 'Victoza®',
    classe_terapeutica: 'Agonista do Receptor GLP-1 (AR-GLP-1)',
    cids_aprovados: ['E11'],
    apresentacoes: [
      { concentracao: '6 mg/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Caneta pré-preenchida 3 mL × 2 (18 mg total)', registro_anvisa: '1.1766.0028' },
    ],
    posologia_aprovada: 'Iniciar 0,6 mg SC 1x/dia por 1 semana, aumentar para 1,2 mg/dia. Máximo: 1,8 mg/dia. Aplicar a qualquer hora, independente de refeições.',
    contraindicacoes_bula: ['Histórico familiar de carcinoma medular de tireoide', 'NEM tipo 2'],
    advertencias_principais: ['Semelhantes ao Ozempic — pancreatite, NEM2, tireoide'],
    interacoes_principais: ['Anticoagulantes orais: monitorar'],
    uso_populacoes_especiais: { renal: 'Sem ajuste.', gestante: 'Contraindicado.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── ASTRAZENECA ───────────────────────────────────────────────
export const ASTRAZENECA_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'az-brilique-90',
    lab_id: 'astrazeneca',
    molecula: 'Ticagrelor',
    nome_comercial: 'Brilinta®',
    classe_terapeutica: 'Antiplaquetário — Inibidor reversível do receptor P2Y12',
    cids_aprovados: ['I21', 'I25', 'Z95'],
    apresentacoes: [
      { concentracao: '90 mg', forma_farmaceutica: 'comprimido', embalagem: '20 ou 60 comprimidos', registro_anvisa: '1.1618.0238' },
    ],
    posologia_aprovada: 'SCA (IAM/SCA-SEST): 180 mg dose de ataque, depois 90 mg 2x/dia (por 12 meses). Sempre associar a AAS 75-100 mg/dia.',
    contraindicacoes_bula: ['Sangramento ativo', 'Histórico de AVC hemorrágico', 'IH grave (Child-Pugh C)', 'Uso concomitante com inibidores potentes de CYP3A4 (cetoconazol, claritromicina, nefazodona, ritonavir, atazanavir, indinavir, telitromicina)'],
    advertencias_principais: ['Dispneia — efeito adverso frequente (adenosina endógena), geralmente transitória', 'Não requer genotipagem CYP2C19 (vantagem vs clopidogrel)', 'Suspender 5 dias antes de cirurgia eletiva', 'Bradicardia assintomática — monitorar ECG em predispostos'],
    interacoes_principais: ['AAS > 100 mg/dia: reduz eficácia do ticagrelor — manter AAS ≤ 100 mg', 'Digoxina: aumento dos níveis séricos de digoxina', 'CYP3A4 inibidores potentes: contraindicado', 'Anticoagulantes: risco hemorrágico aditivo'],
    uso_populacoes_especiais: { renal: 'Sem ajuste. Pode ser usado em diálise.', hepatico: 'IH leve-moderada: sem ajuste. Grave: contraindicado.', gestante: 'Evitar — dados insuficientes.', idoso: 'Sem ajuste específico.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    // RM-52 (RM41-015): grafia corrigida de "Farxiga®" (nome comercial
    // americano) para "Forxiga®" — o nome comercial real no Brasil/EU
    // para esta mesma molécula (dapagliflozina).
    id: 'az-forxiga-10',
    lab_id: 'astrazeneca',
    molecula: 'Dapagliflozina',
    nome_comercial: 'Forxiga®',
    classe_terapeutica: 'Inibidor do SGLT-2 (Gliflozina)',
    cids_aprovados: ['E11', 'I50', 'N18'],
    apresentacoes: [
      { concentracao: '10 mg', forma_farmaceutica: 'comprimido', embalagem: '14 ou 30 comprimidos', registro_anvisa: '1.1618.0259' },
    ],
    posologia_aprovada: 'DM2: 10 mg 1x/dia (manhã, com ou sem alimento). IC-FEr: 10 mg 1x/dia. DRC (TFG 25-75): 10 mg 1x/dia.',
    contraindicacoes_bula: ['TFG < 25 mL/min (para DM2 glicemia)', 'DM tipo 1 (risco CAD)', 'Hipersensibilidade'],
    advertencias_principais: ['Cetoacidose diabética (CAD) — atenção em DM2 com baixa reserva pancreática', 'Infecção genital fúngica — higiene orientada', 'Hipotensão — monitorar em diuréticos concomitantes', 'Amputação de membros (atenção em pé diabético)'],
    interacoes_principais: ['Diuréticos: hipovolemia/hipotensão aditiva', 'Insulina: reduzir dose de insulina ao iniciar'],
    uso_populacoes_especiais: { renal: 'Não iniciar com TFGe < 25; se já usa e tolera, manter até a terapia renal substitutiva (SBD 2026).', gestante: 'Contraindicado 2º-3º tri.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── BAYER ─────────────────────────────────────────────────────
export const BAYER_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'bayer-xarelto-20',
    lab_id: 'bayer',
    molecula: 'Rivaroxabana',
    nome_comercial: 'Xarelto®',
    classe_terapeutica: 'Anticoagulante Oral Direto — Inibidor direto do Fator Xa',
    cids_aprovados: ['I48', 'I26', 'I80', 'Z95', 'I21'],
    apresentacoes: [
      { concentracao: '2,5 mg', forma_farmaceutica: 'comprimido', embalagem: '56 comprimidos', registro_anvisa: '1.7056.0048' },
      { concentracao: '10 mg', forma_farmaceutica: 'comprimido', embalagem: '10 comprimidos', registro_anvisa: '1.7056.0048' },
      { concentracao: '15 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.7056.0048' },
      { concentracao: '20 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.7056.0048' },
    ],
    posologia_aprovada: 'FA não valvular: 20 mg 1x/dia com jantar (TFG > 50) ou 15 mg 1x/dia (TFG 15-50). TEP/TVP tratamento: 15 mg 2x/dia por 21 dias, depois 20 mg 1x/dia. Profilaxia TEP pós-cirurgia ortopédica: 10 mg 1x/dia por 35 dias (quadril) ou 12 dias (joelho). SCA (prevenção secundária): 2,5 mg 2x/dia + AAS + clopidogrel.',
    contraindicacoes_bula: ['Sangramento ativo', 'Lesão em órgão em risco de sangramento grave', 'FA valvular (prótese mecânica ou estenose mitral moderada-grave)', 'TFG < 15 (para FA)', 'IH grave (Child-Pugh C) com coagulopatia'],
    advertencias_principais: ['Sem antídoto específico no Brasil (andexanet alfa não disponível; vitamina K ineficaz)', 'Monitorar função renal 1x/ano', 'Suspender 24-48h antes de procedimentos invasivos', 'Comprimidos de 15 e 20 mg devem ser tomados com refeição (absorção reduzida em jejum)'],
    interacoes_principais: ['Inibidores potentes de CYP3A4 + P-gp (cetoconazol, ritonavir): contraindicado', 'Indutores de CYP3A4 (rifampicina, carbamazepina, fenitoína): evitar', 'AINEs: risco hemorrágico GI', 'AAS/Clopidogrel: monitorar sangramento'],
    uso_populacoes_especiais: { renal: 'TFG 50-80: 20 mg/dia (FA). TFG 15-50: 15 mg/dia (FA). TFG < 15: contraindicado.', hepatico: 'IH grave: contraindicado.', gestante: 'Contraindicado — teratogênico.', idoso: 'Monitorar função renal anualmente.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── BRISTOL-MYERS SQUIBB / PFIZER ────────────────────────────
export const BMS_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'bms-eliquis-5',
    lab_id: 'bms',
    molecula: 'Apixabana',
    nome_comercial: 'Eliquis®',
    classe_terapeutica: 'Anticoagulante Oral Direto — Inibidor direto do Fator Xa',
    cids_aprovados: ['I48', 'I26', 'I80', 'Z95'],
    apresentacoes: [
      { concentracao: '2,5 mg', forma_farmaceutica: 'comprimido', embalagem: '20 ou 60 comprimidos', registro_anvisa: '1.0216.0252' },
      { concentracao: '5 mg', forma_farmaceutica: 'comprimido', embalagem: '20 ou 60 comprimidos', registro_anvisa: '1.0216.0252' },
    ],
    posologia_aprovada: 'FA não valvular: 5 mg 2x/dia (dose padrão). Reduzir para 2,5 mg 2x/dia se ≥ 2 critérios: idade ≥ 80 anos, peso ≤ 60 kg, creatinina ≥ 1,5 mg/dL. TEP/TVP tratamento: 10 mg 2x/dia por 7 dias, depois 5 mg 2x/dia. Profilaxia pós-cirurgia: 2,5 mg 2x/dia.',
    contraindicacoes_bula: ['Sangramento ativo', 'FA com prótese mecânica', 'IH grave com coagulopatia', 'Hipersensibilidade'],
    advertencias_principais: ['Menor risco de sangramento intracraniano vs varfarina (ARISTOTLE)', 'Não requer monitoramento de INR rotineiro', 'Suspender 24-48h antes de procedimentos (48h se alto risco)', 'Andexanet alfa disponível em alguns países como antídoto específico'],
    interacoes_principais: ['Inibidores CYP3A4 + P-gp fortes (cetoconazol, ritonavir, claritromicina): evitar ou reduzir dose', 'Rifampicina: reduz apixabana ~54% — evitar', 'AAS/AINEs: risco hemorrágico aditivo'],
    uso_populacoes_especiais: { renal: 'TFG > 15: sem ajuste para FA (exceto critérios de redução acima). TFG < 15: dados limitados.', hepatico: 'IH grave: contraindicado.', gestante: 'Contraindicado.', idoso: 'Critérios de redução de dose aplicam-se (ver acima).' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'bms-coumadin',
    lab_id: 'bms',
    molecula: 'Varfarina Sódica',
    nome_comercial: 'Coumadin®',
    classe_terapeutica: 'Anticoagulante Antagonista da Vitamina K (AVK)',
    cids_aprovados: ['I48', 'I26', 'I80', 'Z95', 'I35', 'I34'],
    apresentacoes: [
      { concentracao: '1 mg', forma_farmaceutica: 'comprimido', embalagem: '10 ou 30 comprimidos', registro_anvisa: '1.0180.0280' },
      { concentracao: '2,5 mg', forma_farmaceutica: 'comprimido', embalagem: '10 ou 30 comprimidos', registro_anvisa: '1.0180.0280' },
      { concentracao: '5 mg', forma_farmaceutica: 'comprimido', embalagem: '10 ou 30 comprimidos', registro_anvisa: '1.0180.0280' },
    ],
    posologia_aprovada: 'FA (valvular ou com prótese mecânica): dose individualizada pelo INR alvo (2-3 para FA/TEP, 2,5-3,5 para prótese mecânica). Dose inicial: 2-5 mg/dia. Ajustar conforme INR bissemanalmente até estabilização.',
    contraindicacoes_bula: ['Sangramento ativo', 'Gravidez (teratogênico — 1º e 3º trimestres)', 'Anemia aplásica', 'Hipertensão grave não controlada', 'Cirurgia recente do SNC ou olhos'],
    advertencias_principais: ['ÚNICO anticoagulante indicado em FA VALVULAR e próteses mecânicas', 'Monitoramento obrigatório de INR (custo, inconveniência)', 'Múltiplas interações alimentares e medicamentosas (CYP2C9, CYP3A4)', 'Antídoto: Vitamina K1 (fitonadiona) IV/VO + Plasma Fresco Congelado/CCP se urgência', 'CYP2C9 e VKORC1 polimorfismos afetam a dose'],
    interacoes_principais: ['Vitamina K (alimentos verdes): reduz INR — manter consumo CONSTANTE', 'Antibióticos (metronidazol, fluconazol, azitromicina): aumentam INR', 'AINEs (ibuprofeno, diclofenaco): risco hemorrágico GI aditivo', 'Amiodarona: aumenta muito o INR — reduzir varfarina ~50%', 'Fenitoína: interação bidirecional (bimodal)'],
    uso_populacoes_especiais: { renal: 'Usar com cautela. TFG < 30: maior risco hemorrágico.', hepatico: 'Contraindicado em IH grave (síntese de fatores prejudicada).', gestante: 'Contraindicado 1º e 3º trimestres. 2º trimestre: risco teratogênico. Usar heparina.', idoso: 'Iniciar com doses menores (1-2 mg). INR alvo mais baixo em > 80 anos. Risco de sangramento aumentado.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── BOEHRINGER INGELHEIM ──────────────────────────────────────
export const BOEHRINGER_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'bi-pradaxa-150',
    lab_id: 'boehringer',
    molecula: 'Dabigatrana Etexilato',
    nome_comercial: 'Pradaxa®',
    classe_terapeutica: 'Anticoagulante Oral Direto — Inibidor direto da Trombina (Fator IIa)',
    cids_aprovados: ['I48', 'I26', 'I80', 'Z95'],
    apresentacoes: [
      { concentracao: '75 mg', forma_farmaceutica: 'capsula', embalagem: '10 ou 30 cápsulas', registro_anvisa: '1.0367.0160' },
      { concentracao: '110 mg', forma_farmaceutica: 'capsula', embalagem: '10, 30 ou 60 cápsulas', registro_anvisa: '1.0367.0160' },
      { concentracao: '150 mg', forma_farmaceutica: 'capsula', embalagem: '10, 30 ou 60 cápsulas', registro_anvisa: '1.0367.0160' },
    ],
    posologia_aprovada: 'FA não valvular: 150 mg 2x/dia (< 80 anos) ou 110 mg 2x/dia (≥ 80 anos, alto risco hemorrágico, TFG 30-50). Profilaxia TEP pós-cirurgia: 220 mg 1x/dia (110 mg no 1º dia).',
    contraindicacoes_bula: ['TFG < 30 mL/min (para FA)', 'Sangramento ativo', 'IH grave', 'FA com prótese mecânica', 'Uso com inibidores potentes de P-gp (cetoconazol, ciclosporina, itraconazol, dronedarona)'],
    advertencias_principais: ['ÚNICO DOAC com antídoto específico: Idarucizumabe (Praxbind®)', 'Eliminação predominantemente renal — monitorar TFG 2x/ano', 'Não abrir cápsula (reduz biodisponibilidade)', 'Dispepsia frequente — tomar com alimento'],
    interacoes_principais: ['Inibidores P-gp (verapamil: reduzir dose; dronedarona, ciclosporina: contraindicado)', 'Indutores P-gp (rifampicina): reduz dabigatrana ~66%', 'AAS, AINEs: risco hemorrágico'],
    uso_populacoes_especiais: { renal: 'TFG 30-50: 110 mg 2x/dia. TFG < 30: contraindicado para FA.', gestante: 'Contraindicado.', idoso: '≥ 80 anos: usar 110 mg 2x/dia.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'bi-jardiance-10',
    lab_id: 'boehringer',
    molecula: 'Empagliflozina',
    nome_comercial: 'Jardiance®',
    classe_terapeutica: 'Inibidor do SGLT-2 (Gliflozina)',
    cids_aprovados: ['E11', 'I50'],
    apresentacoes: [
      { concentracao: '10 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0367.0172' },
      { concentracao: '25 mg', forma_farmaceutica: 'comprimido', embalagem: '30 comprimidos', registro_anvisa: '1.0367.0172' },
    ],
    posologia_aprovada: 'DM2: 10 mg 1x/dia. Pode aumentar para 25 mg se necessário (maior efeito diurético). IC-FEr: 10 mg 1x/dia.',
    contraindicacoes_bula: ['TFG < 30 (para controle glicêmico)', 'DM tipo 1', 'Hipersensibilidade'],
    advertencias_principais: ['Cetoacidose diabética — suspender antes de cirurgia/jejum prolongado', 'Infecção genital por fungos — higiene', 'Hipotensão — monitorar com diuréticos', 'Fasceíte necrotizante perineal (rara mas grave)'],
    interacoes_principais: ['Insulina/Sulfonilureias: risco de hipoglicemia — reduzir dose'],
    uso_populacoes_especiais: { renal: 'TFG 30-60: pode manter para IC. TFG < 30: contraindicado para DM2 glicemia.', gestante: 'Contraindicado 2º-3º tri.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── NOVARTIS ──────────────────────────────────────────────────
export const NOVARTIS_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'novartis-entresto-49',
    lab_id: 'novartis',
    molecula: 'Sacubitril/Valsartana',
    nome_comercial: 'Entresto®',
    classe_terapeutica: 'ARNI — Inibidor de Neprilisina + Antagonista do Receptor de Angiotensina II',
    cids_aprovados: ['I50'],
    apresentacoes: [
      { concentracao: '24/26 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.0068.1141' },
      { concentracao: '49/51 mg', forma_farmaceutica: 'comprimido', embalagem: '28 ou 60 comprimidos', registro_anvisa: '1.0068.1141' },
      { concentracao: '97/103 mg', forma_farmaceutica: 'comprimido', embalagem: '28 ou 60 comprimidos', registro_anvisa: '1.0068.1141' },
    ],
    posologia_aprovada: 'IC-FEr (FE ≤ 40%) sintomática NYHA II-III: iniciar 49/51 mg 2x/dia. Titular a cada 2-4 semanas até 97/103 mg 2x/dia. Em pacientes não tolerando IECAs/BRAs ou com TFG < 30 ou PAS < 100: iniciar 24/26 mg 2x/dia.',
    contraindicacoes_bula: ['Uso concomitante ou recente (< 36h) com IECA — risco de angioedema', 'Histórico de angioedema por IECA ou BRA, ou angioedema hereditário/idiopático', 'Uso com alisquireno em DM2', 'TFG < 30 (relativa)', 'Gestação', 'IH grave (Child-Pugh C)'],
    advertencias_principais: ['Aguardar 36h após suspender IECA antes de iniciar (washout obrigatório)', 'Hipotensão sintomática — iniciar com dose menor se PAS < 100 mmHg', 'Hipercalemia — monitorar K+ (especialmente com K+ basal ≥ 5 mEq/L)', 'Angioedema — risco maior em afro-descendentes'],
    interacoes_principais: ['IECA: contraindicado — intervalo mínimo 36h', 'Alisquireno: evitar em DM', 'AINEs: reduzem efeito e risco de IRA', 'Diuréticos poupadores de K+: hipercalemia'],
    uso_populacoes_especiais: { renal: 'TFG 30-60: iniciar com dose menor. TFG < 30: cautela.', hepatico: 'IH leve: sem ajuste. Moderada: dose inicial menor. Grave: contraindicado.', gestante: 'Contraindicado em todos os trimestres.', idoso: 'Iniciar com 24/26 mg 2x/dia e titular lentamente.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── MSD — MERCK SHARP & DOHME ────────────────────────────────
export const MSD_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'msd-januvia-100',
    lab_id: 'msd',
    molecula: 'Fosfato de Sitagliptina',
    nome_comercial: 'Januvia®',
    classe_terapeutica: 'Inibidor da DPP-4 (iDPP-4, Gliptina)',
    cids_aprovados: ['E11'],
    apresentacoes: [
      { concentracao: '25 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.0029.0172' },
      { concentracao: '50 mg', forma_farmaceutica: 'comprimido', embalagem: '28 comprimidos', registro_anvisa: '1.0029.0172' },
      { concentracao: '100 mg', forma_farmaceutica: 'comprimido', embalagem: '14 ou 28 comprimidos', registro_anvisa: '1.0029.0172' },
    ],
    posologia_aprovada: 'DM2: 100 mg 1x/dia. Ajuste renal: TFG 30-50: 50 mg/dia; TFG < 30: 25 mg/dia.',
    contraindicacoes_bula: ['DM tipo 1', 'Cetoacidose diabética', 'Hipersensibilidade à sitagliptina'],
    advertencias_principais: ['Pancreatite aguda (rara) — suspender se suspeita', 'Artralgia grave (alerta FDA 2015)', 'Não causa hipoglicemia em monoterapia', 'Neutros do ponto de vista cardiovascular (TECOS)'],
    interacoes_principais: ['Digoxina: pode aumentar discretamente os níveis de digoxina'],
    uso_populacoes_especiais: { renal: 'TFG 30-50: 50 mg/dia. TFG < 30: 25 mg/dia. Diálise: 25 mg/dia.', gestante: 'Dados insuficientes — não recomendado.', idoso: 'Sem ajuste por idade.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── ELI LILLY ─────────────────────────────────────────────────
export const ELI_LILLY_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'lilly-humulin-n',
    lab_id: 'eli_lilly',
    molecula: 'Insulina Isófana Humana (NPH)',
    nome_comercial: 'Humulin® N',
    classe_terapeutica: 'Insulina de Ação Intermediária (NPH)',
    cids_aprovados: ['E10', 'E11', 'E14'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'suspensao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1260.0057' },
    ],
    posologia_aprovada: 'Dose individualizada em UI, via subcutânea. Não usar por via intravenosa.',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade'],
    advertencias_principais: ['Suspensão leitosa — agitar', 'Pico 4-12h — risco hipoglicemia noturna'],
    interacoes_principais: ['Ver insulinas — classe.'],
    uso_populacoes_especiais: { gestante: 'Segura na gestação.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'lilly-humulin-r',
    lab_id: 'eli_lilly',
    molecula: 'Insulina Humana Regular',
    nome_comercial: 'Humulin® R',
    classe_terapeutica: 'Insulina de Ação Rápida (Regular)',
    cids_aprovados: ['E10', 'E11', 'E13', 'E14'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1260.0181' },
    ],
    posologia_aprovada: 'Dose individualizada em UI. Consultar bula profissional.',
    contraindicacoes_bula: ['Hipoglicemia ativa'],
    advertencias_principais: ['Única insulina para uso IV'],
    interacoes_principais: ['Ver insulinas — classe.'],
    uso_populacoes_especiais: { gestante: 'Segura.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
  {
    id: 'lilly-humalog',
    lab_id: 'eli_lilly',
    molecula: 'Insulina Lispro',
    nome_comercial: 'Humalog®',
    classe_terapeutica: 'Análogo de Insulina de Ação Ultra-Rápida',
    cids_aprovados: ['E10', 'E11'],
    apresentacoes: [
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'Frasco 10 mL', registro_anvisa: '1.1260.0008' },
      { concentracao: '100 UI/mL', forma_farmaceutica: 'solucao_injetavel', embalagem: 'KwikPen 3 mL × 5', registro_anvisa: '1.1260.0008' },
    ],
    posologia_aprovada: 'Aplicar 0-15 min antes ou imediatamente após refeição. Dose: ajustada por contagem de carboidratos. Início de ação: 5-15 min. Pico: 1-2h. Duração: 3-4h.',
    contraindicacoes_bula: ['Hipoglicemia ativa', 'Hipersensibilidade à insulina lispro'],
    advertencias_principais: ['Início mais rápido que insulina regular — menor hipoglicemia pós-prandial tardia'],
    interacoes_principais: ['Ver insulinas — classe.'],
    uso_populacoes_especiais: { pediatrico: 'Aprovado > 2 anos.', gestante: 'Segura.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── ACHÉ ──────────────────────────────────────────────────────
export const ACHE_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'ache-busonid',
    lab_id: 'ache',
    molecula: 'Budesonida',
    nome_comercial: 'Busonid® Caps',
    classe_terapeutica: 'Corticosteroide Inalatório (CI)',
    cids_aprovados: ['J45'],
    apresentacoes: [
      { concentracao: '200 mcg', forma_farmaceutica: 'inalatorio', embalagem: '60 cápsulas com pó para inalação', registro_anvisa: '1.0573.0590' },
      { concentracao: '400 mcg', forma_farmaceutica: 'inalatorio', embalagem: '60 cápsulas com pó para inalação', registro_anvisa: '1.0573.0590' },
    ],
    posologia_aprovada: 'Consultar bula profissional',
    contraindicacoes_bula: ['Hipersensibilidade à budesonida'],
    advertencias_principais: [],
    interacoes_principais: [],
    uso_populacoes_especiais: {},
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ─── ROCHE ─────────────────────────────────────────────────────
export const ROCHE_PRODUCTS: ProdutoComercial[] = [
  {
    id: 'roche-mabthera',
    lab_id: 'roche',
    molecula: 'Rituximabe',
    nome_comercial: 'MabThera®',
    classe_terapeutica: 'Anticorpo Monoclonal Anti-CD20 — Imunossupressor/Oncológico',
    cids_aprovados: ['C83', 'C85', 'C91', 'M05', 'M34'],
    apresentacoes: [
      { concentracao: '100 mg/10 mL', forma_farmaceutica: 'solucao_injetavel', embalagem: '2 frascos de 10 mL', registro_anvisa: '1.0100.0548' },
      { concentracao: '500 mg/50 mL', forma_farmaceutica: 'solucao_injetavel', embalagem: '1 frasco de 50 mL', registro_anvisa: '1.0100.0548' },
    ],
    posologia_aprovada: 'LNH CD20+ (protocolo R-CHOP/R-CVP): 375 mg/m² IV dia 1 de cada ciclo de 21-28 dias. AR refratária: 2 infusões de 1000 mg com intervalo de 14 dias.',
    contraindicacoes_bula: ['Infecção ativa grave', 'Insuficiência cardíaca grave (NYHA IV)', 'Hipersensibilidade ao rituximabe ou proteínas murinas'],
    advertencias_principais: ['Reação à infusão (primeira dose) — pré-medicar com paracetamol e difenidramina', 'Reativação de HBV — triagem obrigatória antes do início', 'Leucoencefalopatia multifocal progressiva (LMP — JC vírus) — rara'],
    interacoes_principais: ['Cisplatina: nefrotoxicidade quando combinados', 'Imunossupressores: aumentam risco de infecção oportunista'],
    uso_populacoes_especiais: { renal: 'Sem ajuste formal.', gestante: 'Contraindicado — depleção de células B fetais.' },
    data_registro: '',
    data_ultima_atualizacao: '',
    versao_bula: '',
    fonte_regulatoria: 'ANVISA',
  },
];

// ═══════════════════════════════════════════════════════════════
// REGISTRO CENTRAL MULTI-LABORATÓRIO
// ═══════════════════════════════════════════════════════════════

/**
 * Registro central de catálogos por laboratório.
 * Permite adicionar novos laboratórios sem alterar outras engines.
 * Cada chave corresponde ao lab_id em LABS.
 */
export const LAB_CATALOG_REGISTRY: Record<string, ProdutoComercial[]> = {
  eurofarma: EUROFARMA_PRODUCTS,
  ems: EMS_PRODUCTS,
  sanofi: SANOFI_PRODUCTS,
  novo_nordisk: NOVO_NORDISK_PRODUCTS,
  astrazeneca: ASTRAZENECA_PRODUCTS,
  bayer: BAYER_PRODUCTS,
  bms: BMS_PRODUCTS,
  boehringer: BOEHRINGER_PRODUCTS,
  novartis: NOVARTIS_PRODUCTS,
  msd: MSD_PRODUCTS,
  eli_lilly: ELI_LILLY_PRODUCTS,
  ache: ACHE_PRODUCTS,
  roche: ROCHE_PRODUCTS,
};

/**
 * Registra dinamicamente o catálogo de um novo laboratório.
 * Permite onboarding de labs sem recompilação do core.
 */
export function registerLabCatalog(labId: string, products: ProdutoComercial[]): void {
  LAB_CATALOG_REGISTRY[labId] = products;
  if (LABS[labId]) {
    LABS[labId].ativo = true;
  }
}

// ─── FUNÇÕES UTILITÁRIAS ──────────────────────────────────────

/**
 * Retorna todos os produtos de todos os laboratórios ativos.
 * @param labId se informado, filtra por laboratório específico
 */
export function getAllLabProducts(labId?: string): ProdutoComercial[] {
  const activeLabIds = Object.values(LABS)
    .filter(l => l.ativo)
    .map(l => l.id);

  const allProducts: ProdutoComercial[] = [];
  for (const [lid, products] of Object.entries(LAB_CATALOG_REGISTRY)) {
    if (!activeLabIds.includes(lid)) continue;
    if (labId && lid !== labId) continue;
    allProducts.push(...products);
  }
  return allProducts;
}

export function getProductsByMolecule(
  molecula: string,
  labId?: string,
): ProdutoComercial[] {
  const all = getAllLabProducts(labId);
  // RM-108: igualdade de componentes. A busca por substring devolvia associações ao pedir a monodroga e casava pela primeira palavra ("cloridrato").
  const alvo = normMol(molecula);
  return all.filter(p => normMol(p.molecula) === alvo);
}

export function getProductsByCid(cid10: string, labId?: string): ProdutoComercial[] {
  const all = getAllLabProducts(labId);
  return all.filter(p => {
    const matchCid = p.cids_aprovados.some(c => c.startsWith(cid10.substring(0, 3)));
    const matchLab = !labId || p.lab_id === labId;
    return matchCid && matchLab;
  });
}

export function getProductById(id: string): ProdutoComercial | undefined {
  for (const products of Object.values(LAB_CATALOG_REGISTRY)) {
    const found = products.find(p => p.id === id);
    if (found) return found;
  }
  return undefined;
}

export function getActiveLabProducts(): ProdutoComercial[] {
  return getAllLabProducts();
}
