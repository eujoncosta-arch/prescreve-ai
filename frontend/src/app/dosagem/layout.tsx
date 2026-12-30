import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Cálculo de doses' };

export default function DosagemLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
