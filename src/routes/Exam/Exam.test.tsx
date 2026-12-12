import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { submitExam } from '@/api/exams';
import { loadEditionQuestions } from '@/api/questions';
import { useExam } from '@/features/exam/ExamContext';
import { examReducer } from '@/features/exam/examReducer';
import { saveExam, storageKeyFor, GUEST_OWNER } from '@/features/exam/examStorage';

const KEY = storageKeyFor(GUEST_OWNER);
import { makeQuestion } from '@/features/exam/testQuestions';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import type { SimulationMode } from '@/types/question';
import Exam from './Exam';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/exams', () => ({ submitExam: vi.fn(async () => undefined) }));
vi.mock('@/api/review', () => ({ submitReview: vi.fn() }));
vi.mock('@/api/questions', () => ({ loadEditionQuestions: vi.fn(), loadReviewQuestions: vi.fn() }));
vi.mock('@/api/support', () => ({ sendSupportMessage: vi.fn(async () => undefined) }));

const QUESTIONS = Array.from({ length: 6 }, (_, index) => makeQuestion(index + 1, 'a'));
QUESTIONS[0].gabarito!.referencias = [{ titulo: 'Fonte do comentário', localizadores: ['Art. 1º'] }];

function Started({ minutes = null as number | null, mode = 'full' }: { minutes?: number | null; mode?: SimulationMode }) {
    const { state, dispatch } = useExam();
    useEffect(() => {
        dispatch({
            type: 'start', questions: QUESTIONS, mode, edition: '47',
            subject: mode === 'subject' ? QUESTIONS[0].materia : null,
            reviewQueue: mode === 'review' ? [{ edition: '47', question_id: 1 }] : [],
            timerDurationMinutes: minutes, now: Date.now(),
        });
    }, [dispatch, minutes, mode]);
    return state ? <Exam /> : null;
}

beforeEach(() => {
    vi.mocked(loadEditionQuestions).mockReset().mockResolvedValue(QUESTIONS);
    vi.mocked(submitExam).mockReset().mockResolvedValue(undefined as never);
});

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

it.each<SimulationMode>(['full', 'subject', 'quick', 'review'])('revela comentário e referências e trava a resposta no modo %s', async mode => {
    const user = userEvent.setup();
    renderWithProviders(<Started mode={mode} />);

    await user.click(screen.getByRole('radio', { name: /^B/ }));
    await user.click(screen.getByRole('button', { name: 'Ver resposta' }));
    await user.click(screen.getByRole('radio', { name: /^C/ }));

    expect(screen.getByRole('radio', { name: /^B/ })).toBeChecked();
    expect(screen.getByText('Comentário 1')).toBeInTheDocument();
    expect(screen.getByText(/Resposta correta: A/)).toBeInTheDocument();
    await user.click(screen.getByText('Referências jurídicas e bibliográficas (1)'));
    expect(screen.getByText('Fonte do comentário')).toBeVisible();
});

it('finalizar com questões em branco avisa quantas são', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.click(screen.getByRole('radio', { name: /^A/ }));
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('radio', { name: /^A/ }));
    await user.click(within(screen.getAllByRole('banner')[0]).getByRole('button', { name: 'Finalizar prova' }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Você deixou 4 questões em branco. Questões anuladas valem ponto mesmo em branco. Finalizar mesmo assim?');
});

