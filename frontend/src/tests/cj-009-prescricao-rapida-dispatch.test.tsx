// ============================================================
// CJ-009 — Prescrição Rápida nunca chama `dispatch` do store real
//
// Achado original: RM-64 (docs/RM-64-CLINICAL-JOURNEY-ACCEPTANCE.md, seção 5
// e 6) — confirmado por investigação de CÓDIGO (não por teste de componente)
// que `prescricao-rapida/page.tsx` opera inteiramente fora de
// `Consultation`/`Anamnesis`/`dispatch`: é intencional (uso rápido sem
// anamnese completa é o próprio requisito do cenário), mas significa que
// nenhuma prescrição emitida por esse caminho é persistida via o reducer
// real do app. A RM-64 declarou isso como "limitação de cobertura" — sem
// @testing-library/react no projeto, não dava para provar isso montando o
// componente de fato.
//
// Esta RM adiciona @testing-library/react (nova dependência de teste, sem
// impacto em runtime/produção) e monta `PrescricaoRapida` dentro do
// `AppProvider` real (mesmo reducer, mesmo Context — nada mockado da lógica
// de store), percorrendo o fluxo real de uso (buscar → selecionar
// medicamento → preencher dados do paciente incl. gestante/lactante →
// adicionar à prescrição → remover item → salvar favorito → gerar receita)
// e provando por instrumentação real (não por leitura de código) que o
// `dispatch` do `AppProvider` nunca é invocado em nenhum desses passos.
//
// Técnica de instrumentação: `vi.mock('react', ...)` envolve `useReducer`
// para interceptar SOMENTE a chamada cujo reducer é o `reducer` real
// exportado por `@/lib/store` (comparação por referência de função,
// importada do mesmo módulo usado pelo `AppProvider`) — nunca outras
// chamadas de `useReducer` que possam existir em bibliotecas de terceiros
// (Radix UI etc.), evitando falsos positivos.
// ============================================================

import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import * as React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { reducer as appReducer } from '@/lib/store';

const dispatchSpy = vi.fn();

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useReducer: (...args: unknown[]) => {
      const [state, dispatch] = (actual.useReducer as (...a: unknown[]) => [unknown, (a: unknown) => void])(...args);
      if (args[0] !== appReducer) return [state, dispatch];
      // RM-108: carregar as configurações da conta (UPDATE_SETTINGS) não é ação clínica. RM-109: guardar o rascunho em memória ao sair da tela (SAVE_QUICK_DRAFT) também não.
      const wrapped = (action: unknown) => { if (!['UPDATE_SETTINGS', 'SAVE_QUICK_DRAFT'].includes((action as { type: string }).type)) dispatchSpy(action); return dispatch(action); };
      return [state, wrapped];
    },
  };
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/prescricao-rapida',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  Toaster: () => null,
}));

// Importados DEPOIS dos mocks acima (hoisted pelo Vitest de qualquer forma,
// mas mantido nesta ordem por legibilidade do fluxo de dependências).
import { AppProvider } from '@/lib/store';
import { CONFIG_PADRAO, salvarConfig } from '@/lib/receita-config';
import PrescricaoRapida from '@/app/prescricao-rapida/page';

function renderPrescricaoRapida() {
  return render(
    React.createElement(AppProvider, null, React.createElement(PrescricaoRapida)),
  );
}

