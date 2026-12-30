import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function FarmaAnalyticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não há dados de prescrição agregados. Os números exibidos eram simulados."
    >
      {children}
    </SomenteDemo>
  );
}
