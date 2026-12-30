import { Input } from '@/components/ui/input';

export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];

interface CampoProps extends Omit<React.ComponentProps<'input'>, 'onChange' | 'value' | 'id'> {
  id: string;
  rotulo: string;
  value: string;
  onChange: (valor: string) => void;
  ajuda?: string;
}

/** Rótulo + campo. O `id` também é o `data-testid`. */
export function Campo({ id, rotulo, onChange, ajuda, ...props }: CampoProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">{rotulo}</label>
      <Input id={id} data-testid={id} className="mt-1 h-10" aria-describedby={ajuda ? `${id}-ajuda` : undefined} onChange={(e) => onChange(e.target.value)} {...props} />
      {ajuda && <p id={`${id}-ajuda`} className="mt-1 text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}

export function Erro({ id, children }: { id: string; children: string | null }) {
  return children ? <p role="alert" data-testid={id} className="text-sm text-destructive">{children}</p> : null;
}

export const mensagemDeErro = (e: unknown): string =>
  e instanceof TypeError ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
    : e instanceof Error ? e.message : 'Não foi possível concluir a operação.';
