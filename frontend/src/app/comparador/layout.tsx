import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Comparar medicamentos' };

export default function ComparadorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
