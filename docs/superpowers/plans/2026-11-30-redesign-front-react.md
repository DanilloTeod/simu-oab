# Redesign do front em React + TypeScript: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir a camada de telas do Simu OAB (`src/js/views.js` + `style.css`) por uma aplicação React + TypeScript com o visual "B · Painel de estudos" e o "Modo foco" opcional, sem perder nenhuma função.

**Architecture:** A lógica pura que já existe (`exam`, `review`, `stats`, `timer`, `editions`, `themes`, `api`) é portada para TypeScript quase sem mudanças. Sobre ela entram três camadas: um cliente HTTP tipado em `src/api/`, a lógica de cada domínio com seus hooks e contexts em `src/features/`, e as telas em `src/routes/`, montadas com componentes de `src/components/`. O estado da prova vive em um reducer puro, salvo no `sessionStorage`.

**Tech Stack:** React 18, TypeScript (strict), Vite 8, React Router 6, CSS Modules mais variáveis CSS, Vitest e Testing Library (jsdom), ESLint (typescript-eslint e react-hooks), e as fontes `@fontsource/inter`, `@fontsource/space-grotesk` e `@fontsource/jetbrains-mono`.

**Spec:** `docs/superpowers/specs/2026-11-30-redesign-front-react-design.md`. Leia junto com este plano. Mockups de referência: https://claude.ai/artifact/2CtP7JfxFysF1TtXariaBC (artboards B-Inicio, B-Questao, C-Questao).

## Global Constraints

- Branch `claude/project-thread-kgoe5i`. Só fazer push e abrir PR com o ok do Danillo. Nunca fazer merge.
- Os textos da interface ficam em português, e os nomes de arquivos e componentes em inglês.
- **Tema pessoal:** o id é `personal` e o rótulo "Roxo personalizado". Nenhum nome de pessoa pode aparecer em código, comentário, commit ou PR.
- **CSP do `vercel.json` sem mudanças:** sem Google Fonts, sem CDN e sem scripts inline. Fontes só via `@fontsource`.
- **Chaves de `localStorage` mantidas:** `token_oab`, `user_name`, `is_admin`, `can_use_personal_theme`, `site_theme`, `account_last_activity_at`, `presence_session_id`. Também entra uma chave nova, `exam_focus_mode`.
- **Simulado em andamento:** fica em `sessionStorage['simu-oab-active-quiz']`.
- **API:** `API_BASE_URL` é `http://127.0.0.1:5000` em dev e `https://danilloteod.pythonanywhere.com` em produção. Endpoints e payloads iguais aos de `src/js/api.js`.
- **Sessão:** encerra após `60 * 60 * 1000` ms sem atividade e sincroniza a atividade a cada `2 * 60 * 1000` ms.
- **Opções de tempo:** as de `getTimerOptions` atuais, com rótulos idênticos.
- **Revisão de erros:** tamanhos `[10, 20, 40, null]` (`REVIEW_SIZE_OPTIONS`).
- **Aprovação:** `PASSING_PERCENTAGE = 50`.
- **Sem dependências de UI prontas:** nada de MUI, Tailwind, Redux ou TanStack Query.
- **Visual:** sem gradientes decorativos, emojis ou cartões com borda colorida à esquerda.
- **Acessibilidade:** alvos de toque com pelo menos 44px, foco visível e contraste de texto de pelo menos 4,5:1 em todos os temas.
- **Telas:** funcionam em 360px de largura sem rolagem horizontal.

## Review Focus

1. **Atalhos com o foco num campo.** Se o foco estiver em `input`, `select`, `textarea` ou `[contenteditable]`, ou se Ctrl, Meta ou Alt estiverem pressionados, os atalhos A–D, M, F e as setas não podem agir. Teste na Task 9.
2. **Prazo vencido ao restaurar.** Se o simulado é restaurado depois que o `timerDeadline` já passou, ele é finalizado na hora, sem tela de questão. Teste na Task 7.
3. **Formato antigo no `sessionStorage`.** Um simulado salvo pela versão antiga (shape em `src/js/quiz-progress.js`) é convertido, e não descartado. Teste na Task 7.
4. **Token expirado (401) ao enviar o resultado.** O resultado aparece mesmo assim, com o aviso "Sua sessão expirou. Entre novamente para salvar seus próximos simulados.", e a sessão local é limpa. Teste na Task 9.
5. **`site_theme = 'personal'` sem permissão, ou o valor legado `'purple'`.** No primeiro caso o tema volta para `ocean`; no segundo, vira `plum`. Teste na Task 4.

---

### Task 1: Base do projeto React + TS

