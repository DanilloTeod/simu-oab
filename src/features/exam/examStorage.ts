// Guarda a prova em andamento no sessionStorage: sobrevive a recarregar a
// página, mas não a fechar a aba (mesmo comportamento da versão antiga).
// As questões não são salvas; ao restaurar, elas são recarregadas pelos ids.
// Cada conta (e o visitante sem login) tem a sua chave: ao sair da conta o
// simulado some da tela e volta quando a mesma conta entra de novo.
import { getToken } from '@/api/client';
import { isValidReviewQueue, type ReviewItem } from '@/features/review/review';
import { isOption, type Option, type SimulationMode } from '@/types/question';
import type { ExamState } from './examReducer';

/** Chave usada antes da separação por conta; migrada para o dono atual na primeira leitura. */
export const LEGACY_STORAGE_KEY = 'simu-oab-active-quiz';
export const GUEST_OWNER = 'visitante';

/**
 * Dono da prova: o id do aluno (campo `sub` do token JWT) ou "visitante".
 * O token não é validado aqui; só serve para separar as provas no navegador.
 */
export function currentExamOwner(): string {
    const token = getToken();
    if (!token) return GUEST_OWNER;
    try {
        const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const sub: unknown = JSON.parse(atob(payload)).sub;
        if ((typeof sub === 'string' && sub) || typeof sub === 'number') return `aluno-${sub}`;
    } catch {
        // token em formato inesperado: cai no fallback abaixo
    }
    return 'aluno-desconhecido';
}

export function storageKeyFor(owner: string): string {
    return `${LEGACY_STORAGE_KEY}:${owner}`;
}

/** O simulado salvo antes da separação por conta passa a ser de quem está no navegador agora. */
function migrateLegacy(key: string): void {
    const legacy = sessionStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, legacy);
    sessionStorage.removeItem(LEGACY_STORAGE_KEY);
}

export interface StoredExam {
    version: 2;
    mode: SimulationMode;
    edition: string;
    subject: string | null;
    reviewQueue: ReviewItem[];
    /**
     * Chave "edição:id" de todas as questões da prova, na ordem. Vazio quando veio da
     * versão antiga. O id sozinho não basta: na revisão, edições diferentes repetem ids.
     */
    questionKeys: string[];
    currentIndex: number;
    answers: Record<number, Option>;
    revealed: number[];
    marked: number[];
    timerDurationMinutes: number | null;
    timerDeadline: number | null;
    /** Só no formato antigo: ids das questões já respondidas, para conferência. */
    legacyQuestionIds?: number[];
}

const MODES: SimulationMode[] = ['full', 'subject', 'review', 'quick'];

function questionKey(question: ExamState['questions'][number], edition: string): string {
    return `${question.edicao ?? edition}:${question.id}`;
}

/** Converte as chaves "edição:id" de volta em referências, para recarregar as questões. */
export function questionRefsFromKeys(keys: string[]): ReviewItem[] {
    return keys.map(key => {
        const [edition, id] = key.split(':');
        return { edition, question_id: Number(id) };
    });
}

export function saveExam(state: ExamState): void {
    if (state.status !== 'in_progress') return;
    const stored: StoredExam = {
        version: 2,
        mode: state.mode,
        edition: state.edition,
        subject: state.subject,
        reviewQueue: state.reviewQueue,
        questionKeys: state.questions.map(question => questionKey(question, state.edition)),
        currentIndex: state.currentIndex,
        answers: state.answers,
        revealed: state.revealed,
        marked: state.marked,
        timerDurationMinutes: state.timerDurationMinutes,
        timerDeadline: state.timerDeadline,
    };
    try {
        sessionStorage.setItem(storageKeyFor(currentExamOwner()), JSON.stringify(stored));
    } catch {
        // Armazenamento cheio ou bloqueado: a prova segue, só não será restaurada.
    }
}

export function clearExam(): void {
    try {
        sessionStorage.removeItem(storageKeyFor(currentExamOwner()));
    } catch {
        // ignorado
    }
}

