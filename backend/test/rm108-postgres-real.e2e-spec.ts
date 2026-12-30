/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment -- `res.body` do supertest é `any`; os asserts checam a resposta real. */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { authenticator } from 'otplib';
import request from 'supertest';
import { App } from 'supertest/types';
import { AuthModule } from '../src/auth/auth.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { AuditModule } from '../src/modules/audit/audit.module';
import { CacheModule } from '../src/modules/cache/cache.module';
import { ConsultaModule } from '../src/modules/consulta/consulta.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

// RM-108 — contrato novo da API contra PostgreSQL real. Sem DATABASE_URL é pulada; no CI, scripts/exigir-suites.mjs falha se isso acontecer.
const describeOuSkip = process.env.DATABASE_URL ? describe : describe.skip;

jest.setTimeout(60_000);

describeOuSkip('RM-108 — API contra PostgreSQL real', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const lote = Date.now().toString(36);
  const crm = String(Math.floor(Math.random() * 9e8) + 1e8);
  const SENHA = 'SenhaForte123!';
  let admin: string;
  let medico: { id: string; token: string; refresh: string; email: string };

  const http = () => request(app.getHttpServer());
  const post = (rota: string, token: string, corpo: object = {}) =>
    http().post(rota).set('Authorization', `Bearer ${token}`).send(corpo);
  const get = (rota: string, token: string) =>
    http().get(rota).set('Authorization', `Bearer ${token}`);
  const registrar = (email: string, uf: string, numero = crm) =>
    http()
      .post('/auth/register')
      .send({ nome: 'Ana Souza', email, senha: SENHA, crm: numero, uf });
  const login = (email: string, senha = SENHA, mfa_code?: string) =>
    http().post('/auth/login').send({ email, senha, mfa_code });

  const medicamentos = [
    {
      molecula: 'Losartana',
      dose: { valor: 50, unidade: 'mg', frequencia: '1x/dia', via: 'VO' },
      duracao: '30 dias',
    },
  ];
  const documento = {
    tipo: 'simples',
    data_emissao: '2026-12-29T12:00:00.000Z',
    paciente: { nome: 'Paciente Sigiloso', cpf: '529.982.247-25' },
    medico: { nome: 'Ana Souza', crm, uf: 'SP' },
    itens: [
      {
        medicamento: 'Losartana 50 mg',
        posologia: '1 comprimido pela manhã',
        quantidade: '30 comprimidos',
      },
    ],
  };
  const novaConsulta = async () =>
    (
      await post('/api/consulta', medico.token, {
        paciente_nome: 'Paciente Sigiloso',
      }).expect(201)
    ).body.id as string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        CacheModule,
        AuthModule,
        AuditModule,
        ConsultaModule,
      ],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    prisma = app.get(PrismaService);

    const contaAdmin = `admin-${lote}@x.com`;
    const a = await registrar(
      contaAdmin,
      'AC',
      String(Math.floor(Math.random() * 9e8) + 1e8),
    ).expect(201);
    await prisma.usuario.update({
      where: { email: contaAdmin },
      data: { perfil: 'ADMIN', status_cadastro: 'aprovado' },
    });
    admin = a.body.access_token;

    const email = `medico-${lote}@x.com`;
    const r = await registrar(email, 'SP').expect(201);
    const me = await get('/auth/me', r.body.access_token as string).expect(200);
    medico = {
      id: me.body.id,
      email,
      token: r.body.access_token,
      refresh: r.body.refresh_token,
    };
    expect(me.body).toMatchObject({
      status_cadastro: 'pendente',
      pode_emitir: false,
      medico: { nome: 'Ana Souza', crm, uf: 'SP' },
    });
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('G9-37: mesmo número em outra UF é aceito; mesmo CRM/UF responde 409, inclusive em corrida', async () => {
    await registrar(`rj-${lote}@x.com`, 'RJ').expect(201);
    await registrar(`dup-${lote}@x.com`, 'SP', `0${crm}`).expect(409);
    const rs = await Promise.all(
      [1, 2, 3].map((i) => registrar(`corrida${i}-${lote}@x.com`, 'BA')),
    );
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it('G9-17: conta pendente salva rascunho, não emite; o administrador aprova e ela passa a emitir', async () => {
    const consulta_id = await novaConsulta();
    const corpo = { consulta_id, medicamentos };
    const rascunho = await post('/api/prescricao', medico.token, corpo).expect(
      201,
    );
    expect(rascunho.body.status).toBe('rascunho');
    const negado = await post('/api/prescricao', medico.token, {
      ...corpo,
      status: 'finalizada',
      documento,
    }).expect(403);
    expect(negado.body.codigo).toBe('CADASTRO_PENDENTE');

    await get('/auth/admin/usuarios', medico.token).expect(403);
    const fila = await get('/auth/admin/usuarios?limite=100', admin).expect(
      200,
    );
    expect(
      (fila.body.usuarios as { id: string; medico: object }[]).find(
        (u) => u.id === medico.id,
      )?.medico,
    ).toMatchObject({ crm, uf: 'SP' });
    await post(`/auth/admin/usuarios/${medico.id}/avaliar`, admin, {
      decisao: 'aprovado',
      motivo: 'Conferido na busca do CFM',
    }).expect(200);

    const url = `/api/prescricao/${rascunho.body.id}/emitir`;
    const e = await post(url, medico.token, { documento }).expect(200);
    expect(e.body).toMatchObject({
      status: 'finalizada',
      integridade: 'valida',
      documento,
    });
    await post(url, medico.token, { documento }).expect(200);
    await post(url, medico.token, {
      documento: { ...documento, tipo: 'especial_branca' },
    }).expect(409);
    const c = await get(`/api/consulta/${consulta_id}`, medico.token);
    expect(c.body.status).toBe('concluida');
  });

  it('G9-14/G9-40: nome e documento voltam ao dono e ficam cifrados no banco; adulteração é detectada', async () => {
    const consulta_id = await novaConsulta();
    const corpo = {
      consulta_id,
      medicamentos,
      status: 'finalizada',
      documento,
      idempotency_key: `rm108-${lote}-emissao`,
      alertas_justificados: [
        {
          gravidade: 'grave',
          mensagem: 'Interação',
          justificativa: 'Benefício supera o risco',
        },
      ],
    };
    const rs = await Promise.all(
      Array.from({ length: 8 }, () =>
        post('/api/prescricao', medico.token, corpo),
      ),
    );
    expect(new Set(rs.map((r) => r.status))).toEqual(new Set([201]));
    expect(new Set(rs.map((r) => r.body.id as string)).size).toBe(1);
    await post('/api/prescricao', medico.token, {
      ...corpo,
      documento: { ...documento, data_emissao: 'outra' },
    }).expect(409);

    const lista = await get('/api/consultas', medico.token).expect(200);
    expect(lista.body.consultas[0].paciente_nome).toBe('Paciente Sigiloso');
    const bruto = JSON.stringify([
      await prisma.consulta.findUnique({ where: { id: consulta_id } }),
      await prisma.prescricao.findMany({ where: { consulta_id } }),
      await prisma.auditoria.findMany({ where: { usuario_id: medico.id } }),
    ]);
    expect(bruto).not.toContain('Sigiloso');
    expect(bruto).not.toContain('529.982');

    const id = rs[0].body.id as string;
    const lida = await get(`/api/prescricao/${id}`, medico.token).expect(200);
    expect(lida.body).toMatchObject({
      integridade: 'valida',
      alertas_justificados: corpo.alertas_justificados,
    });
    await get(`/api/prescricao/${id}`, admin).expect(404);
    await prisma.prescricao.update({
      where: { id },
      data: { validade_dias: 99 },
    });
    const adulterada = await get(`/api/prescricao/${id}`, medico.token);
    expect(adulterada.body.integridade).toBe('invalida');
  });

  it('G9-39: retificar cancela a anterior uma única vez; cancelar guarda o motivo', async () => {
    const consulta_id = await novaConsulta();
    const base = { consulta_id, medicamentos, status: 'finalizada', documento };
    const p1 = await post('/api/prescricao', medico.token, base).expect(201);
    await post('/api/prescricao', medico.token, {
      ...base,
      substitui_id: p1.body.id,
    }).expect(400);
    const troca = {
      ...base,
      substitui_id: p1.body.id as string,
      motivo_substituicao: 'Dose corrigida',
    };
    const rs = await Promise.all([
      post('/api/prescricao', medico.token, troca),
      post('/api/prescricao', medico.token, troca),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    const nova = rs.find((r) => r.status === 201)!.body;
    expect(nova.versao).toBe(2);
    const antiga = await get(`/api/prescricao/${p1.body.id}`, medico.token);
    expect(antiga.body).toMatchObject({
      status: 'cancelada',
      substituida_por_id: nova.id,
    });
    for (let i = 0; i < 2; i++) {
      const c = await post(
        `/api/prescricao/${nova.id}/cancelar`,
        medico.token,
        { motivo: 'Paciente alérgico' },
      ).expect(200);
      expect(c.body.cancelamento_motivo).toBe('Paciente alérgico');
    }
  });

  it('G9-16: o objeto completo do motor de risco é aceito e recuperado', async () => {
    const consulta_id = await novaConsulta();
    const dim = { nivel: 'alto', score: 60, fatores: ['x'], acoes: [] };
    await post('/api/risco', medico.token, {
      consulta_id,
      score: {
        timestamp: new Date().toISOString(),
        risco_global: 'alto',
        score_global: 61.5,
        alerta_vermelho: true,
        justificativa_global: 'Dimensão renal',
        recomendacoes_prioritarias: ['Ajustar dose'],
        risco_renal: dim,
        risco_cardiovascular: dim,
      },
    }).expect(200);
    const c = await get(`/api/consulta/${consulta_id}`, medico.token);
    expect(c.body.risco_scores[0]).toMatchObject({
      alerta_vermelho: true,
      justificativa_global: 'Dimensão renal',
    });
  });

  it('G9-43: CPF inválido é recusado; sem idade/sexo o paciente fica nulo e pode ser completado', async () => {
    await post('/api/consulta', medico.token, {
      paciente_cpf: '529.982.247-26',
    }).expect(400);
    const criar = async (anamnese?: object) =>
      (
        await post('/api/consulta', medico.token, {
          paciente_cpf: '529.982.247-25',
          anamnese,
        }).expect(201)
      ).body.paciente_id as string;
    const id = await criar();
    const ler = () => prisma.paciente.findUnique({ where: { id } });
    expect(await ler()).toMatchObject({ idade: null, sexo: null });
    expect(await criar({ idade: 50, sexo: 'F' })).toBe(id);
    expect(await ler()).toMatchObject({ idade: 50, sexo: 'F' });
  });

  it('G9-38: oito renovações simultâneas do mesmo token geram UM par e não derrubam a sessão', async () => {
    const rs = await Promise.all(
      Array.from({ length: 8 }, () =>
        http().post('/auth/refresh').send({ refresh_token: medico.refresh }),
      ),
    );
    const ok = rs.filter((r) => r.status === 200);
    expect(ok).toHaveLength(1);
    for (const r of rs.filter((x) => x.status !== 200))
      expect(r.body.codigo).toBe('REFRESH_JA_RENOVADO');
    medico.token = ok[0].body.access_token;
    medico.refresh = ok[0].body.refresh_token;
    const seguinte = await http()
      .post('/auth/refresh')
      .send({ refresh_token: medico.refresh })
      .expect(200);
    medico.refresh = seguinte.body.refresh_token;
  });

  it('G9-34/G9-35: leitura deixa rastro, só ADMIN/AUDITOR consulta, e a cadeia acusa alteração', async () => {
    await get('/api/auditoria', medico.token).expect(403);
    const trilha = await get(
      `/api/auditoria?usuario_id=${medico.id}&tipo=consulta_visualizada`,
      admin,
    ).expect(200);
    expect(trilha.body.total).toBeGreaterThan(0);
    const url = `/api/auditoria/verificar?usuario_id=${medico.id}`;
    expect((await get(url, admin).expect(200)).body).toMatchObject({
      integra: true,
      falha: null,
    });
    const alvo = await prisma.auditoria.findFirstOrThrow({
      where: { usuario_id: medico.id, cadeia_seq: 2 },
    });
    await prisma.auditoria.update({
      where: { id: alvo.id },
      data: { acao: 'adulterada' },
    });
    expect((await get(url, admin)).body).toMatchObject({
      integra: false,
      falha: { id: alvo.id },
    });
  });

  it('G9-41: troca de senha encerra as outras sessões; redefinição pelo administrador obriga a trocar', async () => {
    const antigo = medico.refresh;
    await post('/auth/trocar-senha', medico.token, {
      senha_atual: 'errada-errada',
      nova_senha: 'OutraSenha456!',
    }).expect(400);
    await post('/auth/trocar-senha', medico.token, {
      senha_atual: SENHA,
      nova_senha: 'OutraSenha456!',
    }).expect(200);
    await http()
      .post('/auth/refresh')
      .send({ refresh_token: antigo })
      .expect(401);
    await login(medico.email).expect(401);

    const r = await post(
      `/auth/admin/usuarios/${medico.id}/redefinir-senha`,
      admin,
      { motivo: 'Identidade confirmada por telefone' },
    ).expect(200);
    const temporaria = r.body.senha_temporaria as string;
    const l = await login(medico.email, temporaria).expect(200);
    expect(l.body.deve_trocar_senha).toBe(true);
    const bloqueado = await get(
      '/api/consultas',
      l.body.access_token as string,
    ).expect(403);
    expect(bloqueado.body.codigo).toBe('TROCA_SENHA_OBRIGATORIA');
    const t = await post('/auth/trocar-senha', l.body.access_token as string, {
      senha_atual: temporaria,
      nova_senha: SENHA,
    }).expect(200);
    medico.token = t.body.access_token;
    await get('/api/consultas', medico.token).expect(200);
  });

  it('G9-18/G9-47: MFA exige senha para ativar, código no login, e o código não vale duas vezes', async () => {
    await post('/auth/mfa/setup', medico.token, { senha: 'nao-e-esta' }).expect(
      400,
    );
    const s = await post('/auth/mfa/setup', medico.token, {
      senha: SENHA,
    }).expect(201);
    const segredo = s.body.secret_base32 as string;
    const codigo = authenticator.generate(segredo);
    await post('/auth/mfa/ativar', medico.token, { code: codigo }).expect(200);
    expect((await login(medico.email).expect(401)).body.codigo).toBe(
      'MFA_OBRIGATORIO',
    );
    expect(
      (await login(medico.email, SENHA, codigo).expect(401)).body.codigo,
    ).toBe('MFA_INVALIDO');
    // Código da janela seguinte (tolerância de ±30 s): ainda não usado.
    const proximo = authenticator
      .clone({ epoch: Date.now() + 30_000 })
      .generate(segredo);
    await login(medico.email, SENHA, proximo).expect(200);
  });

  it('G9-42/G9-46: bloqueio por conta vale também para e-mail inexistente, com a mesma resposta', async () => {
    for (const email of [`rj-${lote}@x.com`, `ninguem-${lote}@x.com`]) {
      for (let i = 0; i < 5; i++) {
        const r = await login(email, 'senha-errada').expect(401);
        expect(r.body.message).toBe('Credenciais inválidas');
      }
      const b = await login(email, SENHA).expect(429);
      expect(b.body.codigo).toBe('CONTA_BLOQUEADA_TEMPORARIAMENTE');
    }
  }, 60_000);
});
