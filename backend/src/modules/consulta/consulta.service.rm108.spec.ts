import { Prisma, Prescricao } from '@prisma/client';
import { completarPrismaMock } from '../../../test/support/completar-prisma-mock';
import {
  CriarPrescricaoDto,
  DocumentoEmitidoDto,
  EmitirPrescricaoDto,
} from './dto/consulta.dto';
import { ConsultaService } from './consulta.service';

const EU = 'usuario-1';
const documento = {
  tipo: 'simples',
  data_emissao: '2026-12-29',
  paciente: { nome: 'Paciente Sigiloso' },
  medico: { nome: 'Ana', crm: '1' },
  itens: [{ medicamento: 'Losartana 50 mg', posologia: '1x ao dia' }],
} as DocumentoEmitidoDto;
const base = {
  consulta_id: 'c1',
  medicamentos: [{ molecula: 'Losartana', duracao: '30 dias' }],
} as CriarPrescricaoDto;
const emitida = {
  ...base,
  status: 'finalizada',
  documento,
} as CriarPrescricaoDto;

/** Prisma em memória, só com o que o serviço usa: o que é gravado é o que é lido de volta. */
function montar() {
  const linhas: Prescricao[] = [];
  const consulta: Record<string, unknown> = {
    id: 'c1',
    usuario_id: EU,
    status: 'em_andamento',
    paciente_nome_cifrado: null,
  };
  const registrarAuditoria = jest.fn().mockResolvedValue(undefined);
  const prisma = completarPrismaMock({
    consulta: {
      findFirst: jest.fn(() =>
        Promise.resolve({ ...consulta, prescricoes: linhas }),
      ),
      findUniqueOrThrow: jest.fn(() => Promise.resolve({ ...consulta })),
      findMany: jest.fn(() => Promise.resolve([{ ...consulta }])),
      count: jest.fn().mockResolvedValue(1),
      updateMany: jest.fn(({ data }: { data: object }) => {
        for (const [k, v] of Object.entries(data))
          if (v !== undefined) consulta[k] = v;
        return Promise.resolve({ count: 1 });
      }),
    },
    prescricao: {
      create: jest.fn(({ data }: { data: Partial<Prescricao> }) => {
        const p = {
          id: `p${linhas.length + 1}`,
          status: 'rascunho',
          versao: 1,
          criado_em: new Date(),
          orientacoes: null,
          diagnostico_id: null,
          ...data,
        } as Prescricao;
        linhas.push(p);
        return Promise.resolve({ ...p });
      }),
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(linhas.find((p) => p.id === where.id) ?? null),
      ),
      findUnique: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string; status: string | { not: string } };
          data: object;
        }) => {
          const p = linhas.find(
            (x) =>
              x.id === where.id &&
              (typeof where.status === 'string'
                ? x.status === where.status
                : x.status !== where.status.not),
          );
          if (p) Object.assign(p, data);
          return Promise.resolve({ count: p ? 1 : 0 });
        },
      ),
    },
  });
  const service = new ConsultaService(
    prisma as never,
    {} as never,
    { registrarAuditoria } as never,
    { get: () => 'ab'.repeat(32) } as never,
  );
  return { service, linhas, consulta, prisma, registrarAuditoria };
}

