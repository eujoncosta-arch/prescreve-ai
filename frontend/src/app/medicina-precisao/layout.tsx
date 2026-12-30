import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Farmacogenética' };

export default function MedicinaPrecisaoLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
