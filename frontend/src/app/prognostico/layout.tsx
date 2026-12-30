import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function PrognosticoLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="As estimativas partiam de um perfil fictício. Para escores com fórmula publicada, use as calculadoras."
      alternativa={{ href: '/calculadoras', label: 'Abrir calculadoras' }}
    >
      {children}
    </SomenteDemo>
  );
}
