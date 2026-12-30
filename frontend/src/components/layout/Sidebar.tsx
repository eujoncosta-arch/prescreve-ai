'use client';

import Link from 'next/link';
import { Dialog } from '@base-ui/react/dialog';
import { LogIn, LogOut, X } from 'lucide-react';
import { useApp } from '@/lib/store';
import { contarPendenciasDoProprietario } from '@/lib/pendencias-locais';
import { cn } from '@/lib/utils';
import { Marca } from './Marca';
import { NavLista } from './NavLista';

const PERFIS: Record<string, string> = {
  MEDICO: 'Médico', ADMIN: 'Administrador', AUDITOR: 'Auditor', LABORATORIO: 'Laboratório', HOSPITAL: 'Hospital',
};

/** Barra fixa: recolhida em tablet (md), completa a partir de lg. No celular o menu é a gaveta. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-16 flex-shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex lg:w-60">
      <Link href="/" aria-label="PRESCREVE-AI — início" className="flex h-14 flex-shrink-0 items-center justify-center border-b border-sidebar-border lg:justify-start lg:px-4">
        <Marca className="hidden lg:inline-flex" />
        <Marca compacta className="lg:hidden" />
      </Link>
      <NavLista trilho />
      <RodapeSessao trilho />
    </aside>
  );
}

/** Menu do celular: diálogo com foco preso, Esc e toque fora para fechar. */
export function GavetaMenu({ aberta, onAbrir }: { aberta: boolean; onAbrir: (v: boolean) => void }) {
  return (
    <Dialog.Root open={aberta} onOpenChange={onAbrir}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-950/50 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0 md:hidden" />
        <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-sidebar shadow-xl outline-none transition-transform duration-200 data-ending-style:-translate-x-full data-starting-style:-translate-x-full md:hidden">
          <div className="flex h-14 flex-shrink-0 items-center justify-between border-b border-sidebar-border pl-4 pr-1.5">
            <Dialog.Title render={<div />}><Marca /></Dialog.Title>
            <Dialog.Close aria-label="Fechar menu" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <NavLista onNavegar={() => onAbrir(false)} />
          <RodapeSessao />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RodapeSessao({ trilho = false }: { trilho?: boolean }) {
  const { auth } = useApp();
  const texto = trilho ? 'hidden lg:block' : '';
  const botao = cn(
    'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-sidebar-foreground hover:bg-muted lg:min-h-9',
    trilho && 'justify-center px-0 lg:justify-start lg:px-3',
  );

  async function sair() {
    // RM-107.1.1-E2.8: sair NUNCA descarta prescrições locais pendentes em silêncio — pede confirmação explícita; o descarte é uma ação separada em Prescrições.
    const n = auth.currentUser ? await contarPendenciasDoProprietario(auth.currentUser.id) : 0;   // -1 = armazenamento indisponível (não há o que contar)
    if (n > 0 && !window.confirm(`Há ${n} prescrição(ões)/consulta(s) local(is) ainda não confirmada(s) pelo servidor. Ao sair, elas serão MANTIDAS neste navegador e só ficarão disponíveis quando você entrar novamente com ESTA conta (não são visíveis a outra conta pelo aplicativo, mas permanecem legíveis para quem acessar o navegador). Para descartá-las, cancele e use "Descartar minhas pendências locais" em Prescrições. Sair agora?`)) return;
    void auth.logout();
  }

  return (
    <div className="flex-shrink-0 border-t border-sidebar-border p-2">
      {auth.isAuthenticated ? (
        <>
          <div className={cn('px-3 py-1.5', texto)}>
            <p className="truncate text-sm font-medium text-foreground" title={auth.currentUser?.email}>{auth.currentUser?.email}</p>
            <p className="text-xs text-muted-foreground">{auth.currentUser ? PERFIS[auth.currentUser.perfil] ?? auth.currentUser.perfil : ''}</p>
          </div>
          <button type="button" onClick={() => void sair()} title="Sair da sessão" className={botao}>
            <LogOut aria-hidden="true" className="h-[18px] w-[18px] flex-shrink-0 text-muted-foreground" />
            <span className={cn(trilho && 'sr-only lg:not-sr-only')}>Sair da sessão</span>
          </button>
        </>
      ) : (
        <>
          <Link href="/login" title="Entrar" className={botao}>
            <LogIn aria-hidden="true" className="h-[18px] w-[18px] flex-shrink-0 text-brand" />
            <span className={cn('font-medium text-brand', trilho && 'sr-only lg:not-sr-only')}>Entrar</span>
          </Link>
          {!auth.backendMode && !auth.demoMode && (
            <p className={cn('px-3 pb-1 text-xs leading-snug text-muted-foreground', texto)}>
              Servidor não configurado: nada será salvo fora deste navegador.
            </p>
          )}
        </>
      )}
    </div>
  );
}
