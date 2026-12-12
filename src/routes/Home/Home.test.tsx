import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EDICOES, MATERIAS, QUESTAO_EXEMPLO, TOTAL_QUESTOES_OFICIAIS } from 'virtual:edicoes';
import { beforeEach, expect, it, vi } from 'vitest';
import { loadEditionQuestions, loadEditions } from '@/api/questions';
import { getPendingErrors } from '@/api/review';
import { makeQuestion } from '@/features/exam/testQuestions';
import { useAuth } from '@/features/auth/AuthContext';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import { useExam } from '@/features/exam/ExamContext';
import Home from './Home';
import { MIN_SOLVED_TO_SHOW } from './QuickStart';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/questions', () => ({
    loadEditionQuestions: vi.fn(),
    loadEditions: vi.fn(),
    loadReviewQuestions: vi.fn(async () => [makeQuestion(5, 'a', { edicao: '45' })]),
}));
vi.mock('@/api/review', () => ({ getPendingErrors: vi.fn() }));
vi.mock('@/api/publicStats', () => ({ getPublicStats: vi.fn(async () => ({ questions_solved: 12345, completed_simulations: 300 })) }));
vi.mock('@/api/exams', () => ({
    getStats: vi.fn(async () => ({ completed_simulations: 0, questions_answered: 0, correct_answers: 0, overall_accuracy: 0, subjects: [], evolution: [] })),
    getHistory: vi.fn(async () => ({ items: [], total: 0, page: 1, perPage: 3, totalPages: 1 })),
}));

const questions = [
    makeQuestion(1, 'a', { materia: 'penal' }),
    makeQuestion(2, 'b', { materia: 'civil' }),
    makeQuestion(3, 'c', { materia: 'penal' }),
];

// Duas edições para o treino com várias edições: a 2ª repete o id 1 e tem uma anulada.
const banks = new Map([
    ['46', questions],
    ['47', [makeQuestion(1, 'b', { materia: 'penal' }), makeQuestion(9, null, { materia: 'penal' })]],
]);

beforeEach(() => {
    vi.mocked(loadEditionQuestions).mockReset().mockResolvedValue(questions);
    vi.mocked(loadEditions).mockReset().mockResolvedValue(banks);
});

function login() {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
}

const card = (name: string) => within(screen.getByRole('region', { name }));

it('a página inicial oferece provas, treinos, inéditas e revisão de erros', () => {
    renderWithProviders(<Home />);
    expect(card('Prova completa').getByRole('button', { name: 'Fazer a prova' })).toBeEnabled();
    // Por matéria só libera o botão depois de escolher a matéria.
    expect(card('Por matéria').getByRole('button', { name: 'Treinar matéria' })).toBeDisabled();
    expect(card('Questões inéditas').getByRole('link', { name: 'Explorar questões inéditas' })).toHaveAttribute('href', '/ineditas');
    expect(card('Revisar erros').getByRole('link', { name: 'Revisar questões autorais' })).toHaveAttribute('href', '/ineditas?modo=revisao');
    expect(card('Revisar erros').getByRole('link', { name: 'Entrar para revisar' })).toHaveAttribute('href', '/entrar?next=%2F%3Fmodo%3Drevisao');
});

it('Por matéria começa com todas as edições e lista as matérias do build, sem baixar as questões', () => {
    renderWithProviders(<Home />);
    const subject = card('Por matéria');

    expect(subject.getByLabelText('Edição da prova')).toHaveDisplayValue(/^Todas as edições/);
    const labels = Array.from((subject.getByLabelText('Matéria') as HTMLSelectElement).options).map(option => option.textContent);
    expect(labels).toEqual(['Escolha a matéria', ...MATERIAS.map(item => `${item.label} (${item.count})`)]);
    expect(subject.getByLabelText('Quantidade de questões')).toHaveDisplayValue('Até 20 questões');
    expect(loadEditions).not.toHaveBeenCalled();
    expect(loadEditionQuestions).not.toHaveBeenCalled();
});

it('escolher a matéria atualiza o resumo do cartão e o tempo proporcional', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    const subject = card('Por matéria');
    const penal = MATERIAS.find(item => item.key === 'penal')!;
    const count = Math.min(penal.count, 20);

    await user.selectOptions(subject.getByLabelText('Matéria'), 'penal');

    expect(subject.getByRole('list', { name: 'Resumo: Por matéria' })).toHaveTextContent(`${count} questões`);
    expect(subject.getByText(new RegExp(`Direito Penal tem ${penal.count} questões nas edições disponíveis. Serão sorteadas ${count} questões`))).toBeInTheDocument();
    expect(subject.getByRole('button', { name: 'Treinar matéria' })).toBeEnabled();
});

