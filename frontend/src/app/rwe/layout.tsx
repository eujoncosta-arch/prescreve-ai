import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function RweLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não há coleta de dados de mundo real. Os números exibidos eram simulados."
      alternativa={{ href: '/evidence', label: 'Ver evidências' }}
    >
      {children}
    </SomenteDemo>
  );
}
