# Operação e deploy

Roteiro para quem administra a produção. Nenhum comando daqui roda sozinho: a migration só é aplicada por uma pessoa, com a URL de produção.

## 1. Publicar a versão RM-108

A migration `20261229000000_rm108_identificacao_emissao_cadastro_auditoria` só acrescenta colunas, valores, uma tabela e índices, e permite idade e sexo vazios em `pacientes`. Não altera nem apaga linhas. O backend antigo continua funcionando depois dela; **o novo não funciona sem ela**. Por isso a ordem é banco, backend, frontend.

1. **Cópia de segurança.** No Neon, crie um *branch* a partir do principal (por exemplo, `antes-rm108`). Ele é o ponto de retorno.
2. **Variáveis do backend.** Confira se todas da seção 2 existem no ambiente de produção. `MFA_ENCRYPTION_KEY` passou a ser usada também para nome de paciente, receita emitida e CRM: sem ela, essas gravações falham.
3. **URL direta.** No Neon, em *Connect*, desligue *Connection pooling* e copie a string (o host não tem `-pooler`). Migrations não devem passar pelo pool.
4. **Aplicar**, em um terminal aberto só para isso, na pasta `backend`:
   ```powershell
   npm ci
   $env:DATABASE_URL = Read-Host 'Cole a URL direta de produção'
   npx prisma migrate status    # ver a nota abaixo sobre o que deve aparecer
   npx prisma migrate resolve --applied 20260727000000_baseline_schema_atual   # só na primeira vez
   npx prisma migrate deploy
   npx prisma migrate status    # "Database schema is up to date!"
   Remove-Item Env:DATABASE_URL
   ```
   O banco de produção foi criado com `db push`, sem histórico de migrations. Por isso o primeiro `status` lista as cinco como pendentes. Em 30/12/2026 a estrutura dele foi comparada com a base (`20260727000000`) e era idêntica; o procedimento foi ensaiado em banco local com a mesma estrutura. `resolve` só registra a base como aplicada, sem executar nada; `deploy` aplica as outras quatro. Se aparecer qualquer outra lista, pare e investigue. Nunca use `migrate dev`, `migrate reset` ou `db push` em produção.
5. **Publicar o backend** e conferir os logs de inicialização.
6. **Publicar o frontend.** `NEXT_PUBLIC_API_URL` precisa estar definida no momento do build: ela também entra na política de segurança (CSP) que autoriza o navegador a falar com a API.
7. **Conferir em produção:** entrar com uma conta existente; criar uma consulta de teste com nome fictício; recarregar e ver o nome no histórico; emitir, reabrir e cancelar a receita de teste.

**Voltar atrás.** Republique a versão anterior do backend e do frontend; o banco pode ficar como está. A versão anterior não exibe nomes, documentos e cancelamentos gravados pela nova, e trata contas pendentes como contas comuns. Restaurar o *branch* do Neon descarta tudo o que foi gravado depois dele: só em caso de dano aos dados.

## 2. Variáveis do backend

| Variável | Para que serve | Se for perdida ou trocada |
|---|---|---|
| `DATABASE_URL` | Banco (em produção, a URL com pool) | O sistema para até ser corrigida |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Sessões | Todos precisam entrar de novo |
| `MFA_ENCRYPTION_KEY` | Cifra o segredo do MFA, o **nome do paciente**, a **receita emitida** e o **CRM** | **Perda definitiva**: esses dados não podem ser lidos nem recuperados |
| `IDENTIFIER_HMAC_KEY` | Hash de CPF e CRM; assinatura da receita e da auditoria | CPF e CRM já cadastrados deixam de ser reconhecidos; receitas e auditoria antigas passam a constar como inválidas |
| `FRONTEND_URL` | Origem aceita pelo CORS | O navegador bloqueia o acesso |
| `APP_ENV` | `production` em produção | Ausente é tratada como produção |

