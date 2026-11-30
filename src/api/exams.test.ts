import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { API_BASE_URL } from './client';
import { getHistory, submitExam } from './exams';

const fetchMock = vi.fn();

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    localStorage.setItem('token_oab', 'abc');
});

afterEach(() => vi.unstubAllGlobals());

it('submitExam faz POST em /api/simulados/salvar com o corpo exato', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ mensagem: 'ok' }), { status: 201 }));
    const payload = {
        edition: '47',
        total_questions: 80,
        score: 1,
        answers: [{ question_id: 1, selected_option: 'a' as const }],
    };

    await submitExam(payload);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE_URL}/api/simulados/salvar`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(payload);
});

it('getHistory lê a paginação dos headers', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify([{ id: 9 }]), {
        status: 200,
        headers: { 'X-Total-Count': '41', 'X-Page': '2', 'X-Per-Page': '20', 'X-Total-Pages': '3' },
    }));

    const result = await getHistory(2);

    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/simulados/historico?page=2&per_page=20`);
    expect(result.items).toEqual([{ id: 9 }]);
    expect(result.totalPages).toBe(3);
    expect(result.total).toBe(41);
});

it('getHistory sem headers de paginação assume uma página', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify([{ id: 1 }, { id: 2 }]), { status: 200 }));

    const result = await getHistory();

    expect(result.totalPages).toBe(1);
    expect(result.total).toBe(2);
});
