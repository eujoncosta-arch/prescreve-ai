// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const API = 'https://api.exemplo.test';
const tok = (sub: string, n = 0) => `h.${btoa(JSON.stringify({ sub, email: `${sub}@x.com`, perfil: 'MEDICO', n }))}.s`;
const resp = (status: number, corpo: unknown = {}) => ({ ok: status < 400, status, text: async () => JSON.stringify(corpo), json: async () => corpo });
const par = (sub: string, n = 0) => ({ access_token: tok(sub, n), refresh_token: `r-${sub}-${n}`, perfil: 'MEDICO' });
const ACCESS = 'prescreve_ai_access_token';
const REFRESH = 'prescreve_ai_refresh_token';
const entrar = (sub: string, n = 0) => { localStorage.setItem(ACCESS, tok(sub, n)); localStorage.setItem(REFRESH, `r-${sub}-${n}`); };

let api: typeof import('@/lib/api-client');
beforeEach(async () => {
  localStorage.clear(); push.mockReset(); vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_API_URL', API); vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'development'); vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'false');
  api = await import('@/lib/api-client');
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.doUnmock('@/lib/store'); });

describe('api-client: renovação de sessão', () => {
  it('G9-19: cinco 401 paralelos geram UMA renovação e todas as requisições terminam', async () => {
    entrar('A');
    const f = vi.fn(async (url: string, o: { headers: Record<string, string> }) => {
      if (url.endsWith('/auth/refresh')) return resp(200, par('A', 1));
      return o.headers.Authorization === `Bearer ${tok('A', 1)}` ? resp(200, { ok: true }) : resp(401, { message: 'Unauthorized' });
    });
    vi.stubGlobal('fetch', f);
    await Promise.all(Array.from({ length: 5 }, () => api.consultaApi.listar()));
    expect(f.mock.calls.filter(([u]) => u.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('G9-19: se outra aba já renovou, usa o token novo sem chamar o servidor', async () => {
    entrar('A');
    const f = vi.fn(async (_u: string, o: { headers: Record<string, string> }) => {
      if (o.headers.Authorization === `Bearer ${tok('A', 1)}`) return resp(200, {});
      entrar('A', 1);
      return resp(401);
    });
    vi.stubGlobal('fetch', f);
    await api.consultaApi.listar();
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('G9-33: falha de rede na renovação não encerra a sessão nem apaga nada', async () => {
    entrar('A');
    vi.stubGlobal('fetch', vi.fn(async (u: string) => { if (u.endsWith('/auth/refresh')) throw new TypeError('rede'); return resp(401); }));
    await expect(api.consultaApi.listar()).rejects.toMatchObject({ status: 503 });
    expect(localStorage.getItem(REFRESH)).toBe('r-A-0');
  });

  it('sair durante a renovação não ressuscita a sessão', async () => {
    entrar('A');
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      if (u.endsWith('/auth/refresh')) { localStorage.removeItem(ACCESS); localStorage.removeItem(REFRESH); return resp(200, par('A', 1)); }
      return resp(401);
    }));
    await expect(api.consultaApi.listar()).rejects.toBeInstanceOf(api.ApiError);
    expect(localStorage.getItem(ACCESS)).toBeNull();
  });
});

describe('api-client: saída, erros e corpo enviado', () => {
  it('G9-33: favoritos do médico voltam no próximo login dele e não aparecem para outra conta; anamnese é apagada', async () => {
    let quem = 'A';
    vi.stubGlobal('fetch', vi.fn(async (u: string) => resp(200, u.endsWith('/auth/login') ? par(quem) : {})));
    await api.authApi.login('a@x.com', 'senha-forte');
    localStorage.setItem('prescreve-ai-favoritos', '["fav-A"]');
    localStorage.setItem('prescreve_ai_anamnese', '{}');
    await api.authApi.logout();
    expect(localStorage.getItem('prescreve-ai-favoritos')).toBeNull();
    expect(localStorage.getItem('prescreve_ai_anamnese')).toBeNull();
    quem = 'B';
    await api.authApi.login('b@x.com', 'senha-forte');
    expect(localStorage.getItem('prescreve-ai-favoritos')).toBeNull();
    await api.authApi.logout();
    quem = 'A';
    await api.authApi.login('a@x.com', 'senha-forte');
    expect(localStorage.getItem('prescreve-ai-favoritos')).toBe('["fav-A"]');
  });

  it.each([
    [401, { message: 'Credenciais inválidas' }, 'Credenciais inválidas'],
    [400, { message: ['property perfil should not exist', 'uf must be a string'] }, 'Dados inválidos. Confira: perfil, uf.'],
    [429, { message: 'ThrottlerException: Too Many Requests' }, 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.'],
    [500, { message: 'detalhe interno' }, 'O servidor não conseguiu concluir a operação. Tente de novo em instantes.'],
  ])('G9-48: erro %s vira frase legível', async (status, corpo, esperado) => {
    vi.stubGlobal('fetch', vi.fn(async () => resp(status, corpo)));
    await expect(api.authApi.login('a@x.com', 'senha-forte')).rejects.toMatchObject({ status, message: esperado });
  });

  it('G9-16: salvarRisco envia só os campos que o servidor aceita', async () => {
    entrar('A');
    const f = vi.fn(async (_u: string, _o: { body: string }) => resp(200, {}));
    vi.stubGlobal('fetch', f);
    await api.consultaApi.salvarRisco('c1', { risco_global: 'alto', score_global: 60, justificativa_global: 'x', campo_interno: 1 });
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ consulta_id: 'c1', score: { risco_global: 'alto', score_global: 60, justificativa_global: 'x' } });
  });
});

describe('Tela de login', () => {
  async function montar() {
    const real = { login: (e: string, s: string) => api.authApi.login(e, s), register: (d: Parameters<typeof api.authApi.register>[0]) => api.authApi.register(d) };
    vi.doMock('@/lib/store', () => ({ useApp: () => ({ auth: { ...real, backendMode: true, demoMode: false } }) }));
    const { default: Pagina } = await import('./page');
    render(<Pagina />);
    return userEvent.setup();
  }

  it('G9-18: senha certa com MFA ativo pede o código e entra com ele', async () => {
    const corpos: { mfa_code?: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, o: { body: string }) => {
      if (!u.endsWith('/auth/login')) return resp(200, { deve_trocar_senha: false });
      corpos.push(JSON.parse(o.body));
      return corpos.at(-1)!.mfa_code ? resp(200, par('A')) : resp(401, { codigo: 'MFA_OBRIGATORIO', message: 'Código MFA obrigatório' });
    }));
    const u = await montar();
    await u.type(screen.getByTestId('login-email'), 'a@x.com');
    await u.type(screen.getByTestId('login-senha'), 'senha-forte');
    await u.click(screen.getByTestId('login-enviar'));
    await u.type(await screen.findByTestId('login-mfa'), '123456');
    expect(screen.queryByTestId('login-erro')).toBeNull();
    await u.click(screen.getByTestId('login-enviar'));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(corpos.map((c) => c.mfa_code)).toEqual([undefined, '123456']);
  });

  it('G9-15: cadastro envia nome, CRM e UF, nunca perfil, e leva à situação da conta', async () => {
    const f = vi.fn(async (_u: string, _o: { body: string }) => resp(201, par('A')));
    vi.stubGlobal('fetch', f);
    const u = await montar();
    await u.click(screen.getByTestId('login-alternar'));
    await u.type(screen.getByTestId('login-nome'), 'Ana Souza');
    await u.type(screen.getByTestId('login-email'), 'a@x.com');
    await u.type(screen.getByTestId('login-senha'), 'senha-forte');
    await u.type(screen.getByTestId('login-crm'), '12345');
    await u.selectOptions(screen.getByTestId('login-uf'), 'SP');
    await u.click(screen.getByTestId('login-enviar'));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/login/conta'));
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ nome: 'Ana Souza', email: 'a@x.com', senha: 'senha-forte', crm: '12345', uf: 'SP' });
  });
});
