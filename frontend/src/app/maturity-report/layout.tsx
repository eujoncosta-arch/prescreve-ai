import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function MaturityReportLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Era um relatório interno com resultados simulados de validação."
      alternativa={{ href: '/apresentacao', label: 'O que o produto faz hoje' }}
    >
      {children}
    </SomenteDemo>
  );
}