**Files:**
- Modify: `package.json`, `vite.config.js` → `vite.config.ts`, `index.html` (script vira `/src/main.tsx`; o resto do `<head>` e o `<noscript>` ficam), `vercel.json` (acrescentar `"rewrites": [{ "source": "/((?!assets/|data/).*)", "destination": "/index.html" }]`, mantendo os headers)
- Create: `tsconfig.json` (strict, `jsx: react-jsx`, alias `@/` → `src/`), `src/vite-env.d.ts` (declara `virtual:edicoes` exportando `EDICOES: string[]`), `src/main.tsx`, `src/App.tsx`, `eslint.config.js`, `src/test/setup.ts`
- Move: `src/js/editions.js` → `src/features/exam/editions.ts`, porque o plugin `virtual:edicoes` passa a importar dali
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: scripts `npm run dev | build | test | lint | typecheck`. O `test` roda `vitest run`, e o `typecheck` roda `tsc --noEmit`.

- [ ] **Step 1:** Instalar `react react-dom react-router-dom @fontsource/inter @fontsource/space-grotesk @fontsource/jetbrains-mono` e, como dev, `typescript @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom eslint typescript-eslint eslint-plugin-react-hooks @types/react @types/react-dom`. Remover `gsap`.
- [ ] **Step 2:** Escrever `App.test.tsx` com `it('renderiza a aplicação', ...)`, que renderiza `<App />` em `MemoryRouter` e espera `getByText('Simu OAB')`.
- [ ] **Step 3:** Rodar `npm test`. Esperado: FAIL (App não existe).
- [ ] **Step 4:** Criar `App.tsx`, que por enquanto mostra só o texto "Simu OAB", e `main.tsx`, que monta com `BrowserRouter` e importa as fontes.
- [ ] **Step 5:** Rodar `npm test && npm run typecheck && npm run build`. Esperado: tudo passa, e o build gera `dist/index.html`.
- [ ] **Step 6:** Commit: `chore: base React + TypeScript com Vite e Vitest`.

### Task 2: Lógica pura em TypeScript

**Files:**
- Create: `src/types/question.ts`, `src/features/exam/exam.ts`, `src/features/exam/timer.ts`, `src/features/review/review.ts`, `src/features/stats/stats.ts`
- Move tests: `tests/exam.test.js` → `src/features/exam/exam.test.ts`, `tests/review.test.js` → `src/features/review/review.test.ts` e `tests/stats.test.js` → `src/features/stats/stats.test.ts`, trocando `node:test`/`assert` por `vitest`
- Test: também `src/features/exam/timer.test.ts`

**Interfaces:**
- Produces:
  - `type Option = 'a' | 'b' | 'c' | 'd'`
  - `interface Question { id: number; materia: string; enunciado: string; alternativas: Record<Option, string>; correta: string | null; anulada?: boolean; comentario?: string; edicao?: string }`
  - `type SimulationMode = 'full' | 'subject' | 'review'`
  - `exam.ts`: `normalizeSubject`, `getExamSubjects`, `getSubjectLabel`, `getQuestionsForSimulation(questions, mode, subject)`, `getTimerOptions(mode): { minutes: number | null; label: string }[]`, `isQuestionAnnulled`, `getCorrectOption(q): Option | ''`, `isAnswerCorrect(q, answer)`
  - `timer.ts`: `secondsLeft(deadline: number | null, now?: number): number | null` e `formatTime(seconds: number, withHours?: boolean): string`, ambos puros. O intervalo vira hook na Task 9.
  - `review.ts`: `REVIEW_SIZE_OPTIONS`, `groupPendingSubjects`, `buildReviewQueue`, `resolveReviewQuestions`, `isValidReviewQueue`, mais `type ReviewItem = { edition: string; question_id: number }` (conferir o shape real em `src/js/review.js`)
  - `stats.ts`: `PASSING_PERCENTAGE`, `formatPercentage`, `mergeSubjects`, `accuracyLevel(): 'strong' | 'medium' | 'weak'`, `evolutionChartGeometry(points: { percentage: number; label: string }[])`. Esta última retorna coordenadas, `{ width, height, ticks: { value, y }[], points: { x, y, label, percentage }[] }`, no lugar da string SVG. O SVG vira componente na Task 13, e as constantes de margem e tamanho (640×280, margens 16/20/36/44) ficam.

