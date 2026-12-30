/** RM-108: acrescenta a um PrismaService mockado o que a auditoria encadeada, o limite por conta e o cadastro usam. Não substitui o que já existe. */
export function completarPrismaMock<T extends object>(mock: T): T {
  const m = mock as Record<string, Record<string, unknown>> & {
    $transaction?: unknown;
  };
  const completar = (modelo: string, padrao: Record<string, unknown>) => {
    m[modelo] = Object.assign(m[modelo] ?? {}, { ...padrao, ...m[modelo] });
  };
  completar('auditoria', {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
  });
  completar('tentativaLogin', {
    findUnique: jest.fn().mockResolvedValue(null),
    deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    upsert: jest.fn().mockResolvedValue({ falhas: 1 }),
    update: jest.fn().mockResolvedValue({}),
  });
  completar('medico', { findFirst: jest.fn().mockResolvedValue(null) });
  completar('refreshToken', {
    create: jest.fn().mockResolvedValue({}),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  });
  completar('usuario', {
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  });
  Object.assign(m, {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((op: unknown) =>
      typeof op === 'function'
        ? (op as (tx: unknown) => unknown)(m)
        : Promise.all(op as unknown[]),
    ),
  });
  return mock;
}
