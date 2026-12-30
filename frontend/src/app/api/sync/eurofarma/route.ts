// ============================================================
// PRESCREVE-AI — API Route: Sync Eurofarma
// Informa a versão do catálogo; não há sincronização automática.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { SYNC_STATUS, EUROFARMA_CATALOG } from '@/lib/eurofarma-sync';

export const dynamic = 'force-static';

// RM-56-02: a checagem anterior só verificava se o header `Authorization`
// existia (qualquer valor não-vazio passava) e só em produção — fora de
// produção o endpoint ficava totalmente aberto. Comparação real, em
// tempo constante, contra um segredo dedicado (`EUROFARMA_SYNC_TOKEN`,
// nunca prefixado com `NEXT_PUBLIC_`, portanto nunca embutido no bundle
// do cliente). Mesmo padrão fail-safe do resto do app: sem segredo
// configurado, o gatilho fica BLOQUEADO em produção (nunca "aberto por
// omissão"); fora de produção, sem segredo configurado, permanece aberto
// para permitir uso local sem configuração adicional.
function autorizado(request: NextRequest): boolean {
  const token = process.env.EUROFARMA_SYNC_TOKEN;
  if (!token) return process.env.NODE_ENV !== 'production';

  const authHeader = request.headers.get('authorization') ?? '';
  const fornecido = Buffer.from(authHeader.replace(/^Bearer\s+/i, ''), 'utf8');
  const esperado = Buffer.from(token, 'utf8');
  if (fornecido.length !== esperado.length) return false;
  return crypto.timingSafeEqual(fornecido, esperado);
}

// GET /api/sync/eurofarma — versão e tamanho do catálogo embarcado
export async function GET() {
  return NextResponse.json({
    sincronizacao_automatica: false,
    versao_catalogo: SYNC_STATUS.versao_catalogo,
    total_produtos: EUROFARMA_CATALOG.length,
  });
}

// POST /api/sync/eurofarma — reservado; responde 501
export async function POST(request: NextRequest) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // RM-108 (G9-49): antes devolvia "sync_concluido" sem consultar nada. Não
  // existe sincronização implementada — a base muda só por versão publicada.
  return NextResponse.json(
    { error: 'Sincronização automática não implementada. O catálogo é atualizado apenas em novas versões do sistema.' },
    { status: 501 },
  );
}