**Guarde `MFA_ENCRYPTION_KEY` e `IDENTIFIER_HMAC_KEY` fora da hospedagem**, em um cofre de senhas com acesso de pelo menos duas pessoas, antes de publicar. A cópia do banco não serve para nada sem elas. Não há rotação dessas chaves: trocá-las exige um programa que decifre e cifre tudo de novo, ainda não escrito.

## 3. Trocar a senha do banco

O dono informou que a senha já foi trocada depois do vazamento no histórico do repositório. Para confirmar ou repetir:

1. No Neon: *Roles & Databases* → papel usado pelo sistema → *Reset password*. A senha antiga deixa de valer na hora.
2. Copie a nova string com pool para `DATABASE_URL` do **backend**, no ambiente de produção (e no de *preview*, se usar o mesmo banco).
3. Publique o backend de novo: a variável só vale para novas publicações.
4. Teste um login. Confira também se a string antiga é recusada.
5. Se algum outro segredo esteve no mesmo arquivo exposto, troque-o também. As chaves da linha **Perda definitiva** não podem ser simplesmente trocadas.

Enquanto o repositório for público, a senha antiga continua visível no histórico: trocá-la é o que resolve; reescrever o histórico é opcional. Nunca escreva senhas em arquivos do projeto, mensagens ou capturas de tela.

## 4. Contas

- **Primeiro administrador.** O cadastro pela tela sempre cria médico. Se ainda não houver administrador, cadastre a conta pela tela e, no *SQL Editor* do Neon, rode uma única vez:
  ```sql
  UPDATE usuarios SET perfil = 'ADMIN', status_cadastro = 'aprovado' WHERE email = 'EMAIL_DA_CONTA';
  ```
  Deve responder `UPDATE 1`. Saia e entre de novo. Ative a verificação em duas etapas em `/login/conta`.
- **Contas novas** ficam *pendentes*: criam rascunhos, mas não emitem receita. O administrador confere o CRM na busca pública do CFM e decide em `/login/administracao`. **Não existe verificação automática no CFM.**
- **Contas anteriores** ficam como *legado*: acesso mantido, sem conferência registrada. Convém avaliá-las pela mesma tela.
- **Senha esquecida.** Não há envio de e-mail. O administrador confirma a identidade por outro meio e cria uma senha temporária (72 horas, troca obrigatória). Um administrador não redefine a própria senha por essa tela: mantenha dois.
- **MFA perdido.** Usar um código de recuperação ou pedir a remoção ao administrador junto com a senha temporária.

## 5. Auditoria

`GET /api/auditoria` consulta, `/api/auditoria/verificar` confere a cadeia de hashes e `/api/auditoria/exportar` exporta (perfis ADMIN e AUDITOR). A cadeia acusa registro alterado ou removido no meio, mas **não** a remoção dos últimos registros: exporte periodicamente para fora do banco e compare. Registros anteriores à RM-108 aparecem como não verificáveis.

## 6. Limites conhecidos

- Sem serviço de e-mail: não há recuperação de senha pelo próprio usuário nem confirmação do endereço. O cadastro com e-mail repetido responde que ele já existe.
- O limite de requisições por IP é contado por instância do servidor. O bloqueio por conta (5 senhas erradas) fica no banco e vale para todas.
- A receita não recebe assinatura digital ICP-Brasil: imprima e assine.
- Pacientes antigos com idade 0 e sexo M podem ser valores de preenchimento automático; não há como distingui-los.
- As dependências `effect` e `mysql2`, trazidas pela ferramenta `prisma`, têm versão corrigida em `overrides` no `backend/package.json`. Retire quando o Prisma 7 as atualizar.
- `frontend/vercel.json` usa `npm install`; `npm ci` publica exatamente as versões testadas.

## 7. CI

O job `ci-ok` só passa com todos os outros: testes, build das duas variantes, Playwright com Chrome, PostgreSQL com reinício real, `npm audit` (alta ou crítica reprova) e gitleaks. Suíte pulada reprova. No GitHub, marque `ci-ok` como verificação obrigatória da branch `main`.
