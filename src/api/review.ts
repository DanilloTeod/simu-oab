import { request } from './client';
import type { PendingErrorsResponse, ReviewAnswerPayload, ReviewSaveResponse } from './types';

export async function getPendingErrors(): Promise<PendingErrorsResponse> {
    return request('/api/revisao/erros', { auth: true });
}

/** Salva respostas do "revisar erros". `idempotencyKey` funciona como em submitExam. */
export async function submitReview(
    answers: ReviewAnswerPayload[],
    options: { idempotencyKey?: string; retry?: boolean } = {},
): Promise<ReviewSaveResponse> {
    return request('/api/revisao/salvar', { method: 'POST', auth: true, json: { answers }, ...options });
}
