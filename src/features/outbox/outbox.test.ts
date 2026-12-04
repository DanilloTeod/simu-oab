import { beforeEach, expect, it, vi } from 'vitest';
import { enqueue, markAttempt, OUTBOX_MAX_AGE_MS, OUTBOX_MAX_ITEMS, readOutbox, removeFromOutbox } from './outbox';
import { nextFlushDelay } from './OutboxContext';

const exam = { edition: '47', total_questions: 1, score: 1, answers: [{ question_id: 1, selected_option: 'a' as const }] };

beforeEach(() => localStorage.clear());

it('cada envio ganha uma chave única e fica na fila da conta', () => {
    const { item: a } = enqueue('aluno-1', { kind: 'exam', payload: exam });
    const { item: b } = enqueue('aluno-1', { kind: 'exam', payload: exam });
    expect(a.key).not.toBe(b.key);
    expect(readOutbox('aluno-1').map(item => item.key)).toEqual([a.key, b.key]);
    expect(readOutbox('aluno-2')).toEqual([]);
});

it('remove e conta tentativas pela chave', () => {
    const { item: a } = enqueue('aluno-1', { kind: 'exam', payload: exam });
    markAttempt('aluno-1', a.key);
    expect(readOutbox('aluno-1')[0].attempts).toBe(1);
    removeFromOutbox('aluno-1', a.key);
    expect(localStorage.getItem('simu-oab-outbox:aluno-1')).toBeNull();
});

it('envios vencidos e dados estragados são ignorados', () => {
    enqueue('aluno-1', { kind: 'exam', payload: exam }, Date.now() - OUTBOX_MAX_AGE_MS - 1);
    expect(readOutbox('aluno-1')).toEqual([]);
    localStorage.setItem('simu-oab-outbox:aluno-1', '{estragado');
    expect(readOutbox('aluno-1')).toEqual([]);
});

it('a espera entre tentativas da fila cresce até 5 minutos', () => {
    expect([0, 1, 2, 3, 4, 10].map(nextFlushDelay)).toEqual([15_000, 30_000, 60_000, 120_000, 240_000, 300_000]);
});

it('fila cheia preserva itens pendentes e informa quando o novo item não foi guardado', () => {
    const entry = { kind: 'exam', payload: exam } as const;
    for (let index = 0; index < OUTBOX_MAX_ITEMS; index++) expect(enqueue('aluno-1', entry).persisted).toBe(true);
    const before = readOutbox('aluno-1');
    expect(enqueue('aluno-1', entry).persisted).toBe(false);
    expect(readOutbox('aluno-1')).toEqual(before);
});

it('fila informa quando o navegador bloqueia a gravação', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Armazenamento indisponível', 'QuotaExceededError');
    });
    try {
        expect(enqueue('aluno-1', { kind: 'exam', payload: exam }).persisted).toBe(false);
        expect(readOutbox('aluno-1')).toEqual([]);
    } finally {
        setItem.mockRestore();
    }
});
