// RM-108 — Fluxo de prescrição e receita: um bloco por achado da auditoria (G9).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';

const h = vi.hoisted(() => ({ app: {} as Record<string, unknown>, dispatch: vi.fn() }));
vi.mock('@/lib/store', async (orig) => ({ ...(await orig<typeof import('@/lib/store')>()), useApp: () => h.app }));
vi.setConfig({ testTimeout: 30000 });
vi.mock('next/navigation', () => ({ usePathname: () => '/prescricao-rapida', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

import PrescricaoRapida from '@/app/prescricao-rapida/page';
import { PrescriptionPanel } from '@/components/modules/PrescriptionPanel';
import { TherapeuticPanel } from '@/components/modules/TherapeuticPanel';
import { PrescriptionPrintPreview, BotaoReceita } from '@/components/modules/PrescriptionPrintPreview';
import { executarSincronizacaoConsulta } from '@/lib/store';
import { carregarConfig, CONFIG_PADRAO, salvarConfig } from '@/lib/receita-config';
import { classificarReceita } from '@/lib/receita-controle';
import { calcularQuantidade, documentoImprimivel, documentoParaImpressao, montarDocumentoEmitido, quantidadeComExtenso, separarDocumentos, validarReceita, type ReceitaItem } from '@/lib/receita';
import { contextoDeSeguranca, motivoParaNaoPreencher, motivosContra, posologiaEmAberto, verificarPrescricao } from '@/lib/receita-fluxo';
import { runSafetyCheck } from '@/lib/safety-rules';
import { getTherapeuticForCondition } from '@/lib/clinical-therapeutics';
import type { Anamnesis, Consultation, Prescription, TherapeuticSuggestion } from '@/lib/types';

const MEDICO = { nome: 'Dra. Teste', crm: '12345', uf: 'SP', especialidade: 'Clínica Médica', endereco: 'Rua Um, 10', telefone: '11 5555-0000' };
const PACIENTE = { nome: 'Maria Teste', idade: '45 anos', sexo: 'Feminino', diagnostico: '', cpf: '529.982.247-25', endereco: 'Rua Dois, 20' };
const ANAMNESE = { idade: 45, sexo: 'F', alergias: [], alergias_status: 'sem_alergias_conhecidas', medicamentos_em_uso: [], comorbidades: [], funcao_renal: {}, funcao_hepatica: {}, laboratorio: {}, sinais_vitais: {}, habitos_vida: {}, gestante: false, lactante: false } as unknown as Anamnesis;
const item = (molecula: string, extra: Partial<ReceitaItem> = {}): ReceitaItem => ({
  id: molecula, molecula, nome_comercial: '', concentracao: '10 mg', forma_farmaceutica: 'Comprimido', quantidade: '30 comprimidos', dose: '10 mg', via: 'VO', frequencia: '1x/dia', duracao: '30 dias', instrucoes: '', uso_continuo: false, ...extra,
});
const med = (id: string, molecula: string, dose = '500 mg', frequencia = '3x/dia'): TherapeuticSuggestion => ({
  id, molecula, nome_generico: molecula, classe_terapeutica: 'Classe', indicacao: '', posologia_completa: `${molecula} ${dose}, ${frequencia}`,
  dose: { dose_padrao: dose, unidade: 'mg', via: 'Oral', frequencia, duracao: '7 dias' }, contraindicacoes: [], efeitos_adversos: [], monitoramento: [], alternativas: [],
  evidencia: { diretriz: 'D', sociedade: 'S', ano: 2024, citacao: '', nivel_evidencia: { nivel: 'A', grau: 'I', descricao: '' } },
});
const montarApp = (o: { farmacologico: TherapeuticSuggestion[]; selecionados?: { id: string; marca?: string }[]; anamnese?: Anamnesis; medico?: object; cadastro?: object }) => {
  h.app = {
    state: {
      settings: { ...CONFIG_PADRAO, medico: o.medico ?? MEDICO }, consultations: [], consultationDetailStatus: {},
      activeConsultation: { id: 'c1', paciente_nome: 'Maria Teste', anamnese: o.anamnese ?? ANAMNESE, plano_terapeutico: { diagnostico_selecionado: 'Teste (J15)', farmacologico: o.farmacologico, nao_farmacologico: [], seguimento: '', monitorizacao: [], preferencia_laboratorio: 'sem_preferencia', selecionados: o.selecionados } },
    },
    dispatch: h.dispatch, auth: { backendMode: false, demoMode: false, currentUser: null, cadastro: o.cadastro ?? null }, retrySync: vi.fn(),
  };
};
beforeEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });

describe('G9-02/G9-03 — médico real e persistente', () => {
  it('não existe médico padrão nem no código do fluxo', () => {
    expect(CONFIG_PADRAO.medico).toMatchObject({ nome: '', crm: '', uf: '' });
    for (const f of ['lib/store.tsx', 'components/modules/PrescriptionPanel.tsx', 'app/configuracoes/page.tsx', 'app/consulta/nova/page.tsx']) {
      expect(fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8')).not.toMatch(/João Silva|CRM-UNKNOWN/);
    }
  });
  it('sem nome, CRM e UF: avisa, leva a Configurações e não finaliza', async () => {
    montarApp({ farmacologico: [], medico: { nome: '', crm: '', uf: '', especialidade: '' } });
    render(<PrescriptionPanel onComplete={vi.fn()} />);
    expect(within(screen.getByTestId('medico-incompleto')).getByRole('link').getAttribute('href')).toBe('/configuracoes');
    await userEvent.click(screen.getByRole('button', { name: /Finalizar e Emitir/ }));
    expect(h.dispatch).not.toHaveBeenCalled();
  });
  it('sobrevive à recarga e é separado por conta', () => {
    expect(salvarConfig('u1', { ...CONFIG_PADRAO, medico: MEDICO })).toBe(true);
    expect(carregarConfig('u1').medico).toMatchObject(MEDICO);
    expect(carregarConfig('u2').medico.nome).toBe('');
  });
});

describe('G9-04/G9-05/G9-06/G9-45 — plano: segurança real e escolha do médico', () => {
  const alergico = { ...ANAMNESE, alergias_status: 'informadas', alergias: [{ id: 'a', substancia: 'Amoxicilina', tipo: 'medicamento', gravidade: 'grave' }] } as Anamnesis;
  it('alergia pesa contra o medicamento, com o motivo; outro medicamento não é afetado', () => {
    expect(motivosContra('Amoxicilina', alergico).join(' ')).toMatch(/alerg/i);
    expect(motivosContra('Amoxicilina', ANAMNESE)).toEqual([]);
  });
  it('nada vem marcado, o motivo aparece e só o marcado segue adiante', async () => {
    montarApp({ farmacologico: [med('amox', 'Amoxicilina'), med('azi', 'Azitromicina')], anamnese: alergico });
    render(<TherapeuticPanel onComplete={vi.fn()} />);
    const caixas = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(caixas.every(c => !c.checked)).toBe(true);
    expect(screen.getByTestId('contra-amox').textContent).toMatch(/alerg/i);
    expect(screen.queryByTestId('contra-azi')).toBeNull();
    await userEvent.click(screen.getByLabelText('Prescrever Azitromicina'));
    await userEvent.click(screen.getByRole('button', { name: /Avançar para Prescrição/ }));
    await waitFor(() => expect(h.dispatch).toHaveBeenCalled(), { timeout: 4000 });
    expect(h.dispatch.mock.calls[0][0].payload.selecionados).toEqual([{ id: 'azi' }]);
  });
  it('o que a elegibilidade não avaliou aparece no plano', () => {
    montarApp({ farmacologico: [med('azi', 'Azitromicina')] });
    const plano = getTherapeuticForCondition('pac', 'PAC', { alergias: ['xyzabc'] })!;
    (h.app.state as { activeConsultation: { plano_terapeutico: unknown } }).activeConsultation.plano_terapeutico = plano;
    render(<TherapeuticPanel onComplete={vi.fn()} />);
    expect(screen.getByTestId('avisos-elegibilidade').textContent).toContain('xyzabc');
  });
  it('a prescrição recebe só o escolhido, com a marca escolhida', () => {
    montarApp({ farmacologico: [med('amox', 'Amoxicilina'), med('azi', 'Azitromicina')], selecionados: [{ id: 'azi', marca: 'Marca Teste' }] });
    render(<PrescriptionPanel onComplete={vi.fn()} />);
    expect(screen.queryByDisplayValue('Amoxicilina')).toBeNull();
    expect(screen.getByTestId('item-0').textContent).toContain('Marca Teste');
  });
  it('o motor recebe também os medicamentos em uso', () => {
    const emUso = { ...ANAMNESE, medicamentos_em_uso: [{ id: '1', nome: 'Varfarina', em_uso: true }] } as Anamnesis;
    expect(verificarPrescricao(['Ibuprofeno'], emUso)!.alertas.some(a => a.tipo === 'interacao')).toBe(true);
    expect(motivosContra('Ibuprofeno', emUso).length).toBeGreaterThan(0);
  });
});

describe('G9-07 — nada de dose, forma ou quantidade fabricada', () => {
  it('concentração, forma e quantidade começam vazias; a dose por kg não vira dose fixa', () => {
    montarApp({ farmacologico: [med('levo', 'Levotiroxina', '1,6 mcg/kg/dia', '1x/dia')], selecionados: [{ id: 'levo' }] });
    render(<PrescriptionPanel onComplete={vi.fn()} />);
    for (const id of ['conc-levo', 'forma-levo', 'qtd-levo']) expect((document.getElementById(id) as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('definir-dose-levo')).toBeTruthy();   // sem dose estruturada adivinhada
  });
  it('criança, idade ausente e função renal reduzida não recebem a dose de adulto do plano', () => {
    const m = med('x', 'Amoxicilina'); m.dose.ajuste_renal = 'Reduzir a dose';
    expect(motivoParaNaoPreencher(m, { ...ANAMNESE, idade: 5 })).toMatch(/menor de 18/);
    expect(motivoParaNaoPreencher(m, { ...ANAMNESE, idade: undefined })).toMatch(/idade/);
    expect(motivoParaNaoPreencher(m, { ...ANAMNESE, funcao_renal: { tfg: 25 } })).toMatch(/25 mL\/min/);
    expect(motivoParaNaoPreencher(m, ANAMNESE)).toBeNull();
  });
  it('quantidade só com conta exata', () => {
    const b = { dose: '500 mg', concentracao: '500 mg', forma: 'Cápsula', frequencia: '3x/dia', duracao: '7 dias' };
    expect(calcularQuantidade(b)).toBe('21 cápsulas');
    expect(calcularQuantidade({ ...b, duracao: 'Uso contínuo' })).toBeNull();
    expect(calcularQuantidade({ ...b, concentracao: '250 mg/5 mL', forma: 'Suspensão' })).toBeNull();
    expect(calcularQuantidade({ ...b, dose: '300 mg' })).toBeNull();
  });
  it('faixa de dose do plano exige escolha', () => {
    expect(posologiaEmAberto('Enalapril 10 mg, 1–2x/dia')).toBe(true);
    expect(posologiaEmAberto('1x/dia, 30–60 min antes do café')).toBe(false);
  });
});

describe('G9-08 — Portaria 344/1998 e retenção', () => {
  const tipo = (molecula: string) => classificarReceita({ molecula, via: 'VO', forma: 'Comprimido', concentracao: '10 mg' }).tipo;
  it('classifica por substância; desconhecida nunca vira simples', () => {
    expect(tipo('Losartana')).toBe('simples');
    expect(tipo('Amoxicilina')).toBe('antimicrobiano');
    expect(tipo('Sertralina')).toBe('controle_especial');
    expect(tipo('Clonazepam')).toBe('notificacao_b');
    expect(tipo('Morfina')).toBe('notificacao_a');
    expect(tipo('Substância Inexistente')).toBe('verificar');
  });
  it('tipos diferentes saem em documentos separados e a notificação não é imprimível', () => {
    const docs = separarDocumentos([item('Losartana'), item('Sertralina'), item('Clonazepam')]);
    expect(docs.map(d => [d.tipo, documentoImprimivel(d)])).toEqual([['simples', true], ['controle_especial', true], ['notificacao_b', false]]);
  });
  it('controle especial em 2 vias com quantidade por extenso; notificação só na tela', () => {
    render(<PrescriptionPrintPreview patient={PACIENTE} items={[item('Sertralina'), item('Clonazepam')]} medico={MEDICO} onClose={vi.fn()} safetyResult={null} avaliadoEm={null} />);
    const vias = document.querySelectorAll('[data-receita-doc="controle_especial"]');
    expect(vias).toHaveLength(2);
    expect(vias[0].textContent).toContain('Retenção da Farmácia'); expect(vias[1].textContent).toContain('Orientação ao Paciente');
    expect(vias[0].textContent).toContain(quantidadeComExtenso('30 comprimidos'));
    const bloqueada = document.querySelector('[data-receita-bloqueada="notificacao_b"]')!;
    expect(bloqueada.className).toContain('print:hidden');
    expect(document.querySelector('[data-receita-doc="notificacao_b"]')).toBeNull();
  });
  it('controlado exige documento do paciente', () => {
    expect(validarReceita({ medico: MEDICO, paciente: { ...PACIENTE, cpf: '111.111.111-11' }, itens: [item('Sertralina')] }).some(p => /CPF/.test(p.mensagem))).toBe(true);
    expect(validarReceita({ medico: MEDICO, paciente: PACIENTE, itens: [item('Sertralina')] })).toEqual([]);
  });
});

describe('G9-09/G9-10/G9-11 — impressão completa e única', () => {
  it('receita traz paciente, endereço, DCB com a marca, quantidade, duração, CRM/UF e aviso de não assinada', () => {
    render(<PrescriptionPrintPreview patient={PACIENTE} items={[item('Losartana', { nome_comercial: 'Zart' })]} medico={MEDICO} onClose={vi.fn()} safetyResult={null} avaliadoEm={null} />);
    const t = document.querySelector('#print-area')!.textContent!;
    for (const s of ['Maria Teste', 'Rua Dois, 20', '45 anos', 'Feminino', 'Losartana 10 mg', 'Zart', '30 comprimidos', '30 dias', '12345', 'SP', 'não assinado digitalmente']) expect(t).toContain(s);
  });
  it('campo obrigatório ausente bloqueia a impressão e é listado', () => {
    render(<PrescriptionPrintPreview patient={{ ...PACIENTE, nome: '' }} items={[item('Losartana', { quantidade: '' })]} medico={MEDICO} onClose={vi.fn()} safetyResult={null} avaliadoEm={null} />);
    expect((screen.getByTestId('print-receita') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('pendencias-receita').textContent).toMatch(/nome do paciente.*quantidade/);
  });
  it('Prescrições reabre a receita e chama a impressão do navegador', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<BotaoReceita patient={PACIENTE} items={[item('Losartana')]} medico={MEDICO} dataEmissao="2026-12-29T10:00:00Z" />);
    await userEvent.click(screen.getByRole('button', { name: /Imprimir ou salvar PDF/ }));
    await userEvent.click(screen.getByTestId('pdf-receita'));
    expect(print).toHaveBeenCalledTimes(1);
  });
  it('prescrição antiga com médico de exemplo não é impressa', async () => {
    render(<BotaoReceita patient={PACIENTE} items={[item('Losartana')]} medico={{ nome: 'Dr. João Silva', crm: 'CRM-SP 123456', uf: 'SP' }} dataEmissao="2026-01-01T10:00:00Z" />);
    await userEvent.click(screen.getByRole('button', { name: /Imprimir ou salvar PDF/ }));
    expect(screen.getByTestId('bloqueio-emissao').textContent).toMatch(/médico de exemplo/);
    expect((screen.getByTestId('print-receita') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('G9-12/G9-13 — alerta grave exige justificativa e a emissão é registrada uma vez', () => {
  it('bloqueia, libera com texto, leva ao anexo e chama onEmitir uma única vez', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {}); print.mockClear();
    const onEmitir = vi.fn(); const u = userEvent.setup();
    const itens = [item('Varfarina', { concentracao: '5 mg' }), item('Ibuprofeno')];
    const r = runSafetyCheck({ moleculas: ['Varfarina', 'Ibuprofeno'], ...contextoDeSeguranca(ANAMNESE) });
    render(<PrescriptionPrintPreview patient={PACIENTE} items={itens} medico={MEDICO} onClose={vi.fn()} safetyResult={r} avaliadoEm={null} onEmitir={onEmitir} />);
    const botao = screen.getByTestId('print-receita') as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    for (const campo of within(screen.getByTestId('justificativa-alertas')).getAllByRole('textbox')) await u.type(campo, 'INR semanal combinado');
    expect(botao.disabled).toBe(false);
    await u.click(botao); await u.click(botao);
    expect(print).toHaveBeenCalledTimes(2);
    expect(onEmitir).toHaveBeenCalledTimes(1);
    expect(onEmitir.mock.calls[0][0][0]).toMatchObject({ justificativa: 'INR semanal combinado' });
    await u.click(screen.getByTestId('toggle-annex'));
    expect(screen.getByTestId('annex-justificativas').textContent).toContain('INR semanal combinado');
    expect(document.querySelector('#print-area')!.textContent).not.toContain('INR semanal');
  }, 20000);
  it('a Prescrição Rápida usa NEW_CONSULTATION, sem outro armazenamento', () => {
    const p = fs.readFileSync(path.resolve(__dirname, '../app/prescricao-rapida/page.tsx'), 'utf8');
    expect(p).toMatch(/type: 'NEW_CONSULTATION', payload: \{ id: newIdempotencyKey\(\), status: 'concluida'/);
    expect(p).toContain('onEmitir={registrarEmissao}');
    expect(p.match(/localStorage\.setItem\('([^']+)'/g)!.every(s => s.includes('prescreve-ai-favoritos'))).toBe(true);
  });
});

describe('G9-14/G9-40 — o servidor recebe nome, documento e justificativas', () => {
  const prescricao: Prescription = {
    id: 'p', tipo: 'simples', emitida: true, data_emissao: '2026-12-29T10:00:00.000Z', medico: MEDICO, paciente: { nome: 'Maria Teste', cpf: '' },
    itens: [{ id: 'i', medicamento: 'Losartana', concentracao: '50 mg', forma_farmaceutica: 'Comprimido', quantidade: '30 comprimidos', posologia: '50 mg, 1x/dia', via: 'VO', duracao: '30 dias', uso_continuo: false, dose_estruturada: { valor: 50, unidade: 'mg', frequencia: '1x/dia', via: 'VO' } }],
    alertas_justificados: [{ gravidade: 'danger', mensagem: 'm', justificativa: 'motivo suficiente' }],
  };
  const enviar = async (p: Prescription, nome = 'Maria Teste') => {
    const deps = {
      criar: vi.fn().mockResolvedValue({ id: 's1' }), criarDiagnostico: vi.fn(), salvarRisco: vi.fn(), criarPrescricao: vi.fn().mockResolvedValue({ id: 'p1' }),
      dispatch: vi.fn(), sessaoValida: () => true, isAuthenticated: () => true,
    };
    await executarSincronizacaoConsulta({ id: 'c', status: 'concluida', data: '', paciente_nome: nome, prescricao: p } as Consultation, deps as never);
    return deps;
  };
  it('envia o nome e a cópia do documento; o reenvio é idêntico e sem campo vazio', async () => {
    const a = await enviar(prescricao); const b = await enviar(structuredClone(prescricao));
    expect(a.criar.mock.calls[0][0].paciente_nome).toBe('Maria Teste');
    const corpo = a.criarPrescricao.mock.calls[0][0];
    expect(corpo).toMatchObject({ status: 'finalizada', alertas_justificados: prescricao.alertas_justificados });
    expect(corpo.documento.itens).toHaveLength(corpo.medicamentos.length);
    expect(corpo.documento.paciente).not.toHaveProperty('cpf');
    const semChave = (x: object) => JSON.stringify({ ...x, idempotency_key: undefined });   // a chave é persistida pelo store; aqui as consultas são novas
    expect(semChave(corpo)).toBe(semChave(b.criarPrescricao.mock.calls[0][0]));
  });
  it('rótulo de ausência não vai como nome; prescrição antiga é reenviada como era', async () => {
    const d = await enviar({ ...prescricao, emitida: undefined }, 'Paciente não identificado');
    expect(d.criar.mock.calls[0][0]).not.toHaveProperty('paciente_nome');
    expect(d.criarPrescricao.mock.calls[0][0]).not.toHaveProperty('documento');
  });
  it('o documento guardado reconstrói a receita', () => {
    const r = documentoParaImpressao(montarDocumentoEmitido(prescricao));
    expect(r.items[0]).toMatchObject({ molecula: 'Losartana', quantidade: '30 comprimidos', posologia: '50 mg, 1x/dia' });
    expect(validarReceita({ medico: r.medico, paciente: r.patient, itens: r.items })).toEqual([]);
  });
});

describe('G9-20/G9-21/G9-43/G9-44 — ausência de resposta nunca vira resposta', () => {
  const nova = fs.readFileSync(path.resolve(__dirname, '../app/consulta/nova/page.tsx'), 'utf8');
  it('validação não respondida não vira "concordo" e a pontuação não é fixa', () => {
    expect(nova).not.toMatch(/\?\? 'concordo'/); expect(nova).not.toMatch(/score_confianca:\s+85/);
  });
  it('ausência de conflito cadastrado é "não avaliado"', () => {
    expect(nova).toContain('conflitos-nao-avaliados'); expect(nova).not.toContain('apresentam concordância para');
  });
  it('gestação, lactação, idade, sexo e alergias sem resposta chegam ao motor como não informados', () => {
    const c = contextoDeSeguranca({ ...ANAMNESE, gestante: undefined, lactante: undefined, idade: undefined, sexo: undefined, alergias_status: undefined });
    expect(c).toMatchObject({ gestante: undefined, lactante: undefined, idade: undefined, sexo: undefined, alergias: { status: 'nao_informado' } });
  });
});

describe('G9-32 — consulta sem conta conectada', () => {
  it('a tela avisa, antes do atendimento, que os dados não ficam guardados', () => {
    expect(fs.readFileSync(path.resolve(__dirname, '../app/consulta/nova/page.tsx'), 'utf8')).toContain('data-testid="aviso-sem-login"');
  });
});

describe('Especialidade na Prescrição Rápida — só navegação', () => {
  it('abre a lista da especialidade e nunca esconde o resultado da busca por nome', async () => {
    montarApp({ farmacologico: [] });
    const u = userEvent.setup();
    render(<PrescricaoRapida />);
    const seletor = document.getElementById('pr-especialidade') as HTMLSelectElement;
    const outra = [...seletor.options].find(o => /dermato/i.test(o.text))!;
    await u.selectOptions(seletor, outra.value);
    expect(screen.getByTestId('lista-especialidade').querySelectorAll('button').length).toBeGreaterThan(0);
    await u.type(screen.getByPlaceholderText(/Buscar molécula, marca, classe/i), 'Losartana');
    expect(await screen.findByText('Losartana')).toBeInTheDocument();
    expect(screen.queryByTestId('lista-especialidade')).toBeNull();
  });
});
