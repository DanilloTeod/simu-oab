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
    localStorage.setItem('token_oab', `test.${btoa(JSON.stringify({ sub: '1', sid: 'sessao-1', auth_version: 1 }))}.test`);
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
    }, { idempotencyKey: expect.any(String), retry: true });
    expect(document.body).toHaveTextContent('Resultado salvo no seu histórico.');
    expect(localStorage.getItem('simu-oab-outbox:aluno-1')).toBeNull();
});

it('revisão vai para /api/revisao/salvar com a edição de cada questão', async () => {
    login();
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished('review')));

    expect(submitReview).toHaveBeenCalledWith(
        [{ edition: '45', question_id: 1, selected_option: 'a' }],
        { idempotencyKey: expect.any(String), retry: true },
    );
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
    }, expect.objectContaining({ idempotencyKey: expect.any(String) })));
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

    expect(document.body).toHaveTextContent('Sua sessão expirou. Entre de novo: este resultado ficou guardado');
});

it('dados recusados pelo servidor (400) mostram a mensagem e saem da fila', async () => {
    login();
    vi.mocked(submitExam).mockRejectedValue(new ApiError('Edição inválida.', 400));
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(document.body).toHaveTextContent('Edição inválida.');
    expect(localStorage.getItem('simu-oab-outbox:aluno-1')).toBeNull();
});

it('servidor fora: o resultado fica na fila e é reenviado com a mesma chave quando ele volta', async () => {
    login();
    vi.mocked(submitExam).mockRejectedValueOnce(new ApiError('Não foi possível conectar ao servidor.', 0));
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(document.body).toHaveTextContent('Seu resultado ficou guardado neste navegador');
    const fila = JSON.parse(localStorage.getItem('simu-oab-outbox:aluno-1') ?? '[]');
    expect(fila).toHaveLength(1);
    expect(await screen.findByText(/será salvo sozinho quando o servidor voltar/)).toBeInTheDocument();

    // A internet/servidor voltou.
    await act(async () => { window.dispatchEvent(new Event('online')); });

    await waitFor(() => expect(submitExam).toHaveBeenCalledTimes(2));
    const [primeira, segunda] = vi.mocked(submitExam).mock.calls;
    expect(segunda[1]?.idempotencyKey).toBe(primeira[1]?.idempotencyKey);
    expect(segunda[1]?.retry).toBe(false);
    await waitFor(() => expect(localStorage.getItem('simu-oab-outbox:aluno-1')).toBeNull());
    expect(await screen.findByText('O envio que estava guardado neste navegador foi salvo na sua conta.')).toBeInTheDocument();
});

it('erro 500 também fica na fila (o reenvio não duplica)', async () => {
    login();
    vi.mocked(submitExam).mockRejectedValue(new ApiError('Falha ao salvar.', 500));
    const { result } = renderHook(() => useSubmitExam(), { wrapper });

    await act(() => result.current(finished()));

    expect(document.body).toHaveTextContent('Seu resultado ficou guardado neste navegador');
    expect(JSON.parse(localStorage.getItem('simu-oab-outbox:aluno-1') ?? '[]')).toHaveLength(1);
});
