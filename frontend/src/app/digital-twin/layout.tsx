import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function DigitalTwinLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Não há acompanhamento contínuo de sinais e exames por paciente. A tela usava dados fictícios."
      alternativa={{ href: '/historico', label: 'Ver histórico' }}
    >
      {children}
    </SomenteDemo>
  );
}
