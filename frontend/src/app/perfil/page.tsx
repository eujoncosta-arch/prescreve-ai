import { redirect } from 'next/navigation';

// RM-108: tela duplicada, unificada em /configuracoes (ver ROTAS_REDIRECIONADAS em
// lib/clinical-nav-registry.ts). A rota continua respondendo para não
// quebrar links e favoritos.
export default function Page(): never {
  redirect('/configuracoes');
}
