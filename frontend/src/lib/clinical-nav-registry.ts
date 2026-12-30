// ============================================================
// PRESCREVE-AI — Registro central de navegação
//
// Fonte única do menu lateral, da busca (Ctrl+K), do título da barra
// superior e da regra "tela simulada só existe no modo demonstração".
//
// RM-108 (redesenho): o menu tinha ~40 itens em 5 grupos, misturando
// ferramentas de consultório com painéis de números inventados. Agora:
//   - NAV_PRINCIPAL  tarefas do médico, sempre visíveis;
//   - NAV_MAIS       telas reais de uso eventual, recolhidas;
//   - ROTAS_SIMULADAS telas que só exibem dados fabricados. Ficam fora do
//     menu e, fora do modo demonstração, mostram "indisponível"
//     (ver components/layout/SomenteDemo.tsx, aplicado pelo layout.tsx de
//     cada rota). No modo demonstração aparecem num grupo próprio.
//   - ROTAS_REDIRECIONADAS duplicatas que levam à tela que ficou.
//
// Histórico de decisões anteriores (RM-59 a RM-80): /explicar é racional
// por condição e /explicabilidade é da consulta em atendimento — não são
// duplicatas. /repositorio cobre condições que /evidence não cobre — por
// isso as duas continuam existindo. /copilot só redige rascunhos sobre um
// caso fictício fixo, portanto é simulada.
// ============================================================

import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard, FilePlus2, FileText, Users, Pill, Calculator, Syringe,
  ClipboardList, BookOpen, Settings, Zap, Scale, Lightbulb, HelpCircle, Dna,
  BookMarked, GitBranch, CalendarClock, History, FileSearch, Presentation, Sparkles,
  UserRound, ShieldUser,
} from 'lucide-react';

/**
 * - `operacional_real`: trabalha com o paciente/consulta em atendimento ou
 *   com registros criados pelo próprio médico.
 * - `referencia`: conteúdo de consulta, catálogo ou calculadora — nunca se
 *   apresenta como refletindo "este paciente".
 * - `demonstracao`: apresenta algo que PARECE atividade clínica ou
 *   institucional real, mas é inteiramente sintético.
 * - `hibrido`: combina uma entrada real com escolhas manuais na página.
 */
export type PageClassification = 'operacional_real' | 'referencia' | 'demonstracao' | 'hibrido';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Quem vê o item no menu. O servidor continua sendo quem autoriza. */
  visivelPara?: 'conectado' | 'administrador';
  classification: PageClassification;
  /** Termos extras para a busca (sem acento, minúsculos). */
  keywords?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_PRINCIPAL: NavGroup[] = [
  {
    label: 'Atendimento',
    items: [
      { href: '/',                  label: 'Início',                icon: LayoutDashboard, classification: 'operacional_real', keywords: ['home', 'dashboard', 'painel'] },
      { href: '/consulta/nova',     label: 'Nova consulta',         icon: FilePlus2,       classification: 'operacional_real', keywords: ['atendimento', 'paciente', 'anamnese'] },
      { href: '/prescricao-rapida', label: 'Prescrição rápida',     icon: Zap,             classification: 'operacional_real', keywords: ['receita', 'medicamento', 'interacao', 'alergia', 'seguranca', 'gestacao', 'renal'] },
      { href: '/prescricoes',       label: 'Prescrições',           icon: FileText,        classification: 'operacional_real', keywords: ['receita', 'pendente', 'emitida'] },
      { href: '/historico',         label: 'Pacientes e histórico', icon: Users,           classification: 'operacional_real', keywords: ['consulta', 'paciente', 'busca'] },
    ],
  },
  {
    label: 'Referência',
    items: [
      { href: '/biblioteca',   label: 'Medicamentos e bulas', icon: Pill,          classification: 'referencia', keywords: ['bula', 'marca', 'molecula', 'apresentacao', 'farmaco', 'laboratorio', 'eurofarma'] },
      { href: '/dosagem',      label: 'Cálculo de doses',     icon: Syringe,       classification: 'referencia', keywords: ['dose', 'mg/kg', 'pediatria', 'suspensao', 'gotas', 'peso', 'posologia'] },
      { href: '/calculadoras', label: 'Calculadoras',         icon: Calculator,    classification: 'referencia', keywords: ['score', 'escore', 'curb65', 'cha2ds2', 'wells', 'ckd-epi', 'clearance', 'meld', 'imc'] },
      { href: '/protocolos',   label: 'Protocolos',           icon: ClipboardList, classification: 'referencia', keywords: ['protocolo', 'favorito', 'has', 'dm2', 'modelo'] },
      { href: '/evidence',     label: 'Evidências',           icon: BookOpen,      classification: 'referencia', keywords: ['estudo', 'ensaio', 'diretriz', 'meta-analise', 'nnt'] },
    ],
  },
];

export const NAV_MAIS: NavGroup = {
  label: 'Mais ferramentas',
  items: [
    { href: '/comparador',        label: 'Comparar medicamentos',     icon: Scale,         classification: 'referencia', keywords: ['molecula', 'classe', 'custo', 'interacao'] },
    { href: '/segunda-opiniao',   label: 'Alternativas de conduta',   icon: Lightbulb,     classification: 'referencia', keywords: ['segunda opiniao', 'alternativa'] },
    { href: '/explicar',          label: 'Racional por condição',     icon: HelpCircle,    classification: 'referencia', keywords: ['raciocinio', 'por que', 'diferencial'] },
    { href: '/repositorio',       label: 'Diretrizes por condição',   icon: BookMarked,    classification: 'referencia', keywords: ['artigo', 'publicacao', 'repositorio'] },
    { href: '/atualizacoes',      label: 'Mudanças em diretrizes',    icon: History,       classification: 'referencia', keywords: ['esc', 'ada', 'gold', 'kdigo', 'atualizacao'] },
    { href: '/evidence-timeline', label: 'Linha do tempo de estudos', icon: CalendarClock, classification: 'referencia', keywords: ['estudos', 'historia'] },
    { href: '/medicina-precisao', label: 'Farmacogenética',           icon: Dna,           classification: 'referencia', keywords: ['gene', 'cpic', 'cyp2c19', 'genotipo'] },
    { href: '/explicabilidade',   label: 'Por que esta conduta',      icon: FileSearch,    classification: 'hibrido',    keywords: ['explicabilidade', 'justificativa', 'consulta'] },
    { href: '/timeline',          label: 'Anotações de evolução',     icon: GitBranch,     classification: 'operacional_real', keywords: ['timeline', 'evolucao', 'retorno'] },
  ],
};