export function loadExam(): StoredExam | null {
    let raw: string | null;
    try {
        const key = storageKeyFor(currentExamOwner());
        migrateLegacy(key);
        raw = sessionStorage.getItem(key);
    } catch {
        return null;
    }
    if (!raw) return null;
    try {
        const data: unknown = JSON.parse(raw);
        const stored = isRecord(data) && data.version === 2 ? parseV2(data) : parseLegacy(data);
        if (!stored) throw new Error('formato inválido');
        return stored;
    } catch {
        clearExam();
        return null;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isIndexList = (value: unknown): value is number[] =>
    Array.isArray(value) && value.every(item => Number.isInteger(item) && item >= 0);

const isDeadline = (value: unknown): value is number | null => value === null || Number.isFinite(value);
const isMinutes = (value: unknown): value is number | null =>
    value === null || value === undefined || (Number.isInteger(value) && (value as number) > 0);

function parseAnswers(value: unknown): Record<number, Option> | null {
    if (!isRecord(value)) return null;
    const answers: Record<number, Option> = {};
    for (const [key, option] of Object.entries(value)) {
        const index = Number(key);
        if (!Number.isInteger(index) || index < 0 || !isOption(option)) return null;
        answers[index] = option;
    }
    return answers;
}

function validCommon(mode: unknown, subject: unknown, reviewQueue: unknown): mode is SimulationMode {
    if (!MODES.includes(mode as SimulationMode)) return false;
    if (mode === 'full' || mode === 'quick') return subject === null || subject === undefined;
    if (mode === 'subject') return typeof subject === 'string';
    return (subject === null || typeof subject === 'string') && isValidReviewQueue(reviewQueue) && reviewQueue.length > 0;
}

function parseV2(data: Record<string, unknown>): StoredExam | null {
    const answers = parseAnswers(data.answers);
    if (
        !validCommon(data.mode, data.subject, data.reviewQueue)
        || typeof data.edition !== 'string'
        || !Array.isArray(data.questionKeys) || !data.questionKeys.every(key => typeof key === 'string')
        || !Number.isInteger(data.currentIndex)
        || (data.currentIndex as number) < 0
        || !answers
        || !isIndexList(data.revealed)
        || !isIndexList(data.marked)
        || !isMinutes(data.timerDurationMinutes)
        || !isDeadline(data.timerDeadline)
    ) return null;

    return {
        version: 2,
        mode: data.mode as SimulationMode,
        edition: data.edition,
        subject: (data.subject as string | null) ?? null,
        reviewQueue: data.mode === 'review' ? (data.reviewQueue as ReviewItem[]) : [],
        questionKeys: data.questionKeys as string[],
        currentIndex: data.currentIndex as number,
        answers,
        revealed: data.revealed,
        marked: data.marked,
        timerDurationMinutes: (data.timerDurationMinutes as number | null) ?? null,
        timerDeadline: data.timerDeadline,
    };
}

/** Formato salvo pela versão em JavaScript puro (antigo quiz-progress.js). */
function parseLegacy(data: unknown): StoredExam | null {
    if (!isRecord(data)) return null;
    const mode = data.simulationMode ?? 'subject';
    const currentIndex = data.currentIndex;
    const answers = data.answers;
    const ids = data.questionId;
    if (
        !validCommon(mode, data.subject, data.reviewQueue)
        || typeof data.editionSelected !== 'string'
        || !Number.isInteger(currentIndex)
        || (currentIndex as number) < 0
        || !Array.isArray(answers) || answers.length !== currentIndex || !answers.every(isOption)
        || !Array.isArray(ids) || ids.length !== currentIndex || !ids.every(Number.isInteger)
        || !(data.selectedAnswer === null || data.selectedAnswer === undefined || isOption(data.selectedAnswer))
        || !isMinutes(data.timerDurationMinutes)
        || !isDeadline(data.timerDeadline ?? null)
    ) return null;

    const index = currentIndex as number;
    const converted: Record<number, Option> = {};
    (answers as Option[]).forEach((option, position) => { converted[position] = option; });
    if (isOption(data.selectedAnswer)) converted[index] = data.selectedAnswer;

    return {
        version: 2,
        mode,
        edition: data.editionSelected,
        subject: (data.subject as string | null) ?? null,
        reviewQueue: mode === 'review' ? (data.reviewQueue as ReviewItem[]) : [],
        questionKeys: [],
        currentIndex: index,
        answers: converted,
        revealed: data.answerRevealed === true ? [index] : [],
        marked: [],
        timerDurationMinutes: (data.timerDurationMinutes as number | null) ?? null,
        timerDeadline: (data.timerDeadline as number | null) ?? null,
        legacyQuestionIds: ids as number[],
    };
}

/**
 * Monta o estado da prova a partir do que foi salvo e das questões recarregadas.
 * Devolve null se as questões não batem mais (ex.: arquivo da edição mudou).
 * Se o prazo já passou, a prova volta finalizada por tempo.
 */
export function restoreState(stored: StoredExam, loaded: ExamState['questions'], now: number): ExamState | null {
    let questions = loaded;
    if (stored.questionKeys.length > 0) {
        const byKey = new Map(loaded.map(question => [questionKey(question, stored.edition), question]));
        const ordered = stored.questionKeys.map(key => byKey.get(key));
        if (ordered.some(question => !question)) return null;
        questions = ordered as ExamState['questions'];
    } else if (stored.legacyQuestionIds?.some((id, index) => loaded[index]?.id !== id)) {
        return null;
    }
    if (questions.length === 0 || stored.currentIndex >= questions.length) return null;

    const expired = stored.timerDeadline !== null && stored.timerDeadline <= now;
    return {
        mode: stored.mode,
        edition: stored.edition,
        subject: stored.subject,
        reviewQueue: stored.reviewQueue,
        questions,
        currentIndex: stored.currentIndex,
        answers: stored.answers,
        revealed: stored.revealed,
        marked: stored.marked,
        timerDurationMinutes: stored.timerDurationMinutes,
        timerDeadline: stored.timerDeadline,
        status: expired ? 'finished' : 'in_progress',
        finishedBy: expired ? 'timeout' : null,
    };
}
