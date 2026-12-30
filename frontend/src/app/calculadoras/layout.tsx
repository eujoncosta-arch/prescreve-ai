import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Calculadoras' };

export default function CalculadorasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