it('o link das páginas de matéria (?modo=materia&materia=) já abre com a matéria escolhida e destaca o cartão', () => {
    renderWithProviders(<Home />, { route: '/?modo=materia&materia=penal' });
    expect(card('Por matéria').getByLabelText('Matéria')).toHaveValue('penal');
    expect(screen.getByRole('region', { name: 'Por matéria' }).className).toMatch(/modeCardHighlighted/);
    expect(card('Por matéria').getByRole('button', { name: 'Treinar matéria' })).toBeEnabled();
});

it('o treino com várias edições sorteia as questões e abre /simulado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Home /><LocationDisplay /></>);
    await user.selectOptions(card('Por matéria').getByLabelText('Matéria'), 'penal');

    await user.click(card('Por matéria').getByRole('button', { name: 'Treinar matéria' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/simulado'));
    expect(loadEditions).toHaveBeenCalledWith(EDICOES);
});

it('Por matéria com uma edição só lista as matérias daquela edição', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    const subject = card('Por matéria');

    await user.selectOptions(subject.getByLabelText('Edição da prova'), EDICOES.at(-1)!);
    expect(subject.queryByLabelText('Quantidade de questões')).not.toBeInTheDocument();

    const select = subject.getByLabelText('Matéria');
    await waitFor(() => expect(select).toBeEnabled());
    const labels = Array.from((select as HTMLSelectElement).options).map(option => option.textContent);
    expect(labels).toEqual(['Escolha a matéria', 'Direito Civil', 'Direito Penal']);
});

it('o tempo por matéria é proporcional às questões da matéria escolhida', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    const subject = card('Por matéria');
    await user.selectOptions(subject.getByLabelText('Edição da prova'), EDICOES.at(-1)!);
    const select = subject.getByLabelText('Matéria');
    await waitFor(() => expect(select).toBeEnabled());

    const timer = subject.getByLabelText('Tempo do simulado') as HTMLSelectElement;
    expect(Array.from(timer.options).map(option => option.textContent)).toEqual(['Sem limite (sem cronômetro)']);

    await user.selectOptions(select, 'penal');
    expect(Array.from(timer.options).map(option => option.textContent)).toContain('8 minutos — tempo proporcional a 2 questões');
    expect(subject.getByText(/Direito Penal tem 2 questões nesta edição/)).toBeInTheDocument();
});

