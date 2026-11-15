// ============================================================
// RM-107.1.1-E2.8 — Integração com o AppProvider REAL (api-client mockado): restauração/persistência só para o proprietário com sessão
// VERIFICADA PELO SERVIDOR; isolamento entre usuários; logout sem apagar pendências; recusa de envio de consulta alheia; UI de quarentena/descarte.
// Prova isolamento PELA APLICAÇÃO (não há criptografia; o localStorage continua legível por quem tem acesso ao navegador).
// ============================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { render, screen, waitFor, act, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string; perfil: string },
  verificar: vi.fn(),
  criar: vi.fn(),
  criarRx: vi.fn(),
  buscar: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  useRealBackend: true,
  getCurrentUser: () => h.user,
  authApi: {
    isAuthenticated: () => !!h.user, login: vi.fn(), register: vi.fn(), logout: vi.fn().mockResolvedValue(undefined),
    verificarSessao: (...a: unknown[]) => h.verificar(...a), definirIdentidadeEsperada: vi.fn(), currentUser: () => h.user, getToken: () => 'tok',
  },
  consultaApi: {
    listar: vi.fn().mockResolvedValue({ total: 0, consultas: [], pagina: 1, limite: 20 }),
    criar: (...a: unknown[]) => h.criar(...a), criarDiagnostico: vi.fn(), salvarRisco: vi.fn(), criarPrescricao: (...a: unknown[]) => h.criarRx(...a),
    buscar: (...a: unknown[]) => h.buscar(...a), buscarDetalhe: vi.fn(),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { toast } from 'sonner';
import { AppProvider, useApp } from '@/lib/store';
import { PrescricoesLocaisPendentes } from '@/components/modules/PrescricoesLocaisPendentes';
import { KEY_PENDENTES_LEGADO, salvarPendenciasAtomico, carregarPendencias, contarPendenciasDoProprietario, contarRegistrosLegadosSemProprietario } from '@/lib/pendencias-locais';
import { executarTransacao } from '@/lib/pendencias-idb';
import type { Consultation, PrescriptionItem } from '@/lib/types';

const A = { id: 'usuario-A', email: 'a@x.com', perfil: 'MEDICO' };
const B = { id: 'usuario-B', email: 'b@x.com', perfil: 'MEDICO' };
const ITEM: PrescriptionItem = { id: 'i1', medicamento: 'Amoxicilina', concentracao: '500 mg', forma_farmaceutica: 'Comprimido', quantidade: '21', posologia: 'Amoxicilina 500 mg 8/8h', via: 'VO', duracao: '7 dias', uso_continuo: false, dose_estruturada: { valor: 500, unidade: 'mg', frequencia: '3x/dia', via: 'VO' } };
const consulta = (id: string, over: Partial<Consultation> = {}): Consultation => ({
  id, status: 'concluida', paciente_nome: `Paciente ${id}`, data: '2026-11-10T00:00:00.000Z',
  prescricao: { tipo: 'simples', paciente: { nome: `Paciente ${id}` }, medico: { nome: 'M', crm: 'C' }, itens: [ITEM], data_emissao: '2026-11-10T00:00:00.000Z' },
  sync: { consulta: { status: 'synced', attempts: 1, backend_id: `srv-${id}` }, prescricao: { status: 'failed', attempts: 1, error_kind: 'rede' } }, ...over,
} as Consultation);

const salvarP = async (owner: string, c: Consultation[]) => { const r = await salvarPendenciasAtomico(owner, c); if (!r.ok) throw new Error('salvar falhou ' + r.motivo); };
const carregarP = async (owner: string) => (await carregarPendencias(owner)).consultas;
const brutoV2 = async () => JSON.stringify(await executarTransacao('readonly', (st) => st.pendencias.getAll()));
function instalarLocks() { Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: async (_n: string, _o: unknown, cb: (l: unknown) => unknown) => cb({}) } }); }

let ctx: ReturnType<typeof useApp>;
function Probe() { const atual = useApp(); React.useEffect(() => { ctx = atual; }); return null; }   // atribuição em efeito (regra react-hooks/globals)
const montar = (filhos: React.ReactNode = null) => render(<AppProvider><Probe />{filhos}</AppProvider>);
const ids = () => ctx.state.consultations.map((c) => c.id).sort();

