import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EDICOES } from 'virtual:edicoes';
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

it('o modo Por matéria começa com todas as edições e mostra quantas questões cada matéria tem', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);

    await user.click(screen.getByRole('button', { name: /Por matéria/ }));

    expect(screen.getByLabelText('Edição da prova')).toHaveDisplayValue(/^Todas as edições/);
    const select = await screen.findByLabelText('Matéria');
    await waitFor(() => expect(select).toBeEnabled());
    const labels = Array.from((select as HTMLSelectElement).options).map(option => option.textContent);
    // A anulada da 47 não entra na conta.
    expect(labels).toEqual(['Selecione uma matéria', 'Direito Civil (1)', 'Direito Penal (3)']);
    expect(screen.getByLabelText('Quantidade de questões')).toHaveDisplayValue('Até 20 questões');

    await user.selectOptions(select, 'penal');
    expect(screen.getByText(/Direito Penal tem 3 questões nas edições disponíveis. Serão sorteadas 3 questões/)).toBeInTheDocument();
});

it('o link das páginas de matéria (?modo=materia&materia=) já abre com a matéria escolhida', async () => {
    renderWithProviders(<Home />, { route: '/?modo=materia&materia=penal' });

    const select = await screen.findByLabelText('Matéria');
    await waitFor(() => expect(select).toBeEnabled());
    expect(select).toHaveValue('penal');
    expect(screen.getByRole('button', { name: /Iniciar/ })).toBeEnabled();
});

it('o treino com várias edições sorteia as questões e abre /simulado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Home /><LocationDisplay /></>);
    await user.click(screen.getByRole('button', { name: /Por matéria/ }));
    const subject = await screen.findByLabelText('Matéria');
    await waitFor(() => expect(subject).toBeEnabled());
    await user.selectOptions(subject, 'penal');

    await user.click(screen.getByRole('button', { name: 'Iniciar simulado' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/simulado'));
    expect(loadEditions).toHaveBeenCalledWith(EDICOES);
});

it('o modo Por matéria com uma edição lista as matérias da edição', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);

    await user.click(screen.getByRole('button', { name: /Por matéria/ }));
    await user.selectOptions(screen.getByLabelText('Edição da prova'), EDICOES.at(-1)!);
    expect(screen.queryByLabelText('Quantidade de questões')).not.toBeInTheDocument();

    const select = await screen.findByLabelText('Matéria');
    await waitFor(() => expect(select).toBeEnabled());
    const labels = Array.from((select as HTMLSelectElement).options).map(option => option.textContent);
    expect(labels).toEqual(['Selecione uma matéria', 'Direito Civil', 'Direito Penal']);
});

it('o tempo por matéria é proporcional às questões da matéria escolhida', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    await user.click(screen.getByRole('button', { name: /Por matéria/ }));
    await user.selectOptions(screen.getByLabelText('Edição da prova'), EDICOES.at(-1)!);
    const subject = await screen.findByLabelText('Matéria');
    await waitFor(() => expect(subject).toBeEnabled());

    const timer = screen.getByLabelText('Tempo do simulado') as HTMLSelectElement;
    expect(Array.from(timer.options).map(option => option.textContent)).toEqual(['Sem limite (sem cronômetro)']);

    await user.selectOptions(subject, 'penal');
    expect(Array.from(timer.options).map(option => option.textContent)).toContain('8 minutos — tempo proporcional a 2 questões');
    expect(screen.getByText(/Direito Penal tem 2 questões nesta edição/)).toBeInTheDocument();
});

it('Revisar erros sem login mostra o convite para entrar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Home />);

    await user.click(screen.getByRole('button', { name: /Revisar erros/ }));

    expect(screen.getByText('Entre na sua conta para revisar as questões que você errou.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar revisão' })).toBeDisabled();
});

it('prova completa carrega a última edição e vai para /simulado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Home /><LocationDisplay /></>);

    await user.click(screen.getByRole('button', { name: 'Iniciar simulado' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/simulado'));
    expect(loadEditionQuestions).toHaveBeenCalledWith(EDICOES.at(-1));
});

it('prova completa usa 5 horas como tempo padrão', () => {
    renderWithProviders(<Home />);
    expect(screen.getByLabelText('Tempo do simulado')).toHaveDisplayValue('5 horas — tempo oficial da prova');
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
    expect(trust).toHaveTextContent(`Atualizado até o ${EDICOES.at(-1)}º Exame`);
    expect(await within(trust).findByText(/12\.345 questões resolvidas no site/)).toBeInTheDocument();
    expect(MIN_SOLVED_TO_SHOW).toBeLessThan(12345);
});
