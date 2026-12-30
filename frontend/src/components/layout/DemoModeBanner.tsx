'use client';

import { useApp } from '@/lib/store';

/**
 * Faixa visível em TODA a aplicação quando o modo demo está ativo — nunca
 * deve ser possível confundir uma sessão de demonstração com um ambiente
 * clínico real. Renderiza `null` em qualquer outro modo, inclusive quando o
 * backend não está configurado (esse caso tem aviso próprio no menu e no
 * login).
 */
export function DemoModeBanner() {
  const { auth } = useApp();
  if (!auth.demoMode) return null;

  return (
    <p role="status" className="border-b border-warning-border bg-warning-subtle px-4 py-1.5 text-center text-xs text-warning print:hidden">
      <strong className="font-semibold">Modo demonstração.</strong> Pacientes e resultados são fictícios e nada é enviado a um servidor. Não use para atender.
    </p>
  );
}