export const NAV_CONTA: NavGroup = {
  label: 'Conta',
  items: [
    { href: '/login/conta',         label: 'Minha conta',      icon: UserRound,  classification: 'operacional_real', visivelPara: 'conectado',     keywords: ['senha', 'mfa', 'duas etapas', 'crm', 'cadastro'] },
    { href: '/login/administracao', label: 'Administrar contas', icon: ShieldUser, classification: 'operacional_real', visivelPara: 'administrador', keywords: ['usuarios', 'aprovar', 'crm', 'senha temporaria'] },
    { href: '/configuracoes', label: 'Configurações',        icon: Settings,     classification: 'operacional_real', keywords: ['perfil', 'crm', 'laboratorio', 'preferencia', 'dados do medico'] },
    { href: '/apresentacao',  label: 'Sobre o sistema', icon: Presentation, classification: 'referencia', keywords: ['sobre', 'produto', 'limites'] },
  ],
};

/** Telas que só têm conteúdo fabricado: fora do modo demonstração ficam indisponíveis. */
export const ROTAS_SIMULADAS: { href: string; label: string; emDemo: boolean }[] = [
  { href: '/demo',               label: 'Casos de exemplo',        emDemo: true },
  { href: '/copilot',            label: 'Rascunho assistido',      emDemo: true },
  { href: '/insights',           label: 'Análise de uso',          emDemo: true },
  { href: '/auditoria',          label: 'Trilha de auditoria',     emDemo: true },
  { href: '/regulatorio',        label: 'Conformidade',            emDemo: true },
  { href: '/governanca',         label: 'Governança científica',   emDemo: true },
  { href: '/comite',             label: 'Comitê científico',       emDemo: true },
  { href: '/interoperabilidade', label: 'Interoperabilidade',      emDemo: true },
  { href: '/digital-twin',       label: 'Gêmeo digital',           emDemo: true },
  { href: '/prognostico',        label: 'Prognóstico',             emDemo: true },
  { href: '/outcomes',           label: 'Desfechos e custo',       emDemo: true },
  { href: '/rwe',                label: 'Dados de mundo real',     emDemo: true },
  { href: '/rede-medica',        label: 'Rede médica',             emDemo: true },
  { href: '/farma-analytics',    label: 'Análise farmacêutica',    emDemo: true },
  { href: '/showcase',           label: 'Vitrine de laboratórios', emDemo: true },
  // Nunca entram no menu, nem no modo demonstração (RM-70): exibem Kappa,
  // IC 95% e ranking hospitalar fabricados com aparência de resultado real.
  { href: '/validacao-real',     label: 'Validação multicêntrica', emDemo: false },
  { href: '/validacao-clinica',  label: 'Suíte de validação',      emDemo: false },
  { href: '/qualidade-hospital', label: 'Qualidade hospitalar',    emDemo: false },
  { href: '/maturity-report',    label: 'Relatório de maturidade', emDemo: false },
];

/** Duplicatas: a rota continua respondendo e leva à tela que ficou. */
export const ROTAS_REDIRECIONADAS: Record<string, string> = {
  '/farmalib': '/biblioteca',
  '/eurofarma': '/biblioteca',
  '/evidencias': '/evidence',
  '/atualizacoes-cientificas': '/atualizacoes',
  '/perfil': '/configuracoes',
};

export const NAV_DEMO: NavGroup = {
  label: 'Telas de demonstração',
  items: ROTAS_SIMULADAS.filter(r => r.emDemo).map(r => ({
    href: r.href, label: r.label, icon: Sparkles, classification: 'demonstracao' as const,
  })),
};

/** Tudo que aparece no menu fora do modo demonstração. */
export const NAV_GROUPS: NavGroup[] = [...NAV_PRINCIPAL, NAV_MAIS, NAV_CONTA];

/** `perfil` é o da sessão real; null sem sessão ou em sessão de demonstração (sem conta no servidor). */
export function itemVisivel(item: NavItem, perfil: string | null): boolean {
  if (item.visivelPara === 'administrador') return perfil === 'ADMIN';
  if (item.visivelPara === 'conectado') return perfil !== null;
  return true;
}

/** Título curto da rota atual (barra superior). */
export function rotuloDaRota(pathname: string): string {
  const limpo = pathname !== '/' ? pathname.replace(/\/$/, '') : '/';
  const item = [...NAV_GROUPS, NAV_DEMO].flatMap(g => g.items).find(i => i.href === limpo);
  if (item) return item.label;
  if (limpo === '/knowledge-graph') return 'Mapa de relações';
  return ROTAS_SIMULADAS.find(r => r.href === limpo)?.label ?? 'PRESCREVE-AI';
}

/** Páginas que devem exibir `DemoDataNotice` — 'demonstracao' e 'hibrido'. */
export function requerAvisoDeDemonstracao(classification: PageClassification): boolean {
  return classification === 'demonstracao' || classification === 'hibrido';
}
