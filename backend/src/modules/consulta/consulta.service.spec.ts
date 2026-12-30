/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment -- jest.Mock.mock.calls é `any[]` por padrão; os asserts de tipo abaixo tipam o resultado final. */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConsultaService } from './consulta.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { AuditService } from '../audit/audit.service';
import { UnidadeDose, FrequenciaDose } from './dto/consulta.dto';

describe('ConsultaService — acesso horizontal (ownership) e IDOR', () => {
  let service: ConsultaService;
  let prisma: {
    consulta: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    diagnostico: { create: jest.Mock; findUnique: jest.Mock };
    prescricao: { create: jest.Mock; findUnique: jest.Mock };
    riskScore: { create: jest.Mock; findUnique: jest.Mock };
    paciente: { upsert: jest.Mock };
    $transaction: jest.Mock;
  };

  const OUTRO_USUARIO_ID = 'usuario-victima-id';
  const USUARIO_ATACANTE_ID = 'usuario-atacante-id';
  const CONSULTA_DA_VITIMA_ID = 'consulta-da-vitima-id';

  beforeEach(async () => {
    prisma = {
      consulta: {
        findFirst: jest.fn(),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'nova-consulta' }),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      diagnostico: {
        create: jest.fn().mockResolvedValue({ id: 'diag-1' }),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      prescricao: {
        create: jest.fn().mockResolvedValue({ id: 'presc-1' }),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      riskScore: {
        create: jest.fn().mockResolvedValue({ id: 'risk-1' }),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      paciente: {
        upsert: jest.fn().mockResolvedValue({ id: 'paciente-1' }),
      },
      // RM-49 (RM41-017): `$transaction(async (tx) => ...)` — nos testes
      // unitários, `tx` é o mesmo objeto `prisma` mockado acima (mesmas
      // chamadas/asserções continuam válidas), sem simular rollback real
      // (isso é coberto pelos testes de integração com FakeDb).
      $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsultaService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: CacheService,
          useValue: { key: jest.fn(), getOrSet: jest.fn() },
        },
        {
          provide: AuditService,
          useValue: { registrarAuditoria: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'IDENTIFIER_HMAC_KEY' || key === 'MFA_ENCRYPTION_KEY'
                ? 'bb'.repeat(32)
                : undefined,
            ),
          },
        },
      ],
    }).compile();

    service = module.get(ConsultaService);
  });

  describe('criarConsulta() — pseudonimização de CPF (auditoria de privacidade)', () => {
    it('NUNCA persiste o CPF em texto puro — só o hash HMAC chega ao Prisma', async () => {
      await service.criarConsulta(
        { paciente_cpf: '12345678909' },
        OUTRO_USUARIO_ID,
      );

      expect(prisma.paciente.upsert).toHaveBeenCalledTimes(1);
      const chamada = prisma.paciente.upsert.mock.calls[0][0] as {
        where: { hash_identidade: string };
        create: { hash_identidade: string };
      };
      // O hash é hexadecimal de 64 caracteres (HMAC-SHA256) e nunca
      // contém a substring do CPF original.
      expect(chamada.where.hash_identidade).toMatch(/^[a-f0-9]{64}$/);
      expect(chamada.create.hash_identidade).not.toContain('12345678909');
    });

    it('duas formatações do MESMO CPF (com/sem pontuação) resolvem ao MESMO paciente — normalização antes do HMAC', async () => {
      await service.criarConsulta(
        { paciente_cpf: '123.456.789-09' },
        OUTRO_USUARIO_ID,
      );
      await service.criarConsulta(
        { paciente_cpf: '12345678909' },
        OUTRO_USUARIO_ID,
      );

      const hash1 = (
        prisma.paciente.upsert.mock.calls[0][0] as {
          where: { hash_identidade: string };
        }
      ).where.hash_identidade;
      const hash2 = (
        prisma.paciente.upsert.mock.calls[1][0] as {
          where: { hash_identidade: string };
        }
      ).where.hash_identidade;
      expect(hash1).toBe(hash2);
    });

    it('CPFs DIFERENTES produzem hashes DIFERENTES (não há colisão trivial)', async () => {
      await service.criarConsulta(
        { paciente_cpf: '12345678909' },
        OUTRO_USUARIO_ID,
      );
      await service.criarConsulta(
        { paciente_cpf: '98765432100' },
        OUTRO_USUARIO_ID,
      );

      const hash1 = (
        prisma.paciente.upsert.mock.calls[0][0] as {
          where: { hash_identidade: string };
        }
      ).where.hash_identidade;
      const hash2 = (
        prisma.paciente.upsert.mock.calls[1][0] as {
          where: { hash_identidade: string };
        }
      ).where.hash_identidade;
      expect(hash1).not.toBe(hash2);
    });

    it('sem paciente_cpf, nenhuma chamada a paciente.upsert é feita', async () => {
      await service.criarConsulta({}, OUTRO_USUARIO_ID);
      expect(prisma.paciente.upsert).not.toHaveBeenCalled();
    });
  });

  describe('buscarConsulta() — leitura', () => {
    it('NÃO retorna a consulta de outro usuário (findFirst filtra por usuario_id — cliente não pode ler recurso de terceiro só por conhecer o id)', async () => {
      // Simula o banco: a consulta existe, mas pertence a OUTRO_USUARIO_ID.
      // O service consulta com where: { id, usuario_id: usuarioId } — se o
      // atacante não é o dono, o findFirst (que já filtra por usuario_id)
      // retorna null.
      prisma.consulta.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.buscarConsulta(CONSULTA_DA_VITIMA_ID, USUARIO_ATACANTE_ID),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.consulta.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: CONSULTA_DA_VITIMA_ID,
            usuario_id: USUARIO_ATACANTE_ID,
          }),
        }),
      );
    });

    it('retorna a consulta quando o usuário autenticado é o dono', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });
      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );
      expect(resultado.id).toBe(CONSULTA_DA_VITIMA_ID);
    });

    // RM-43: `buscarConsulta` é reutilizado como o endpoint de detalhe
    // completo para hidratação sob demanda no frontend (recuperação da
    // prescrição real de uma consulta histórica). A resposta precisa
    // expor `Prescricao.medicamentos` (a fonte de verdade real da
    // prescrição — nunca reconstituída de outro lugar) e NUNCA os campos
    // puramente internos do servidor (`usuario_id`, `idempotency_key`,
    // `hash_integridade`) que não agregam valor ao cliente.
    it('expõe os medicamentos REAIS de cada prescrição vinculada (fonte de verdade para recuperação de prescrição — RM-43)', async () => {
      const medicamentosReais = [
        {
          molecula: 'Amoxicilina',
          dose: { valor: 500, unidade: 'mg', frequencia: '3x/dia', via: 'VO' },
          duracao: '7 dias',
        },
      ];
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
        status: 'concluida',
        anamnese: { queixa_principal: 'Febre' },
        criado_em: new Date('2026-01-01'),
        atualizado_em: new Date('2026-01-02'),
        diagnosticos: [],
        prescricoes: [
          {
            id: 'presc-1',
            status: 'emitida',
            medicamentos: medicamentosReais,
            orientacoes: 'Repouso',
            validade_dias: 30,
            diagnostico_id: null,
            criado_em: new Date('2026-01-01'),
            idempotency_key: 'chave-interna-nunca-deve-vazar',
            hash_integridade: 'hash-interno-nunca-deve-vazar',
          },
        ],
      });

      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );

      expect(resultado.prescricoes).toHaveLength(1);
      expect(resultado.prescricoes[0].medicamentos).toEqual(medicamentosReais);
      expect(resultado.prescricoes[0]).not.toHaveProperty('idempotency_key');
      expect(resultado.prescricoes[0]).not.toHaveProperty('hash_integridade');
    });

    it('NUNCA expõe usuario_id/idempotency_key da consulta na resposta (só campos necessários ao cliente)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
        status: 'em_andamento',
        idempotency_key: 'chave-interna-da-consulta',
        diagnosticos: [],
        prescricoes: [],
      });

      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );

      expect(resultado).not.toHaveProperty('usuario_id');
      expect(resultado).not.toHaveProperty('idempotency_key');
    });

    it('consulta sem nenhuma prescrição retorna array vazio real — nunca omitido nem substituído por dado fabricado', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
        status: 'concluida',
        diagnosticos: [],
        prescricoes: [],
      });

      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );

      expect(resultado.prescricoes).toEqual([]);
    });

    // RM-53 (RM41-023): `buscarConsulta` incluía `diagnosticos`/`prescricoes`
    // mas NUNCA `risco_scores` — mesmo depois de o frontend passar a
    // chamar `POST /api/risco`, o risco persistido jamais voltaria na
    // recuperação do detalhe. Ambos os lados (persistir E recuperar)
    // precisam estar corretos para o risco fechar de verdade.
    it('inclui risco_scores no include do Prisma e expõe os campos reais na resposta (RM-53/RM41-023)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
        status: 'concluida',
        diagnosticos: [],
        prescricoes: [],
        risco_scores: [
          {
            id: 'risk-1',
            risco_global: 'intermediario',
            score_global: 42,
            alerta_vermelho: false,
            risco_cardiovascular: { nivel: 'intermediario' },
            risco_renal: { nivel: 'baixo' },
            risco_hemorragico: { nivel: 'baixo' },
            risco_farmacologico: { nivel: 'baixo' },
            risco_interacao: { nivel: 'baixo' },
            risco_terapeutico: { nivel: 'baixo' },
            recomendacoes: ['Monitorar PA'],
            criado_em: new Date('2026-01-01'),
            idempotency_key: 'chave-interna-nunca-deve-vazar',
          },
        ],
      });

      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );

      expect(prisma.consulta.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({ risco_scores: true }),
        }),
      );
      expect(resultado.risco_scores).toHaveLength(1);
      expect(resultado.risco_scores[0].risco_global).toBe('intermediario');
      expect(resultado.risco_scores[0].score_global).toBe(42);
      expect(resultado.risco_scores[0].recomendacoes).toEqual(['Monitorar PA']);
      expect(resultado.risco_scores[0]).not.toHaveProperty('idempotency_key');
    });

    it('consulta sem nenhum risk score retorna array vazio real — nunca omitido nem fabricado (RM-53/RM41-023)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
        status: 'concluida',
        diagnosticos: [],
        prescricoes: [],
        risco_scores: [],
      });

      const resultado = await service.buscarConsulta(
        CONSULTA_DA_VITIMA_ID,
        OUTRO_USUARIO_ID,
      );
      expect(resultado.risco_scores).toEqual([]);
    });
  });

  describe('criarDiagnostico() — escrita vinculada a consulta de terceiro', () => {
    it('rejeita quando a consulta não pertence ao usuário autenticado (ForbiddenException)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.criarDiagnostico(
          { consulta_id: CONSULTA_DA_VITIMA_ID, cid: 'I10', descricao: 'HAS' },
          USUARIO_ATACANTE_ID,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.diagnostico.create).not.toHaveBeenCalled();
    });
  });

  describe('criarPrescricao() — escrita vinculada a consulta de terceiro', () => {
    it('rejeita quando a consulta não pertence ao usuário autenticado (ForbiddenException)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.criarPrescricao(
          {
            consulta_id: CONSULTA_DA_VITIMA_ID,
            medicamentos: [
              {
                molecula: 'Losartana',
                dose: {
                  valor: 50,
                  unidade: UnidadeDose.MG,
                  frequencia: FrequenciaDose.UMA_X_DIA,
                  via: 'VO',
                },
                duracao: '30d',
              },
            ],
          },
          USUARIO_ATACANTE_ID,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.prescricao.create).not.toHaveBeenCalled();
    });
  });

  describe('salvarRiskScore() — vulnerabilidade IDOR corrigida', () => {
    it('REJEITA gravação de risk score em consulta que não pertence ao usuário autenticado (correção da vulnerabilidade: antes gravava sem checar ownership)', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce(null); // consulta não encontrada para este usuário

      await expect(
        service.salvarRiskScore(
          CONSULTA_DA_VITIMA_ID,
          { risco_global: 'alto', score_global: 90 },
          USUARIO_ATACANTE_ID,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.consulta.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: CONSULTA_DA_VITIMA_ID,
            usuario_id: USUARIO_ATACANTE_ID,
          }),
        }),
      );
      expect(prisma.riskScore.create).not.toHaveBeenCalled();
    });

    it('permite gravação quando a consulta pertence ao usuário autenticado', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });

      await service.salvarRiskScore(
        CONSULTA_DA_VITIMA_ID,
        { risco_global: 'alto', score_global: 80 },
        OUTRO_USUARIO_ID,
      );

      expect(prisma.riskScore.create).toHaveBeenCalledTimes(1);
      const callArg = prisma.riskScore.create.mock.calls[0][0] as {
        data: { consulta_id: string };
      };
      expect(callArg.data.consulta_id).toBe(CONSULTA_DA_VITIMA_ID);
    });
  });

  describe('Integridade de persistência — idempotência (nunca duplica por reenvio)', () => {
    it('criarConsulta(): mesma idempotency_key retorna o registro já criado, sem chamar create de novo', async () => {
      const registroExistente = {
        id: 'consulta-ja-criada',
        usuario_id: OUTRO_USUARIO_ID,
        idempotency_key: 'chave-fixa-123',
      };
      prisma.consulta.findUnique.mockResolvedValueOnce(registroExistente);

      const resultado = await service.criarConsulta(
        { idempotency_key: 'chave-fixa-123' },
        OUTRO_USUARIO_ID,
      );

      expect(resultado).toMatchObject(registroExistente);
      expect(prisma.consulta.create).not.toHaveBeenCalled();
    });

    it('criarConsulta(): idempotency_key pertencente a outro usuário é rejeitada (nunca retorna o registro de outro dono)', async () => {
      prisma.consulta.findUnique.mockResolvedValueOnce({
        id: 'consulta-de-outro',
        usuario_id: OUTRO_USUARIO_ID,
        idempotency_key: 'chave-roubada',
      });

      await expect(
        service.criarConsulta(
          { idempotency_key: 'chave-roubada' },
          USUARIO_ATACANTE_ID,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.consulta.create).not.toHaveBeenCalled();
    });

    it('criarPrescricao(): reenvio com a mesma idempotency_key NUNCA cria uma segunda prescrição (retry seguro)', async () => {
      prisma.consulta.findFirst.mockResolvedValue({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });
      const dto = {
        consulta_id: CONSULTA_DA_VITIMA_ID,
        medicamentos: [
          {
            molecula: 'Losartana',
            dose: {
              valor: 50,
              unidade: UnidadeDose.MG,
              frequencia: FrequenciaDose.UMA_X_DIA,
              via: 'VO',
            },
            duracao: '30d',
          },
        ],
        idempotency_key: 'rx-idem-key-abc',
      };

      // 1ª tentativa: cria normalmente.
      const primeira = await service.criarPrescricao(dto, OUTRO_USUARIO_ID);
      expect(prisma.prescricao.create).toHaveBeenCalledTimes(1);

      // Simula o banco já tendo o registro (o que a 1ª chamada real teria persistido).
      prisma.prescricao.findUnique.mockResolvedValueOnce({
        id: 'presc-1',
        consulta_id: CONSULTA_DA_VITIMA_ID,
        idempotency_key: 'rx-idem-key-abc',
      });

      // 2ª tentativa (retry — timeout/falha de rede na 1ª resposta): mesma chave.
      const segunda = await service.criarPrescricao(dto, OUTRO_USUARIO_ID);

      expect(prisma.prescricao.create).toHaveBeenCalledTimes(1); // NÃO chamou create de novo
      expect(segunda.id).toBe(primeira.id);
    });

    it('criarDiagnostico(): reenvio com a mesma idempotency_key não duplica', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });
      prisma.diagnostico.findUnique.mockResolvedValueOnce({
        id: 'diag-existente',
        consulta_id: CONSULTA_DA_VITIMA_ID,
        idempotency_key: 'diag-idem-key',
      });

      const resultado = await service.criarDiagnostico(
        {
          consulta_id: CONSULTA_DA_VITIMA_ID,
          cid: 'I10',
          descricao: 'HAS',
          idempotency_key: 'diag-idem-key',
        },
        OUTRO_USUARIO_ID,
      );

      expect(resultado.id).toBe('diag-existente');
      expect(prisma.diagnostico.create).not.toHaveBeenCalled();
    });

    it('salvarRiskScore(): reenvio com a mesma idempotency_key não duplica', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });
      prisma.riskScore.findUnique.mockResolvedValueOnce({
        id: 'risk-existente',
        consulta_id: CONSULTA_DA_VITIMA_ID,
        idempotency_key: 'risk-idem-key',
      });

      const resultado = await service.salvarRiskScore(
        CONSULTA_DA_VITIMA_ID,
        { risco_global: 'alto', score_global: 80 },
        OUTRO_USUARIO_ID,
        'risk-idem-key',
      );

      expect(resultado.id).toBe('risk-existente');
      expect(prisma.riskScore.create).not.toHaveBeenCalled();
    });

    it('sem idempotency_key nenhuma (campo ausente): comportamento normal, sem checagem de duplicata', async () => {
      prisma.consulta.findFirst.mockResolvedValueOnce({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });

      await service.criarDiagnostico(
        { consulta_id: CONSULTA_DA_VITIMA_ID, cid: 'I10', descricao: 'HAS' },
        OUTRO_USUARIO_ID,
      );

      expect(prisma.diagnostico.findUnique).not.toHaveBeenCalled();
      expect(prisma.diagnostico.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('listarConsultas() — nunca vaza dados de outro usuário', () => {
    it('sempre filtra por usuario_id do chamador, independentemente de qualquer parâmetro', async () => {
      prisma.consulta.count.mockResolvedValueOnce(0);
      prisma.consulta.findMany.mockResolvedValueOnce([]);
      await service.listarConsultas(USUARIO_ATACANTE_ID, 1, 20);
      expect(prisma.consulta.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ usuario_id: USUARIO_ATACANTE_ID }),
        }),
      );
    });
  });

  describe('Corrida em idempotency_key — regressão PERSIST-01', () => {
    function p2002(): Prisma.PrismaClientKnownRequestError {
      return new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`idempotency_key`)',
        { code: 'P2002', clientVersion: '7.8.0' },
      );
    }

    it('criarConsulta(): create() colide com P2002 (corrida) → retorna o registro que a outra requisição concorrente criou, em vez de propagar 500', async () => {
      const registroDaConcorrente = {
        id: 'consulta-criada-pela-concorrente',
        usuario_id: OUTRO_USUARIO_ID,
        idempotency_key: 'chave-corrida',
      };
      prisma.consulta.create.mockRejectedValueOnce(p2002());
      prisma.consulta.findUnique
        .mockResolvedValueOnce(null) // 1ª checagem (antes do create) — ainda não existe
        .mockResolvedValueOnce(registroDaConcorrente); // após P2002 — a concorrente já criou

      const resultado = await service.criarConsulta(
        { idempotency_key: 'chave-corrida' },
        OUTRO_USUARIO_ID,
      );

      expect(resultado).toMatchObject(registroDaConcorrente);
    });

    it('criarPrescricao(): create() colide com P2002 → retorna o registro existente em vez de lançar', async () => {
      prisma.consulta.findFirst.mockResolvedValue({
        id: CONSULTA_DA_VITIMA_ID,
        usuario_id: OUTRO_USUARIO_ID,
      });
      const registroDaConcorrente = {
        id: 'prescricao-criada-pela-concorrente',
        consulta_id: CONSULTA_DA_VITIMA_ID,
        idempotency_key: 'chave-corrida-presc',
      };
      prisma.prescricao.create.mockRejectedValueOnce(p2002());
      prisma.prescricao.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(registroDaConcorrente);

      const resultado = await service.criarPrescricao(
        {
          consulta_id: CONSULTA_DA_VITIMA_ID,
          medicamentos: [
            {
              molecula: 'Losartana',
              dose: {
                valor: 50,
                unidade: UnidadeDose.MG,
                frequencia: FrequenciaDose.UMA_X_DIA,
                via: 'VO',
              },
              duracao: '30d',
            },
          ],
          idempotency_key: 'chave-corrida-presc',
        },
        OUTRO_USUARIO_ID,
      );

      expect(resultado).toMatchObject(registroDaConcorrente);
    });

    it('erro P2002 SEM um registro correspondente encontrado depois (cenário diferente, não é a corrida esperada) ainda propaga o erro — nunca engole silenciosamente', async () => {
      prisma.consulta.create.mockRejectedValueOnce(p2002());
      prisma.consulta.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null); // mesmo após P2002, nada encontrado

      await expect(
        service.criarConsulta(
          { idempotency_key: 'chave-inexplicavel' },
          OUTRO_USUARIO_ID,
        ),
      ).rejects.toThrow();
    });

    it('erros que NÃO são P2002 (ex.: falha transitória de conexão) continuam propagando normalmente, sem tentar reidratar via idempotency_key', async () => {
      prisma.consulta.create.mockRejectedValueOnce(new Error('ECONNRESET'));

      await expect(
        service.criarConsulta(
          { idempotency_key: 'chave-qualquer' },
          OUTRO_USUARIO_ID,
        ),
      ).rejects.toThrow('ECONNRESET');
    });
  });
});

