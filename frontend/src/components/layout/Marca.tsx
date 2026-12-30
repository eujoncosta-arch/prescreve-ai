import { cn } from '@/lib/utils';

/** Símbolo do produto: a barra do "Rx" sobre a folha de receita. */
export function Simbolo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('h-8 w-8 flex-shrink-0', className)}>
      <rect width="32" height="32" rx="7" className="fill-[#115f6b]" />
      <path
        d="M10 23V9h5.6a4.2 4.2 0 0 1 0 8.4H10m5.2 0L23 25m0-7.6L15.8 25"
        fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

export function Marca({ className, compacta = false }: { className?: string; compacta?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Simbolo />
      {!compacta && (
        <span className="text-[15px] font-semibold tracking-tight text-foreground">PRESCREVE-AI</span>
      )}
    </span>
  );
}