- [ ] **Step 1:** Mover e converter os testes existentes. Acrescentar `timer.test.ts` com `formatTime(3725, true) === '01:02:05'`, `formatTime(65) === '01:05'`, `secondsLeft(null) === null` e `secondsLeft(10_500, 10_000) === 1`. Acrescentar também em `stats.test.ts`: `evolutionChartGeometry([{percentage: 50, label: 'x'}]).points[0].x === 44 + (640 - 64) / 2`.
- [ ] **Step 2:** Rodar `npm test`. Esperado: FAIL nos imports.
- [ ] **Step 3:** Portar os módulos com tipos. O comportamento fica idêntico, exceto o gráfico, que agora retorna geometria.
- [ ] **Step 4:** Rodar `npm test && npm run typecheck`. Esperado: PASS.
- [ ] **Step 5:** Commit: `refactor: portar lógica da prova, revisão e estatísticas para TypeScript`.

### Task 3: Cliente da API tipado

**Files:**
- Create: `src/api/client.ts`, `src/api/types.ts`, `src/api/auth.ts`, `src/api/questions.ts`, `src/api/exams.ts`, `src/api/review.ts`, `src/api/account.ts`, `src/api/admin.ts`, `src/api/presence.ts`
- Test: `src/api/client.test.ts`, `src/api/exams.test.ts`

**Interfaces:**
- Produces:
  - `class ApiError extends Error { status: number }`
  - `request<T>(path: string, init?: RequestInit & { auth?: boolean }): Promise<T>`. Usa `API_BASE_URL`. Com `auth`, envia `Authorization: Bearer <token_oab>`. Em 401 autenticado, chama `clearSession()` e lança `ApiError(401)`. O erro do corpo `{ erro | message }` vira a mensagem.
  - `clearSession()` remove `token_oab`, `user_name`, `is_admin`, `can_use_personal_theme` e `account_last_activity_at`.
  - Uma função por endpoint de `src/js/api.js`, com os mesmos caminhos e corpos e nomes em inglês. Lista: `login`, `register`, `touchSession`, `requestPasswordReset`, `resetPassword`, `getProfile`, `updateProfile`, `getStats`, `getPendingErrors`, `submitReview`, `submitExam({ edition, total_questions, score, answers })`, `getHistory(page, perPage)` (lê os headers `X-Total-Pages` etc.), `updatePresence`, `getAdminDashboard`, `createUser`, `setAdmin`, `editUser` e `deleteUser`. Em `questions.ts` ficam `loadEditionQuestions(edition): Promise<Question[]>`, que lê `/data/questoes_oab_<ed>_tipo1.json` e devolve `.questoes`, e `loadReviewQuestions(queue)`.
  - `login`/`getProfile` gravam as mesmas chaves de `localStorage` que hoje, inclusive `can_use_personal_theme`.
  - Os tipos de resposta em `types.ts` são copiados dos usos em `views.js` e conferidos contra `simu-oab-backend/app/routes/*.py`.

- [ ] **Step 1:** Testes com `fetch` mockado (`vi.stubGlobal`). Casos:
  - `request` sem `auth` não envia `Authorization`;
  - 401 autenticado limpa `token_oab` e rejeita com `status === 401`;
  - `submitExam` faz POST em `/api/simulados/salvar` com o corpo exato;
  - `getHistory(2)` retorna `{ items, totalPages }` a partir dos headers.
- [ ] **Step 2:** Rodar `npm test src/api`. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar `npm test src/api && npm run typecheck`. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: cliente HTTP tipado para a API Flask`.

### Task 4: Temas e tokens de design

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/focus.css`, `src/features/themes/themes.ts`, `src/features/themes/ThemeContext.tsx`
- Move test: `tests/themes.test.js` → `src/features/themes/themes.test.ts`
- Test: `src/features/themes/contrast.test.ts`

**Interfaces:**
- Produces:
  - `THEMES: { id: ThemeId; label: string; swatch: [string, string] }[]`, com os 12 de `views.js:862`, na mesma ordem e com os mesmos rótulos;
  - `applySavedTheme(): ThemeId`, `setSiteTheme(id): boolean` e `canUsePersonalTheme()`, com o mesmo comportamento de hoje;
  - `useTheme(): { theme: ThemeId; setTheme(id): boolean; available: typeof THEMES }`, em que `available` filtra `personal` sem permissão.
- Tokens: para cada `:root[data-theme=…]`, copiar de `style.css` (linhas 2679–2760 e 3016–3101) os valores de `--theme-page`, `--theme-surface`, `--theme-surface-rgb`, `--theme-text`, `--theme-muted`, `--theme-border`, `--theme-accent`, `--theme-accent-text`, `--theme-accent-contrast`, `--theme-soft`, `--theme-input-*`, `--theme-success-text`, `--theme-warning-text` e `--theme-danger-text`. Copiar também a correção de `mist` na linha 3566. O seletor `purple` do CSS antigo vira `plum`. Acrescentar dois tokens por tema: `--theme-nav-bg` e `--theme-nav-text`, para o menu lateral escuro do B. Nos temas claros o menu fica escuro, derivado do texto do tema; nos escuros, usa a superfície. O `focus.css` define `[data-focus='on']` com a paleta do mockup C (`#0B0D10`, `#14171C`, `#E8EAED`, `#9AA1AC`, acento `#F5B83D`), independente do tema.

