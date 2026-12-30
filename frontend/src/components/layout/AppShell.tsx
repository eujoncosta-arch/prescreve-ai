'use client';

import { createContext, useContext, useState } from 'react';
import { GavetaMenu, Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { AtendimentoAberto } from './AtendimentoAberto';

/** Evita menu duplicado quando o layout da rota e a própria página usam AppShell. */
const DentroDoShell = createContext(false);

export function AppShell({ children }: { children: React.ReactNode }) {
  const aninhado = useContext(DentroDoShell);
  const [menuAberto, setMenuAberto] = useState(false);
  if (aninhado) return <>{children}</>;
  return (
    <DentroDoShell.Provider value={true}>
    <div className="flex min-h-dvh bg-background">
      <a href="#conteudo" className="sr-only z-50 rounded-lg bg-brand px-4 py-3 text-sm font-medium text-brand-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      <Sidebar />
      <GavetaMenu aberta={menuAberto} onAbrir={setMenuAberto} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onAbrirMenu={() => setMenuAberto(true)} />
        <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip p-4 outline-none md:p-6 lg:p-8">
          <AtendimentoAberto />
          {children}
        </main>
      </div>
    </div>
    </DentroDoShell.Provider>
  );
}
