# Redesign do front em React + TypeScript

Data: 2026-11-30 · Status: aguardando aprovação do Danillo
Mockups de referência: https://claude.ai/artifact/2CtP7JfxFysF1TtXariaBC (direções B e C)

## 1. Intenção

O Simu OAB funciona, mas a interface é genérica: um cartão com formulário, um bloco de texto de SEO e o rodapé. O Danillo quer um front com cara de produto profissional, para usar como peça de portfólio e mostrar que sabe conduzir o desenvolvimento de front-end com IA. O front fica com a IA; ele dá as ideias, revisa e ajusta. As partes de dados e engenharia (backend, SQL, CI, Alembic) continuam sendo projetos de estudo dele, e este redesign não mexe nelas.

Sucesso significa:
- quem abre o site vê um produto coerente e cuidado, no desktop e no celular;
- quem abre o repositório encontra um código React + TypeScript organizado, testado e documentado, que ele consegue explicar;
- nenhum aluno perde função ou dado na troca.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Reescrever a camada de telas em React + TypeScript (Vite), com o visual "B · Painel de estudos" como padrão.
- Oferecer o "C · Modo foco" como opção que o aluno ativa durante a prova.
- Manter todas as funções atuais (lista na seção 6).
- Manter os 12 temas de cor, incluindo o tema pessoal, que continua oculto (seção 7).
- Ter URLs reais por tela (hoje tudo vive em `/`).
- Documentar a arquitetura para o Danillo entender e para o guia de estudos apontar para os arquivos novos.

**Não-objetivos**
- Mudar o backend Flask ou o formato da API. O front novo consome os mesmos endpoints.
- Mudar o formato dos JSON de questões em `public/data`.
- Criar funções novas de produto além do que os mockups mostram (mapa da prova, marcar para revisar, atalhos).

**Anti-objetivos (seria um fracasso mesmo funcionando)**
- O site em produção ficar quebrado ou pela metade durante a migração.
- Um aluno perder um simulado em andamento ou o histórico salvo.
- O nome da pessoa do tema pessoal aparecer em qualquer arquivo, commit ou PR.
- Visual "genérico de IA": gradientes chamativos, emojis, cartões com borda colorida à esquerda.
- Perder acessibilidade em relação ao que existe hoje (foco visível, `aria-*`, contraste dos temas recém-corrigido).

## 3. Restrições

- Deploy na Vercel com o CSP atual em `vercel.json`: `script-src 'self'`, `font-src 'self' data:`, `connect-src` só a API do PythonAnywhere. Por isso as fontes são servidas pelo próprio site (pacotes `@fontsource`), sem Google Fonts e sem scripts de terceiros.
- A lista de edições é gerada pelo plugin `virtual:edicoes` do `vite.config.js`, a partir dos nomes em `public/data`. O plugin continua.
- Chaves do `localStorage` usadas hoje (`token_oab`, `user_name`, `is_admin`, `can_use_personal_theme`, `site_theme`, `account_last_activity_at`, `presence_session_id`) são mantidas com o mesmo nome e formato, para ninguém ser deslogado na troca. O simulado em andamento continua no `sessionStorage` (`simu-oab-active-quiz`), como hoje: sobrevive a recarregar a página, não a fechar a aba.
- O CORS do backend não aceita as prévias da Vercel (ver seção 9).
- Idioma da interface: português.

## 4. Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | Reescrever a interface em React + TS, reaproveitando a lógica | O visual é feito uma vez; código limpo; produção só troca quando tudo funciona | Entrega grande de uma vez |
| B | Migrar tela por tela dentro do app atual | Cada passo vai ao ar | Semanas com dois mundos convivendo e uma ponte de estado global; visual misturado |
| C | Manter JS puro e só redesenhar | Mais barato | Perde o sinal de React/TS que o Danillo quer no portfólio |

O Danillo escolheu a **A** em 2026-11-30. Os módulos de lógica (`exam.js`, `stats.js`, `timer.js`, `review.js`, `editions.js`, `quiz-progress.js`, `api.js`) já são separados e testados e viram TypeScript quase sem mudança. Só `views.js`, `nav-animations.js`, `notifications.js` e `style.css` são reescritos.

## 5. Decisões de visual (tomadas pelo Danillo)

