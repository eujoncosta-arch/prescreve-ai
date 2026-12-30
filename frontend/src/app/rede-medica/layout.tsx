import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function RedeMedicaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não existe rede de médicos compartilhando condutas. Os números exibidos eram simulados."
    >
      {children}
    </SomenteDemo>
  );
}
