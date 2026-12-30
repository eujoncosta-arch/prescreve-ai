import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function InsightsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Esta análise dependia de prescrições de exemplo. Ela voltará quando puder ser calculada com os seus próprios registros."
      alternativa={{ href: '/historico', label: 'Ver histórico' }}
    >
      {children}
    </SomenteDemo>
  );
}
