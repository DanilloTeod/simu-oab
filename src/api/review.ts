import { request } from './client';
import type { PendingErrorsResponse, ReviewAnswerPayload, ReviewSaveResponse } from './types';

export async function getPendingErrors(): Promise<PendingErrorsResponse> {
    return request('/api/revisao/erros', { auth: true });
}

export async function submitReview(answers: ReviewAnswerPayload[]): Promise<ReviewSaveResponse> {
    return request('/api/revisao/salvar', { method: 'POST', auth: true, json: { answers } });
}
