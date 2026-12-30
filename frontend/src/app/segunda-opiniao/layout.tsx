import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Alternativas de conduta' };

export default function SegundaOpiniaoLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
