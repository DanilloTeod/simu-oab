// Resultado de um simulado feito sem login, guardado para ir ao histórico
// quando a pessoa criar a conta ou entrar logo depois. Fica no localStorage
// (e não no sessionStorage) porque a confirmação do cadastro pode abrir em
// outra aba, pelo link do email. Expira em poucas horas para não cair na conta
// de outra pessoa que use o mesmo computador depois.
import type { ExamSubmission } from '@/api/types';

export const PENDING_RESULT_KEY = 'simu-oab-guest-result';
export const PENDING_RESULT_TTL_MS = 6 * 60 * 60 * 1000;

interface StoredPending {
    savedAt: number;
    submission: ExamSubmission;
}

export function savePendingResult(submission: ExamSubmission, now = Date.now()): void {
    try {
        localStorage.setItem(PENDING_RESULT_KEY, JSON.stringify({ savedAt: now, submission } satisfies StoredPending));
    } catch {
        // Armazenamento bloqueado: o resultado só não vai para a conta.
    }
}

export function clearPendingResult(): void {
    try {
        localStorage.removeItem(PENDING_RESULT_KEY);
    } catch {
        // ignorado
    }
}

/** Lê e apaga o resultado guardado (uma vez só). Null se não houver, expirou ou está inválido. */
export function takePendingResult(now = Date.now()): ExamSubmission | null {
    let raw: string | null;
    try {
        raw = localStorage.getItem(PENDING_RESULT_KEY);
    } catch {
        return null;
    }
    if (!raw) return null;
    clearPendingResult();
    try {
        const data = JSON.parse(raw) as Partial<StoredPending>;
        const submission = data.submission;
        if (
            typeof data.savedAt !== 'number' || now - data.savedAt > PENDING_RESULT_TTL_MS || data.savedAt > now
            || !submission || typeof submission.edition !== 'string'
            || !Number.isInteger(submission.total_questions) || !Number.isInteger(submission.score)
            || !Array.isArray(submission.answers) || submission.answers.length === 0
        ) return null;
        return submission;
    } catch {
        return null;
    }
}
