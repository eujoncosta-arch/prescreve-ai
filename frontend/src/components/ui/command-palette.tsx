'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/lib/store';
import { IS_DEMO_MODE } from '@/lib/app-mode';
import { NAV_DEMO, NAV_GROUPS, itemVisivel, type NavItem } from '@/lib/clinical-nav-registry';

interface CommandItem extends NavItem { group: string }

// Mesma fonte do menu: a busca nunca oferece uma tela que o menu escondeu.
const COMMANDS: CommandItem[] = [...NAV_GROUPS, ...(IS_DEMO_MODE ? [NAV_DEMO] : [])]
  .flatMap(g => g.items.map(i => ({ ...i, group: g.label })));

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CommandPalette() {
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel]     = useState(0);
  const router            = useRouter();
  const inputRef          = useRef<HTMLInputElement>(null);
  const { auth }          = useApp();
  const perfil = auth.currentUser && !auth.currentUser.demo ? auth.currentUser.perfil : null;
  const comandos = COMMANDS.filter(c => itemVisivel(c, perfil));

  // Open on Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(o => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    queueMicrotask(() => { setQuery(''); setSel(0); });
    return () => clearTimeout(t);
  }, [open]);

  const filtered = query.trim()
    ? comandos.filter(c => {
        const q = semAcento(query.trim());
        return semAcento(c.label).includes(q) || c.keywords?.some(k => k.includes(q));
      })
    : comandos;

  // Group results
  const groups = filtered.reduce<Record<string, CommandItem[]>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  const flat = filtered; // for keyboard nav

  const go = useCallback((href: string) => {
    router.push(href);
    setOpen(false);
  }, [router]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, flat.length - 1)); }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); }
      if (e.key === 'Enter' && flat[sel]) go(flat[sel].href);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, flat, sel, go]);

  if (!open) return (
    <button
      onClick={() => setOpen(true)}
      aria-label="Buscar tela ou ferramenta"
      className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted md:h-9 md:border md:border-border md:bg-background"
    >
      <Search className="h-[18px] w-[18px]" aria-hidden="true" />
      <span className="hidden md:inline">Buscar tela</span>
      <kbd className="ml-2 hidden rounded bg-muted px-1.5 py-0.5 font-sans text-xs lg:inline">Ctrl K</kbd>
    </button>
  );

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-slate-950/50"
        onClick={() => setOpen(false)}
      />

      {/* Palette */}
      <div className="fixed left-1/2 top-4 z-50 w-full max-w-xl -translate-x-1/2 px-3 md:top-[15vh]" role="dialog" aria-modal="true" aria-label="Buscar tela">
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-border overflow-hidden">

          {/* Input */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={e => { setQuery(e.target.value); setSel(0); }}
              placeholder="Para onde você quer ir?"
              aria-label="Buscar tela"
              className="flex-1 min-w-0 text-base bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
            />
            <kbd className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-mono flex-shrink-0">ESC</kbd>
          </div>

          {/* Results */}
          <div className="max-h-[55vh] overflow-y-auto py-1">
            {Object.entries(groups).map(([group, items]) => (
              <div key={group}>
                <p className="text-[10px] font-semibold text-slate-400 px-4 py-1.5">{group}</p>
                {items.map(item => {
                  const Icon = item.icon;
                  const idx  = flat.indexOf(item);
                  const active = idx === sel;
                  return (
                    <button
                      key={item.href}
                      onClick={() => go(item.href)}
                      onMouseEnter={() => setSel(idx)}
                      className={cn(
                        'w-full min-h-11 flex items-center gap-3 px-4 py-2 text-left transition-colors',
                        active
                          ? 'bg-blue-50 dark:bg-blue-900/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                      )}
                    >
                      <Icon aria-hidden="true" className={cn('h-[18px] w-[18px] flex-shrink-0', active ? 'text-brand' : 'text-muted-foreground')} />
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-medium truncate', active ? 'text-blue-700 dark:text-blue-300' : 'text-slate-800 dark:text-slate-200')}>
                          {item.label}
                        </p>
                      </div>
                      {active && <ArrowRight className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-8 text-slate-400 text-sm">
                Nenhum resultado para &quot;{query}&quot;
              </div>
            )}
          </div>

        </div>
      </div>
    </>
  );
}
