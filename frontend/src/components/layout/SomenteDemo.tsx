import Link from 'next/link';
import { EyeOff } from 'lucide-react';
import { IS_DEMO_MODE } from '@/lib/app-mode';
import { Button } from '@/components/ui/button';
import { AppShell } from './AppShell';

/**
 * Usado no `layout.tsx` das rotas que só têm dados fabricados
 * (ROTAS_SIMULADAS). No modo demonstração mostra a tela; em qualquer outro
 * modo explica a indisponibilidade — nunca números inventados.
 *
 * `comShell`: a página original não traz o menu e precisa recebê-lo aqui.
 */
export function SomenteDemo({ motivo, alternativa, comShell = false, children }: {
  /** O que falta para a tela existir de verdade, em uma frase. */
  motivo: string;
  alternativa?: { href: string; label: string };
  comShell?: boolean;
  children: React.ReactNode;
}) {
  if (IS_DEMO_MODE) return comShell ? <AppShell>{children}</AppShell> : <>{children}</>;
  return (
    <AppShell>
      <div className="mx-auto max-w-lg py-16 text-center">
        <EyeOff aria-hidden="true" className="mx-auto h-8 w-8 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold text-foreground">Esta tela ainda não está disponível</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{motivo}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {alternativa && <Button size="lg" nativeButton={false} render={<Link href={alternativa.href} />}>{alternativa.label}</Button>}
          <Button size="lg" variant={alternativa ? 'outline' : 'default'} nativeButton={false} render={<Link href="/" />}>Voltar ao início</Button>
        </div>
      </div>
    </AppShell>
  );
}
