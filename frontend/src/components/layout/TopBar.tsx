'use client';

import { usePathname } from 'next/navigation';
import { Menu, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';
import { rotuloDaRota } from '@/lib/clinical-nav-registry';
import { CommandPalette } from '@/components/ui/command-palette';

export function TopBar({ onAbrirMenu }: { onAbrirMenu: () => void }) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <div className="sticky top-0 z-30 flex h-14 flex-shrink-0 items-center gap-2 border-b border-border bg-card px-1.5 md:px-6">
      <button
        type="button"
        onClick={onAbrirMenu}
        aria-label="Abrir menu"
        className="flex h-11 w-11 items-center justify-center rounded-lg text-foreground hover:bg-muted md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{rotuloDaRota(pathname)}</p>
      <CommandPalette />
      <button
        type="button"
        onClick={toggle}
        aria-label={theme === 'dark' ? 'Usar modo claro' : 'Usar modo escuro'}
        title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground md:h-9 md:w-9"
      >
        {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
      </button>
    </div>
  );
}
