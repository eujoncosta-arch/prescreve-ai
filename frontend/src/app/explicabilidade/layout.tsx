import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Por que esta conduta' };

export default function ExplicabilidadeLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
