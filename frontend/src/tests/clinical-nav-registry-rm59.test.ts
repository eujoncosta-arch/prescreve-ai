// RM-59 — Registro central de navegação (NAV_GROUPS): garante que toda
// entrada tem uma classificação válida e que `requerAvisoDeDemonstracao`
// reflete exatamente as classificações 'demonstracao' e 'hibrido'.
//
// O TypeScript já obriga `classification` em cada objeto literal do array
// (campo obrigatório na interface `NavItem`), mas isso só protege em tempo
// de compilação — este teste é o gate em tempo de execução equivalente,
// e também documenta o conjunto de valores válidos para quem adicionar uma
// página nova sem saber da convenção.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import {
  NAV_GROUPS,
  NAV_DEMO,
  itemVisivel,
  NAV_PRINCIPAL,
  ROTAS_SIMULADAS,
  ROTAS_REDIRECIONADAS,
  requerAvisoDeDemonstracao,
  type PageClassification,
} from '@/lib/clinical-nav-registry';

const CLASSIFICACOES_VALIDAS: PageClassification[] = [
  'operacional_real', 'referencia', 'demonstracao', 'hibrido',
];

describe('RM-59 — clinical-nav-registry', () => {
  const todosItens = [...NAV_GROUPS, NAV_DEMO].flatMap(g => g.items);

  it('todo item de navegação tem um href, label e classification definidos', () => {
    expect(todosItens.length).toBeGreaterThan(0);
    for (const item of todosItens) {
      expect(item.href, `item sem href: ${JSON.stringify(item)}`).toBeTruthy();
      expect(item.label, `item sem label: ${item.href}`).toBeTruthy();
      expect(CLASSIFICACOES_VALIDAS, `classificação inválida em ${item.href}: ${item.classification}`)
        .toContain(item.classification);
    }
  });

  it('não há hrefs duplicados no registro (cada página aparece uma única vez)', () => {
    const hrefs = todosItens.map(i => i.href);
    const unicos = new Set(hrefs);
    expect(unicos.size, `hrefs duplicados: ${hrefs.filter((h, i) => hrefs.indexOf(h) !== i).join(', ')}`)
      .toBe(hrefs.length);
  });

  it('requerAvisoDeDemonstracao retorna true apenas para "demonstracao" e "hibrido"', () => {
    expect(requerAvisoDeDemonstracao('demonstracao')).toBe(true);
    expect(requerAvisoDeDemonstracao('hibrido')).toBe(true);
    expect(requerAvisoDeDemonstracao('operacional_real')).toBe(false);
    expect(requerAvisoDeDemonstracao('referencia')).toBe(false);
  });

  // RM-108 (redesenho): o menu foi reduzido a tarefas do médico. As telas só
  // com dados fabricados saíram de NAV_GROUPS e, por decisão do dono do
  // produto, ficam indisponíveis fora do modo demonstração. A lista fixa de 13
  // páginas "com aviso no menu" (RM-59/70/72/75) deixou de fazer sentido: o que
  // se trava agora é que NENHUMA simulada volte ao menu e que todas tenham a
  // barreira. /medicina-precisao virou 'referencia' (o paciente fictício saiu).
  it('nenhuma página simulada aparece no menu fora do modo demonstração', () => {
    const noMenu = NAV_GROUPS.flatMap(g => g.items);
    expect(noMenu.filter(i => i.classification === 'demonstracao')).toEqual([]);
    const simuladas = new Set(ROTAS_SIMULADAS.map(r => r.href));
    expect(noMenu.filter(i => simuladas.has(i.href))).toEqual([]);
    expect(noMenu.filter(i => i.href in ROTAS_REDIRECIONADAS)).toEqual([]);
    expect(noMenu.filter(i => i.classification === 'hibrido').map(i => i.href)).toEqual(['/explicabilidade']);
  });

  it('"Minha conta" exige sessão e "Administrar contas" só aparece para administrador', () => {
    const vistos = (perfil: string | null) => NAV_GROUPS.flatMap(g => g.items).filter(i => i.visivelPara && itemVisivel(i, perfil)).map(i => i.href);
    expect(vistos(null)).toEqual([]);
    expect(vistos('MEDICO')).toEqual(['/login/conta']);
    expect(vistos('ADMIN')).toEqual(['/login/conta', '/login/administracao']);
  });

  it('o núcleo do menu é curto (no máximo 10 itens)', () => {
    expect(NAV_PRINCIPAL.flatMap(g => g.items).length).toBeLessThanOrEqual(10);
  });

  const APP = join(__dirname, '..', 'app');
  it.each(ROTAS_SIMULADAS.map(r => r.href))('rota simulada %s é barrada fora do modo demonstração pelo layout', (href) => {
    const layout = join(APP, href.slice(1), 'layout.tsx');
    expect(existsSync(layout)).toBe(true);
    expect(readFileSync(layout, 'utf8')).toMatch(/<SomenteDemo\b/);
  });

  it('nenhuma página grava dados de exemplo sem checar o modo demonstração', () => {
    for (const dir of readdirSync(APP, { withFileTypes: true }).filter(d => d.isDirectory())) {
      const pagina = join(APP, dir.name, 'page.tsx');
      if (!existsSync(pagina)) continue;
      const chamadas = readFileSync(pagina, 'utf8').split('\n').filter(l => /\bseed\w*Demo\(\)/.test(l));
      for (const l of chamadas) expect(l, `${dir.name}: ${l.trim()}`).toMatch(/if \(IS_DEMO_MODE\) seed/);
    }
  });

  it.each(Object.entries(ROTAS_REDIRECIONADAS))('rota duplicada %s redireciona para %s', (de, para) => {
    expect(readFileSync(join(APP, de.slice(1), 'page.tsx'), 'utf8')).toContain(`redirect('${para}')`);
  });
});
