import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Nova consulta' };

export default function ConsultaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
