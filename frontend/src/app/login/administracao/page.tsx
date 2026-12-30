'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi, type StatusCadastro, type UsuarioAdmin } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Campo, Erro, mensagemDeErro } from '../campos';

const FILTROS: { valor: StatusCadastro; rotulo: string }[] = [
  { valor: 'pendente', rotulo: 'Pendentes' },
  { valor: 'aprovado', rotulo: 'Aprovadas' },
  { valor: 'recusado', rotulo: 'Recusadas' },
  { valor: 'legado', rotulo: 'Anteriores à conferência' },
];
const LIMITE = 50;

type Acao = 'aprovado' | 'recusado' | 'senha';
const ROTULO: Record<Acao, string> = { aprovado: 'Aprovar CRM', recusado: 'Recusar', senha: 'Criar senha temporária' };

export default function AdministracaoPage() {
  const [filtro, setFiltro] = useState<StatusCadastro>('pendente');
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState<{ total: number; usuarios: UsuarioAdmin[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aberta, setAberta] = useState<{ id: string; acao: Acao } | null>(null);
  const [motivo, setMotivo] = useState('');
  const [removerMfa, setRemoverMfa] = useState(false);
  const [temporaria, setTemporaria] = useState<{ email: string; senha: string; expira: string } | null>(null);
  const pedido = useRef(0);

  const carregar = useCallback(async (status: StatusCadastro, p: number) => {
    const n = ++pedido.current;
    try {
      const r = await adminApi.listarUsuarios({ status, pagina: p, limite: LIMITE });
      if (n === pedido.current) setLista(r);   // resposta de filtro anterior é descartada
    } catch (e) {
      if (n === pedido.current) setErro(mensagemDeErro(e));
    }
  }, []);
  useEffect(() => { queueMicrotask(() => { void carregar(filtro, pagina); }); }, [carregar, filtro, pagina]);

  function abrir(id: string, acao: Acao) { setAberta({ id, acao }); setMotivo(''); setRemoverMfa(false); setErro(null); setTemporaria(null); }

  async function confirmar(e: React.FormEvent, u: UsuarioAdmin) {
    e.preventDefault();
    if (!aberta || ocupado) return;
    setErro(null); setOcupado(true);
    try {
      if (aberta.acao === 'senha') {
        const r = await adminApi.redefinirSenha(u.id, motivo.trim(), removerMfa);
        setTemporaria({ email: u.email, senha: r.senha_temporaria, expira: new Date(r.expira_em).toLocaleString('pt-BR') });
      } else {
        await adminApi.avaliar(u.id, aberta.acao, motivo.trim());
      }
      setAberta(null);
      await carregar(filtro, pagina);
    } catch (x) { setErro(mensagemDeErro(x)); } finally { setOcupado(false); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Administrar contas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A conferência do CRM é manual: confira nome, número, UF e situação na{' '}
          <a href="https://portal.cfm.org.br/busca-medicos" target="_blank" rel="noopener noreferrer" className="underline">busca de médicos do CFM</a> antes de aprovar.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Situação do cadastro">
        {FILTROS.map((f) => (
          <Button key={f.valor} type="button" variant={filtro === f.valor ? 'default' : 'outline'} aria-pressed={filtro === f.valor}
            data-testid={`admin-filtro-${f.valor}`} onClick={() => { setLista(null); setErro(null); setAberta(null); setPagina(1); setFiltro(f.valor); }}>{f.rotulo}</Button>
        ))}
      </div>

      <Erro id="admin-erro">{erro}</Erro>
      {temporaria && (
        <div role="status" className="rounded-xl border p-4 text-sm" data-testid="admin-senha-temporaria">
          <p>Senha temporária de {temporaria.email}: <code className="font-mono font-semibold">{temporaria.senha}</code></p>
          <p className="mt-1 text-muted-foreground">Vale até {temporaria.expira} e não será mostrada de novo. Entregue por um meio seguro, depois de confirmar a identidade da pessoa.</p>
        </div>
      )}

      {!lista && !erro && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {lista?.usuarios.length === 0 && <p className="text-sm text-muted-foreground" data-testid="admin-vazio">Nenhuma conta nesta situação.</p>}
      <ul className="space-y-3">
        {lista?.usuarios.map((u) => (
          <li key={u.id} className="rounded-xl border bg-card p-4 text-card-foreground" data-testid="admin-conta">
            <p className="font-medium">{u.medico?.nome ?? u.email}</p>
            <p className="text-sm text-muted-foreground">
              {u.email} · {u.perfil}
              {u.medico && ` · CRM ${u.medico.crm ?? 'não disponível'}/${u.medico.uf} · ${u.medico.especialidade}`}
              {' · '}criada em {new Date(u.criado_em).toLocaleDateString('pt-BR')}
            </p>
            {aberta?.id === u.id ? (
              <form onSubmit={(e) => confirmar(e, u)} className="mt-3 space-y-3">
                <Campo id="admin-motivo" rotulo={aberta.acao === 'senha' ? 'Como a identidade foi confirmada' : 'Resultado da conferência'}
                  value={motivo} onChange={setMotivo} required minLength={5} maxLength={500} autoFocus ajuda="Fica registrado na auditoria. Não inclua dados de pacientes." />
                {aberta.acao === 'senha' && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={removerMfa} onChange={(e) => setRemoverMfa(e.target.checked)} data-testid="admin-remover-mfa" />
                    Remover também a verificação em duas etapas (perdeu o aparelho e os códigos)
                  </label>
                )}
                <div className="flex gap-2">
                  <Button type="submit" disabled={ocupado} variant={aberta.acao === 'recusado' ? 'destructive' : 'default'} data-testid="admin-confirmar">{ROTULO[aberta.acao]}</Button>
                  <Button type="button" variant="outline" onClick={() => setAberta(null)}>Voltar</Button>
                </div>
              </form>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {u.status_cadastro !== 'aprovado' && u.status_cadastro !== 'recusado' && u.medico && <Button type="button" onClick={() => abrir(u.id, 'aprovado')} data-testid="admin-aprovar">{ROTULO.aprovado}</Button>}
                {u.status_cadastro !== 'recusado' && u.medico && <Button type="button" variant="outline" onClick={() => abrir(u.id, 'recusado')} data-testid="admin-recusar">{ROTULO.recusado}</Button>}
                <Button type="button" variant="outline" onClick={() => abrir(u.id, 'senha')} data-testid="admin-senha">{ROTULO.senha}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {lista && lista.total > LIMITE && (
        <div className="flex items-center gap-3 text-sm">
          <Button type="button" variant="outline" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
          <span>Página {pagina} de {Math.ceil(lista.total / LIMITE)}</span>
          <Button type="button" variant="outline" disabled={pagina * LIMITE >= lista.total} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
        </div>
      )}
    </div>
  );
}