beforeEach(() => {
  localStorage.clear(); instalarLocks(); h.user = null; h.verificar.mockReset(); h.criar.mockReset(); h.criarRx.mockReset(); h.buscar.mockReset();
  vi.mocked(toast.error).mockClear();
});
afterEach(() => cleanup());

describe('E2.8 — AppProvider: restauração só para o proprietário com sessão verificada pelo servidor', () => {
  it('antes da verificação NADA é restaurado; após ok ⇒ restaura as pendências do PRÓPRIO usuário (com proprietario_id) e a proveniência', async () => {
    await salvarP(A.id, [consulta('cA', { prescricao: { tipo: 'simples', paciente: { nome: 'x' }, medico: { nome: 'M', crm: 'C' }, itens: [{ ...ITEM, proveniencia: { v: 'prov-1', original: { conhecida: true, origem: 'digitada_pelo_prescritor', versao_registro: 'posologia-1', criado_em: '2026-11-10T00:00:00.000Z' }, recuperacao: [], alteracoes: { total: 0, campos: [] }, estrutura_dose: 'consistente_conforme_origem' } }], data_emissao: 'x' } as never })]);
    h.user = A; let liberar!: (v: { ok: boolean; id?: string }) => void;
    h.verificar.mockReturnValue(new Promise((r) => { liberar = r; }));
    montar();
    await waitFor(() => expect(ctx.state.currentUser?.id).toBe(A.id));
    expect(ids()).toEqual([]);                                           // token "presente" NÃO comprova identidade
    expect(ctx.auth.identidadeVerificada).toBe(false);
    await act(async () => { liberar({ ok: true, id: A.id }); });
    await waitFor(() => expect(ids()).toEqual(['cA']));
    expect(ctx.state.consultations[0].proprietario_id).toBe(A.id);
    expect(ctx.state.consultations[0].prescricao!.itens[0].proveniencia!.original).toMatchObject({ origem: 'digitada_pelo_prescritor' });   // proveniência original preservada
    expect(ctx.auth.identidadeVerificada).toBe(true);
  });

  it('sessão NÃO verificada (401 / rede / indisponível) ⇒ nunca restaura nem persiste', async () => {
    await salvarP(A.id, [consulta('cA')]); const antes = (await brutoV2());
    h.user = A;
    for (const motivo of ['sessao_invalida', 'rede', 'indisponivel']) {
      cleanup(); h.verificar.mockResolvedValue({ ok: false, motivo }); montar();
      await waitFor(() => expect(h.verificar).toHaveBeenCalled());
      await act(async () => { ctx.dispatch({ type: 'NEW_CONSULTATION', payload: consulta('nova', { sync: { consulta: { status: 'local', attempts: 0 } } } as never) }); });
      expect(ids()).toEqual(['nova']);                                   // só a criada nesta sessão; nada de A
      expect((await brutoV2())).toBe(antes);        // e nada foi gravado sem identidade verificada
    }
  });

  it('2/3. usuário B (sessão verificada) NÃO vê, não restaura e não altera as pendências de A; A continua recuperável depois', async () => {
    await salvarP(A.id, [consulta('cA')]); const raw = (await brutoV2());
    h.user = B; h.verificar.mockResolvedValue({ ok: true, id: B.id }); montar();
    await waitFor(() => expect(ctx.auth.identidadeVerificada).toBe(true));
    expect(ids()).toEqual([]);
    expect((await brutoV2())).toBe(raw);            // registros de A byte a byte intactos
    expect((await contarPendenciasDoProprietario(B.id))).toBe(0); expect((await carregarP(A.id)).map((c) => c.id)).toEqual(['cA']);
    // B cria uma pendência: é gravada sob B, sem tocar A
    await act(async () => { ctx.dispatch({ type: 'NEW_CONSULTATION', payload: consulta('cB') }); });
    await waitFor(async () => expect((await contarPendenciasDoProprietario(B.id))).toBe(1));
    expect((await carregarP(A.id)).map((c) => c.id)).toEqual(['cA']); expect((await carregarP(B.id)).map((c) => c.id)).toEqual(['cB']);
  });

  it('6. reautenticação do mesmo usuário recupera as pendências (a persistência anterior sobreviveu ao ciclo logout/expiração)', async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id });
    const r1 = montar(); await waitFor(() => expect(ids()).toEqual(['cA']));
    r1.unmount(); h.user = null; cleanup();                              // "sessão expirou": nada mais em memória, credenciais fora
    expect((await contarPendenciasDoProprietario(A.id))).toBe(1);
    h.user = A; montar(); await waitFor(() => expect(ids()).toEqual(['cA']));   // login de novo
  });

  it('8. logout pelo provider NÃO apaga as pendências (RESET_SESSION_DATA esvazia só a memória; a persistência não roda sem identidade)', async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
    await act(async () => { await ctx.auth.logout(); });
    expect(ids()).toEqual([]); expect(ctx.auth.identidadeVerificada).toBe(false);
    expect((await carregarP(A.id)).map((c) => c.id)).toEqual(['cA']);   // retida
  });

  it('11. sincronizarConsulta RECUSA consulta de outro proprietário (nenhuma chamada de rede) e informa o motivo', async () => {
    h.user = B; h.verificar.mockResolvedValue({ ok: true, id: B.id }); montar();
    await waitFor(() => expect(ctx.auth.identidadeVerificada).toBe(true));
    const alheia = consulta('cA', { proprietario_id: A.id, sync: { consulta: { status: 'failed', attempts: 1 } } } as never);
    await act(async () => { await ctx.sincronizarConsulta(alheia); });
    expect(h.criar).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/outra conta/), expect.anything());
    await act(async () => { ctx.dispatch({ type: 'RESTORE_PENDING_CONSULTATIONS', payload: [alheia] }); });
    await act(async () => { await ctx.retrySync('cA'); });             // reenvio manual/online passa pelo mesmo guard
    expect(h.criar).not.toHaveBeenCalled();
  });
});

