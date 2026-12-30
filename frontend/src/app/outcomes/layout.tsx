import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function OutcomesLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Parte destas curvas e custos era estimada pelo sistema, sem estudo de origem. Os resultados dos ensaios estão em Evidências."
      alternativa={{ href: '/evidence', label: 'Ver evidências' }}
    >
      {children}
    </SomenteDemo>
  );
}
