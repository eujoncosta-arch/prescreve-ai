import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      motivo="A vitrine de laboratórios era institucional e ilustrativa. As bulas e apresentações estão em Medicamentos."
      alternativa={{ href: '/biblioteca', label: 'Ver medicamentos' }}
    >
      {children}
    </SomenteDemo>
  );
}