it('finalizar sem questões em branco só pede confirmação e vai para o resultado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Started /><LocationDisplay /></>);

    for (let i = 0; i < QUESTIONS.length; i++) {
        await user.click(screen.getByRole('radio', { name: /^A/ }));
        if (i < QUESTIONS.length - 1) await user.click(screen.getByRole('button', { name: 'Próxima' }));
    }
    // Na última questão, "Próxima" vira "Finalizar prova" (além do botão do topo).
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
    const finishButtons = screen.getAllByRole('button', { name: 'Finalizar prova' });
    expect(finishButtons).toHaveLength(2);
    await user.click(within(screen.getByRole('article')).getByRole('button', { name: 'Finalizar prova' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Finalizar a prova?');
    await user.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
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

it('o cabeçalho mostra o tempo restante (no celular o painel lateral fica fechado)', () => {
    renderWithProviders(<Started minutes={30} />);
    const header = screen.getAllByRole('banner')[0];
    expect(within(header).getByRole('timer', { name: 'Tempo restante' })).toHaveTextContent(/^(30:00|29:5\d)$/);
});

it('o resultado abre na hora, sem esperar o servidor salvar', async () => {
    vi.mocked(submitExam).mockImplementation(() => new Promise(() => undefined));
    localStorage.setItem('token_oab', `test.${btoa(JSON.stringify({ sub: '1', sid: 'sessao-1', auth_version: 1 }))}.test`);
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    const user = userEvent.setup();
    renderWithProviders(<><Started /><LocationDisplay /></>);

    await user.click(screen.getByRole('radio', { name: /^A/ }));
    await user.click(screen.getByRole('button', { name: 'Finalizar prova' }));
    await user.click(screen.getByRole('button', { name: 'Finalizar' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
    expect(submitExam).toHaveBeenCalled();
});

function TimeUpButton() {
    const { dispatch } = useExam();
    return <button type="button" onClick={() => dispatch({ type: 'finish', by: 'timeout' })}>acabar o tempo</button>;
}

it('se o tempo acaba com um diálogo aberto, o diálogo fecha', async () => {
    const user = userEvent.setup();
    renderWithProviders(<><Started /><TimeUpButton /><LocationDisplay /></>);

    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(screen.getByRole('dialog', { name: 'Sair do simulado?' })).toBeInTheDocument();
    await act(async () => {
        screen.getByRole('button', { name: 'acabar o tempo' }).click();
    });

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/resultado'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('o enunciado separa os parágrafos', () => {
    const questions = [makeQuestion(1, 'a', { enunciado: 'Primeiro parágrafo.\nSegundo parágrafo.\n\nTerceiro.' })];
    function One() {
        const { state, dispatch } = useExam();
        useEffect(() => {
            dispatch({ type: 'start', questions, mode: 'full', edition: '47', subject: null, reviewQueue: [], timerDurationMinutes: null, now: Date.now() });
        }, [dispatch]);
        return state ? <Exam /> : null;
    }
    renderWithProviders(<One />);
    const statement = screen.getByTestId('statement');
    expect(Array.from(statement.querySelectorAll('p')).map(p => p.textContent)).toEqual(['Primeiro parágrafo.', 'Segundo parágrafo.', 'Terceiro.']);
});

it('reportar erro envia a questão atual e a alternativa marcada, sem disparar os atalhos da prova', async () => {
    const { sendSupportMessage } = await import('@/api/support');
    const user = userEvent.setup();
    renderWithProviders(<Started />);

    await user.click(await screen.findByRole('button', { name: 'Próxima' }));
    await user.click(screen.getByRole('radio', { name: /^B/ }));
    await user.click(screen.getByRole('button', { name: 'Reportar erro nesta questão' }));
    const dialog = screen.getByRole('dialog', { name: 'Reportar erro na questão' });
    expect(within(dialog).getByText(/Questão 2 · 47º Exame, nº 2/)).toBeInTheDocument();

    // "a" e "d" digitados na mensagem não podem responder a questão.
    await user.type(within(dialog).getByLabelText('Mensagem'), 'A alternativa d está cortada.');
    await user.click(within(dialog).getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(sendSupportMessage).toHaveBeenCalledTimes(1));
    expect(sendSupportMessage).toHaveBeenCalledWith(expect.objectContaining({
        tipo: 'questao',
        mensagem: 'A alternativa d está cortada.',
        questao: expect.objectContaining({
            edicao: 47,
            numero: 2,
            posicao: 2,
            total: 6,
            modo: 'full',
            enunciado: 'Enunciado 2',
            alternativa_marcada: 'b',
            resposta_revelada: false,
        }),
    }));
    expect(screen.getByRole('radio', { name: /^B/ })).toBeChecked();
});
