'use client';

import { useSyncExternalStore } from 'react';
import { useApp } from '@/lib/store';
import { getCurrentUser } from '@/lib/api-client';
import { AppShell } from '@/components/layout/AppShell';
import { Apresentacao } from '@/components/layout/Apresentacao';
import { InicioDoMedico } from '@/components/layout/InicioDoMedico';

const semInscricao = () => () => {};

/**
 * "/" mostra o início de trabalho para quem tem sessão (ou no modo
 * demonstração) e a apresentação do produto para visitante. Até o cliente
 * saber se há sessão (`null`), não mostra nenhuma das duas — evita piscar a
 * apresentação para quem já está logado.
 */
export default function Home() {
  const { auth } = useApp();
  const sessaoGuardada = useSyncExternalStore<boolean | null>(semInscricao, () => getCurrentUser() !== null, () => null);

  if (auth.demoMode || auth.isAuthenticated) return <AppShell><InicioDoMedico /></AppShell>;
  if (sessaoGuardada !== false) return <div className="min-h-dvh bg-background" aria-busy="true" />;
  return <Apresentacao />;
}
