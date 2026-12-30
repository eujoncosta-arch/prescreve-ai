// ============================================================
// RM-107.1.1-A caracterizou dois comportamentos inseguros (P-04 e P-06). RM-108 os CORRIGIU em falha fechada; estes testes agora provam a correção:
//   P-04: confirmar a frequência liberava a dose de ADULTO para criança sem regra pediátrica.
//   P-06: o campo de dose vinha preenchido com dose de adulto sem idade, ou com dose por kg só pelo peso.
// ============================================================

import { describe, it, expect, vi } from 'vitest';
import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getAllDrugs, type QuickDrug } from '@/lib/pharma-database';
import { calcFullDose, type FullDoseInput, type FullDoseResult } from '@/lib/dose-calculator';
import { DoseCalcCard } from '@/components/modules/DoseCalcCard';

vi.mock('next/navigation', () => ({
  usePathname: () => '/prescricao-rapida',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => React.createElement('a', { href, ...rest }, children) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }, Toaster: () => null }));

import { AppProvider } from '@/lib/store';
import PrescricaoRapida from '@/app/prescricao-rapida/page';

const entrada = (d: QuickDrug): FullDoseInput => ({ molecula: d.molecula, dose_adulto: d.dose_adulto, dose_pediatrica: d.dose_pediatrica, ajuste_renal: d.ajuste_renal, ajuste_hepatico: d.ajuste_hepatico, alertas_especiais: d.alertas_especiais, uso_gestante: d.uso_gestante, uso_lactante: d.uso_lactante });
const temCritico = (r: FullDoseResult) => r.alertas.some(a => a.startsWith('🚨'));

// RM-108: criança sem regra pediátrica própria, frequência em faixa e habitual numérico — a situação exata do P-04.
const semRegra = { ...entrada(getAllDrugs().find(d => d.id === 'paracetamol')!), dose_pediatrica: undefined, dose_adulto: { habitual: '500', max: '4000 mg/dia', unidade: 'mg', via: 'VO', frequencias: ['3–4x/dia'] } } as FullDoseInput;

describe('P-04 (corrigido na RM-108) — criança SEM regra pediátrica nunca recebe a dose de adulto', () => {
  it('motor: bloqueado antes e DEPOIS de confirmar a frequência, em todo o catálogo', () => {
    for (const d of [semRegra, ...getAllDrugs().filter(x => !x.dose_pediatrica).map(entrada)]) for (const n of [undefined, 1, 2, 3, 4]) {
      const r = calcFullDose(d, 4, 15, '500 mg', undefined, '', false, false, 1.0, n);
      expect(temCritico(r), d.molecula).toBe(true); expect(r.dose_por_tomada, d.molecula).toBe(0); expect(r.dose_total_dia, d.molecula).toBe(0);
    }
  });
  it('controle: no adulto, a mesma regra calcula depois da confirmação', () => {
    const r = calcFullDose(semRegra, 40, 70, '500 mg', undefined, '', false, false, 1.7, 4);
    expect(temCritico(r)).toBe(false); expect(r.dose_por_tomada).toBe(500); expect(r.dose_total_dia).toBe(2000);
  });
  it('interface: o botão de aplicar continua desabilitado para a criança', () => {
    const onApply = vi.fn();
    render(React.createElement(DoseCalcCard, { drug: semRegra, concentracaoSelecionada: '500 mg', idadeAnos: 4, pesoKg: 15, alturaM: 1.0, onApply }));
    expect(screen.getByRole('button', { name: /Bloqueado/ })).toBeDisabled(); expect(onApply).not.toHaveBeenCalled();
  });
});

describe('P-06 (corrigido na RM-108) — sem idade válida, nenhuma dose é preenchida', () => {
  async function selecionarParacetamolComPeso(peso: string | null, idade: string | null, unidade?: string) {
    const user = userEvent.setup();
    render(React.createElement(AppProvider, null, React.createElement(PrescricaoRapida)));
    if (peso !== null) await user.type(screen.getByPlaceholderText('kg'), peso);
    if (idade !== null) {
      await user.type(screen.getByTestId('idade-valor'), idade);
      if (unidade) { await user.click(screen.getByTestId('idade-unidade')); await user.click(await screen.findByRole('option', { name: unidade })); }
    }
    await user.type(screen.getByPlaceholderText(/Buscar molécula, marca, classe/i), 'Paracetamol');
    await user.click(await screen.findByText('Paracetamol', { selector: 'p' }));
    return user;
  }

  it.each<[string, string | null, string | null]>([['sem peso e sem idade', null, null], ['só o peso', '15', null], ['peso e idade sem unidade', '15', '4']])('%s: o campo de dose fica VAZIO e não há cálculo', async (_n, peso, idade) => {
    await selecionarParacetamolComPeso(peso, idade);
    expect(((await screen.findByPlaceholderText(/^dose e unidade \(ex\.: 500/)) as HTMLInputElement).value).toBe('');
    expect(screen.queryByText(/^Posologia calculada/)).not.toBeInTheDocument();
  }, 30000);

  it('peso + idade adulta com unidade: o card de cálculo é exibido', async () => {
    await selecionarParacetamolComPeso('70', '40', 'Anos');
    expect(await screen.findByText(/^(Posologia calculada|Dose não calculada)/)).toBeInTheDocument();
  }, 30000);
});