- [ ] **Step 1:** Mover o teste de temas e acrescentar os casos do Review Focus 5: `site_theme='purple'` aplica `plum`, e `'personal'` sem permissão aplica `ocean`.
- [ ] **Step 2:** Escrever `contrast.test.ts`. Ele lê `tokens.css` como texto, extrai as variáveis de cada tema e confere, com uma função `contrastRatio(hexA, hexB)` local, que `text/page`, `text/surface`, `muted/surface`, `accent-text/surface`, `accent-contrast/accent` e `nav-text/nav-bg` são todos `>= 4.5`.
- [ ] **Step 3:** Rodar os testes. Esperado: FAIL.
- [ ] **Step 4:** Implementar os tokens, o `global.css` (reset, fontes Inter e Space Grotesk nos títulos, `:focus-visible`) e o `ThemeContext`.
- [ ] **Step 5:** Rodar `npm test src/features/themes`. Esperado: PASS.
- [ ] **Step 6:** Commit: `feat: tokens de design e os 12 temas`.

### Task 5: Componentes base, notificações e confirmação

**Files:**
- Create: `src/components/{Button,Select,TextField,Card,Icon,Badge}/*.tsx` + `.module.css`, `src/components/Toast/ToastProvider.tsx`, `src/components/ConfirmDialog/ConfirmProvider.tsx`
- Test: `src/components/Toast/ToastProvider.test.tsx`, `src/components/ConfirmDialog/ConfirmProvider.test.tsx`

**Interfaces:**
- Produces:
  - `useToast(): (message: string, type?: 'info' | 'success' | 'error') => void`, com uma região `aria-live="polite"`;
  - `useConfirm(): (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>`, que usa `<dialog>` nativo com foco preso e Esc para cancelar;
  - `<Button variant="primary|secondary|ghost|danger" loading?>`;
  - `<TextField label error?>`, com o erro ligado por `aria-describedby`, substituindo `setFieldError`;
  - `<Icon name="home|exam|review|stats|history|admin|moon|bookmark|chevron-left|chevron-right|check|x" />`, em SVG inline com traço, igual aos mockups.

- [ ] **Step 1:** Testes:
  - o toast aparece na região `aria-live` e some depois de 5 s (fake timers);
  - `confirm()` resolve `true` ao clicar no botão de confirmar e `false` com Esc.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar, seguindo os estilos do mockup B (raio 10–14px, Space Grotesk nos títulos).
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: componentes base, notificações e diálogo de confirmação`.

### Task 6: Sessão, layout e rotas

**Files:**
- Create: `src/features/auth/AuthContext.tsx`, `src/features/auth/useInactivityLogout.ts`, `src/features/auth/usePresence.ts`, `src/components/AppLayout/{AppLayout,Sidebar,BottomNav,OnlineCounter,SiteCredits}.tsx`, `src/routes/NotFound.tsx`, `src/routes/index.tsx`
- Modify: `src/App.tsx`
- Test: `src/features/auth/AuthContext.test.tsx`, `src/features/auth/useInactivityLogout.test.ts`, `src/routes/routes.test.tsx`

**Interfaces:**
- Consumes: `getProfile`, `touchSession`, `updatePresence` e `clearSession` (Task 3); `applySavedTheme` (Task 4); `useToast` (Task 5).
- Produces:
  - `useAuth(): { user: { name: string; isAdmin: boolean; canUsePersonalTheme: boolean } | null; login(email, senha): Promise<void>; logout(): void; refresh(): Promise<void> }`;
  - as rotas da spec, seção 8;
  - `<RequireAuth>` e `<RequireAdmin>`, que mandam para `/entrar?next=…`;
  - um redirecionamento de `/?reset_token=X` para `/redefinir-senha?reset_token=X`.
- Layout: menu lateral com 232px a partir de 900px de largura. Abaixo disso, vira barra inferior com Início, Simulados, Revisar, Estatísticas e Conta. O contador online e o link do GitHub ficam no rodapé do menu. `SiteCredits` traz o texto do rodapé atual do `index.html` e é usado no fim da Home e das páginas de conta. Admin só aparece para `isAdmin`. A rota `/simulado` usa layout próprio (Task 9).

- [ ] **Step 1:** Testes:
  - com `token_oab` e `user_name` no storage, `useAuth().user.name` vem preenchido;
  - `logout()` limpa as chaves;
  - inatividade: com fake timers, depois de 60 min sem eventos, chama `logout` e mostra o toast "Sua sessão foi encerrada após uma hora de inatividade.";
  - rotas: `/qualquer` mostra a 404, `/admin` sem admin redireciona, e `/?reset_token=abc` vai para `/redefinir-senha?reset_token=abc`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar, trazendo a lógica de sessão de `src/js/main.js:16-155` para os hooks.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: sessão, layout com menu lateral e rotas`.