describe('ConsultaService — RM-108', () => {
  it('G9-40: emite, guarda o documento cifrado, conclui a consulta e devolve o conteúdo íntegro', async () => {
    const { service, linhas, consulta, registrarAuditoria } = montar();
    const r = await service.criarPrescricao(emitida, EU);
    expect(r).toMatchObject({
      status: 'finalizada',
      documento,
      integridade: 'valida',
    });
    expect(r).not.toHaveProperty('documento_cifrado');
    expect(JSON.stringify(linhas)).not.toContain('Sigiloso');
    expect(consulta.status).toBe('concluida');
    const lida = await service.buscarPrescricao('p1', EU);
    expect(lida).toMatchObject({ consulta_id: 'c1', integridade: 'valida' });
    expect(registrarAuditoria).toHaveBeenLastCalledWith(
      expect.objectContaining({ tipo: 'prescricao_visualizada' }),
    );
  });

  it('acusa conteúdo alterado, documento ilegível e registro antigo sem assinatura', async () => {
    const { service, linhas } = montar();
    await service.criarPrescricao(emitida, EU);
    const original = { ...linhas[0] };
    const integridade = async () =>
      (await service.buscarPrescricao('p1', EU)).integridade;
    linhas[0].validade_dias = 90;
    expect(await integridade()).toBe('invalida');
    Object.assign(linhas[0], original, { documento_cifrado: 'v1:lixo' });
    expect(await integridade()).toBe('invalida');
    Object.assign(linhas[0], {
      documento_cifrado: null,
      hash_integridade: 'sha-antigo',
    });
    expect(await integridade()).toBe('nao_verificavel');
  });

  it('recusa documento em rascunho, itens divergentes e recurso inexistente', async () => {
    const { service } = montar();
    await expect(
      service.criarPrescricao({ ...base, documento }, EU),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.criarPrescricao(
        { ...emitida, documento: { ...documento, itens: [] } },
        EU,
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(service.buscarPrescricao('nao', EU)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('emitir rascunho: repetir com o mesmo documento é inofensivo; com outro é conflito', async () => {
    const { service, prisma } = montar();
    await service.criarPrescricao(base, EU);
    const dto = {
      documento,
      alertas_justificados: [
        { gravidade: 'grave', mensagem: 'm', justificativa: 'j' },
      ],
    } as EmitirPrescricaoDto;
    const r = await service.emitirPrescricao('p1', dto, EU);
    expect(r).toMatchObject({
      status: 'finalizada',
      integridade: 'valida',
      alertas_justificados: dto.alertas_justificados,
    });
    await expect(
      service.emitirPrescricao('p1', dto, EU),
    ).resolves.toMatchObject({ id: 'p1' });
    await expect(
      service.emitirPrescricao(
        'p1',
        { documento: { ...documento, tipo: 'outro' } },
        EU,
      ),
    ).rejects.toMatchObject({ status: 409 });

    // Corrida: outra requisição emitiu entre a leitura e a gravação.
    await service.criarPrescricao(base, EU);
    prisma.prescricao.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.emitirPrescricao('p2', { documento }, EU),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('G9-39: retificar cancela a anterior e aumenta a versão; a segunda tentativa é conflito', async () => {
    const { service, linhas, prisma } = montar();
    await service.criarPrescricao(emitida, EU);
    const troca = {
      ...emitida,
      substitui_id: 'p1',
      motivo_substituicao: 'Dose corrigida',
    };
    expect(await service.criarPrescricao(troca, EU)).toMatchObject({
      versao: 2,
      substitui_id: 'p1',
    });
    expect(linhas[0]).toMatchObject({
      status: 'cancelada',
      cancelamento_motivo: 'Substituída por p2: Dose corrigida',
    });
    await expect(service.criarPrescricao(troca, EU)).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      service.criarPrescricao({ ...troca, substitui_id: 'de-outro' }, EU),
    ).rejects.toMatchObject({ status: 403 });

    // Corridas: a anterior foi cancelada depois da leitura; ou o índice único já tem a substituta.
    prisma.prescricao.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.criarPrescricao({ ...troca, substitui_id: 'p2' }, EU),
    ).rejects.toMatchObject({ status: 409 });
    prisma.prescricao.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target: ['substitui_id'] },
      }),
    );
    await expect(
      service.criarPrescricao({ ...troca, substitui_id: 'p2' }, EU),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('cancelar guarda o motivo e audita uma única vez', async () => {
    const { service, registrarAuditoria } = montar();
    await service.criarPrescricao(emitida, EU);
    registrarAuditoria.mockClear();
    for (let i = 0; i < 2; i++)
      expect(
        await service.cancelarPrescricao('p1', 'Paciente alérgico', EU),
      ).toMatchObject({
        status: 'cancelada',
        cancelamento_motivo: 'Paciente alérgico',
        integridade: 'valida',
      });
    expect(registrarAuditoria).toHaveBeenCalledTimes(1);
  });

  it('G9-14: o nome fica cifrado, volta em todas as leituras e nunca vai para a auditoria', async () => {
    const { service, consulta, prisma, registrarAuditoria } = montar();
    const nome = { paciente_nome: 'Paciente Sigiloso' };
    expect(
      await service.atualizarConsulta(
        'c1',
        { ...nome, status: 'concluida' },
        EU,
      ),
    ).toMatchObject(nome);
    expect(JSON.stringify(consulta)).not.toContain('Sigiloso');
    expect((await service.listarConsultas(EU)).consultas[0]).toMatchObject(
      nome,
    );
    expect(await service.buscarConsulta('c1', EU)).toMatchObject(nome);
    const [item] = await service.buscarTimeline(EU);
    expect(item).toMatchObject(nome);
    expect(item).not.toHaveProperty('usuario_id');
    expect(JSON.stringify(registrarAuditoria.mock.calls)).not.toContain(
      'Sigiloso',
    );

    consulta.paciente_nome_cifrado = 'v1:ilegivel';
    expect((await service.listarConsultas(EU)).consultas[0]).toMatchObject({
      paciente_nome: null,
    });
    await expect(service.atualizarConsulta('c1', {}, EU)).rejects.toMatchObject(
      { status: 400 },
    );
    prisma.consulta.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.atualizarConsulta('de-outro', nome, EU),
    ).rejects.toMatchObject({ status: 404 });
  });
});