describe('E2.8 — interface: propriedade, quarentena do legado e descarte explícito', () => {
  it('B não vê a seção/cartões de A; A vê os seus; legado aparece só como CONTAGEM (sem PHI) e nunca é atribuído', async () => {
    await salvarP(A.id, [consulta('cA')]);
    localStorage.setItem(KEY_PENDENTES_LEGADO, JSON.stringify([consulta('L1', { paciente_nome: 'Nome Legado Secreto' })]));
    h.user = B; h.verificar.mockResolvedValue({ ok: true, id: B.id });
    montar(<PrescricoesLocaisPendentes />);
    await waitFor(() => expect(ctx.auth.identidadeVerificada).toBe(true));
    expect(screen.queryByTestId('prescricoes-locais-pendentes')).toBeNull(); expect(screen.queryByTestId('pendente-cA')).toBeNull();
    const q = await screen.findByTestId('registros-legados');
    expect(q.textContent).toMatch(/1 registro\(s\) local\(is\) de origem não identificada/); expect(document.body.textContent).not.toContain('Nome Legado Secreto');
    expect((await carregarP(B.id))).toEqual([]);                        // não atribuído
    cleanup(); h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar(<PrescricoesLocaisPendentes />);
    expect(await screen.findByTestId('pendente-cA')).toBeTruthy();
  });

  it('5b. "Verificar propriedade no servidor": só o confirmado passa a ser do usuário e volta ao estado; o negado fica em quarentena', async () => {
    localStorage.setItem(KEY_PENDENTES_LEGADO, JSON.stringify([consulta('L1'), consulta('L2')]));
    h.buscar.mockImplementation(async (id: string) => { if (id === 'srv-L1') return { id }; throw new Error('404'); });
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id });
    montar(<PrescricoesLocaisPendentes />); const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Verificar propriedade no servidor' }));
    await waitFor(() => expect(screen.getByTestId('legado-msg').textContent).toMatch(/1 registro\(s\) confirmado\(s\).*1 permanecem isolados/));
    await waitFor(() => expect(ids()).toEqual(['L1'])); expect((await carregarP(B.id))).toEqual([]);
  });

  it('descartes são EXPLÍCITOS (confirm): cancelar não apaga; confirmar apaga só o próprio proprietário e só o legado quando escolhido', async () => {
    await salvarP(A.id, [consulta('cA')]); await salvarP(B.id, [consulta('cB')]);
    localStorage.setItem(KEY_PENDENTES_LEGADO, JSON.stringify([consulta('L1')]));
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id });
    montar(<PrescricoesLocaisPendentes />); const u = userEvent.setup();
    await screen.findByTestId('pendente-cA');
    const conf = vi.spyOn(window, 'confirm');
    conf.mockReturnValueOnce(false); await u.click(screen.getByTestId('descartar-minhas'));
    expect(ids()).toEqual(['cA']); expect((await contarPendenciasDoProprietario(A.id))).toBe(1);                  // cancelado: nada some
    conf.mockReturnValueOnce(false); await u.click(screen.getByRole('button', { name: 'Descartar registros sem proprietário' }));
    expect(await contarRegistrosLegadosSemProprietario()).toBeGreaterThan(0);
    conf.mockReturnValue(true); await u.click(screen.getByTestId('descartar-minhas'));
    await waitFor(() => expect(ids()).toEqual([])); expect((await contarPendenciasDoProprietario(A.id))).toBe(0); expect((await contarPendenciasDoProprietario(B.id))).toBe(1);   // B intacto
    expect(await contarRegistrosLegadosSemProprietario()).toBeGreaterThan(0);                                     // legado só some se escolhido
    await u.click(await screen.findByRole('button', { name: 'Descartar registros sem proprietário' }));
    expect(await contarRegistrosLegadosSemProprietario()).toBe(0);
    conf.mockRestore();
  });

  it('12. a revisão pela interface não altera o proprietário e é gravada sob o MESMO proprietário', async () => {
    const bloqueada = consulta('cA', { prescricao: { tipo: 'simples', paciente: { nome: 'x' }, medico: { nome: 'M', crm: 'C' }, itens: [{ ...ITEM, bloqueio_dto: { estado: 'divergente', motivo: 'x' } }], data_emissao: 'x' } as never, sync: { consulta: { status: 'synced', attempts: 1, backend_id: 'srv-cA' }, prescricao: { status: 'failed', attempts: 0, error_kind: 'integridade' } } as never });
    await salvarP(A.id, [bloqueada]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id });
    montar(<PrescricoesLocaisPendentes />); const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Revisar prescrição' }));
    const rev = await screen.findByTestId('revisao-prescricao');
    await u.click(within(rev).getByRole('button', { name: 'Reutilizar a dose estruturada anterior' }));
    await u.click(within(rev).getByRole('button', { name: 'Salvar revisão neste dispositivo' }));
    await waitFor(() => expect(ctx.state.consultations[0].prescricao!.itens[0]).not.toHaveProperty('bloqueio_dto'));
    expect(ctx.state.consultations[0].proprietario_id).toBe(A.id);
    await waitFor(async () => expect((await carregarP(A.id))[0].prescricao!.itens[0]).not.toHaveProperty('bloqueio_dto'));   // persistido sob A
    expect((await carregarP(B.id))).toEqual([]);
  });
});

