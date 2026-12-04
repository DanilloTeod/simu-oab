// Fila de envios guardada no navegador ("outbox").
//
// Quando o aluno termina um simulado e o servidor está fora (Reload do
// PythonAnywhere, internet caiu), o envio não se perde: ele fica aqui, no
// localStorage, e é reenviado sozinho quando o servidor voltar. Cada envio
// tem uma chave única (UUID) que vai no header Idempotency-Key; reenviar a
// mesma chave não salva duas vezes no servidor.
//
// Cada conta tem a sua fila (como o simulado em andamento): o envio de uma
// pessoa nunca vai para a conta de outra que use o mesmo computador.
import type { ExamSubmission, ReviewAnswerPayload } from '@/api/types';

export const OUTBOX_KEY_PREFIX = 'simu-oab-outbox';
/** O servidor guarda as chaves por 30 dias; desistimos bem antes disso. */
export const OUTBOX_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** Limite de segurança para o localStorage não crescer sem fim. */
export const OUTBOX_MAX_ITEMS = 50;

export type OutboxItem =
    | { key: string; kind: 'exam'; payload: ExamSubmission; createdAt: number; attempts: number }
    | { key: string; kind: 'review'; payload: ReviewAnswerPayload[]; createdAt: number; attempts: number };

export type NewOutboxItem =
    | { kind: 'exam'; payload: ExamSubmission }
    | { kind: 'review'; payload: ReviewAnswerPayload[] };

export function outboxKeyFor(owner: string): string {
    return `${OUTBOX_KEY_PREFIX}:${owner}`;
}

export function newIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function isItem(value: unknown): value is OutboxItem {
    if (!value || typeof value !== 'object') return false;
    const item = value as Partial<OutboxItem>;
    return typeof item.key === 'string' && item.key.length >= 8
        && (item.kind === 'exam' || item.kind === 'review')
        && typeof item.createdAt === 'number' && typeof item.attempts === 'number'
        && item.payload !== undefined && item.payload !== null;
}

/** Itens da fila da conta, sem os vencidos ou inválidos. Nunca lança erro. */
export function readOutbox(owner: string, now = Date.now()): OutboxItem[] {
    try {
        const raw = localStorage.getItem(outboxKeyFor(owner));
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(isItem).filter(item => now - item.createdAt <= OUTBOX_MAX_AGE_MS);
    } catch {
        return [];
    }
}

function writeOutbox(owner: string, items: OutboxItem[]): boolean {
    try {
        if (items.length) localStorage.setItem(outboxKeyFor(owner), JSON.stringify(items));
        else localStorage.removeItem(outboxKeyFor(owner));
        return true;
    } catch {
        return false;
    }
}

/** Põe um envio na fila e devolve o item (com a chave). */
export function enqueue(owner: string, entry: NewOutboxItem, now = Date.now()): { item: OutboxItem; persisted: boolean } {
    const item = { ...entry, key: newIdempotencyKey(), createdAt: now, attempts: 0 } as OutboxItem;
    const items = readOutbox(owner, now);
    return { item, persisted: items.length < OUTBOX_MAX_ITEMS && writeOutbox(owner, [...items, item]) };
}

/** Tira da fila (salvo com sucesso ou recusado de vez). */
export function removeFromOutbox(owner: string, key: string): void {
    writeOutbox(owner, readOutbox(owner).filter(item => item.key !== key));
}

/** Conta mais uma tentativa que falhou. */
export function markAttempt(owner: string, key: string): void {
    writeOutbox(owner, readOutbox(owner).map(item => (item.key === key ? { ...item, attempts: item.attempts + 1 } : item)));
}
