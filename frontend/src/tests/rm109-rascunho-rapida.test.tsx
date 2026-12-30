import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppProvider } from '@/lib/store';
import PrescricaoRapida from '@/app/prescricao-rapida/page';

vi.mock('next/navigation', () => ({
  usePathname: () => '/prescricao-rapida',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function Telas() {
  const [fora, setFora] = React.useState(false);
  return <><button onClick={() => setFora(f => !f)}>trocar de tela</button>{fora ? <p>Configurações</p> : <PrescricaoRapida />}</>;
}

describe('RM-109: sair da Prescrição rápida e voltar', () => {
  it('o que foi digitado continua na tela, e "Novo paciente" limpa', async () => {
    render(<AppProvider><Telas /></AppProvider>);
    fireEvent.change(screen.getByPlaceholderText('Nome completo'), { target: { value: 'Paciente Um' } });
    fireEvent.change(screen.getByPlaceholderText('kg'), { target: { value: '70' } });
    fireEvent.click(screen.getByText('trocar de tela'));
    expect(screen.getByText('Configurações', { selector: 'p' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('trocar de tela'));
    expect(screen.getByPlaceholderText('Nome completo')).toHaveValue('Paciente Um');
    expect(screen.getByPlaceholderText('kg')).toHaveValue(70);
    // nada disso vai para o armazenamento do aparelho
    expect(JSON.stringify({ ...localStorage })).not.toContain('Paciente Um');
    fireEvent.click(screen.getByRole('button', { name: /novo paciente/i }));
    expect(screen.getByPlaceholderText('Nome completo')).toHaveValue('');
  });
});
