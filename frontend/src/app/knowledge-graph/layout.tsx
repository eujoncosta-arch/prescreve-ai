import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Mapa de relações' };

export default function KnowledgeGraphLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