describe('E2.8.1 — identidade devolvida pelo SERVIDOR deve coincidir com o proprietário (token adulterado / outro usuário)', () => {
  it('token cujo sub diz A mas o servidor responde B (ou id vazio) ⇒ nada restaurado, nada persistido, identidadeVerificada=false', async () => {
    await salvarP(A.id, [consulta('cA')]); const antes = (await brutoV2());
    h.user = A;
    for (const resp of [{ ok: true, id: B.id }, { ok: true, id: '' }]) {
      cleanup(); h.verificar.mockResolvedValue(resp); montar();
      await waitFor(() => expect(h.verificar).toHaveBeenCalled());
      await act(async () => { ctx.dispatch({ type: 'NEW_CONSULTATION', payload: consulta('nova', { sync: { consulta: { status: 'local', attempts: 0 } } } as never) }); });
      expect(ctx.auth.identidadeVerificada).toBe(false); expect(ids()).toEqual(['nova']);
      expect((await brutoV2())).toBe(antes);
    }
  });
});

describe('E2.8.2 — coerência entre abas: troca de usuário / logout em OUTRA aba (credenciais compartilhadas)', () => {
  const eventoToken = () => window.dispatchEvent(new StorageEvent('storage', { key: 'prescreve_ai_access_token' }));
  it('outra aba troca para o usuário B: esta aba larga os dados de A, nunca os envia/revisa sob B, e só restaura B após o servidor confirmar B', async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
    const rawA = (await brutoV2());
    h.user = B; h.verificar.mockResolvedValue({ ok: true, id: B.id });
    await act(async () => { eventoToken(); });
    await waitFor(() => expect(ctx.state.currentUser?.id).toBe(B.id));
    await waitFor(() => expect(ctx.auth.identidadeVerificada).toBe(true));
    expect(ids()).toEqual([]);                                           // nada de A na memória de B
    expect((await contarPendenciasDoProprietario(A.id))).toBe(1); expect((await contarPendenciasDoProprietario(B.id))).toBe(0);
    expect(JSON.parse((await brutoV2())!).filter((r: { owner: string }) => r.owner === A.id).length).toBe(JSON.parse(rawA!).length);
    // A consulta de A não pode ser enviada sob a sessão de B
    await act(async () => { await ctx.retrySync('cA'); });
    expect(h.criar).not.toHaveBeenCalled();
  });
  it('outra aba faz logout: esta aba encerra a sessão em memória, mantém as pendências guardadas e não persiste mais nada', async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
    h.user = null;
    await act(async () => { eventoToken(); });
    await waitFor(() => expect(ctx.state.currentUser).toBeNull());
    expect(ids()).toEqual([]); expect(ctx.auth.identidadeVerificada).toBe(false);
    expect((await contarPendenciasDoProprietario(A.id))).toBe(1);                // retidas
  });
  it('evento de OUTRA chave ou mesmo usuário não derruba a sessão', async () => {
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ctx.auth.identidadeVerificada).toBe(true));
    await act(async () => { eventoToken(); window.dispatchEvent(new StorageEvent('storage', { key: 'outra-chave' })); });
    expect(ctx.state.currentUser?.id).toBe(A.id); expect(ctx.auth.identidadeVerificada).toBe(true);
  });
  it('envio já em curso em OUTRA aba (lock de envio ocupado): esta aba NÃO chama o servidor e avisa; sem lock ocupado, grava a chave de idempotência ANTES do POST', async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
    const livre = { request: async (_n: string, _o: unknown, cb: (l: unknown) => unknown) => cb({}) };
    const ocupado = { request: async (n: string, o: { ifAvailable?: boolean }, cb: (l: unknown) => unknown) => (n.includes('envio') && o.ifAvailable ? cb(null) : cb({})) };
    Object.defineProperty(navigator, 'locks', { value: ocupado, configurable: true });
    try {
      await act(async () => { await ctx.retrySync('cA'); });
      expect(h.criar).not.toHaveBeenCalled();
      expect(vi.mocked(toast.info)).toHaveBeenCalledWith(expect.stringMatching(/já está sendo enviada em outra aba/), expect.anything());
    } finally { Object.defineProperty(navigator, 'locks', { value: livre, configurable: true }); }
    try {
      h.criar.mockRejectedValue(new Error('rede'));
      await act(async () => { await ctx.retrySync('cA'); });
      const reg = JSON.parse((await brutoV2())!)[0].consulta;
      expect(reg.sync.prescricao.idempotency_key).toBeTruthy();         // chave gravada no armazenamento (write-ahead)
    } finally { Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true }); }
  });
});

