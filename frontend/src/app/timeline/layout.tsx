import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Anotações de evolução' };

export default function TimelineLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