### Task 7: Reducer da prova e persistência

**Files:**
- Create: `src/features/exam/examReducer.ts`, `src/features/exam/examStorage.ts`
- Test: `src/features/exam/examReducer.test.ts`, `src/features/exam/examStorage.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface ExamState {
    mode: SimulationMode; edition: string; subject: string | null; reviewQueue: ReviewItem[];
    questions: Question[]; currentIndex: number;
    answers: Record<number, Option>;   // chave = índice da questão
    revealed: number[]; marked: number[];
    timerDurationMinutes: number | null; timerDeadline: number | null;
    status: 'in_progress' | 'finished'; finishedBy: 'user' | 'timeout' | null;
  }
  type ExamAction =
    | { type: 'start'; questions: Question[]; mode; edition; subject; reviewQueue; timerDurationMinutes: number | null; now: number }
    | { type: 'answer'; option: Option }          // ignorado se a questão atual estiver em revealed
    | { type: 'reveal' } | { type: 'goTo'; index: number } | { type: 'next' } | { type: 'prev' }
    | { type: 'toggleMark' } | { type: 'finish'; by: 'user' | 'timeout' };
  examReducer(state: ExamState | null, action: ExamAction): ExamState
  summarize(state): { total: number; answered: number; blank: number; correct: number;
                      payloadAnswers: { question_id: number; selected_option: Option }[] }
  questionStatus(state, index): 'current' | 'revealed' | 'answered' | 'marked' | 'blank'
  // examStorage.ts
  saveExam(state: ExamState): void   // grava { version: 2, ...sem `questions`, com questionIds }
  loadExam(): StoredExam | null       // aceita v2 e o formato legado; inválido → limpa e null
  clearExam(): void
  ```
- Regras:
  - `correct` conta anuladas como acerto (`isAnswerCorrect`), e questões em branco não entram em `payloadAnswers`;
  - `goTo` limita o índice a `[0, questions.length - 1]`;
  - `deadline = now + minutes * 60_000`, ou `null`.
- Conversão do legado (shape de `src/js/quiz-progress.js`):
  - `answers[i] = legacy.answers[i]` para `i < currentIndex`;
  - se `selectedAnswer` existir, ele vira `answers[currentIndex]`;
  - se `answerRevealed` for verdadeiro, `revealed = [currentIndex]`;
  - os ids das questões vêm de `legacy.questionId`.
- Restauração: quem restaura (Task 9) recarrega as questões, reordena pelos ids e, se `timerDeadline <= Date.now()`, despacha `finish({ by: 'timeout' })` na hora (Review Focus 2).

- [ ] **Step 1:** Testes do reducer, um `it` por regra:
  - `answer` grava;
  - `answer` depois de `reveal` não troca;
  - `goTo(99)` limita;
  - `toggleMark` alterna;
  - `summarize` com 3 questões, 1 certa, 1 errada e 1 em branco dá `{ total: 3, answered: 2, blank: 1, correct: 1 }`;
  - questão anulada respondida conta como acerto;
  - `questionStatus` dá prioridade a `current > revealed > answered > marked > blank`.
- [ ] **Step 2:** Testes do storage:
  - um round-trip v2;
  - um objeto legado com `currentIndex: 2`, `answers: ['a','c']`, `questionId: [1,2]`, `selectedAnswer: 'b'` e `answerRevealed: true` vira `answers {0:'a',1:'c',2:'b'}` e `revealed [2]`;
  - JSON inválido devolve `null` e limpa a chave.
- [ ] **Step 3:** Rodar. Esperado: FAIL.
- [ ] **Step 4:** Implementar.
- [ ] **Step 5:** Rodar. Esperado: PASS.
- [ ] **Step 6:** Commit: `feat: reducer da prova com navegação livre e persistência`.

### Task 8: Tela inicial (B)

