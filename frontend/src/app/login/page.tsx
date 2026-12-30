'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { ApiError, authApi, getCurrentUser } from '@/lib/api-client';
import { Marca } from '@/components/layout/Marca';
import { Button } from '@/components/ui/button';
import { Campo, Erro, UFS } from './campos';

export default function LoginPage() {
  const { auth } = useApp();
  const router = useRouter();
  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [pedeMfa, setPedeMfa] = useState(false);
  const [codigoMfa, setCodigoMfa] = useState('');
  const [nome, setNome] = useState('');
  const [crm, setCrm] = useState('');
  const [uf, setUf] = useState('');
  const [especialidade, setEspecialidade] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const registro = modo === 'registro';

  function voltarParaSenha() {
    setPedeMfa(false);
    setCodigoMfa('');
    setErro(null);
  }

  async function submeter(e: React.FormEvent) {
    e.preventDefault();
    if (carregando) return;
    setErro(null);
    setCarregando(true);
    try {
      if (registro) {
        // `perfil` só satisfaz o tipo do store: o api-client não o envia e o servidor cria sempre MEDICO.
        const dados = { email: email.trim(), senha, perfil: 'MEDICO', nome: nome.trim(), crm: crm.trim(), uf, especialidade: especialidade.trim() };
        await auth.register(dados);
        router.push('/login/conta');
        return;
      }
      authApi.prepararCodigoMfa(pedeMfa ? codigoMfa : undefined);
      await auth.login(email.trim(), senha);
      // Falha ao consultar a situação não impede a entrada: o servidor repete o bloqueio em cada rota.
      const conta = getCurrentUser()?.demo ? null : await authApi.me().catch(() => null);
      router.push(conta?.deve_trocar_senha ? '/login/conta' : '/');
    } catch (err) {
      if (err instanceof ApiError && err.codigo === 'MFA_OBRIGATORIO') {
        setPedeMfa(true);
        return;
      }
      if (err instanceof ApiError && err.codigo === 'MFA_INVALIDO') setCodigoMfa('');
      setErro(
        err instanceof TypeError
          ? 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
          : err instanceof Error ? err.message : 'Não foi possível entrar.',
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background p-4 sm:p-6">
      <Link href="/apresentacao" aria-label="PRESCREVE-AI: conheça o sistema" className="flex min-h-11 items-center"><Marca /></Link>
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 text-card-foreground sm:p-8">
        <h1 className="text-2xl font-semibold" data-testid="login-titulo">
          {registro ? 'Criar conta' : pedeMfa ? 'Confirmar acesso' : 'Entrar'}
        </h1>
        {auth.demoMode && (
          <p className="mt-2 text-sm font-medium" data-testid="login-aviso-demo">
            Modo demonstração: dados simulados, nunca enviados a um servidor.
          </p>
        )}
        <p className="mt-1 text-sm text-muted-foreground">
          {!auth.backendMode && !auth.demoMode
            ? 'O servidor não está configurado neste ambiente. O acesso está bloqueado até a correção.'
            : auth.demoMode
              ? 'Qualquer e-mail e senha de 8 caracteres ou mais abrem uma sessão simulada.'
              : registro
                ? 'Para médicos com CRM ativo. Um administrador confere o CRM antes de liberar a emissão de receitas.'
                : pedeMfa
                  ? 'Digite o código de 6 números do aplicativo autenticador ou um código de recuperação.'
                  : 'Use o e-mail e a senha da sua conta.'}
        </p>

        <form onSubmit={submeter} className="mt-6 space-y-4" data-testid="login-form">
          {pedeMfa && !registro ? (
            <Campo id="login-mfa" rotulo="Código de verificação" value={codigoMfa} onChange={setCodigoMfa} required autoFocus maxLength={11} autoComplete="one-time-code" />
          ) : (
            <>
              {registro && <Campo id="login-nome" rotulo="Nome completo" value={nome} onChange={setNome} required minLength={3} maxLength={150} autoComplete="name" />}
              <Campo id="login-email" rotulo="E-mail" type="email" value={email} onChange={setEmail} required autoComplete="email" />
              <Campo id="login-senha" rotulo="Senha" type="password" value={senha} onChange={setSenha} required minLength={8} maxLength={72}
                autoComplete={registro ? 'new-password' : 'current-password'} ajuda={registro ? 'De 8 a 72 caracteres.' : undefined} />
              {registro && (
                <>
                  <div className="grid grid-cols-[1fr_6rem] gap-3">
                    <Campo id="login-crm" rotulo="CRM (só números)" value={crm} onChange={setCrm} required inputMode="numeric" pattern="[0-9]{1,10}" maxLength={10} />
                    <div>
                      <label htmlFor="login-uf" className="block text-sm font-medium">UF</label>
                      <select id="login-uf" data-testid="login-uf" required value={uf} onChange={(e) => setUf(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-2 text-sm">
                        <option value="">UF</option>
                        {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                  </div>
                  <Campo id="login-especialidade" rotulo="Especialidade (opcional)" value={especialidade} onChange={setEspecialidade} maxLength={100} />
                </>
              )}
            </>
          )}

          <Erro id="login-erro">{erro}</Erro>

          <Button type="submit" disabled={carregando} className="h-10 w-full" data-testid="login-enviar">
            {carregando ? 'Aguarde…' : registro ? 'Criar conta' : pedeMfa ? 'Confirmar' : 'Entrar'}
          </Button>
        </form>

        {pedeMfa && !registro ? (
          <Button type="button" variant="link" className="mt-3 w-full" onClick={voltarParaSenha} data-testid="login-voltar">Voltar</Button>
        ) : !auth.demoMode && (
          <Button type="button" variant="link" className="mt-3 w-full" data-testid="login-alternar"
            onClick={() => { setModo(registro ? 'login' : 'registro'); setErro(null); }}>
            {registro ? 'Já tenho conta' : 'Criar conta'}
          </Button>
        )}
        {!registro && !auth.demoMode && (
          <p className="mt-2 text-center text-sm text-muted-foreground">Esqueceu a senha? Peça uma senha temporária ao administrador.</p>
        )}
      </div>
      <p className="max-w-sm text-center text-sm text-muted-foreground">Apoio à prescrição, para uso por médicos. A decisão final é sempre do médico.</p>
    </main>
  );
}
