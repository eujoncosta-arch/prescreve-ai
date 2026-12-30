'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

// Production readiness: até esta RM, um erro de render não tratado em
// qualquer rota do App Router não tinha NENHUM fallback — a página ficava
// em branco (Next.js só usa este arquivo se ele existir). `error.tsx` cobre
// erros dentro do layout raiz; `global-error.tsx` cobre erros no próprio
// layout raiz (caso mais raro, exige seu próprio <html>/<body>).
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Log mínimo no console do navegador — nunca envia dado clínico/paciente
    // (este boundary não tem acesso a nenhum dado de anamnese/consulta).
    console.error('[error-boundary]', error);
    // Reporta ao Sentry se NEXT_PUBLIC_SENTRY_DSN estiver configurado — se
    // não estiver, Sentry.init nunca rodou (instrumentation-client.ts) e
    // esta chamada é um no-op seguro.
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-4">
        <AlertTriangle aria-hidden="true" className="mx-auto h-8 w-8 text-warning" />
        <div>
          <h1 className="text-xl font-semibold text-foreground">Esta página não abriu como deveria</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tente novamente. Se você estava preenchendo algo, confira se o registro aparece em Prescrições antes de refazer.
          </p>
          {error.digest && (
            <p className="text-xs text-muted-foreground mt-2 font-mono">Ref: {error.digest}</p>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button onClick={reset} className="gap-1.5">
            <RotateCcw className="w-4 h-4" />
            Tentar novamente
          </Button>
          <Button variant="outline" className="gap-1.5" nativeButton={false} render={<Link href="/" />}>
            <Home className="w-4 h-4" />
            Ir para o início
          </Button>
        </div>
      </div>
    </div>
  );
}