**Files:**
- Create: `src/routes/Home/Home.tsx` + `.module.css`, `src/routes/Home/ModeCards.tsx`, `src/routes/Home/StartForm.tsx`, `src/routes/Home/DashboardPanels.tsx`, `src/features/exam/useStartExam.ts`
- Test: `src/routes/Home/Home.test.tsx`

**Interfaces:**
- Consumes: `EDICOES`, `getTimerOptions`, `getExamSubjects`, `loadEditionQuestions`, `getPendingErrors`, `buildReviewQueue`, `groupPendingSubjects`, `getStats` e `getHistory(1, 3)`.
- Produces: `useStartExam(): (config: { mode; edition; subject; reviewQueue; timerDurationMinutes }) => Promise<void>`. Ele carrega as questões, despacha `start`, salva e navega para `/simulado`.
- Comportamento:
  - os três cartões de modo, como no B-Inicio;
  - abaixo deles, o formulário do modo escolhido: edição, matéria (carregada da edição), tamanho da revisão (com os erros pendentes por matéria; visitante vê "Entre para revisar seus erros") e tempo;
  - edição padrão é `EDICOES.at(-1)`, e o tempo padrão é o primeiro item de `getTimerOptions(mode)`;
  - logado: painéis "Acerto por matéria" (as 5 matérias com menor acerto) e "Últimos simulados" (3 itens, com link para `/conta/historico`);
  - visitante: convite para entrar no lugar dos painéis, mais a seção "Prepare-se para a 1ª fase" com o texto de SEO atual de `views.js:1258-1263` e `SiteCredits`.

- [ ] **Step 1:** Testes com a API mockada:
  - o modo "Por matéria" carrega e lista as matérias da edição;
  - "Revisar erros" sem login mostra o convite;
  - clicar em "Começar" na prova completa chama `loadEditionQuestions('47')` e navega para `/simulado`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: tela inicial no estilo painel de estudos`.

### Task 9: Tela da prova (B) com mapa, timer, atalhos e envio

**Files:**
- Create: `src/routes/Exam/Exam.tsx` + `.module.css`, `src/routes/Exam/{ExamHeader,QuestionView,AlternativeList,RevealPanel,QuestionMap,TimerCard}.tsx`, `src/features/exam/ExamContext.tsx`, `src/features/exam/useCountdown.ts`, `src/features/exam/useExamShortcuts.ts`, `src/features/exam/useLeaveGuard.ts`, `src/features/exam/useSubmitExam.ts`
- Test: `src/routes/Exam/Exam.test.tsx`, `src/features/exam/useExamShortcuts.test.ts`, `src/features/exam/useSubmitExam.test.ts`

**Interfaces:**
- Consumes: `examReducer`, `summarize`, `questionStatus`, `saveExam`, `loadExam` e `clearExam` (Task 7); `submitExam` e `submitReview` (Task 3); `useConfirm` e `useToast` (Task 5).
- Produces:
  - `useExam(): { state: ExamState; dispatch }`, que salva no `sessionStorage` a cada mudança;
  - `useCountdown(deadline): number | null`, que atualiza a cada 1 s e chama `finish('timeout')` ao chegar em 0;
  - `useExamShortcuts(dispatch, enabled)`;
  - `useSubmitExam(): (state) => Promise<void>`, que leva para `/resultado`.
- Comportamento:
  - Layout B-Questao: questão à esquerda; à direita, o `TimerCard` (oculto sem timer) e o `QuestionMap` em 10 colunas, com legenda Respondida, Marcada, Conferida e Em branco.
  - O mapa vira painel deslizante abaixo de 900px.
  - "Ver resposta" abre o `RevealPanel` com o gabarito e o `comentario`. Questão anulada mostra "Questão anulada: conta como acerto para todos".
  - "Finalizar prova" pede confirmação: "Você deixou N questões em branco. Elas contam como erro. Finalizar mesmo assim?". Com N = 0, pergunta só "Finalizar a prova?".
  - Ao finalizar: modo `review` envia por `submitReview`, os outros por `submitExam`. Visitante não envia e vê o toast "Entre na sua conta para salvar seu desempenho.". Em 401, aplicar o Review Focus 4. Depois, `clearExam()` e navegar para `/resultado` com o estado final em memória.
  - `useLeaveGuard` usa `beforeunload` enquanto o status for `in_progress`, e também confirma ao navegar pelo menu.
  - Se `/simulado` abrir sem prova em memória, tenta `loadExam()` e mostra o toast "Seu simulado foi restaurado de onde você parou.". Sem nada salvo, volta para `/`.
  - Atalhos: `a`–`d` respondem, `ArrowLeft`/`ArrowRight` navegam, `m` marca, `r` abre a resposta e `f` finaliza (passando pela confirmação).

- [ ] **Step 1:** Testes:
  - os atalhos despacham as ações certas, e nada acontece com o foco num `<input>` ou com Ctrl pressionado (Review Focus 1);
  - clicar no número 5 do mapa mostra a questão 5;
  - depois de "Ver resposta", clicar em outra alternativa não muda a seleção;
  - finalizar com 2 em branco mostra a mensagem com "2 questões";
  - `useSubmitExam` com `submitExam` rejeitando `ApiError(401)` ainda navega para `/resultado` e mostra o aviso de sessão;
  - restaurar com o prazo vencido vai direto para `/resultado`.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: tela da prova com navegação livre, mapa, timer e atalhos`.