- **Padrão: direção B, "Painel de estudos".** Menu lateral escuro com Início, Simulados, Revisar erros, Estatísticas, Histórico (e Admin para administradores); conta e troca de tema no rodapé do menu. Tela inicial com os três modos em cartões grandes, acerto por matéria e últimos simulados. Tela da prova com a questão à esquerda e, à direita, o timer e um mapa das questões (respondida, marcada, em branco, atual).
- **Opcional: direção C, "Modo foco".** O aluno liga e desliga o modo foco durante a prova. Ele esconde o menu e o painel lateral, usa fundo escuro com destaque âmbar, deixa o timer em fonte mono no topo, mostra uma barra fina de progresso das 80 questões e exibe as dicas de atalho no rodapé.
- **Temas.** Os 12 temas de hoje continuam (Papel, Névoa, Oceano, Floresta, Ameixa, Pôr do sol, as cinco versões escuras e o tema pessoal) e mudam só cores, nunca a estrutura. O modo foco tem paleta própria e não depende do tema.

## 6. Funções que precisam existir no front novo

Paridade com o README e o `views.js` atuais:
1. Prova completa (80 questões) com escolha da edição.
2. Simulado por matéria (edição + matéria).
3. Revisar erros (matéria e quantidade: 10, 20, 40 ou todas), corrigida pelo servidor.
4. Cronômetro opcional (opções de `getTimerOptions`), com finalização automática quando o tempo acaba.
5. Revelar e ocultar a resposta e o comentário durante o simulado.
6. Questões anuladas contam como acerto (`isQuestionAnnulled` e `isAnswerCorrect`).
7. Restaurar o simulado depois de recarregar a página e confirmar antes de sair no meio da prova.
8. Tela de resultado com revisão questão a questão.
9. Cadastro, login, recuperação de senha (link com `?reset_token=`), edição de perfil e troca de senha.
10. Sessão encerrada após 1 hora sem atividade, com sincronização periódica de atividade.
11. Contador de estudantes online (presença).
12. Histórico paginado com revisão de questões, gabarito e comentários.
13. Estatísticas: acerto por matéria, nível de acerto e gráfico de evolução.
14. Painel admin: resumo, usuários online, criar, editar e excluir usuário, alternar admin, com atualização periódica.
15. Notificações acessíveis, erros junto aos campos e confirmação de ações destrutivas.
16. Página 404.
17. Metadados de SEO, dados estruturados e conteúdo de `<noscript>` no `index.html`.

**Como o aluno responde (decidido pelo Danillo em 2026-11-30):** navegação livre, como na prova real.
- O aluno vai para qualquer questão pelo mapa, por Anterior/Próxima ou pelas setas, e pode voltar.
- Clicar numa alternativa registra a resposta na hora (não há mais botão "Confirmar resposta"). Ela pode ser trocada quantas vezes o aluno quiser.
- "Ver resposta" continua em cada questão. Ao abrir, mostra o gabarito e o comentário e trava a resposta daquela questão. O mapa mostra essas questões com um estado próprio ("conferida").
- A prova termina pelo botão Finalizar (com confirmação, avisando quantas estão em branco) ou quando o tempo acaba. Questões em branco contam como erro.
- Para o backend: `total_questions` é o total de questões do simulado, `score` é o número de acertos (o servidor recalcula pelo gabarito dele de qualquer forma), e `answers` traz uma entrada por questão respondida, sem repetir questão, no mesmo formato de hoje. Questões em branco não são enviadas; o validador do backend já aceita menos respostas que `total_questions`. Isso mantém o histórico e as estatísticas consistentes com os simulados antigos.
- A revisão de erros usa a mesma tela e o mesmo mapa.

Novidades que vêm dos mockups:
- Mapa da prova (navegar clicando no número da questão).
- Marcar questão para revisar depois, dentro do mesmo simulado. Fica só no progresso local e não vai para o backend.
- Atalhos de teclado na prova (A–D respondem, ← → navegam, M marca), ativos nos dois modos e anunciados no modo foco.
- Tela inicial para visitante (sem login): mostra os três modos e um convite para entrar. Os painéis de acerto e de últimos simulados aparecem só para quem está logado.

## 7. Tema pessoal (oculto)

Continua o mecanismo atual, que já não identifica ninguém:
- o tema tem o nome genérico `personal` e o rótulo "Roxo personalizado";
- quem pode usar é decidido no servidor pela variável de ambiente `PERSONAL_THEME_STUDENT_IDS`, que não está no repositório, e chega ao front pelo campo `can_use_personal_theme` do login e do perfil;
- o seletor só mostra o tema para quem tem permissão.

Regra: nenhum nome de pessoa em código, comentários, commits, PRs ou neste documento. As cores do tema ficam no CSS público, como hoje, porque não revelam a quem ele pertence.

## 8. Arquitetura

**Stack:** React 18 + TypeScript (strict) + Vite; React Router para as URLs; CSS Modules mais variáveis CSS para os temas; Vitest + Testing Library para testes; ESLint. Sem biblioteca de componentes pronta, para o visual ser próprio. Sem gerenciador de estado externo: Context + hooks.

