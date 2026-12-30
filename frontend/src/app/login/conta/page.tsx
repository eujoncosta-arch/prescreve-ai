'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { authApi, mfaApi, type MeuCadastro, type StatusCadastro } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Campo, Erro, mensagemDeErro } from '../campos';

const SITUACAO: Record<StatusCadastro, string> = {
  pendente: 'CRM aguardando conferência do administrador. Você pode criar rascunhos, mas ainda não pode emitir receitas.',
  aprovado: 'CRM conferido pelo administrador. Emissão de receitas liberada.',
  recusado: 'Cadastro recusado na conferência do CRM. Procure o administrador.',
  legado: 'Conta anterior à conferência de CRM: não há conferência registrada. O acesso continua liberado.',
};

const CAIXA = 'space-y-4 rounded-xl border bg-card p-6 text-card-foreground';

export default function ContaPage() {
  const [conta, setConta] = useState<MeuCadastro | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [repetir, setRepetir] = useState('');

  const [senhaMfa, setSenhaMfa] = useState('');
  const [codigo, setCodigo] = useState('');
  const [segredo, setSegredo] = useState<{ otpauth_url: string; secret_base32: string } | null>(null);
  const [recuperacao, setRecuperacao] = useState<string[] | null>(null);

  const carregar = useCallback(async () => {
    try { setConta(await authApi.me()); } catch (e) { setErro(mensagemDeErro(e)); }
  }, []);
  useEffect(() => { queueMicrotask(() => { void carregar(); }); }, [carregar]);

  const executar = (acao: () => Promise<string>) => async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setErro(null); setAviso(null); setOcupado(true);
    try { setAviso(await acao()); await carregar(); } catch (x) { setErro(mensagemDeErro(x)); } finally { setOcupado(false); }
  };

  const trocarSenha = executar(async () => {
    if (novaSenha !== repetir) throw new Error('A confirmação não é igual à nova senha.');
    await authApi.trocarSenha(senhaAtual, novaSenha);
    setSenhaAtual(''); setNovaSenha(''); setRepetir('');
    return 'Senha alterada. As outras sessões foram encerradas.';
  });
  const iniciarMfa = executar(async () => {
    setSegredo(await mfaApi.iniciar(senhaMfa));
    setSenhaMfa('');
    return 'Cadastre a chave no aplicativo autenticador e digite o código gerado.';
  });
  const ativarMfa = executar(async () => {
    const r = await mfaApi.ativar(codigo.trim());
    setRecuperacao(r.recovery_codes); setSegredo(null); setCodigo('');
    return 'Verificação em duas etapas ativada.';
  });
  const desativarMfa = executar(async () => {
    await mfaApi.desativar(senhaMfa, codigo.trim());
    setSenhaMfa(''); setCodigo(''); setRecuperacao(null);
    return 'Verificação em duas etapas desativada.';
  });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold">Minha conta</h1>
      <Erro id="conta-erro">{erro}</Erro>
      {aviso && <p role="status" data-testid="conta-aviso" className="text-sm font-medium">{aviso}</p>}

      {conta && (
        <section className={CAIXA} data-testid="conta-situacao">
          <div>
            <p className="font-medium">{conta.medico?.nome ?? conta.email}</p>
            <p className="text-sm text-muted-foreground">
              {conta.email}{conta.medico?.crm ? ` · CRM ${conta.medico.crm}/${conta.medico.uf}` : ''}
            </p>
          </div>
          <p className="text-sm">{SITUACAO[conta.status_cadastro]}</p>
          <div className="flex flex-wrap gap-4 text-sm">
            {!conta.deve_trocar_senha && <Link href="/" className="underline" data-testid="conta-inicio">Ir para o início</Link>}
            {conta.perfil === 'ADMIN' && <Link href="/login/administracao" className="underline">Administrar contas</Link>}
          </div>
        </section>
      )}

      <section className={CAIXA}>
        <h2 className="font-semibold">Trocar senha</h2>
        {conta?.deve_trocar_senha && (
          <p role="alert" className="text-sm font-medium" data-testid="conta-troca-obrigatoria">Você entrou com uma senha temporária. Crie a sua para continuar.</p>
        )}
        <form onSubmit={trocarSenha} className="space-y-4">
          <Campo id="conta-senha-atual" rotulo="Senha atual" type="password" value={senhaAtual} onChange={setSenhaAtual} required autoComplete="current-password" />
          <Campo id="conta-nova-senha" rotulo="Nova senha" type="password" value={novaSenha} onChange={setNovaSenha} required minLength={8} maxLength={72} autoComplete="new-password" ajuda="De 8 a 72 caracteres." />
          <Campo id="conta-repetir-senha" rotulo="Repita a nova senha" type="password" value={repetir} onChange={setRepetir} required autoComplete="new-password" />
          <Button type="submit" disabled={ocupado} data-testid="conta-trocar-senha">Trocar senha</Button>
        </form>
      </section>

      {conta && !conta.deve_trocar_senha && (
        <section className={CAIXA}>
          <h2 className="font-semibold">Verificação em duas etapas</h2>
          <p className="text-sm text-muted-foreground" data-testid="conta-mfa-situacao">{conta.mfa_ativo ? 'Ativada.' : 'Desativada.'}</p>
          {recuperacao && (
            <div data-testid="conta-codigos-recuperacao">
              <p className="text-sm font-medium">Guarde estes códigos agora. Eles não serão mostrados de novo, e cada um vale uma vez.</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-sm">{recuperacao.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
          {segredo ? (
            <form onSubmit={ativarMfa} className="space-y-4">
              <p className="text-sm">
                No aplicativo autenticador, adicione uma conta com esta chave:{' '}
                <code className="font-mono break-all" data-testid="conta-mfa-chave">{segredo.secret_base32}</code>
              </p>
              <p className="text-sm"><a href={segredo.otpauth_url} className="underline">Abrir no aplicativo deste aparelho</a></p>
              <Campo id="conta-mfa-codigo" rotulo="Código de 6 números" value={codigo} onChange={setCodigo} required inputMode="numeric" maxLength={6} autoComplete="one-time-code" />
              <Button type="submit" disabled={ocupado} data-testid="conta-mfa-ativar">Ativar</Button>
            </form>
          ) : (
            <form onSubmit={conta.mfa_ativo ? desativarMfa : iniciarMfa} className="space-y-4">
              <Campo id="conta-mfa-senha" rotulo="Senha" type="password" value={senhaMfa} onChange={setSenhaMfa} required autoComplete="current-password" />
              {conta.mfa_ativo && <Campo id="conta-mfa-codigo" rotulo="Código de verificação ou de recuperação" value={codigo} onChange={setCodigo} required maxLength={11} autoComplete="one-time-code" />}
              <Button type="submit" variant={conta.mfa_ativo ? 'destructive' : 'default'} disabled={ocupado} data-testid="conta-mfa-enviar">
                {conta.mfa_ativo ? 'Desativar' : 'Configurar'}
              </Button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
