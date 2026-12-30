import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function QualidadeHospitalLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não há dados de hospitais. Os indicadores exibidos eram simulados."
    >
      {children}
    </SomenteDemo>
  );
}
