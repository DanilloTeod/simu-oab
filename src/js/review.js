import { getSubjectLabel, isQuestionAnnulled, normalizeSubject } from "./exam.js";

export const REVIEW_SIZE_OPTIONS = [10, 20, 40, null];

// Junta matérias com grafias diferentes e mantém a ordem do backend
// (matérias com menor taxa de acerto primeiro).
export function groupPendingSubjects(subjects) {
    const grouped = new Map();
    for (const item of Array.isArray(subjects) ? subjects : []) {
        const key = normalizeSubject(item?.subject) || 'indefinida';
        const current = grouped.get(key) || { key, label: getSubjectLabel(key), pending: 0 };
        current.pending += Number(item?.pending) || 0;
        grouped.set(key, current);
    }
    return [...grouped.values()];
}

// Escolhe quais questões pendentes entram na sessão, preservando a
// prioridade definida pelo backend.
export function buildReviewQueue(pendingQuestions, subject = null, limit = null) {
    const subjectKey = subject ? normalizeSubject(subject) : null;
    const queue = (Array.isArray(pendingQuestions) ? pendingQuestions : [])
        .filter(item =>
            Number.isInteger(Number(item?.edition))
            && Number.isInteger(item?.question_id)
            && (!subjectKey || normalizeSubject(item.subject) === subjectKey)
        )
        .map(item => ({ edition: String(item.edition), question_id: item.question_id }));
    return limit ? queue.slice(0, limit) : queue;
}

// Transforma a fila em questões completas. `questionsByEdition`: Map(edição → questões).
// Ignora questões que não existem mais ou foram anuladas (sem gabarito).
export function resolveReviewQuestions(queue, questionsByEdition) {
    const resolved = [];
    for (const item of Array.isArray(queue) ? queue : []) {
        const questions = questionsByEdition.get(String(item.edition)) || [];
        const question = questions.find(q => q.id === item.question_id);
        if (!question || isQuestionAnnulled(question) || !question.alternativas) continue;
        resolved.push({ ...question, edicao: String(item.edition) });
    }
    return resolved;
}

export function isValidReviewQueue(queue) {
    return Array.isArray(queue)
        && queue.every(item =>
            item
            && typeof item.edition === 'string'
            && /^\d+$/.test(item.edition)
            && Number.isInteger(item.question_id)
        );
}
