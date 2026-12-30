import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Racional por condição' };

export default function ExplicarLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