// ============================================================
// buscarRWE() — auditoria de fronteira demo vs. real (RM dedicada,
// posterior à RM-64/RM-59)
//
// Contexto: `frontend/src/lib/rwe-engine.ts` (consumido por `/rwe`, já
// classificado `demonstracao` na RM-59) gera estatísticas de Real World
// Evidence inteiramente FABRICADAS (gerador pseudoaleatório determinístico).
// Este endpoint (`GET /api/rwe/:cid` → `buscarRWE()`) é um caminho
// COMPLETAMENTE SEPARADO e real, apoiado na tabela `RWE` do Postgres — mas
// não é chamado por nenhuma página hoje (confirmado por grep:
// `consultaApi.buscarRWE` só aparece em teste de fallback do api-client,
// nunca em um componente React) e a tabela nunca é populada por
// `prisma/seed.ts`.
//
// Este teste documenta e trava esse comportamento: `buscarRWE()` é um
// PASS-THROUGH puro do Prisma via cache — nunca fabrica, nunca preenche
// lacunas, nunca inventa estatística quando a tabela está vazia. Se algum
// dia `/rwe` for reconectado a este endpoint real (RM futura), este teste
// garante que a função em si continua honesta — nenhuma estatística
// aparece a menos que exista uma linha real na tabela `RWE`.
// ============================================================
describe('ConsultaService.buscarRWE() — nunca fabrica estatística de RWE (pass-through puro do Prisma)', () => {
  let service: ConsultaService;
  let prisma: { rWE: { findMany: jest.Mock } };
  let cache: { key: jest.Mock; getOrSet: jest.Mock };

  beforeEach(async () => {
    prisma = { rWE: { findMany: jest.fn() } };
    cache = {
      key: jest.fn((...parts: string[]) => parts.join(':')),
      // Simula cache miss real: sempre executa o factory (a mesma query
      // real que rodaria em produção na ausência de cache quente).
      getOrSet: jest.fn(async (_key: string, factory: () => Promise<unknown>) =>
        factory(),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsultaService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: cache },
        {
          provide: AuditService,
          useValue: { registrarAuditoria: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn(() => undefined) },
        },
      ],
    }).compile();

    service = module.get(ConsultaService);
  });

  it('tabela RWE vazia para o CID (comportamento real hoje — prisma/seed.ts nunca a popula) → retorna [] — nunca fabrica uma estatística de fallback', async () => {
    prisma.rWE.findMany.mockResolvedValue([]);
    const resultado = await service.buscarRWE('I10');
    expect(resultado).toEqual([]);
  });

  it('consulta o Prisma filtrando pelo CID exato e ordenando por criado_em desc — nunca por outro critério que pudesse priorizar um resultado "mais favorável"', async () => {
    prisma.rWE.findMany.mockResolvedValue([]);
    await service.buscarRWE('E11');
    expect(prisma.rWE.findMany).toHaveBeenCalledWith({
      where: { cid: 'E11' },
      orderBy: { criado_em: 'desc' },
    });
  });

  it('quando existem linhas reais na tabela, retorna exatamente o que o Prisma devolveu — nenhum campo é recalculado, arredondado "para melhor" ou substituído', async () => {
    const linhaReal = {
      id: 'rwe-1',
      cid: 'I10',
      total_casos: 42,
      taxa_sucesso: 0.71,
      mortalidade: 0.02,
    };
    prisma.rWE.findMany.mockResolvedValue([linhaReal]);
    const resultado = await service.buscarRWE('I10');
    expect(resultado).toEqual([linhaReal]);
  });
});