it('prova completa carrega a edição escolhida e vai para /simulado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Home /><LocationDisplay /></>);

    await user.click(card('Prova completa').getByRole('button', { name: 'Fazer a prova' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/simulado'));
    expect(loadEditionQuestions).toHaveBeenCalledWith(EDICOES.at(-1));
});

it('prova completa usa 5 horas como tempo padrão e mostra isso no resumo', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    const full = card('Prova completa');
    expect(full.getByLabelText('Tempo do simulado')).toHaveDisplayValue('5 horas — tempo oficial da prova');
    expect(full.getByRole('list', { name: 'Resumo: Prova completa' })).toHaveTextContent('5 horas');

    await user.selectOptions(full.getByLabelText('Tempo do simulado'), 'none');
    expect(full.getByRole('list', { name: 'Resumo: Prova completa' })).toHaveTextContent('sem cronômetro');
});

it('visitante pode responder a questão de exemplo e ver o gabarito comentado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    const sample = QUESTAO_EXEMPLO!;
    // Começa fechada: só o convite com o botão.
    expect(screen.queryByRole('group', { name: 'Alternativas' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver uma questão de exemplo' }));
    const region = within(screen.getByRole('region', { name: 'Experimente uma questão' }));

    const options = within(region.getByRole('group', { name: 'Alternativas' })).getAllByRole('button');
    await user.click(options['abcd'.indexOf(sample.correta)]);

    expect(region.getByText('Acertou')).toBeInTheDocument();
    expect(region.getByRole('region', { name: 'Gabarito comentado' })).toBeInTheDocument();
    expect(region.getByRole('link', { name: /^Treinar / })).toHaveAttribute('href', `/?modo=materia&materia=${sample.materia}`);
});

it('logado, a revisão mostra quantos erros há por matéria', async () => {
    login();
    vi.mocked(getPendingErrors).mockResolvedValue({
        total_pending: 2,
        subjects: [{ subject: 'penal', pending: 2, accuracy: 10 }],
        questions: [
            { edition: 45, question_id: 5, subject: 'penal' },
            { edition: 46, question_id: 6, subject: 'penal' },
        ],
    });
    const user = userEvent.setup();
    renderWithProviders(<Home />, { route: '/?modo=revisao' });

    expect(await screen.findByText('Você tem 2 questões erradas para revisar.')).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Direito Penal (2)' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar revisão' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Iniciar revisão' }));
});

it('visitante vê o convite para criar conta e o texto sobre a prova', () => {
    renderWithProviders(<Home />);
    expect(screen.getByRole('heading', { name: 'Prepare-se para a 1ª fase do Exame de Ordem' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta grátis' })).toBeInTheDocument();
});

it('mostra o aviso de simulado em andamento com link para continuar', async () => {
    const { examReducer } = await import('@/features/exam/examReducer');
    const { saveExam } = await import('@/features/exam/examStorage');
    saveExam(examReducer(null, {
        type: 'start', questions, mode: 'full', edition: '45', subject: null,
        reviewQueue: [], timerDurationMinutes: null, now: Date.now(),
    }));
    renderWithProviders(<Home />);

    const banner = screen.getByRole('region', { name: 'Você tem um simulado em andamento' });
    expect(banner).toHaveTextContent('45º Exame');
    expect(screen.getByRole('link', { name: 'Continuar simulado' })).toHaveAttribute('href', '/simulado');
});

it('cancelar simulado pede confirmação e descarta a prova salva', async () => {
    const user = userEvent.setup();
    const { examReducer } = await import('@/features/exam/examReducer');
    const { saveExam, loadExam } = await import('@/features/exam/examStorage');
    saveExam(examReducer(null, {
        type: 'start', questions, mode: 'full', edition: '45', subject: null,
        reviewQueue: [], timerDurationMinutes: null, now: Date.now(),
    }));
    renderWithProviders(<Home />);
    const bannerName = 'Você tem um simulado em andamento';

    await user.click(screen.getByRole('button', { name: 'Cancelar simulado' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancelar o simulado?' });
    await user.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    expect(screen.getByRole('region', { name: bannerName })).toBeInTheDocument();
    expect(loadExam()).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cancelar simulado' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar simulado' }));
    expect(screen.queryByRole('region', { name: bannerName })).not.toBeInTheDocument();
    expect(loadExam()).toBeNull();
});

it('sem simulado salvo, não mostra o aviso', () => {
    renderWithProviders(<Home />);
    expect(screen.queryByRole('region', { name: 'Você tem um simulado em andamento' })).not.toBeInTheDocument();
});

function LogoutButton() {
    const { logout } = useAuth();
    return <button type="button" onClick={() => logout()}>Sair</button>;
}

it('ao sair da conta, o simulado em andamento dela some da tela e volta ao entrar de novo', async () => {
    const user = userEvent.setup();
    const token = `h.${btoa(JSON.stringify({ sub: '7' })).replace(/=+$/, '')}.s`;
    login();
    localStorage.setItem('token_oab', token);
    const { examReducer } = await import('@/features/exam/examReducer');
    const { saveExam, loadExam } = await import('@/features/exam/examStorage');
    saveExam(examReducer(null, {
        type: 'start', questions, mode: 'full', edition: '45', subject: null,
        reviewQueue: [], timerDurationMinutes: null, now: Date.now(),
    }));
    renderWithProviders(<><LogoutButton /><Home /></>);
    const bannerName = 'Você tem um simulado em andamento';
    expect(screen.getByRole('region', { name: bannerName })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(screen.queryByRole('region', { name: bannerName })).not.toBeInTheDocument());
    expect(loadExam()).toBeNull();
    localStorage.setItem('token_oab', token);
    expect(loadExam()).not.toBeNull();
});

function ExamProbe() {
    const { state } = useExam();
    return <div data-testid="exam">{state ? `${state.mode}|${state.edition}|${state.questions.length}|${state.timerDurationMinutes}` : ''}</div>;
}

it('simulado rápido: sem conta, sorteia 10 questões válidas de todas as edições, sem cronômetro', async () => {
    const many = new Map([
        ['46', Array.from({ length: 8 }, (_, index) => makeQuestion(index + 1, 'a', { materia: 'penal' }))],
        ['47', [...Array.from({ length: 8 }, (_, index) => makeQuestion(index + 1, 'b', { materia: 'civil' })), makeQuestion(99, null)]],
    ]);
    vi.mocked(loadEditions).mockResolvedValue(many);
    const user = userEvent.setup();
    renderWithProviders(<><Home /><LocationDisplay /><ExamProbe /></>);

    await user.click(screen.getByRole('button', { name: 'Começar simulado rápido (10 questões)' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/simulado'));
    expect(loadEditions).toHaveBeenCalledWith(EDICOES);
    expect(screen.getByTestId('exam')).toHaveTextContent('quick|varias|10|null');
});

it('mostra até qual exame o banco vai e quantas questões já foram resolvidas', async () => {
    renderWithProviders(<Home />);
    const trust = screen.getByRole('list', { name: 'Sobre o banco de questões' });
    expect(trust).toHaveTextContent(`${EDICOES.length} provas, do ${EDICOES[0]}º ao ${EDICOES.at(-1)}º Exame`);
    expect(trust).toHaveTextContent(`${TOTAL_QUESTOES_OFICIAIS.toLocaleString('pt-BR')} questões oficiais`);
    expect(trust).toHaveTextContent(`${MATERIAS.length.toLocaleString('pt-BR')} matérias para treino`);
    expect(await within(trust).findByText(/12\.345 questões resolvidas no site/)).toBeInTheDocument();
    expect(MIN_SOLVED_TO_SHOW).toBeLessThan(12345);
});
