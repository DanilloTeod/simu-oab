# Arquitetura do frontend

Este documento explica como o frontend do Simu OAB está organizado depois da
reescrita em React + TypeScript (novembro de 2026). A ideia é que dê para abrir
qualquer arquivo sabendo de antemão o papel dele.

## Visão geral

- **React 18 + TypeScript (strict) + Vite.** O build roda `tsc --noEmit` antes do
  `vite build`, então um erro de tipo impede o deploy.
- **React Router** com rotas reais (`/simulado`, `/conta/historico`...). O
  `vercel.json` manda qualquer rota que não seja arquivo para o `index.html`.
- **CSS Modules + variáveis CSS.** Cada componente tem o seu `.module.css`; as
  cores vêm das variáveis `--theme-*` definidas por tema em `src/styles/tokens.css`.
- **Sem biblioteca de estado.** O estado global é pouco e cabe em contextos:
  tema, notificações, confirmação, login e a prova em andamento.
- **Vitest + Testing Library** para os testes (`npm test`), ESLint (`npm run lint`).

O backend (Flask, repositório `simu-oab-backend`) não mudou: os mesmos endpoints,
as mesmas chaves no `localStorage` e o mesmo formato de envio dos simulados.

## Mapa de pastas

```text
src/
├── main.tsx              # Ponto de entrada: fontes, CSS global e a ordem dos providers
├── App.tsx               # Só renderiza as rotas
├── api/                  # Tudo que fala com a rede
│   ├── client.ts         # fetch com token, erros (ApiError) e limpeza da sessão em 401
│   ├── auth.ts           # login, cadastro, sessão, senha, perfil
│   ├── exams.ts          # salvar simulado, histórico paginado, estatísticas
│   ├── review.ts         # erros pendentes e envio da revisão
│   ├── admin.ts          # painel administrativo
│   ├── presence.ts       # contador de pessoas online
│   ├── questions.ts      # carrega os JSON de public/data (com cache)
│   └── types.ts          # formato das respostas do backend
├── features/             # Regras do produto, sem tela
│   ├── exam/             # prova: lógica, reducer, armazenamento, timer, atalhos, modo foco
│   ├── review/           # fila da revisão de erros
│   ├── stats/            # percentuais, matérias, geometria do gráfico
│   ├── themes/           # lista de temas, aplicação e ThemeContext
│   └── auth/             # AuthContext, logout por inatividade, presença
├── components/           # Peças visuais reaproveitadas (Button, TextField, Toast, ...)
├── routes/               # Uma pasta por tela
│   ├── Home/             # início: modos, formulário e painéis do aluno
│   ├── Exam/             # prova (layout B) e modo foco (layout C)
│   ├── Result/           # resultado com a correção questão a questão
│   ├── Auth/             # entrar, cadastro, recuperar e redefinir senha
│   ├── Account/          # Minha conta: estatísticas, histórico, perfil, senha
│   ├── Admin/            # painel administrativo
│   ├── guards.tsx        # RequireAuth, RequireAdmin, links antigos de senha
│   └── index.tsx         # tabela de rotas
├── styles/               # tokens.css (temas), focus.css (modo foco), global.css
├── test/                 # setup do Vitest e renderWithProviders
└── types/                # Question, Option, SimulationMode
```

Regra prática: **`features/` não importa de `routes/`**. As telas usam as regras,
nunca o contrário. Assim a lógica da prova pode ser testada sem montar tela.

## O fluxo de uma prova

1. **Home** (`routes/Home`). O aluno escolhe o modo (prova completa, por matéria
   ou revisão de erros; o modo fica na URL, `?modo=revisao`), a edição e o tempo.
2. **`useStartExam`** (`features/exam/useStartExam.ts`) carrega as questões
   (`api/questions.ts`), apaga qualquer prova antiga salva e dispara a ação
   `start` no reducer. Depois navega para `/simulado`.
3. **Reducer** (`features/exam/examReducer.ts`). Todo o estado da prova está aqui:
   questão atual, respostas, questões reveladas e marcadas, prazo do timer e
   status. Cada clique vira uma ação (`answer`, `reveal`, `goTo`, `toggleMark`,
   `finish`...). Uma resposta pode ser trocada até o aluno clicar em
   "Ver resposta"; depois disso a questão fica travada.
4. **`sessionStorage`** (`features/exam/examStorage.ts`). O `ExamProvider` salva a
   prova a cada mudança enquanto ela está em andamento, na chave
   `simu-oab-active-quiz`. Recarregar a página restaura a prova (as questões são
   recarregadas pelos ids). Se o prazo já passou, a prova é finalizada na hora.
   O formato antigo, da versão em JavaScript, ainda é lido.
5. **Tela da prova** (`routes/Exam/Exam.tsx`). Mapa das questões, timer, atalhos
   de teclado (`useExamShortcuts`) e o modo foco (`useFocusMode`, Shift+F).
