import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function CopilotLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="O rascunho assistido ainda trabalha apenas com um caso fictício fixo. Ele voltará quando puder partir da consulta em atendimento."
      alternativa={{ href: '/consulta/nova', label: 'Nova consulta' }}
    >
      {children}
    </SomenteDemo>
  );
}
