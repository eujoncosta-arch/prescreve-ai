import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function GovernancaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="A revisão por especialistas mostrada aqui era ilustrativa. As fontes de cada recomendação estão em Evidências."
      alternativa={{ href: '/evidence', label: 'Ver evidências' }}
    >
      {children}
    </SomenteDemo>
  );
}