// RM-108 (G9-13): a receita emitida passou a ser registrada (NEW_CONSULTATION). Montar, editar e salvar protocolo continuam sem despachar.
describe('CJ-009 — prescrição rápida só despacha ao emitir', () => {
  beforeEach(() => {
    dispatchSpy.mockClear();
    vi.spyOn(window, 'prompt').mockReturnValue('Protocolo de teste');
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('monta o painel sem disparar nenhuma ação no reducer real', async () => {
    renderPrescricaoRapida();
    expect(screen.getByRole('heading', { name: 'Prescrição Rápida' })).toBeInTheDocument();
    // Aguarda os efeitos de montagem (favoritos do localStorage, busca vazia)
    // resolverem antes do teardown, evitando setState fora de act() no final.
    await Promise.resolve();
    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  // Timeout maior (padrão é 5s) nos 3 testes abaixo: interação real via
  // user-event (digitação char-a-char, múltiplos cliques) sob a suíte
  // completa rodando em paralelo (contenção de CPU) pode facilmente
  // ultrapassar 5s sem indicar problema real no teste — mesma folga já
  // usada nesta suíte para outros testes sensíveis a contenção (ex.:
  // text-integrity-rm49.test.ts).

  it('buscar → selecionar medicamento → adicionar à prescrição → remover item — nenhum dispatch', async () => {
    const user = userEvent.setup();
    renderPrescricaoRapida();

    const busca = screen.getByPlaceholderText(/Buscar molécula, marca, classe/i);
    await user.type(busca, 'Losartana');

    const resultado = await screen.findByText('Losartana');
    await user.click(resultado);

    await user.type(await screen.findByPlaceholderText(/dose e unidade/i), '50 mg');
    const addBtn = await screen.findByRole('button', { name: /adicionar à prescrição/i });
    await user.click(addBtn);

    // Item adicionado com sucesso (prova de que o fluxo real avançou, não
    // que travou antes de qualquer chance de disparar dispatch).
    expect(await screen.findByText('Losartana', { selector: 'p' })).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button').filter(b => b.querySelector('svg.lucide-trash2'));
    expect(removeButtons.length).toBeGreaterThan(0);
    await user.click(removeButtons[removeButtons.length - 1]);

    expect(dispatchSpy).not.toHaveBeenCalled();
  }, 60000);

  it('preencher dados do paciente (incl. gestante/lactante) — nenhum dispatch', async () => {
    const user = userEvent.setup();
    renderPrescricaoRapida();

    await user.type(screen.getByPlaceholderText('Nome completo'), 'Paciente Teste CJ-009');
    await user.type(screen.getByTestId('idade-valor'), '68');
    await user.type(screen.getByPlaceholderText('kg'), '70');
    await user.type(screen.getByPlaceholderText('ex.: 1,0'), '1.4');

    // RM-105.2: gestante/lactante são tri-state (Não informado / Não / Sim) — não mais switches booleanos.
    for (const id of ['gestante-select', 'lactante-select']) {
      await user.click(screen.getByTestId(id));
      await user.click(await screen.findByRole('option', { name: 'Sim' }));
    }

    expect(dispatchSpy).not.toHaveBeenCalled();
  }, 60000);

  it('salvar favorito não despacha; receita só com dados completos; imprimir registra a consulta uma vez', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    localStorage.clear();
    const user = userEvent.setup();
    renderPrescricaoRapida();

    const busca = screen.getByPlaceholderText(/Buscar molécula, marca, classe/i);
    await user.type(busca, 'Losartana');
    const resultado = await screen.findByText('Losartana');
    await user.click(resultado);
    await user.type(await screen.findByPlaceholderText(/dose e unidade/i), '50 mg');
    const addBtn = await screen.findByRole('button', { name: /adicionar à prescrição/i });
    await user.click(addBtn);

    const salvarBtn = await screen.findByRole('button', { name: /salvar protocolo/i });
    await user.click(salvarBtn);

    const gerarBtns = screen.getAllByRole('button', { name: /gerar receita/i });
    await user.click(gerarBtns[0]);
    // Sem médico configurado não há receita: a tela lista o que falta e leva a Configurações.
    expect(screen.queryByText('Pré-visualização da Receita')).toBeNull();
    const falta = await screen.findByTestId('pendencias-rapida');
    expect(within(falta).getByRole('link').getAttribute('href')).toBe('/configuracoes');
    expect(dispatchSpy).not.toHaveBeenCalled();
    cleanup();

    // Médico configurado e receita completa.
    salvarConfig('sem-login', { ...CONFIG_PADRAO, medico: { nome: 'Dra. Teste', crm: '12345', uf: 'SP', especialidade: '' } });
    renderPrescricaoRapida();
    await user.type(screen.getByPlaceholderText('Nome completo'), 'Paciente Teste');
    await user.type(screen.getByPlaceholderText(/Buscar molécula, marca, classe/i), 'Losartana');
    await user.click(await screen.findByText('Losartana'));
    await user.type(await screen.findByPlaceholderText(/dose e unidade/i), '50 mg');
    await user.click(await screen.findByRole('button', { name: /adicionar à prescrição/i }));
    for (const [rotulo, texto] of [['Concentração', '50 mg'], ['Forma farmacêutica', 'Comprimido'], ['Quantidade', '30 comprimidos']]) {
      const campo = screen.getByLabelText(rotulo); await user.clear(campo); await user.type(campo, texto);
    }
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getAllByRole('button', { name: /gerar receita/i })[0]);
    expect(dispatchSpy).not.toHaveBeenCalled();   // abrir a pré-visualização não emite
    await user.click(await screen.findByTestId('print-receita'));
    await user.click(screen.getByTestId('print-receita'));
    expect(print).toHaveBeenCalledTimes(2);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0][0]).toMatchObject({ type: 'NEW_CONSULTATION', payload: { status: 'concluida', paciente_nome: 'Paciente Teste', prescricao: { emitida: true, itens: [{ medicamento: 'Losartana', quantidade: '30 comprimidos', dose_estruturada: { valor: 50, unidade: 'mg' } }] } } });
  }, 60000);
});
