import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function RegulatorioLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="O PRESCREVE-AI não tem hoje certificação nem registro regulatório a apresentar. Esta tela exibia um acompanhamento interno com registros de exemplo."
      alternativa={{ href: '/apresentacao', label: 'O que o produto faz hoje' }}
    >
      {children}
    </SomenteDemo>
  );
}
