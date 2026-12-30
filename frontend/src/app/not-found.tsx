import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Marca } from '@/components/layout/Marca';

export const metadata: Metadata = { title: 'Página não encontrada' };

export default function NaoEncontrada() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center">
      <Marca />
      <h1 className="mt-8 text-2xl font-semibold text-foreground">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">O endereço pode ter mudado. Seus registros não foram afetados.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button size="lg" className="h-11 px-5" nativeButton={false} render={<Link href="/" />}>Ir para o início</Button>
        <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} render={<Link href="/historico" />}>Pacientes e histórico</Button>
      </div>
    </div>
  );
}
