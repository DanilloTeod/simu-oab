import { act, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { submitExam } from '@/api/exams';
import { submitReview } from '@/api/review';
import { AppProviders } from '@/test/renderApp';
import { examReducer } from './examReducer';
import { makeQuestion } from './testQuestions';
import { PENDING_RESULT_KEY, PENDING_RESULT_TTL_MS, savePendingResult } from './pendingResult';
import { useSubmitExam } from './useSubmitExam';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    getProfile: vi.fn(async () => ({})),
}));
vi.mock('@/api/exams', () => ({ submitExam: vi.fn() }));
vi.mock('@/api/review', () => ({ submitReview: vi.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter><AppProviders>{children}</AppProviders></MemoryRouter>
);

function finished(mode: 'full' | 'review' = 'full') {
    let state = examReducer(null, {
        type: 'start',
        questions: [makeQuestion(1, 'a', { edicao: mode === 'review' ? '45' : undefined }), makeQuestion(2, 'b')],
        mode, edition: mode === 'review' ? 'revisao' : '47', subject: null,
        reviewQueue: mode === 'review' ? [{ edition: '45', question_id: 1 }] : [],
        timerDurationMinutes: null, now: 0,
    });
    state = examReducer(state, { type: 'answer', option: 'a' });
    return examReducer(state, { type: 'finish', by: 'user' });
}

function login() {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
}

beforeEach(() => {
    vi.mocked(submitExam).mockReset().mockResolvedValue(undefined);
    vi.mocked(submitReview).mockReset().mockResolvedValue({ mensagem: 'ok', answered: 1, correct: 1 });
});

it('envia a prova com o total de questões, os acertos e só as respostas dadas', async () => {
    login();
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(submitExam).toHaveBeenCalledWith({
        edition: '47',
        total_questions: 2,
        score: 1,
        answers: [{ question_id: 1, selected_option: 'a' }],
    });
    expect(document.body).toHaveTextContent('Resultado salvo no seu histórico.');
});

it('revisão vai para /api/revisao/salvar com a edição de cada questão', async () => {
    login();
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished('review')));

    expect(submitReview).toHaveBeenCalledWith([{ edition: '45', question_id: 1, selected_option: 'a' }]);
    expect(submitExam).not.toHaveBeenCalled();
});

it('visitante não envia agora: o resultado fica guardado para ir à conta depois', async () => {
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(submitExam).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(PENDING_RESULT_KEY) ?? '{}').submission).toEqual({
        edition: '47', total_questions: 2, score: 1, answers: [{ question_id: 1, selected_option: 'a' }],
    });
});

it('o resultado guardado do visitante vai para o histórico quando ele entra na conta', async () => {
    const { result } = renderHook(() => useSubmitExam(), { wrapper });
    await act(() => result.current(finished()));
    expect(submitExam).not.toHaveBeenCalled();

    login();
    renderHook(() => null, { wrapper });

    await waitFor(() => expect(submitExam).toHaveBeenCalledWith({
        edition: '47', total_questions: 2, score: 1, answers: [{ question_id: 1, selected_option: 'a' }],
    }));
    expect(localStorage.getItem(PENDING_RESULT_KEY)).toBeNull();
    expect(await screen.findByText('O simulado que você fez sem conta foi salvo no seu histórico.')).toBeInTheDocument();
});

it('resultado guardado há mais de 6 horas não vai para a conta', async () => {
    savePendingResult({ edition: '47', total_questions: 1, score: 1, answers: [{ question_id: 1, selected_option: 'a' }] },
        Date.now() - PENDING_RESULT_TTL_MS - 1000);
    login();
    renderHook(() => null, { wrapper });

    await waitFor(() => expect(localStorage.getItem(PENDING_RESULT_KEY)).toBeNull());
    expect(submitExam).not.toHaveBeenCalled();
});

it('visitante na revisão recebe o aviso para entrar', async () => {
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished('review')));

    expect(submitReview).not.toHaveBeenCalled();
    expect(document.body).toHaveTextContent('Entre na sua conta para salvar sua revisão.');
});

it('sessão expirada (401) avisa, limpa a sessão e não lança erro', async () => {
    login();
    vi.mocked(submitExam).mockImplementation(async () => {
        localStorage.removeItem('token_oab');
        throw new ApiError('Token expirado', 401);
    });
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(document.body).toHaveTextContent('Sua sessão expirou. Entre novamente para salvar seus próximos simulados.');
});

it('erro do servidor mostra a mensagem e não lança', async () => {
    login();
    vi.mocked(submitExam).mockRejectedValue(new ApiError('Falha ao salvar.', 500));
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(document.body).toHaveTextContent('Falha ao salvar.');
});
