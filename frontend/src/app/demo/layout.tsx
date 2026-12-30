import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      motivo="Os casos de exemplo usam pacientes fictícios e só abrem no modo demonstração, para nunca se misturarem com atendimentos reais."
      alternativa={{ href: '/consulta/nova', label: 'Nova consulta' }}
    >
      {children}
    </SomenteDemo>
  );
}
