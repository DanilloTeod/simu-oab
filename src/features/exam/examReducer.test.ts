import { describe, expect, it } from 'vitest';
import { examReducer, questionStatus, summarize, type ExamState } from './examReducer';
import { makeQuestion } from './testQuestions';

const NOW = 1_000_000;

function started(questions = [makeQuestion(1, 'a'), makeQuestion(2, 'b'), makeQuestion(3, 'c')], timerDurationMinutes: number | null = null): ExamState {
    return examReducer(null, {
        type: 'start',
        questions,
        mode: 'full',
        edition: '47',
        subject: null,
        reviewQueue: [],
        timerDurationMinutes,
        now: NOW,
    });
}

describe('examReducer', () => {
    it('start começa na primeira questão, sem respostas', () => {
        const state = started();
        expect(state.currentIndex).toBe(0);
        expect(state.answers).toEqual({});
        expect(state.status).toBe('in_progress');
        expect(state.timerDeadline).toBeNull();
    });

    it('start com tempo calcula o prazo', () => {
        expect(started(undefined, 300).timerDeadline).toBe(NOW + 300 * 60_000);
    });

    it('answer grava a alternativa da questão atual', () => {
        const state = examReducer(started(), { type: 'answer', option: 'b' });
        expect(state.answers).toEqual({ 0: 'b' });
    });

    it('answer pode trocar a resposta enquanto a questão não foi conferida', () => {
        let state = examReducer(started(), { type: 'answer', option: 'b' });
        state = examReducer(state, { type: 'answer', option: 'c' });
        expect(state.answers[0]).toBe('c');
    });

    it('depois de reveal a resposta da questão fica travada', () => {
        let state = examReducer(started(), { type: 'answer', option: 'b' });
        state = examReducer(state, { type: 'reveal' });
        state = examReducer(state, { type: 'answer', option: 'a' });
        expect(state.answers[0]).toBe('b');
        expect(state.revealed).toEqual([0]);
    });

    it('goTo limita o índice ao intervalo das questões', () => {
        expect(examReducer(started(), { type: 'goTo', index: 99 }).currentIndex).toBe(2);
        expect(examReducer(started(), { type: 'goTo', index: -4 }).currentIndex).toBe(0);
    });

    it('next e prev andam uma questão sem sair do intervalo', () => {
        let state = examReducer(started(), { type: 'prev' });
        expect(state.currentIndex).toBe(0);
        state = examReducer(state, { type: 'next' });
        state = examReducer(state, { type: 'next' });
        state = examReducer(state, { type: 'next' });
        expect(state.currentIndex).toBe(2);
    });

    it('toggleMark marca e desmarca a questão atual', () => {
        let state = examReducer(started(), { type: 'toggleMark' });
        expect(state.marked).toEqual([0]);
        state = examReducer(state, { type: 'toggleMark' });
        expect(state.marked).toEqual([]);
    });

    it('finish encerra e registra o motivo; ações depois disso são ignoradas', () => {
        let state = examReducer(started(), { type: 'finish', by: 'timeout' });
        expect(state.status).toBe('finished');
        expect(state.finishedBy).toBe('timeout');
        state = examReducer(state, { type: 'answer', option: 'a' });
        expect(state.answers).toEqual({});
    });

    it('ações antes de start lançam erro', () => {
        expect(() => examReducer(null, { type: 'next' })).toThrow();
    });
});

describe('summarize', () => {
    it('conta respondidas, em branco e acertos', () => {
        let state = started();
        state = examReducer(state, { type: 'answer', option: 'a' }); // certa
        state = examReducer(state, { type: 'goTo', index: 1 });
        state = examReducer(state, { type: 'answer', option: 'd' }); // errada
        expect(summarize(state)).toMatchObject({ total: 3, answered: 2, blank: 1, correct: 1 });
    });

    it('questões em branco não entram no envio', () => {
        let state = examReducer(started(), { type: 'goTo', index: 2 });
        state = examReducer(state, { type: 'answer', option: 'c' });
        expect(summarize(state).payloadAnswers).toEqual([{ question_id: 3, selected_option: 'c' }]);
    });

    it('questão anulada respondida conta como acerto', () => {
        let state = started([makeQuestion(1, null)]);
        state = examReducer(state, { type: 'answer', option: 'd' });
        expect(summarize(state).correct).toBe(1);
    });

    it('questão anulada em branco vale ponto sem criar uma resposta', () => {
        const state = started([makeQuestion(1, null), makeQuestion(2, 'b')]);
        expect(summarize(state)).toMatchObject({ total: 2, blank: 2, correct: 1, payloadAnswers: [] });
        expect(summarize({ ...state, mode: 'subject' }).correct).toBe(0);
    });

    it('na revisão cada resposta leva a edição da questão', () => {
        let state = started([makeQuestion(5, 'a', { edicao: '45' })]);
        state = examReducer(state, { type: 'answer', option: 'a' });
        expect(summarize(state).reviewAnswers).toEqual([{ edition: '45', question_id: 5, selected_option: 'a' }]);
    });
});

describe('questionStatus', () => {
    it('prioriza atual > conferida > respondida > marcada > em branco', () => {
        let state = started();
        state = examReducer(state, { type: 'answer', option: 'a' });
        state = examReducer(state, { type: 'reveal' });
        state = examReducer(state, { type: 'toggleMark' });
        expect(questionStatus(state, 0)).toBe('current');

        state = examReducer(state, { type: 'goTo', index: 1 });
        expect(questionStatus(state, 0)).toBe('revealed');

        state = examReducer(state, { type: 'answer', option: 'b' });
        state = examReducer(state, { type: 'toggleMark' });
        state = examReducer(state, { type: 'goTo', index: 2 });
        expect(questionStatus(state, 1)).toBe('answered');

        state = examReducer(state, { type: 'toggleMark' });
        state = examReducer(state, { type: 'goTo', index: 0 });
        expect(questionStatus(state, 2)).toBe('marked');

        expect(questionStatus(examReducer(started(), { type: 'goTo', index: 2 }), 1)).toBe('blank');
    });
});

describe('summarize com várias edições', () => {
    it('cada resposta leva a edição da questão', () => {
        let state: ExamState = {
            ...started([makeQuestion(1, 'a', { edicao: '45' }), makeQuestion(1, 'b', { edicao: '46' })]),
            mode: 'subject',
            edition: 'varias',
            subject: 'etica',
        };
        state = examReducer(state, { type: 'answer', option: 'a' });
        state = examReducer(state, { type: 'next' });
        state = examReducer(state, { type: 'answer', option: 'c' });

        expect(summarize(state).payloadAnswers).toEqual([
            { edition: '45', question_id: 1, selected_option: 'a' },
            { edition: '46', question_id: 1, selected_option: 'c' },
        ]);
    });
});