### Task 10: Modo foco (C)

**Files:**
- Create: `src/routes/Exam/FocusLayout.tsx` + `.module.css`, `src/features/exam/useFocusMode.ts`
- Modify: `src/routes/Exam/Exam.tsx`, `src/routes/Exam/ExamHeader.tsx`
- Test: `src/routes/Exam/FocusMode.test.tsx`

**Interfaces:**
- Consumes: os componentes da Task 9.
- Produces: `useFocusMode(): [on: boolean, toggle: () => void]`, persistido em `localStorage['exam_focus_mode'] = 'on' | 'off'`. Ligado, ele põe `data-focus="on"` no `<html>`, e o tema volta ao desligar.
- Comportamento:
  - O botão "Modo foco" fica no cabeçalho da prova. O atalho é `Shift+F`, para não conflitar com `f`.
  - Ligado, segue o layout C-Questao: sem menu e sem painel lateral; no topo, edição, contador `NN/80` e timer em JetBrains Mono; abaixo, uma barra de 80 traços de progresso; questão centralizada com 780px de largura máxima; rodapé com as dicas de atalho.
  - O mapa continua acessível por um botão.

- [ ] **Step 1:** Testes: ligar o modo foco põe `data-focus="on"` e esconde o `QuestionMap` lateral; a preferência sobrevive a um remount; `Shift+F` alterna.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: modo foco para a prova`.

### Task 11: Resultado

**Files:**
- Create: `src/routes/Result/Result.tsx` + `.module.css`, `src/components/QuestionReview/QuestionReview.tsx`
- Test: `src/routes/Result/Result.test.tsx`

**Interfaces:**
- Consumes: `summarize`, `PASSING_PERCENTAGE`, `accuracyLevel` e `getSubjectLabel`.
- Produces: `<QuestionReview question answer correctOption annulled comment />`, reaproveitado no histórico (Task 13).
- Comportamento:
  - Resumo: acertos sobre o total, percentual e a faixa "Acima da linha de aprovação (50%)" ou "Abaixo da linha de aprovação (50%)" (só na prova completa). Se a prova acabou por tempo, mostra o aviso "O tempo acabou.".
  - Abaixo do resumo, a navegação questão a questão (anterior/próxima, filtro "Só erros") e os botões "Novo simulado" e "Revisar erros".
  - Sem resultado em memória, volta para `/`.

- [ ] **Step 1:** Testes: 52/80 na prova completa mostra "65%" e "Acima da linha de aprovação"; o filtro "Só erros" mostra só as erradas e as em branco.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: tela de resultado com revisão das questões`.

### Task 12: Telas de autenticação

**Files:**
- Create: `src/routes/Auth/{Login,Register,ForgotPassword,ResetPassword}.tsx` + `Auth.module.css`
- Test: `src/routes/Auth/Auth.test.tsx`

**Interfaces:**
- Consumes: `useAuth().login`, `register`, `requestPasswordReset`, `resetPassword` e `TextField`.
- Comportamento:
  - As mensagens de validação e de erro são as mesmas de hoje. Elas estão em `views.js`: procure por `mostrarErroDeFormulario` e pelas telas `LOGIN`, `REGISTER`, `PASSWORD_RECOVERY` e `RESET_PASSWORD`, e copie os textos.
  - Os campos de senha têm o botão de mostrar e ocultar (`alternarVisibilidadeSenhas`).
  - Depois do login, a tela vai para `next` ou para `/`.

