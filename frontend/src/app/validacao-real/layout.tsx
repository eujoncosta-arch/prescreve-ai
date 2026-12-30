import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function ValidacaoRealLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não houve validação clínica multicêntrica. Os resultados exibidos eram simulados."
      alternativa={{ href: '/apresentacao', label: 'O que o produto faz hoje' }}
    >
      {children}
    </SomenteDemo>
  );
}
