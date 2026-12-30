import { cn } from '@/lib/utils';

/** Cabeçalho padrão de tela: um título, uma frase e as ações. */
export function PageHeader({ titulo, descricao, acoes, className }: {
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  acoes?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-2xl font-semibold text-foreground">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}