**Pastas:**

```
src/
  main.tsx, App.tsx          entrada, provedores e rotas
  routes/                    uma pasta por tela (Home, Exam, Result, Review, Account/*, Admin, Auth/*, NotFound)
  components/                peças de interface reutilizáveis (Button, Select, Card, Sidebar, QuestionMap, Timer, Toast, ConfirmDialog...)
  features/
    exam/                    regras da prova (o exam.ts e o timer.ts de hoje), hook useExamSession, persistência do progresso
    review/                  review.ts e o hook da revisão de erros
    stats/                   stats.ts e o gráfico de evolução
    auth/                    AuthContext, sessão, inatividade, presença
    themes/                  themes.ts, ThemeContext e tokens
  api/                       cliente HTTP tipado (o api.js de hoje dividido por recurso) e tipos das respostas
  styles/                    tokens.css (temas), global.css, focus.css (modo foco)
docs/
  ARQUITETURA.md             mapa dos arquivos, fluxo de dados, como adicionar uma tela; base para o guia de estudos
```

**Rotas:** `/` início, `/simulado` (prova em andamento), `/resultado`, `/entrar`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha?reset_token=`, `/conta/estatisticas`, `/conta/historico`, `/conta/perfil`, `/conta/senha`, `/admin`, `*` 404. É preciso adicionar ao `vercel.json` um rewrite de tudo para `index.html`, mantendo os headers atuais. Links antigos com `/?reset_token=` continuam funcionando com um redirecionamento.

**Estado da prova:** um reducer em `features/exam` substitui o objeto global `state`. Ele é salvo no `sessionStorage` em formato novo (com marcações e respostas fora de ordem); um simulado salvo no formato antigo é convertido na leitura. Se a produção voltar para a versão antiga, um simulado em andamento no formato novo é descartado. Esse risco foi aceito, porque a janela é curta e o histórico salvo no servidor não é afetado.

**Testes:** os testes atuais de `tests/` passam para Vitest, sobre os módulos em TS. Novos testes cobrem o reducer da prova, os atalhos de teclado e o fluxo principal (iniciar, responder, finalizar), com a API mockada.

**Mostrar o uso de IA:** este documento, o plano de implementação e uma seção do README sobre como o front foi construído com IA (processo, o que o Danillo decidiu, o que foi gerado e revisado) ficam no repositório como parte do portfólio.

## 9. Entrega e troca

1. Todo o trabalho fica na branch `claude/project-thread-kgoe5i`. A Vercel gera uma prévia a cada push.
2. O Danillo compara a prévia com o site atual. O PR só é mergeado quando todas as funções da seção 6 forem conferidas.
3. Hoje o CORS do backend aceita só `localhost:5173`, `127.0.0.1:5173` e `simu-oab.vercel.app` (variável `FRONTEND_ORIGINS`). Para testar login na prévia, o Danillo acrescenta a URL fixa da prévia da branch nessa variável no PythonAnywhere, sem mudar código. Sem isso, a prévia funciona para visitantes e o login é testado localmente.
4. A outra conversa ("Fixar e ajustar a barra do topo") melhora o site atual, que continua no ar até a troca. O cabeçalho novo é o menu lateral do B, então aquela correção não é portada.
5. Depois do merge, o guia de estudos é atualizado com os novos caminhos (o E4 sai e o lado front do E2 muda).

## 10. Decisões que ficaram com quem implementa (chamadas do Claude)

- CSS Modules em vez de Tailwind: menos dependência e classes legíveis para o Danillo estudar.
- Sem TanStack Query ou Redux: o volume de dados é pequeno e hooks próprios bastam.
- Celular: o menu lateral vira barra de navegação inferior; o mapa da prova abre como painel deslizante.
- Animações: transições CSS simples; o GSAP sai se nada mais precisar dele.
- Gráfico de evolução: SVG próprio, como hoje (`buildEvolutionChart`), sem biblioteca de gráficos.
- Telas sem mockup (resultado, histórico, estatísticas, perfil, senha, admin, login, cadastro, recuperação e 404) seguem a linguagem do B. O Danillo revisa essas telas na prévia, sem uma rodada de mockups antes.
- Contador de estudantes online, crédito do autor, e-mail de suporte e link do GitHub continuam: o contador e o GitHub ficam no rodapé do menu lateral, e o crédito com o e-mail de suporte fica no fim da tela inicial e das páginas de conta.
- Nomes de arquivos e componentes em inglês, textos da interface em português. Os nomes das funções de lógica que hoje estão em português podem ser mantidos.
