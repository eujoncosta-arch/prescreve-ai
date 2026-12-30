import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pacientes e histórico' };

export default function HistoricoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