6. **Envio** (`features/exam/useSubmitExam.ts`). Ao finalizar (pelo aluno ou pelo
   tempo), `summarize` calcula acertos e monta o corpo do
   `POST /api/simulados/salvar` (ou do `POST /api/revisao/salvar` na revisão).
   Questões em branco não vão no envio e contam como erro. Visitante sem login
   só vê o resultado. Se o token expirou (401), o resultado aparece mesmo assim,
   com o aviso para entrar de novo.
7. **Resultado** (`routes/Result`). Lê a prova finalizada do `ExamContext`,
   mostra o percentual, a linha de aprovação (50%, só na prova completa) e a
   correção de cada questão com `QuestionReview`.

## Temas

- A lista fica em `features/themes/themes.ts` (`THEMES`). O tema escolhido é
  salvo em `localStorage['site_theme']` e aplicado como `data-theme` no `<html>`.
- As cores de cada tema estão em `src/styles/tokens.css`. Os componentes só usam
  as variáveis `--theme-*`, nunca cores fixas.
- O teste `features/themes/contrast.test.ts` lê o CSS e confere o contraste
  (mínimo 4,5:1) de todas as combinações de texto e fundo de todos os temas.
- O tema `personal` é exclusivo: só aparece para os alunos liberados no backend
  pela variável `PERSONAL_THEME_STUDENT_IDS`. O frontend apenas lê
  `can_use_personal_theme` que vem do login/perfil.
- O **modo foco** não é um tema: `focus.css` sobrepõe as variáveis quando o
  `<html>` tem `data-focus="on"`, só durante a prova.

## Como adicionar uma tela

1. Crie a pasta em `src/routes/NomeDaTela/` com `NomeDaTela.tsx`,
   `NomeDaTela.module.css` e `NomeDaTela.test.tsx`.
2. Registre a rota em `src/routes/index.tsx`. Dentro de `<AppLayout>` ela ganha o
   menu lateral; se precisar de login, envolva com `<RequireAuth>`.
3. Dê um título à aba em `src/routes/pageTitle.ts`; sem isso a tela aparece
   como "Página não encontrada".
4. Se precisar de um item no menu, adicione em
   `src/components/AppLayout/navigation.ts`.
5. Chamadas ao backend vão em `src/api/` (com o tipo da resposta em
   `api/types.ts`), nunca direto na tela.
6. Teste com `renderWithProviders(<NomeDaTela />, { route: '/...' })` de
   `src/test/renderApp.tsx`, que já monta todos os providers.

## Como adicionar uma edição

1. Coloque `questoes_oab_<edição>_tipo1.json` em `public/data/`. O plugin
   `virtual:edicoes` (em `vite.config.ts`) lê os nomes dos arquivos e a edição
   nova aparece sozinha na tela inicial, já selecionada se for a mais recente.
2. No backend, gere o gabarito, senão a API recusa salvar simulados da edição:

   ```bash
   python scripts/gerar_gabaritos.py ../simu-oab/public/data
   ```

   e faça commit de `app/data/gabaritos.json` no `simu-oab-backend`.

## Onde estava → onde está

Tabela de cada função da versão em JavaScript puro (`src/js/`, removida) e o
lugar dela agora.

### `api.js`

| Antes | Agora |
| --- | --- |
| `limparDadosSessao` | `api/client.ts` → `clearSession` |
| `loadQuestions`, `loadEditionQuestions` | `api/questions.ts` → `loadEditionQuestions` |
| `loadReviewQuestions` | `api/questions.ts` → `loadReviewQuestions` |
| `login`, `cadastrar` | `api/auth.ts` → `login`, `register` |
| `registrarAtividadeSessao` | `api/auth.ts` → `touchSession` |
| `solicitarRecuperacaoSenha`, `redefinirSenha` | `api/auth.ts` → `requestPasswordReset`, `resetPassword` |
| `carregarPerfil`, `atualizarPerfil` | `api/auth.ts` → `getProfile`, `updateProfile` |
| `carregarEstatisticas`, `historico`, `enviarSimulado` | `api/exams.ts` → `getStats`, `getHistory`, `submitExam` |
| `carregarErrosPendentes`, `enviarRevisao` | `api/review.ts` → `getPendingErrors`, `submitReview` |
| `obterIdSessao`, `atualizarPresenca` | `api/presence.ts` → `updatePresence` |
| `carregarPainelAdmin`, `requisicaoAdmin` | `api/admin.ts` → `getAdminDashboard` (requisições via `api/client.ts`) |
| `criarUsuarioAdmin`, `atualizarPermissaoAdmin`, `editarUsuarioAdmin`, `excluirUsuarioAdmin` | `api/admin.ts` → `createUser`, `setAdmin`, `editUser`, `deleteUser` |

### `exam.js`, `review.js`, `stats.js`, `timer.js`, `themes.js`

