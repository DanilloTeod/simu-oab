import { request, requestWithHeaders } from './client';
import type { ExamSubmission, HistoryItem, HistoryPage, StatsResponse } from './types';

export async function submitExam(submission: ExamSubmission): Promise<void> {
    await request('/api/simulados/salvar', { method: 'POST', auth: true, json: submission });
}

export async function getHistory(page = 1, perPage = 20): Promise<HistoryPage> {
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    const { data, headers } = await requestWithHeaders<HistoryItem[]>(
        `/api/simulados/historico?${params}`,
        { auth: true },
    );
    if (!Array.isArray(data)) throw new Error('O servidor retornou um histórico em formato inválido.');

    const values = ['X-Total-Count', 'X-Page', 'X-Per-Page', 'X-Total-Pages'].map(name => headers.get(name));
    const numbers = values.map(Number);
    const paginated = values.every(value => value !== null) && numbers.every(Number.isFinite);
    const [total, currentPage, size, totalPages] = paginated
        ? numbers
        : [data.length, 1, data.length, 1];

    return { items: data, total, page: currentPage, perPage: size, totalPages };
}

export async function getStats(): Promise<StatsResponse> {
    return request('/api/estatisticas', { auth: true });
}
