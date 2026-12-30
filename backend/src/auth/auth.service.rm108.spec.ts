import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { completarPrismaMock } from '../../test/support/completar-prisma-mock';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/login.dto';

const SENHA = 'senha-correta';
const HASH = bcrypt.hashSync(SENHA, 4);

function montar() {
  const usuario = {
    id: 'u1',
    email: 'u1@x.com',
    senha_hash: HASH,
    perfil: 'MEDICO',
    ativo: true,
    mfa_ativo: false,
    status_cadastro: 'pendente',
    senha_temporaria_ate: null as Date | null,
    medico: null as Record<string, unknown> | null,
  };
  const registrarAuditoria = jest.fn().mockResolvedValue(undefined);
  const mfa = { verificarCodigoLogin: jest.fn(), remover: jest.fn() };
  const prisma = completarPrismaMock({
    usuario: {
      findUnique: jest.fn().mockResolvedValue(usuario),
      findUniqueOrThrow: jest.fn().mockResolvedValue(usuario),
      findMany: jest.fn().mockResolvedValue([usuario]),
      count: jest.fn().mockResolvedValue(1),
      create: jest.fn(({ data }: { data: object }) =>
        Promise.resolve({ ...usuario, ...data }),
      ),
      update: jest.fn().mockResolvedValue(usuario),
    },
    medico: {
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({}),
    },
    tentativaLogin: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({ falhas: 1 }),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  });
  const service = new AuthService(
    prisma as never,
    { signAsync: jest.fn().mockResolvedValue('jwt') } as never,
    {
      get: (k: string) =>
        k.startsWith('JWT')
          ? `${k}-abcdefghijklmnopqrstuvwxyz0123456789`
          : 'ab'.repeat(32),
    } as never,
    mfa as never,
    { registrarAuditoria } as never,
  );
  return { service, prisma, usuario, mfa, registrarAuditoria };
}

