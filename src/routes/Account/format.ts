import type { HistoryItem, SavedAnswer } from '@/api/types';
import { isMultiEdition } from '@/features/exam/exam';
import type { Question } from '@/types/question';

export function formatDate(value: string | null | undefined): string {
    if (!value) return 'Data indisponível';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Data indisponível';
    return date.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
}

/** Data curta para dicas de gráfico, ex.: "25 de out. de 2026, 14:30". */
export function formatShortDate(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
}

export const formatNumber = (value: unknown) => Number(value || 0).toLocaleString('pt-BR');

/** Edição de uma resposta do histórico: a própria, quando o simulado mistura edições. */
export function answerEdition(run: HistoryItem, answer: SavedAnswer): string {
    return isMultiEdition(run.edition) && answer.edition !== undefined ? String(answer.edition) : String(run.edition);
}

/** Edições cujas questões são necessárias para mostrar um simulado do histórico. */
export function runEditions(run: HistoryItem): string[] {
    return [...new Set(run.answers.map(answer => answerEdition(run, answer)))];
}

/** Acha o enunciado de uma resposta do histórico. `banks`: Map(edição → questões). */
export function findAnswerQuestion(run: HistoryItem, answer: SavedAnswer, banks: Map<string, Question[]>): Question | undefined {
    return (banks.get(answerEdition(run, answer)) ?? []).find(candidate =>
        Number(candidate.id) === Number(answer.question_id) && (!answer.subject || candidate.materia === answer.subject));
}
