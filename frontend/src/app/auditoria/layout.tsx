import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function AuditoriaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="Os acessos e as emissões são registrados no servidor, e a consulta a essa trilha é restrita a administradores e auditores. Ainda não há uma tela para ela. Suas emissões estão em Prescrições."
      alternativa={{ href: '/prescricoes', label: 'Ver prescrições' }}
    >
      {children}
    </SomenteDemo>
  );
}
