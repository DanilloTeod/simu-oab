# Simulado OAB — 1ª Fase

Aplicação web para praticar questões da 1ª fase do Exame de Ordem da OAB. O frontend é feito em React + TypeScript com Vite. As questões são carregadas de arquivos JSON estáticos; cadastro, login e salvamento de resultados são integrados à API Flask do [backend](https://github.com/DanilloTeod/simu-oab-backend).

- **Aplicação publicada:** [simu-oab.vercel.app](https://simu-oab.vercel.app/)
- **Backend publicado:** `https://danilloteod.pythonanywhere.com`

![Tela inicial do Simu OAB](docs/capturas/tela-inicial.png)

## Capturas

<table>
  <tr>
    <td><img src="docs/capturas/carrossel/1-tela-inicial.webp" alt="Tela inicial no computador" width="260"></td>
    <td><img src="docs/capturas/carrossel/2-questao-celular.webp" alt="Questão aberta no celular" width="260"></td>
    <td><img src="docs/capturas/carrossel/3-estatisticas.webp" alt="Gráfico de evolução nas estatísticas" width="260"></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/carrossel/4-cartao-resultado.webp" alt="Cartão de resultado para compartilhar" width="260"></td>
    <td><img src="docs/capturas/carrossel/5-codigo.webp" alt="Trecho do código do cliente da API" width="260"></td>
    <td></td>
  </tr>
</table>

As imagens estão em [`docs/capturas/carrossel/`](docs/capturas/carrossel/) (1080×1350, formato 4:5) e servem para posts e apresentações. Foram tiradas com uma conta de exemplo e histórico fictício.

## Funcionalidades

- Simulado rápido de 10 questões sorteadas (sem conta), simulado completo com as 80 questões de uma edição ou prática por matéria.
- Cartão de resultado para compartilhar (imagem para Stories e texto para WhatsApp).
- Seleção de todas as matérias disponíveis na edição escolhida.
- Busca de questões no menu lateral (Ctrl+K / ⌘K, ou a lupa no celular): pelo número ("37"), edição e número ("41 37"), matéria ou trecho do enunciado, sem acento. A questão abre com o gabarito comentado. O índice é gerado no build e só é baixado quando a busca abre.
- Revisão de erros: refaça as questões que você errou, agrupadas por matéria.
- Navegação livre pela prova, com mapa das questões (respondidas, conferidas, marcadas e em branco).
- Resposta pode ser trocada até o aluno pedir para ver o gabarito; depois, a questão fica travada e mostra o comentário.
- Marcar questões para revisar depois.
- Atalhos de teclado: A–D responde, ← → navega, M marca, R mostra a resposta, F finaliza, Shift+F liga o modo foco.
- Modo foco: layout escuro, sem menu, só a questão, a barra de progresso e o cronômetro.
- Cronômetro opcional: 5 horas ou sem limite na prova completa; de 30 a 60 minutos ou sem limite por matéria.
- Confirmação do navegador ao tentar sair durante o simulado, restauração do progresso após recarregar a página e aviso para continuar o simulado na tela inicial.
- Resultado com percentual, linha de aprovação (50%) e correção questão a questão, com filtro "Só erros". Questões em branco contam como erro.
- Cadastro com código de confirmação enviado por email, login com email e senha ou com a conta Google.
- Encerramento automático da sessão após uma hora sem atividade, com manutenção da sessão durante o uso ativo.
- Recuperação de senha por email. Em Minha conta, o aluno troca o nome (sem pedir a senha), o email e a senha, e escolhe tema, fonte e notificações.
- Salvamento do resultado e das respostas no backend para usuários autenticados.
- Minha conta: estatísticas por matéria, gráfico de evolução e histórico com a revisão das questões.
- Painel administrativo com contas online, criação e edição de usuários.
- Gestão de permissões de administrador e exclusão de contas, escolhendo entre manter os simulados anonimizados ou apagá-los.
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

Requer Node.js 22 ou mais novo (há um `.nvmrc`) e npm. Na raiz do frontend:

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

O cliente HTTP fica em [`src/api/`](src/api/) (o núcleo é [`src/api/client.ts`](src/api/client.ts)). A lista completa de rotas, com exemplos de requisição e resposta, está no [README do backend](https://github.com/DanilloTeod/simu-oab-backend#api), para não manter duas cópias.

**Endereço da API.** Por padrão o `npm run dev` usa `http://127.0.0.1:5000` e o build de produção usa o PythonAnywhere. A variável `VITE_API_URL` troca esse endereço sem mexer no código (por exemplo, uma prévia apontando para outro backend). Se for outro domínio, ele também precisa entrar no `connect-src` do [`vercel.json`](vercel.json). As variáveis do front estão em [`.env.example`](.env.example): copie para `.env.local` e preencha o que usar.

**Sessão.** O login guarda o JWT no `localStorage` (chave `token_oab`). A API encerra a sessão após uma hora sem atividade e revoga a sessão atual ao receber o logout. O frontend descarta respostas e reenvios de sessões que mudaram. A troca de senha ou de email invalida tokens anteriores. O [`vercel.json`](vercel.json) aplica CSP e headers de segurança.

**Troca de email.** Minha conta pede a senha atual e um código enviado ao endereço novo. O endereço anterior continua ativo até a confirmação.

**Cadastro.** Acontece em duas etapas: o aluno envia nome, email e senha, recebe um código de 6 dígitos por email e confirma na mesma tela. A confirmação já entra na conta.

**Login com Google.** O botão "Continuar com o Google" só aparece quando `VITE_GOOGLE_CLIENT_ID` existe no build (na Vercel, em Settings > Environment Variables; localmente, no `.env.local`). Ela recebe o mesmo ID de cliente OAuth configurado em `GOOGLE_CLIENT_ID` no backend. O Google só aceita origens cadastradas no ID de cliente, então o botão funciona no endereço principal e em `http://localhost:5173`, mas não nas prévias da Vercel, que mudam de endereço.

**Configuração do backend.** Para rodar a API localmente, siga o [README do backend](https://github.com/DanilloTeod/simu-oab-backend). Ele precisa permitir a origem do Vite e o domínio da Vercel em `FRONTEND_ORIGINS` (as prévias da Vercel também, para o login funcionar nelas). O email de confirmação e o de recuperação de senha dependem das variáveis de email do backend, que nunca vão no front. Para o primeiro acesso administrativo, configure o email em `ADMIN_EMAILS`, crie a conta e entre de novo; depois, use o painel para conceder permissões a outras contas.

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

## Google (SEO)

O app é uma SPA, então o HTML que o Google baixa viria com o `<div id="app">` vazio. No build, o `seoPlugin` do [`vite.config.ts`](vite.config.ts) usa [`src/seo/staticPages.ts`](src/seo/staticPages.ts) para:

- pôr o texto da tela inicial (modos e links das matérias) dentro do `<div id="app">`, trocado pelo React ao carregar;
- gerar páginas estáticas em `/materias` e `/materias/<matéria>`, com a contagem por edição e as questões mais recentes com gabarito e comentário;
- gerar o `sitemap.xml` com todas essas URLs.

Tudo sai dos arquivos em `public/data`: uma edição nova entra nas páginas e no sitemap sozinha. O botão das páginas de matéria abre `/?modo=materia&materia=<chave>`, com a matéria já escolhida.

## Testes

```bash
npm test            # Vitest: lógica, telas e contraste dos temas
npm run coverage    # Vitest com relatório de cobertura (coverage/index.html)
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
