import { SomenteDemo } from '@/components/layout/SomenteDemo';

export default function InteroperabilidadeLayout({ children }: { children: React.ReactNode }) {
  return (
    <SomenteDemo
      comShell
      motivo="A troca de dados com outros sistemas (FHIR, HL7) ainda não está integrada. A tela exportava um paciente fictício."
    >
      {children}
    </SomenteDemo>
  );
}
