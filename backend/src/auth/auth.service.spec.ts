/* eslint-disable @typescript-eslint/no-unsafe-member-access -- jest.Mock.mock.calls é `any[]` por padrão; os casts `as CreateUsuarioCallArg`/`as CreateAuditoriaCallArg` abaixo tipam o resultado final. */
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../modules/audit/audit.service';
import { completarPrismaMock } from '../../test/support/completar-prisma-mock';
import { RegisterDto, CriarUsuarioPrivilegiadoDto } from './dto/login.dto';

interface CreateUsuarioCallArg {
  data: {
    email: string;
    perfil: string;
    medico?: {
      create: { especialidade: string; uf: string; crm_hash: string };
    };
  };
}

interface CreateAuditoriaCallArg {
  data: {
    usuario_id: string;
    tipo: string;
    acao: string;
  };
}

describe('AuthService — autorização e escalada de privilégio', () => {
  let service: AuthService;
  let prisma: {
    usuario: { findUnique: jest.Mock; create: jest.Mock };
    refreshToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    auditoria: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      usuario: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }: CreateUsuarioCallArg) =>
          Promise.resolve({
            id: 'user-1',
            email: data.email,
            perfil: data.perfil,
          }),
        ),
      },
      refreshToken: {
        create: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditoria: { create: jest.fn().mockResolvedValue({}) },
    };
    completarPrismaMock(prisma);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn().mockResolvedValue('fake.jwt.token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'JWT_SECRET')
                return 'test-secret-abcdefghijklmnopqrstuvwxyz-0123456789';
              if (key === 'JWT_REFRESH_SECRET')
                return 'test-refresh-secret-zyxwvutsrqponmlkjih-9876543210';
              if (key === 'MFA_ENCRYPTION_KEY') return 'dd'.repeat(32);
              if (key === 'IDENTIFIER_HMAC_KEY') return 'aa'.repeat(32); // 32 bytes hex válidos para teste
              return undefined;
            }),
          },
        },
        {
          provide: MfaService,
          useValue: {
            verificarCodigoLogin: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('register() — cadastro público', () => {
    it('SEMPRE cria o usuário com perfil MEDICO, mesmo que o DTO (via cast malicioso, simulando um payload manipulado) contenha um campo perfil diferente', async () => {
      const dto = {
        email: 'medico@x.com',
        senha: 'senhaforte123',
        nome: 'Ana Souza',
        crm: '1234',
        uf: 'SP',
      } as RegisterDto;
      // Simula um atacante que, contornando o TypeScript, injeta `perfil` no
      // objeto antes de chamar o service (o que o DTO real do NestJS jamais
      // permitiria chegar aqui, pois RegisterDto não declara esse campo e a
      // ValidationPipe global rejeitaria com 400 antes do controller).
      (dto as unknown as { perfil: string }).perfil = 'ADMIN';

      await service.register(dto);

      expect(prisma.usuario.create).toHaveBeenCalledTimes(1);
      const created = prisma.usuario.create.mock
        .calls[0][0] as CreateUsuarioCallArg;
      expect(created.data.perfil).toBe('MEDICO');
    });

    it('rejeita cadastro com e-mail já existente (ConflictException)', async () => {
      prisma.usuario.findUnique.mockResolvedValueOnce({ id: 'existing' });
      const dto = { email: 'dup@x.com', senha: 'senhaforte123' } as RegisterDto;
      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.usuario.create).not.toHaveBeenCalled();
    });

    it('cria o médico com CRM+UF e a conta fica pendente de conferência (G9-17)', async () => {
      const dto = {
        email: 'medico2@x.com',
        senha: 'senhaforte123',
        crm: '123456',
        especialidade: 'cardiologia',
        uf: 'RJ',
      } as RegisterDto;
      await service.register(dto);
      const created = prisma.usuario.create.mock
        .calls[0][0] as CreateUsuarioCallArg;
      expect(created.data.perfil).toBe('MEDICO');
      expect(created.data.medico?.create.especialidade).toBe('cardiologia');
      expect(created.data).toMatchObject({ status_cadastro: 'pendente' });
    });
  });

  describe('criarUsuarioPrivilegiado() — fluxo administrativo', () => {
    it('cria um usuário com o perfil informado no DTO (ADMIN, AUDITOR, HOSPITAL ou LABORATORIO) quando chamado pelo fluxo administrativo', async () => {
      const dto: CriarUsuarioPrivilegiadoDto = {
        email: 'novo-admin@x.com',
        senha: 'senhaforte123',
        perfil: 'ADMIN',
      };
      const resultado = await service.criarUsuarioPrivilegiado(
        dto,
        'admin-criador-id',
      );

      expect(resultado.perfil).toBe('ADMIN');
      const created = prisma.usuario.create.mock
        .calls[0][0] as CreateUsuarioCallArg;
      expect(created.data.perfil).toBe('ADMIN');
    });

    it('registra auditoria com o tipo correto (criacao_usuario_privilegiado) e o id de quem criou — nunca "login" (bug de tipagem corrigido)', async () => {
      const dto: CriarUsuarioPrivilegiadoDto = {
        email: 'auditor@x.com',
        senha: 'senhaforte123',
        perfil: 'AUDITOR',
      };
      await service.criarUsuarioPrivilegiado(dto, 'admin-id-123');

      expect(prisma.auditoria.create).toHaveBeenCalledTimes(1);
      const auditData = (
        prisma.auditoria.create.mock.calls[0][0] as CreateAuditoriaCallArg
      ).data;
      expect(auditData.tipo).toBe('criacao_usuario_privilegiado');
      expect(auditData.usuario_id).toBe('admin-id-123');
      expect(auditData.acao).toContain('admin-id-123');
    });

    it('rejeita e-mail duplicado também no fluxo administrativo', async () => {
      prisma.usuario.findUnique.mockResolvedValueOnce({ id: 'existing' });
      const dto: CriarUsuarioPrivilegiadoDto = {
        email: 'dup2@x.com',
        senha: 'senhaforte123',
        perfil: 'HOSPITAL',
      };
      await expect(
        service.criarUsuarioPrivilegiado(dto, 'admin-id'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('não retorna dados sensíveis (senha_hash) no resultado', async () => {
      const dto: CriarUsuarioPrivilegiadoDto = {
        email: 'lab@x.com',
        senha: 'senhaforte123',
        perfil: 'LABORATORIO',
      };
      const resultado = await service.criarUsuarioPrivilegiado(dto, 'admin-id');
      expect(resultado).not.toHaveProperty('senha_hash');
      expect(Object.keys(resultado).sort()).toEqual(['email', 'id', 'perfil']);
    });
  });

  describe('refresh() — hardening: rotação, revogação, reuso e expiração', () => {
    const usuarioBase = {
      id: 'user-1',
      email: 'medico@x.com',
      perfil: 'MEDICO' as const,
      ativo: true,
    };

    it('refresh token REVOGADO → falha (401) e revoga TODAS as sessões ativas do usuário (detecção de reuso)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: true,
        expira_em: new Date(Date.now() + 60_000),
        usuario: usuarioBase,
      });

      await expect(service.refresh('token-revogado')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { usuario_id: usuarioBase.id, revogado: false },
        data: expect.objectContaining({ revogado: true }) as unknown,
      });
      const auditCalls = prisma.auditoria.create.mock.calls as unknown[][];
      const auditCall = auditCalls.find(
        (c) =>
          (c[0] as { data: { tipo: string } }).data.tipo === 'acesso_negado',
      );
      expect(auditCall).toBeDefined();
    });

    it('refresh token REUTILIZADO (mesmo token apresentado duas vezes) → a segunda tentativa falha', async () => {
      // Primeira apresentação: válido, rotaciona (revoga o antigo).
      prisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: false,
        expira_em: new Date(Date.now() + 60_000),
        usuario: usuarioBase,
      });
      await service.refresh('token-original');
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revogado: false },
        data: expect.objectContaining({
          revogado: true,
          revogado_motivo: 'rotacao',
        }) as unknown,
      });

      // Segunda apresentação do MESMO token: agora já está revogado no "banco".
      prisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: true,
        expira_em: new Date(Date.now() + 60_000),
        usuario: usuarioBase,
      });
      await expect(service.refresh('token-original')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('refresh token EXPIRADO → falha (401)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: false,
        expira_em: new Date(Date.now() - 1000), // já expirou
        usuario: usuarioBase,
      });
      await expect(service.refresh('token-expirado')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('refresh token INEXISTENTE/desconhecido → falha (401)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.refresh('token-nunca-emitido'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refresh token VÁLIDO → sucesso, rotaciona (revoga o antigo, emite novo par)', async () => {
      prisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: false,
        expira_em: new Date(Date.now() + 60_000),
        usuario: usuarioBase,
      });
      const resultado = await service.refresh('token-valido');
      expect(resultado.access_token).toBeTruthy();
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revogado: false },
        data: expect.objectContaining({
          revogado: true,
          revogado_motivo: 'rotacao',
        }) as unknown,
      });
      // Novo refresh token é persistido (rotação real, não reaproveita o mesmo registro).
      expect(prisma.refreshToken.create).toHaveBeenCalled();
    });

    it('G9-38: quem perde a corrida pelo mesmo token não recebe par novo nem derruba as sessões', async () => {
      const rt = {
        id: 'rt-1',
        usuario_id: usuarioBase.id,
        revogado: false,
        expira_em: new Date(Date.now() + 60_000),
        usuario: usuarioBase,
      };
      prisma.refreshToken.findUnique.mockResolvedValueOnce(rt);
      prisma.refreshToken.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(service.refresh('t')).rejects.toMatchObject({
        response: { codigo: 'REFRESH_JA_RENOVADO' },
      });
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();

      // Reapresentado dentro da tolerância: idem. Depois dela: reuso, tudo revogado.
      const rotacionado = (ms: number) => ({
        ...rt,
        revogado: true,
        revogado_motivo: 'rotacao',
        revogado_em: new Date(Date.now() - ms),
      });
      prisma.refreshToken.updateMany.mockClear();
      prisma.refreshToken.findUnique.mockResolvedValueOnce(rotacionado(1_000));
      await expect(service.refresh('t')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
      prisma.refreshToken.findUnique.mockResolvedValueOnce(rotacionado(60_000));
      await expect(service.refresh('t')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledTimes(1);
    });
  });
});