describe('E2.8.3 — identidade durante o envio: resposta de sessão anterior nunca contamina a sessão seguinte', () => {
  const eventoToken = () => window.dispatchEvent(new StorageEvent('storage', { key: 'prescreve_ai_access_token' }));
  const montarComoA = async () => {
    await salvarP(A.id, [consulta('cA')]);
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
  };
  it('troca de usuário DURANTE o POST: a resposta tardia não atualiza a sessão de B; o registro de A permanece (com a chave) e o reenvio posterior reutiliza a MESMA chave', async () => {
    await montarComoA();
    let responder!: (v: { id: string }) => void;
    h.criarRx.mockImplementationOnce(() => new Promise((r) => { responder = r; }));
    const envio = act(async () => { void ctx.retrySync('cA'); });
    await envio; await waitFor(() => expect(h.criarRx).toHaveBeenCalledTimes(1));
    const chave1 = (h.criarRx.mock.calls[0][0] as { idempotency_key: string }).idempotency_key;
    expect(chave1).toBeTruthy();
    h.user = B; h.verificar.mockResolvedValue({ ok: true, id: B.id });
    await act(async () => { eventoToken(); });
    await waitFor(() => expect(ctx.state.currentUser?.id).toBe(B.id));
    await act(async () => { responder({ id: 'rx-tardio' }); await new Promise((r) => setTimeout(r, 20)); });
    expect(ids()).toEqual([]);                                           // nada de A na memória de B
    expect((await contarPendenciasDoProprietario(B.id))).toBe(0);                 // nada gravado sob B
    expect(JSON.stringify(ctx.state)).not.toContain('rx-tardio');         // a resposta não foi aplicada ao estado de B
    const reg = JSON.parse((await brutoV2())!).filter((r: { owner: string }) => r.owner === A.id);
    expect(reg).toHaveLength(1); expect(reg[0].consulta.sync.prescricao.idempotency_key).toBe(chave1);   // dono e chave preservados
    // A volta: restaura, reenvia e o servidor-modelo recebe a MESMA chave (nunca uma nova)
    cleanup(); h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); h.criarRx.mockResolvedValue({ id: 'rx-1' }); montar();
    await waitFor(() => expect(ids()).toEqual(['cA']));
    await act(async () => { await ctx.retrySync('cA'); });
    const ultima = h.criarRx.mock.calls[h.criarRx.mock.calls.length - 1][0] as { idempotency_key: string };
    expect(ultima.idempotency_key).toBe(chave1);
  });
  it('logout em outra aba DURANTE o POST: resposta tardia ignorada; registro e chave preservados', async () => {
    await montarComoA();
    let responder!: (v: { id: string }) => void;
    h.criarRx.mockImplementationOnce(() => new Promise((r) => { responder = r; }));
    await act(async () => { void ctx.retrySync('cA'); });
    await waitFor(() => expect(h.criarRx).toHaveBeenCalledTimes(1));
    h.user = null; await act(async () => { eventoToken(); });
    await waitFor(() => expect(ctx.state.currentUser).toBeNull());
    await act(async () => { responder({ id: 'rx-tardio' }); await new Promise((r) => setTimeout(r, 20)); });
    expect(ids()).toEqual([]); expect(JSON.stringify(ctx.state)).not.toContain('rx-tardio');
    expect((await contarPendenciasDoProprietario(A.id))).toBe(1);
  });
  it('resultado do envio é GRAVADO antes de o lock de envio ser liberado (não depende do efeito de persistência do React)', async () => {
    await montarComoA();
    h.criarRx.mockResolvedValue({ id: 'rx-ok' });
    let armazenadoNoRetorno: string | null = 'nao-lido';
    await act(async () => { await ctx.retrySync('cA'); armazenadoNoRetorno = (await brutoV2()); });
    const docs = armazenadoNoRetorno ? JSON.parse(armazenadoNoRetorno) : [];
    expect(docs.filter((r: { consulta: { id: string } }) => r.consulta.id === 'cA')).toEqual([]);     // confirmado ⇒ saiu das pendências já no retorno
    expect(h.criarRx).toHaveBeenCalledTimes(1);
  });
  it('409 (mesma chave, conteúdo divergente): falha definitiva "rejeitado", a MESMA chave é mantida e NENHUMA chave nova é criada para contornar o conflito', async () => {
    await montarComoA();
    h.criarRx.mockRejectedValue(Object.assign(new Error('Conflict'), { status: 409 }));
    await act(async () => { await ctx.retrySync('cA'); });
    await act(async () => { await ctx.retrySync('cA'); });
    const chaves = h.criarRx.mock.calls.map((c) => (c[0] as { idempotency_key: string }).idempotency_key);
    expect(chaves.length).toBeGreaterThanOrEqual(2); expect(new Set(chaves).size).toBe(1);
    const reg = JSON.parse((await brutoV2())!).find((r: { consulta: { id: string } }) => r.consulta.id === 'cA').consulta;
    expect(reg.sync.prescricao.status).toBe('failed'); expect(reg.sync.prescricao.error_kind).toBe('rejeitado'); expect(reg.sync.prescricao.idempotency_key).toBe(chaves[0]);
  });
  it('o provider amarra as requisições da aba à conta exibida (definirIdentidadeEsperada) e solta no logout', async () => {
    const { authApi } = await import('@/lib/api-client');
    const espiao = vi.mocked(authApi.definirIdentidadeEsperada); espiao.mockClear();
    h.user = A; h.verificar.mockResolvedValue({ ok: true, id: A.id }); montar();
    await waitFor(() => expect(espiao).toHaveBeenCalledWith(A.id));
    h.user = null; await act(async () => { eventoToken(); });
    await waitFor(() => expect(espiao).toHaveBeenLastCalledWith(null));
  });
});
