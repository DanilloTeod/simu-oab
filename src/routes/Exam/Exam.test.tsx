import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { loadEditionQuestions } from '@/api/questions';
import { useExam } from '@/features/exam/ExamContext';
import { examReducer } from '@/features/exam/examReducer';
import { saveExam, STORAGE_KEY } from '@/features/exam/examStorage';
import { makeQuestion } from '@/features/exam/testQuestions';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import Exam from './Exam';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/exams', () => ({ submitExam: vi.fn(async () => undefined) }));
vi.mock('@/api/review', () => ({ submitReview: vi.fn() }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn(), loadReviewQuestions: vi.fn() }));

const QUESTIONS = Array.from({ length: 6 }, (_, index) => makeQuestion(index + 1, 'a'));

function Started({ minutes = null as number | null }) {
    const { state, dispatch } = useExam();
    useEffect(() => {
        dispatch({
            type: 'start', questions: QUESTIONS, mode: 'full', edition: '47', subject: null,
            reviewQueue: [], timerDurationMinutes: minutes, now: Date.now(),
        });
    }, [dispatch, minutes]);
    return state ? <Exam /> : null;
}

beforeEach(() => vi.mocked(loadEditionQuestions).mockReset().mockResolvedValue(QUESTIONS));

it('clicar no número 5 do mapa mostra a questão 5', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    const map = screen.getByRole('navigation', { name: 'Mapa da prova' });
    await user.click(within(map).getByRole('button', { name: /^Questão 5\b/ }));

    expect(screen.getByRole('heading', { name: /Questão 5/ })).toBeInTheDocument();
    expect(screen.getByText('Enunciado 5')).toBeInTheDocument();
});

it('responder marca a alternativa e permite trocar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.click(screen.getByRole('radio', { name: /^B/ }));
    expect(screen.getByRole('radio', { name: /^B/ })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /^C/ }));
    expect(screen.getByRole('radio', { name: /^C/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^B/ })).not.toBeChecked();
});

it('depois de "Ver resposta" a alternativa não muda e o comentário aparece', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.click(screen.getByRole('radio', { name: /^B/ }));
    await user.click(screen.getByRole('button', { name: 'Ver resposta' }));
    await user.click(screen.getByRole('radio', { name: /^C/ }));

    expect(screen.getByRole('radio', { name: /^B/ })).toBeChecked();
    expect(screen.getByText('Comentário 1')).toBeInTheDocument();
    expect(screen.getByText(/Resposta correta: A/)).toBeInTheDocument();
});

it('finalizar com questões em branco avisa quantas são', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.click(screen.getByRole('radio', { name: /^A/ }));
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('radio', { name: /^A/ }));
    await user.click(screen.getByRole('button', { name: 'Finalizar prova' }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Você deixou 4 questões em branco. Elas contam como erro. Finalizar mesmo assim?');
});

it('finalizar sem questões em branco só pede confirmação e vai para o resultado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Started /><LocationDisplay /></>);

    for (let i = 0; i < QUESTIONS.length; i++) {
        await user.click(screen.getByRole('radio', { name: /^A/ }));
        if (i < QUESTIONS.length - 1) await user.click(screen.getByRole('button', { name: 'Próxima' }));
    }
    await user.click(screen.getByRole('button', { name: 'Finalizar prova' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Finalizar a prova?');
    await user.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
});

it('atalho de teclado responde a questão', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.keyboard('d');

    expect(screen.getByRole('radio', { name: /^D/ })).toBeChecked();
});

it('sem prova na memória, restaura a salva e avisa', async () => {
    let state = examReducer(null, {
        type: 'start', questions: QUESTIONS, mode: 'full', edition: '47', subject: null,
        reviewQueue: [], timerDurationMinutes: null, now: Date.now(),
    });
    state = examReducer(state, { type: 'goTo', index: 2 });
    saveExam(state);

    renderWithProviders(<Exam />, { route: '/simulado' });

    expect(await screen.findByRole('heading', { name: /Questão 3/ })).toBeInTheDocument();
    expect(document.body).toHaveTextContent('Seu simulado foi restaurado de onde você parou.');
});

it('restaurar com o prazo vencido vai direto para o resultado', async () => {
    const state = examReducer(null, {
        type: 'start', questions: QUESTIONS, mode: 'full', edition: '47', subject: null,
        reviewQueue: [], timerDurationMinutes: 30, now: Date.now() - 31 * 60_000,
    });
    saveExam(state);

    renderWithProviders(<><Exam /><LocationDisplay /></>, { route: '/simulado' });

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
});

it('sem prova salva volta para o início', async () => {
    renderWithProviders(<><Exam /><LocationDisplay /></>, { route: '/simulado' });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/));
});

it('o tempo acabando finaliza a prova', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
        renderWithProviders(<><Started minutes={30} /><LocationDisplay /></>);
        await act(async () => { vi.advanceTimersByTime(30 * 60_000 + 1000); });
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
    } finally {
        vi.useRealTimers();
    }
});

it('ir para outra questão volta para o topo', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderWithProviders(<Started />);
    scrollTo.mockClear();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
});