| Antes | Agora |
| --- | --- |
| `normalizeSubject`, `getExamSubjects`, `getSubjectLabel`, `getQuestionsForSimulation`, `getTimerOptions`, `isQuestionAnnulled`, `getCorrectOption`, `isAnswerCorrect` | `features/exam/exam.ts` (mesmos nomes, tipados) |
| `groupPendingSubjects`, `buildReviewQueue`, `resolveReviewQuestions`, `isValidReviewQueue` | `features/review/review.ts` (mesmos nomes) |
| `formatPercentage`, `mergeSubjects`, `accuracyLevel` | `features/stats/stats.ts` (mesmos nomes) |
| `buildEvolutionChart`, `escapeXml` | `features/stats/stats.ts` → `evolutionChartGeometry` (cálculo) + `components/EvolutionChart` (SVG). O React escapa o texto sozinho. |
| `segundosRestantes`, `formatarTempo` | `features/exam/timer.ts` → `secondsLeft`, `formatTime` |
| `iniciarCronometro`, `pararCronometro` | `features/exam/useCountdown.ts` |
| `canUsePersonalTheme`, `applySavedTheme`, `setSiteTheme` | `features/themes/themes.ts` (mesmos nomes) + `ThemeContext.tsx` |

### `quiz-progress.js`, `state.js`, `notifications.js`, `nav-animations.js`, `main.js`

| Antes | Agora |
| --- | --- |
| `saveQuizProgress`, `restoreQuizProgress`, `clearQuizProgress` | `features/exam/examStorage.ts` → `saveExam`, `loadExam` + `restoreState`, `clearExam` |
| `protectQuizFromAccidentalExit` | `features/exam/useLeaveGuard.ts` |
| `state` (objeto global) | `features/exam/examReducer.ts` (prova) + `AuthContext` (login) + a URL (tela e modo) |
| `notify`, `playNotificationSound`, `getNotificationRegion` | `components/Toast/ToastProvider.tsx` → `useToast()` |
| `confirmAction` | `components/ConfirmDialog/ConfirmProvider.tsx` → `useConfirm()` |
| `setFieldError`, `clearFieldErrors` | prop `error` do `TextField` + `useFormErrors` em `routes/Auth/formError.ts` |
| `withButtonLoading` | prop `loading` do `Button` |
| `initNavAnimations` | removida (o menu novo não usa GSAP) |
| inicialização em `main.js` (perfil, inatividade, presença, restauração) | `features/auth/AuthContext.tsx`, `useInactivityLogout.ts`, `usePresence.ts`, `routes/Exam/Exam.tsx` |

### `views.js`

| Antes | Agora |
| --- | --- |
| `render` (tela HOME) | `routes/Home/` |
| `render` (tela QUIZ), `questaoRespondida`, `edicaoDaQuestao` | `routes/Exam/` (`Exam`, `QuestionView`, `QuestionMap`, `TimerCard`, `FocusLayout`) |
| `finalizarSimulado`, `resetarTentativa` | ação `finish` do reducer + `useSubmitExam`; `useStartExam` |
| `formatarComentario` | `routes/Exam/comment.ts` → `splitComment` + `Comment` em `RevealPanel.tsx` |
| `escaparHTML` | não é mais necessária: o React escapa o texto |
| `mostrarErroDeFormulario` | `routes/Auth/formError.ts` → `formErrorTarget`, `useFormErrors` |
| `alternarVisibilidadeSenhas` | `ShowPasswords` em `routes/Auth/AuthCard.tsx` |
| telas LOGIN, REGISTER, PASSWORD_RECOVERY, RESET_PASSWORD | `routes/Auth/` (`Login`, `Register`, `ForgotPassword`, `ResetPassword`) |
| `renderTelaConta`, `contaSecaoAtiva` | `routes/Account/AccountLayout.tsx` (abas viraram sub-rotas) |
| `renderSecaoEstatisticas` | `routes/Account/Stats.tsx` |
| `renderSecaoHistorico`, `renderSimuladoHistorico`, `formatarResumoMaterias`, `formatarMateria` | `routes/Account/History.tsx` |
| `renderQuestaoHistorico` | `components/QuestionReview/QuestionReview.tsx` (usado no resultado, no histórico e no admin) |
| `renderSecaoPerfil`, `renderSecaoSenha` | `routes/Account/Profile.tsx`, `Password.tsx` |
| `renderErroSecaoConta` | `routes/Account/SectionStatus.tsx` + `useSection.ts` |
| `formatarDataHistorico`, `formatarUltimoAcesso` | `routes/Account/format.ts` → `formatDate` |
| `renderTelaAdmin`, `renderSimuladoAdmin` | `routes/Admin/Admin.tsx`, `UserTable.tsx`, `UserForm.tsx` |
| `renderUsuariosOnline` | `routes/Admin/OnlineUsers.tsx` |
| `atualizarResumoPainelAdmin`, `agendarAtualizacaoResumoAdmin` | efeito de atualização a cada 30 s em `Admin.tsx` (`ADMIN_REFRESH_MS`) |
| `getHeaderUsuarioHTML`, `bindHeaderEvents` | `components/AppLayout/` (menu lateral, conta, sair) + `components/ThemePicker/` |
| `scrollTop` | `ScrollToTop` em `routes/index.tsx` (cada tela começa no topo) e um efeito em `Exam.tsx` (cada questão começa no topo) |
