import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function ValidacaoClinicaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Era um painel interno de testes automáticos do software, sem valor para o atendimento."
    >
      {children}
    </SomenteDemo>
  );
}
