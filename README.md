# Simulado OAB — 1ª Fase

Aplicação web para praticar questões da 1ª fase do Exame de Ordem da OAB. O frontend é feito em React + TypeScript com Vite. As questões são carregadas de arquivos JSON estáticos; cadastro, login e salvamento de resultados são integrados à API Flask do [backend](https://github.com/DanilloTeod/simu-oab-backend).

- **Aplicação publicada:** [simu-oab.vercel.app](https://simu-oab.vercel.app/)
- **Backend publicado:** `https://danilloteod.pythonanywhere.com`

## Funcionalidades

- Simulado completo com as 80 questões de uma edição ou prática por matéria.
- Seleção de todas as matérias disponíveis na edição escolhida.
- Revisão de erros: refaça as questões que você errou, agrupadas por matéria.
- Navegação livre pela prova, com mapa das questões (respondidas, conferidas, marcadas e em branco).
- Resposta pode ser trocada até o aluno pedir para ver o gabarito; depois, a questão fica travada e mostra o comentário.
- Marcar questões para revisar depois.
- Atalhos de teclado: A–D responde, ← → navega, M marca, R mostra a resposta, F finaliza, Shift+F liga o modo foco.
- Modo foco: layout escuro, sem menu, só a questão, a barra de progresso e o cronômetro.
- Cronômetro opcional: 5 horas ou sem limite na prova completa; de 30 a 60 minutos ou sem limite por matéria.
- Confirmação do navegador ao tentar sair durante o simulado, restauração do progresso após recarregar a página e aviso para continuar o simulado na tela inicial.
- Resultado com percentual, linha de aprovação (50%) e correção questão a questão, com filtro "Só erros". Questões em branco contam como erro.
- Cadastro e login de estudantes.
- Encerramento automático da sessão após uma hora sem atividade, com manutenção da sessão durante o uso ativo.
- Recuperação de senha por email e gerenciamento dos próprios dados e senha.
- Salvamento do resultado e das respostas no backend para usuários autenticados.
- Minha conta: estatísticas por matéria, gráfico de evolução e histórico com a revisão das questões.
- Painel administrativo com contas online, criação e edição de usuários.
- Gestão de permissões de administrador e exclusão com anonimização de dados pessoais.
- 11 temas de cores (claros e escuros), todos com contraste conferido por teste automatizado.
- Notificações acessíveis, mensagens de validação junto aos campos e confirmações para ações destrutivas.
- Layout responsivo: menu lateral no computador e barra inferior no celular.

## Tecnologias

- React 18 e TypeScript (modo strict).
- React Router para as rotas (`/simulado`, `/resultado`, `/conta/...`).
- CSS Modules e variáveis CSS para os temas.
- Vite para desenvolvimento e build.
- Vitest, Testing Library e ESLint.
- API Flask, SQLite e JWT para autenticação e persistência dos resultados.

## Executar localmente

Requer Node.js e npm. Na raiz do frontend:

```bash
npm install
npm run dev
```

O Vite informa no terminal o endereço local para abrir no navegador.

Para gerar e visualizar a versão de produção:

```bash
npm run build
npm run preview
```

## Integração com o backend

O histórico é carregado em páginas de 20 resultados. `vercel.json` configura
CSP e headers de segurança para o frontend; o backend adiciona headers próprios
às respostas da API. Como o JWT permanece no `localStorage`, uma CSP restritiva
reduz o impacto de injeções, mas não elimina o risco de XSS nem substitui
práticas seguras de renderização.

O cliente HTTP do frontend está em [`src/api/`](src/api/) (o núcleo é [`src/api/client.ts`](src/api/client.ts)). Ele usa `http://127.0.0.1:5000` durante o desenvolvimento e `https://danilloteod.pythonanywhere.com` no build de produção:

| Ação | Endpoint | Autenticação |
| --- | --- | --- |
| Criar conta | `POST /api/cadastro` | Não |
| Entrar | `POST /api/login` | Não |
| Renovar atividade da sessão autenticada | `POST /api/sessao/atividade` | JWT |
| Solicitar recuperação de senha | `POST /api/senha/recuperar` | Não |
| Redefinir senha por token | `POST /api/senha/redefinir` | Não |
| Consultar ou atualizar o próprio perfil | `GET/PATCH /api/perfil` | JWT |
| Consultar histórico | `GET /api/simulados/historico` | JWT |
| Consultar estatísticas | `GET /api/estatisticas` | JWT |
| Listar erros pendentes / salvar revisão | `GET /api/revisao/erros`, `POST /api/revisao/salvar` | JWT |
| Registrar presença / contador online | `POST /api/presenca` | Opcional |
| Consultar painel administrativo e contas online | `GET /api/admin/dashboard` | JWT de administrador |
| Criar conta no painel | `POST /api/admin/users` | JWT de administrador |
| Editar dados ou redefinir senha | `PATCH /api/admin/users/<id>` | JWT de administrador |
| Alterar permissão de administrador | `PATCH /api/admin/users/<id>/role` | JWT de administrador |
| Excluir conta e anonimizar simulados | `DELETE /api/admin/users/<id>` | JWT de administrador |
| Salvar resultado do simulado | `POST /api/simulados/salvar` | JWT Bearer |

O login guarda o token JWT no localStorage na chave token_oab e o nome do estudante em user_name. A sessão termina após uma hora sem atividade; enquanto o usuário interage com o site, o frontend sincroniza essa atividade com a API e renova o JWT quando necessário. Alterações na conta revogam sessões anteriores e retornam um novo token para manter a sessão atual. O histórico autenticado já pode ser consultado e revisado no site.

Para executar a API localmente, siga as instruções no [README do backend](https://github.com/DanilloTeod/simu-oab-backend). O backend precisa permitir a origem local do Vite e o domínio Vercel em `FRONTEND_ORIGINS`. Para o primeiro acesso administrativo, configure o email em `ADMIN_EMAILS`, garanta que a conta existe e faça login novamente. Depois, use o painel para conceder permissões a outras contas. O backend verifica a permissão em cada requisição administrativa.

**Login com Google.** O botão "Continuar com o Google" da tela de login só aparece quando a variável `VITE_GOOGLE_CLIENT_ID` existe no build (na Vercel, em Settings > Environment Variables; localmente, num `.env.local`). Ela recebe o mesmo ID de cliente OAuth configurado em `GOOGLE_CLIENT_ID` no backend. O Google só aceita origens cadastradas no ID de cliente, então o botão funciona no endereço principal e em `http://localhost:5173`, mas não nas prévias da Vercel, que mudam de endereço.

O cadastro não autentica automaticamente: depois de criar a conta, entre usando o formulário de login.

Para habilitar a recuperação de senha em produção, configure `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM` e `FRONTEND_URL` no ambiente do backend. `SMTP_PORT` assume `587` e `SMTP_USE_TLS` assume `true`. A mensagem de solicitação não revela se o endereço está cadastrado. Nunca coloque as credenciais SMTP no frontend.

## Questões

As questões não são obtidas pela API. Os arquivos ficam em `public/data/` e são requisitados pelo navegador com o caminho:

```text
/data/questoes_oab_<edição>_tipo1.json
```

O formato esperado é um objeto JSON com a propriedade `questoes` contendo uma lista de questões. O frontend filtra essa lista pela matéria selecionada. Para adicionar ou atualizar uma edição, basta colocar o arquivo correspondente nessa pasta: a lista de edições da tela inicial é gerada a partir desses arquivos pelo plugin em [`vite.config.ts`](vite.config.ts), e a edição mais recente vem selecionada por padrão. Com `npm run dev` rodando, a página recarrega sozinha ao adicionar ou remover um arquivo.

Ao adicionar uma edição nova (ou corrigir um gabarito), atualize também o gabarito do backend, senão a API recusa salvar simulados dessa edição. Na pasta do [simu-oab-backend](https://github.com/DanilloTeod/simu-oab-backend), com os dois repositórios lado a lado:

```bash
python scripts/gerar_gabaritos.py ../simu-oab/public/data
```

Depois faça commit do arquivo gerado, `app/data/gabaritos.json`, no backend.

## Testes

```bash
npm test            # Vitest: lógica, telas e contraste dos temas
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm run build       # typecheck + build de produção
```

## Estrutura principal

```text
├── public/data/          # Questões em JSON por edição
├── src/
│   ├── api/              # Chamadas ao backend e carregamento das questões
│   ├── features/         # Regras: prova, revisão, estatísticas, temas, login
│   ├── components/       # Componentes visuais reaproveitados
│   ├── routes/           # Uma pasta por tela
│   └── styles/           # Temas (tokens.css), modo foco e estilos globais
├── docs/ARQUITETURA.md   # Como o front funciona e onde está cada coisa
└── index.html
```

Os detalhes (fluxo de uma prova, temas, como adicionar uma tela ou uma edição) estão em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Como este front foi construído com IA

O frontend foi reescrito de JavaScript puro para React + TypeScript em novembro de 2026, com o [Claude Code](https://claude.com/claude-code) fazendo a implementação e eu conduzindo as decisões. O processo foi:

1. **Brainstorm e decisão.** Comparamos alguns caminhos, de só refinar o visual atual até reescrever a interface. Escolhi a reescrita em React + TypeScript, aproveitando os módulos de lógica que já tinham testes, em uma branch com prévia na Vercel antes de trocar a produção.
2. **Mockups.** A IA gerou três direções visuais. Escolhi o "Painel de estudos" (menu lateral e mapa das 80 questões) como padrão, mantendo os temas de cores, e o "Modo foco" (escuro, centrado na questão, com atalhos) como opção que o aluno liga.
3. **Fluxo de respostas.** Defini que o aluno navega livremente, pode trocar a resposta até pedir o gabarito, e que as questões em branco contam como erro.
4. **Especificação e plano.** A IA escreveu a [especificação](docs/superpowers/specs/2026-11-30-redesign-front-react-design.md) e o [plano de implementação](docs/superpowers/plans/2026-11-30-redesign-front-react.md) em 15 tarefas, que eu revisei antes de começar.
5. **Implementação com testes primeiro.** Cada tarefa começou por um teste que falhava, depois o código, depois o teste passando (TDD). As decisões tomadas no caminho ficaram registradas com o motivo de cada uma.
6. **Revisão.** No fim, um revisor independente (outra instância do modelo, sem o contexto da implementação) leu a branch inteira contra a especificação, e os problemas importantes foram corrigidos com teste antes de abrir o PR.

O que foi gerado pela IA: o código, os testes, os estilos e esta documentação. O que foi meu: a escolha da abordagem, do visual e das regras da prova, a revisão do plano e a aprovação final.
