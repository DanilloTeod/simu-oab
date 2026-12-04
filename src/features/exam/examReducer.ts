// Estado da prova em andamento e todas as mudanças possíveis nele.
// É uma função pura (estado + ação → novo estado), por isso é fácil de testar
// e de salvar no sessionStorage.
import type { AnswerPayload, ReviewAnswerPayload } from '@/api/types';
import type { ReviewItem } from '@/features/review/review';
import type { Option, Question, SimulationMode } from '@/types/question';
import { isAnswerCorrect, isMultiEdition } from './exam';

export interface ExamState {
    mode: SimulationMode;
    edition: string;
    subject: string | null;
    reviewQueue: ReviewItem[];
    questions: Question[];
    currentIndex: number;
    /** Resposta por índice da questão na prova. */
    answers: Record<number, Option>;
    /** Questões em que o aluno abriu "Ver resposta" (a resposta fica travada). */
    revealed: number[];
    /** Questões marcadas para revisar antes de finalizar. */
    marked: number[];
    timerDurationMinutes: number | null;
    timerDeadline: number | null;
    status: 'in_progress' | 'finished';
    finishedBy: 'user' | 'timeout' | null;
}

export type ExamAction =
    | {
        type: 'start';
        questions: Question[];
        mode: SimulationMode;
        edition: string;
        subject: string | null;
        reviewQueue: ReviewItem[];
        timerDurationMinutes: number | null;
        now: number;
    }
    | { type: 'restore'; state: ExamState }
    | { type: 'answer'; option: Option }
    | { type: 'reveal' }
    | { type: 'goTo'; index: number }
    | { type: 'next' }
    | { type: 'prev' }
    | { type: 'toggleMark' }
    | { type: 'finish'; by: 'user' | 'timeout' };

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));

export function examReducer(state: ExamState | null, action: ExamAction): ExamState {
    if (action.type === 'start') {
        return {
            mode: action.mode,
            edition: action.edition,
            subject: action.subject,
            reviewQueue: action.reviewQueue,
            questions: action.questions,
            currentIndex: 0,
            answers: {},
            revealed: [],
            marked: [],
            timerDurationMinutes: action.timerDurationMinutes,
            timerDeadline: action.timerDurationMinutes ? action.now + action.timerDurationMinutes * 60_000 : null,
            status: 'in_progress',
            finishedBy: null,
        };
    }
    if (action.type === 'restore') return action.state;
    if (!state) throw new Error(`Ação "${action.type}" antes de iniciar a prova.`);
    if (state.status === 'finished') return state;

    const last = state.questions.length - 1;
    const current = state.currentIndex;

    switch (action.type) {
        case 'answer':
            if (state.revealed.includes(current)) return state;
            return { ...state, answers: { ...state.answers, [current]: action.option } };
        case 'reveal':
            return state.revealed.includes(current) ? state : { ...state, revealed: [...state.revealed, current] };
        case 'goTo':
            return { ...state, currentIndex: clamp(action.index, last) };
        case 'next':
            return { ...state, currentIndex: clamp(current + 1, last) };
        case 'prev':
            return { ...state, currentIndex: clamp(current - 1, last) };
        case 'toggleMark':
            return {
                ...state,
                marked: state.marked.includes(current)
                    ? state.marked.filter(index => index !== current)
                    : [...state.marked, current].sort((a, b) => a - b),
            };
        case 'finish':
            return { ...state, status: 'finished', finishedBy: action.by };
    }
}

export interface ExamSummary {
    total: number;
    answered: number;
    blank: number;
    correct: number;
    /** Respostas para POST /api/simulados/salvar (sem as questões em branco). */
    payloadAnswers: AnswerPayload[];
    /** Respostas para POST /api/revisao/salvar (cada uma com a sua edição). */
    reviewAnswers: ReviewAnswerPayload[];
}

export function summarize(state: ExamState): ExamSummary {
    const payloadAnswers: AnswerPayload[] = [];
    const reviewAnswers: ReviewAnswerPayload[] = [];
    let correct = 0;

    state.questions.forEach((question, index) => {
        const option = state.answers[index];
        if ((option || state.mode === 'full') && isAnswerCorrect(question, option)) correct++;
        if (!option) return;
        payloadAnswers.push(isMultiEdition(state.edition)
            ? { edition: question.edicao, question_id: question.id, selected_option: option }
            : { question_id: question.id, selected_option: option });
        reviewAnswers.push({ edition: question.edicao ?? state.edition, question_id: question.id, selected_option: option });
    });

    return {
        total: state.questions.length,
        answered: payloadAnswers.length,
        blank: state.questions.length - payloadAnswers.length,
        correct,
        payloadAnswers,
        reviewAnswers,
    };
}

export type QuestionStatus = 'current' | 'revealed' | 'answered' | 'marked' | 'blank';

export function questionStatus(state: ExamState, index: number): QuestionStatus {
    if (index === state.currentIndex) return 'current';
    if (state.revealed.includes(index)) return 'revealed';
    if (state.answers[index]) return 'answered';
    if (state.marked.includes(index)) return 'marked';
    return 'blank';
}
