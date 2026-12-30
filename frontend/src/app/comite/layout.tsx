import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function ComiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      motivo="Não há comitê científico constituído. A tela mostrava especialistas fictícios."
      alternativa={{ href: '/evidence', label: 'Ver evidências' }}
    >
      {children}
    </SomenteDemo>
  );
}
