'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/lib/store';
import { IS_DEMO_MODE } from '@/lib/app-mode';
import { NAV_PRINCIPAL, NAV_MAIS, NAV_CONTA, NAV_DEMO, itemVisivel, type NavGroup, type NavItem } from '@/lib/clinical-nav-registry';

function estaAtivo(pathname: string, href: string): boolean {
  const p = pathname !== '/' ? pathname.replace(/\/$/, '') : '/';
  return p === href || (href !== '/' && p.startsWith(`${href}/`));
}

/**
 * Conteúdo do menu. `trilho`: em tablet a barra fica recolhida (só ícones,
 * com o nome acessível e em `title`) e abre por completo a partir de `lg`.
 */
export function NavLista({ trilho = false, onNavegar }: { trilho?: boolean; onNavegar?: () => void }) {
  const pathname = usePathname();
  const { auth } = useApp();
  const perfil = auth.currentUser && !auth.currentUser.demo ? auth.currentUser.perfil : null;
  const esconder = trilho ? 'hidden lg:inline' : '';

  const item = ({ href, label, icon: Icon }: NavItem) => {
    const ativo = estaAtivo(pathname, href);
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavegar}
          aria-current={ativo ? 'page' : undefined}
          title={trilho ? label : undefined}
          className={cn(
            'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:min-h-9',
            trilho && 'justify-center px-0 lg:justify-start lg:px-3',
            ativo
              ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-muted',
          )}
        >
          <Icon aria-hidden="true" className={cn('h-[18px] w-[18px] flex-shrink-0', ativo ? 'text-brand' : 'text-muted-foreground')} />
          <span className={cn('truncate', trilho && 'sr-only lg:not-sr-only')}>{label}</span>
        </Link>
      </li>
    );
  };

  const recolhivel = (grupo: NavGroup) => (
    <GrupoRecolhivel key={grupo.label} grupo={grupo} trilho={trilho} contemAtiva={grupo.items.some(i => estaAtivo(pathname, i.href))}>
      {grupo.items.map(item)}
    </GrupoRecolhivel>
  );

  return (
    <nav aria-label="Principal" className="scrollbar-none flex-1 space-y-5 overflow-y-auto px-2 py-4">
      {NAV_PRINCIPAL.map(grupo => (
        <div key={grupo.label}>
          <p className={cn('mb-1 px-3 text-xs font-medium text-muted-foreground', esconder)}>{grupo.label}</p>
          <ul className="space-y-0.5">{grupo.items.map(item)}</ul>
        </div>
      ))}
      {recolhivel(NAV_MAIS)}
      {IS_DEMO_MODE && recolhivel(NAV_DEMO)}
      <ul className="space-y-0.5 border-t border-sidebar-border pt-4">{NAV_CONTA.items.filter(i => itemVisivel(i, perfil)).map(item)}</ul>
    </nav>
  );
}

function GrupoRecolhivel({ grupo, trilho, contemAtiva, children }: {
  grupo: NavGroup; trilho: boolean; contemAtiva: boolean; children: React.ReactNode;
}) {
  // Aberto por padrão só quando a tela atual está dentro do grupo.
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const aberto = escolha ?? contemAtiva;
  return (
    <div className={cn(trilho && 'hidden lg:block')}>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setEscolha(!aberto)}
        className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-sm text-sidebar-foreground hover:bg-muted lg:min-h-9"
      >
        {grupo.label}
        <ChevronDown aria-hidden="true" className={cn('h-4 w-4 text-muted-foreground transition-transform', aberto && 'rotate-180')} />
      </button>
      {aberto && <ul className="mt-0.5 space-y-0.5">{children}</ul>}
    </div>
  );
}
