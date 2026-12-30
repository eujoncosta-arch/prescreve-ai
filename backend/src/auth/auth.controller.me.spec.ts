import { AuthController } from './auth.controller';
import { podeEmitir } from './jwt.strategy';

describe('AuthController.me', () => {
  it('consulta sempre o usuário autenticado', async () => {
    const me = jest.fn().mockResolvedValue({ id: 'u1' });
    const ctrl = new AuthController({ me } as never);
    await expect(ctrl.me({ id: 'u1' })).resolves.toEqual({ id: 'u1' });
    expect(me).toHaveBeenCalledWith('u1');
  });
});

describe('podeEmitir()', () => {
  it.each([
    ['MEDICO', 'legado', true],
    ['MEDICO', 'aprovado', true],
    ['MEDICO', 'pendente', false],
    ['MEDICO', 'recusado', false],
    ['AUDITOR', 'aprovado', false],
  ] as const)('%s %s → %s', (perfil, status_cadastro, esperado) => {
    expect(podeEmitir({ perfil, status_cadastro })).toBe(esperado);
  });
});
