import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Mudanças em diretrizes' };

export default function AtualizacoesLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
