import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = { title: 'Linha do tempo de estudos' };

export default function EvidenceTimelineLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
