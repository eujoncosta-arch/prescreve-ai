// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const dispatch = vi.fn();
const cancelarPrescricao = vi.fn();
vi.mock('@/lib/store', () => ({ useApp: () => ({ dispatch }) }));
vi.mock('@/lib/api-client', () => ({ consultaApi: { cancelarPrescricao: (...a: unknown[]) => cancelarPrescricao(...a) } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { CancelarReceita } from '@/components/modules/CancelarReceita';
import type { Consultation } from '@/lib/types';

const consulta = { id: 'l1', sync: { consulta: { status: 'synced', attempts: 0, backend_id: 'c1' } }, prescricoesRecuperadas: [{ id: 'p1', status: 'finalizada', medicamentos: [], validade_dias: 30, criado_em: '' }] } as unknown as Consultation;
const abrir = () => { render(<CancelarReceita consulta={consulta} prescricaoId="p1" />); fireEvent.click(screen.getByText('Cancelar receita')); };

describe('RM-108 — cancelar receita emitida', () => {
  beforeEach(() => { dispatch.mockClear(); cancelarPrescricao.mockReset(); });
  afterEach(cleanup);
  it('exige motivo e só então envia; a tela passa a mostrar cancelada', async () => {
    cancelarPrescricao.mockResolvedValue({ id: 'p1', status: 'cancelada' });
    abrir();
    const ok = screen.getByText('Confirmar cancelamento') as HTMLButtonElement;
    expect(ok.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), { target: { value: 'Dose trocada' } });
    fireEvent.click(ok);
    await waitFor(() => expect(dispatch).toHaveBeenCalled());
    expect(cancelarPrescricao).toHaveBeenCalledWith('p1', 'Dose trocada');
    expect(dispatch.mock.calls[0][0].payload.prescricoesRecuperadas[0].status).toBe('cancelada');
  });
  it('falha no servidor: nada muda na tela', async () => {
    cancelarPrescricao.mockRejectedValue(new Error('x'));
    abrir();
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), { target: { value: 'Dose trocada' } });
    fireEvent.click(screen.getByText('Confirmar cancelamento'));
    await waitFor(() => expect((screen.getByText('Confirmar cancelamento') as HTMLButtonElement).disabled).toBe(false));
    expect(dispatch).not.toHaveBeenCalled();
  });
});
