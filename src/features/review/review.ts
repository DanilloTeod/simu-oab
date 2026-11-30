import { getSubjectLabel, isQuestionAnnulled, normalizeSubject } from '@/features/exam/exam';
import type { Question } from '@/types/question';

export interface ReviewItem {
    edition: string;
    question_id: number;
}

export interface PendingQuestion {
    edition: number | string;
    question_id: number;
    subject: string;
}

export interface PendingSubject {
    subject: string;
    pending: number;
}

export interface PendingSubjectGroup {
    key: string;
    label: string;
    pending: number;
}

export const REVIEW_SIZE_OPTIONS: readonly (number | null)[] = [10, 20, 40, null];

// Junta matérias com grafias diferentes e mantém a ordem do backend
// (matérias com menor taxa de acerto primeiro).
export function groupPendingSubjects(subjects: unknown): PendingSubjectGroup[] {
    const grouped = new Map<string, PendingSubjectGroup>();
    for (const item of (Array.isArray(subjects) ? subjects : []) as Partial<PendingSubject>[]) {
        const key = normalizeSubject(item?.subject) || 'indefinida';
        const current = grouped.get(key) || { key, label: getSubjectLabel(key), pending: 0 };
        current.pending += Number(item?.pending) || 0;
        grouped.set(key, current);
    }
    return [...grouped.values()];
}

// Escolhe quais questões pendentes entram na sessão, preservando a
// prioridade definida pelo backend.
export function buildReviewQueue(
    pendingQuestions: unknown,
    subject: string | null = null,
    limit: number | null = null,
): ReviewItem[] {
    const subjectKey = subject ? normalizeSubject(subject) : null;
    const queue = ((Array.isArray(pendingQuestions) ? pendingQuestions : []) as Partial<PendingQuestion>[])
        .filter(item =>
            Number.isInteger(Number(item?.edition))
            && Number.isInteger(item?.question_id)
            && (!subjectKey || normalizeSubject(item.subject) === subjectKey)
        )
        .map(item => ({ edition: String(item.edition), question_id: item.question_id as number }));
    return limit ? queue.slice(0, limit) : queue;
}

// Transforma a fila em questões completas. `questionsByEdition`: Map(edição → questões).
// Ignora questões que não existem mais ou foram anuladas (sem gabarito).
export function resolveReviewQuestions(
    queue: ReviewItem[],
    questionsByEdition: Map<string, Question[]>,
): Question[] {
    const resolved: Question[] = [];
    for (const item of Array.isArray(queue) ? queue : []) {
        const questions = questionsByEdition.get(String(item.edition)) || [];
        const question = questions.find(q => q.id === item.question_id);
        if (!question || isQuestionAnnulled(question) || !question.alternativas) continue;
        resolved.push({ ...question, edicao: String(item.edition) });
    }
    return resolved;
}

export function isValidReviewQueue(queue: unknown): queue is ReviewItem[] {
    return Array.isArray(queue)
        && queue.every(item =>
            item
            && typeof item.edition === 'string'
            && /^\d+$/.test(item.edition)
            && Number.isInteger(item.question_id)
        );
}