describe('AuthService — RM-108', () => {
  it('G9-42/G9-46: conta existente e inexistente recebem a mesma recusa; a 5ª falha bloqueia', async () => {
    const { service, prisma } = montar();
    const errado = { email: 'U1@x.com', senha: 'errada-errada' };
    await expect(service.login(errado)).rejects.toThrow(
      'Credenciais inválidas',
    );
    prisma.usuario.findUnique.mockResolvedValueOnce(null);
    await expect(service.login(errado)).rejects.toThrow(
      'Credenciais inválidas',
    );
    expect(prisma.tentativaLogin.update).not.toHaveBeenCalled();
    prisma.tentativaLogin.upsert.mockResolvedValueOnce({ falhas: 5 });
    await expect(service.login(errado)).rejects.toThrow();
    expect(prisma.tentativaLogin.update).toHaveBeenCalledTimes(1);

    prisma.tentativaLogin.findUnique.mockResolvedValueOnce({
      bloqueado_ate: new Date(Date.now() + 60_000),
    });
    await expect(
      service.login({ email: 'u1@x.com', senha: SENHA }),
    ).rejects.toMatchObject({
      status: 429,
      response: { codigo: 'CONTA_BLOQUEADA_TEMPORARIAMENTE' },
    });
  });

  it('G9-18: MFA ausente é sinalizado por código próprio; MFA inválido é auditado', async () => {
    const { service, usuario, mfa, registrarAuditoria } = montar();
    usuario.mfa_ativo = true;
    const dto = { email: 'u1@x.com', senha: SENHA };
    await expect(service.login(dto)).rejects.toMatchObject({
      response: { codigo: 'MFA_OBRIGATORIO' },
    });
    mfa.verificarCodigoLogin.mockRejectedValueOnce(new Error('inválido'));
    await expect(service.login({ ...dto, mfa_code: '000000' })).rejects.toThrow(
      'inválido',
    );
    expect(registrarAuditoria).toHaveBeenLastCalledWith(
      expect.objectContaining({ acao: 'FALHA — MFA inválido' }),
    );
    await expect(
      service.login({ ...dto, mfa_code: '123456' }),
    ).resolves.toMatchObject({
      status_cadastro: 'pendente',
      deve_trocar_senha: false,
    });
  });

  it('senha temporária: válida obriga a trocar; vencida não entra', async () => {
    const { service, usuario } = montar();
    const dto = { email: 'u1@x.com', senha: SENHA };
    usuario.senha_temporaria_ate = new Date(Date.now() + 60_000);
    await expect(service.login(dto)).resolves.toMatchObject({
      deve_trocar_senha: true,
    });
    usuario.senha_temporaria_ate = new Date(Date.now() - 1);
    await expect(service.login(dto)).rejects.toThrow('expirou');
  });

  it('G9-41: trocar senha exige a atual, recusa repetição e revoga as sessões', async () => {
    const { service, prisma } = montar();
    await expect(
      service.trocarSenha('u1', 'errada-errada', 'nova-senha-1'),
    ).rejects.toMatchObject({ status: 400 });
    await expect(service.trocarSenha('u1', SENHA, SENHA)).rejects.toMatchObject(
      { status: 400 },
    );
    expect(prisma.usuario.update).not.toHaveBeenCalled();
    await expect(
      service.trocarSenha('u1', SENHA, 'nova-senha-1'),
    ).resolves.toMatchObject({ deve_trocar_senha: false });
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { usuario_id: 'u1', revogado: false },
      }),
    );
  });

  it('G9-41: administrador cria senha temporária para outra conta, nunca para a própria', async () => {
    const { service, prisma, usuario, mfa } = montar();
    await expect(
      service.redefinirSenha('adm', false, 'motivo', 'adm'),
    ).rejects.toMatchObject({ status: 403 });
    usuario.mfa_ativo = true;
    const r = await service.redefinirSenha('u1', true, 'motivo', 'adm');
    expect(r.senha_temporaria).toHaveLength(16);
    expect(r.expira_em.getTime()).toBeGreaterThan(Date.now());
    expect(mfa.remover).toHaveBeenCalledWith('u1');
    prisma.usuario.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.redefinirSenha('x', false, 'motivo', 'adm'),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('G9-17: conferência do cadastro — aprovar, recusar (libera o CRM) e limites', async () => {
    const { service, prisma, usuario } = montar();
    usuario.medico = { id: 'm1', crm_hash: 'h' };
    await expect(
      service.avaliarCadastro('adm', 'aprovado', 'ok', 'adm'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.avaliarCadastro('u1', 'aprovado', 'ok', 'adm'),
    ).resolves.toEqual({ id: 'u1', status_cadastro: 'aprovado' });
    expect(prisma.medico.update).not.toHaveBeenCalled();
    await service.avaliarCadastro('u1', 'recusado', 'não confere', 'adm');
    expect(prisma.medico.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { crm_hash: 'recusado:m1' } }),
    );
    usuario.medico.crm_hash = 'recusado:m1';
    await expect(
      service.avaliarCadastro('u1', 'aprovado', 'ok', 'adm'),
    ).rejects.toMatchObject({ status: 409 });
    prisma.usuario.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.avaliarCadastro('x', 'aprovado', 'ok', 'adm'),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('G9-37: CRM fica cifrado e volta em /auth/me e na lista; CRM ilegível vira nulo', async () => {
    const { service, prisma, usuario } = montar();
    const dto = {
      email: 'n@x.com',
      senha: SENHA,
      nome: 'Ana Souza',
      crm: '012345',
      uf: 'sp',
    } as RegisterDto;
    prisma.usuario.findUnique.mockResolvedValue(null);
    await service.register(dto);
    const { medico } = prisma.usuario.create.mock.calls[0][0].data as {
      medico: { create: Record<string, unknown> };
    };
    expect(JSON.stringify(medico)).not.toContain('12345');
    usuario.medico = medico.create;
    expect(await service.me('u1')).toMatchObject({
      pode_emitir: false,
      medico: { nome: 'Ana Souza', crm: '12345', uf: 'SP' },
    });
    expect(
      (await service.listarCadastros('pendente')).usuarios[0],
    ).toMatchObject({ medico: { crm: '12345' } });
    usuario.medico = { ...medico.create, crm_cifrado: 'v1:lixo' };
    expect((await service.me('u1')).medico?.crm).toBeNull();

    prisma.medico.findFirst.mockResolvedValueOnce({ id: 'antigo' });
    await expect(service.register(dto)).rejects.toMatchObject({ status: 409 });
    const colisao = (target: string) =>
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target: [target] },
      });
    prisma.usuario.create.mockRejectedValueOnce(colisao('email'));
    await expect(service.register(dto)).rejects.toThrow('E-mail já cadastrado');
    prisma.usuario.create.mockRejectedValueOnce(colisao('crm_hash'));
    await expect(service.register(dto)).rejects.toThrow('CRM/UF');
  });
});