- [ ] **Step 1:** Testes: login com 401 mostra o erro do servidor junto ao formulário; cadastro com senhas diferentes mostra o erro no campo de confirmação; `ResetPassword` sem `reset_token` mostra o link para pedir um novo.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: telas de login, cadastro e recuperação de senha`.

### Task 13: Minha conta: estatísticas, histórico, perfil e senha

**Files:**
- Create: `src/routes/Account/{AccountLayout,Stats,History,Profile,Password}.tsx` + `.module.css`, `src/components/EvolutionChart/EvolutionChart.tsx`
- Test: `src/routes/Account/Account.test.tsx`

**Interfaces:**
- Consumes: `getStats`, `getHistory`, `getProfile`, `updateProfile`, `evolutionChartGeometry`, `mergeSubjects`, `QuestionReview` e `loadEditionQuestions` (para mostrar as questões do histórico).
- Comportamento: as abas, que viram sub-rotas, ficam no topo. Estatísticas tem o resumo, o acerto por matéria em barras (como o B-Inicio, com laranja `#E8833A` para `weak`) e o gráfico de evolução. O histórico é paginado (20 por página) e cada simulado expande com as questões, como em `renderSimuladoHistorico`. Perfil e senha têm o comportamento e as mensagens de `renderSecaoPerfil` e `renderSecaoSenha`. A troca de tema também aparece em Perfil.

- [ ] **Step 1:** Testes: o histórico com `totalPages: 3` mostra a paginação, e "Próxima" pede `getHistory(2)`; Estatísticas sem simulados mostra o estado vazio "Faça seu primeiro simulado para ver suas estatísticas."; o gráfico renderiza um `<svg role="img">` com um ponto por simulado.
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: área Minha conta`.

### Task 14: Painel admin

**Files:**
- Create: `src/routes/Admin/{Admin,UserTable,UserForm,OnlineUsers}.tsx` + `.module.css`
- Test: `src/routes/Admin/Admin.test.tsx`

**Interfaces:**
- Consumes: `getAdminDashboard`, `createUser`, `setAdmin`, `editUser`, `deleteUser` e `useConfirm`.
- Comportamento: mesma função de `renderTelaAdmin` (`views.js:593-843`). Os pontos que precisam continuar:
  - o resumo;
  - os usuários online;
  - criar, editar, alternar admin e excluir, com confirmação de "excluir" e o texto atual sobre anonimização;
  - a atualização periódica com o mesmo intervalo de `agendarAtualizacaoResumoAdmin`, parando ao sair da tela.

- [ ] **Step 1:** Testes: excluir pede confirmação e só chama `deleteUser` se confirmado; a atualização periódica é cancelada no unmount (fake timers).
- [ ] **Step 2:** Rodar. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar. Esperado: PASS.
- [ ] **Step 5:** Commit: `feat: painel administrativo`.

### Task 15: Limpeza, documentação e verificação final

**Files:**
- Delete: `src/js/`, `style.css`, `tests/` (já migrados), `resume.txt` (se não for usado)
- Modify: `README.md`
- Create: `docs/ARQUITETURA.md`

- [ ] **Step 1:** Remover o código antigo. Rodar `grep -rn "src/js\|style.css" --exclude-dir=node_modules --exclude-dir=docs .`. Esperado: nenhuma ocorrência.
- [ ] **Step 2:** Escrever `docs/ARQUITETURA.md`, pensando no Danillo: o mapa de pastas, o fluxo de uma prova (Home → `useStartExam` → reducer → `sessionStorage` → envio → Resultado), onde ficam os temas, como adicionar uma tela e como adicionar uma edição (`public/data` e o gabarito do backend). Também a tabela "onde estava → onde está" para cada função de `src/js`, que o guia de estudos vai usar.
- [ ] **Step 3:** Atualizar o `README.md`. Trocar "Tecnologias" e "Funcionalidades" (que ganha navegação livre, mapa, modo foco e atalhos) e acrescentar a seção "Como este front foi construído com IA". Ela cita a spec e este plano, o que o Danillo decidiu (abordagem, visual, fluxo de respostas) e o que foi gerado e revisado. Não citar o tema pessoal por pessoa.
- [ ] **Step 4:** Rodar `npm run lint && npm run typecheck && npm test && npm run build`. Esperado: tudo verde.
- [ ] **Step 5:** Rodar `npm run preview` e, com Playwright, tirar screenshots de `/`, `/simulado` (com prova iniciada), o modo foco, `/resultado` e `/conta/estatisticas` (com a API mockada por `page.route`), em 1280×800 e 390×844. Conferir que `document.documentElement.scrollWidth <= innerWidth` em 360px.
- [ ] **Step 6:** Rodar `grep -rni` pelo nome da pessoa do tema pessoal (o Danillo informa fora do repositório, se precisar). Esperado: zero ocorrências em `git log -p` da branch.
- [ ] **Step 7:** Commit: `docs: arquitetura e README do novo front`. Pedir ao Danillo o ok para push e PR.
