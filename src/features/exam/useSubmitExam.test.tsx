import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { submitExam } from '@/api/exams';
import { submitReview } from '@/api/review';
import { AppProviders } from '@/test/renderApp';
import { examReducer } from './examReducer';
import { makeQuestion } from './testQuestions';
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

it('visitante não envia e recebe o aviso para entrar', async () => {
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(submitExam).not.toHaveBeenCalled();
    expect(document.body).toHaveTextContent('Entre na sua conta para salvar seu desempenho.');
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
