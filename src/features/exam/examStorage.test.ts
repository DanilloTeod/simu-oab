import { expect, it } from 'vitest';
import { examReducer } from './examReducer';
import { clearExam, loadExam, restoreState, saveExam, storageKeyFor, GUEST_OWNER, LEGACY_STORAGE_KEY } from './examStorage';

const KEY = storageKeyFor(GUEST_OWNER);
import { makeQuestion } from './testQuestions';

function startedState() {
    let state = examReducer(null, {
        type: 'start',
        questions: [makeQuestion(1), makeQuestion(2), makeQuestion(3)],
        mode: 'subject',
        edition: '46',
        subject: 'penal',
        reviewQueue: [],
        timerDurationMinutes: 30,
        now: 1000,
    });
    state = examReducer(state, { type: 'answer', option: 'b' });
    state = examReducer(state, { type: 'reveal' });
    state = examReducer(state, { type: 'goTo', index: 2 });
    state = examReducer(state, { type: 'toggleMark' });
    return state;
}

it('salva e lê de volta no formato novo (v2)', () => {
    const state = startedState();
    saveExam(state);

    const stored = loadExam();

    expect(stored).toEqual({
        version: 2,
        mode: 'subject',
        edition: '46',
        subject: 'penal',
        reviewQueue: [],
        questionKeys: ['46:1', '46:2', '46:3'],
        currentIndex: 2,
        answers: { 0: 'b' },
        revealed: [0],
        marked: [2],
        timerDurationMinutes: 30,
        timerDeadline: 1000 + 30 * 60_000,
    });
    expect(JSON.parse(sessionStorage.getItem(KEY)!).version).toBe(2);
});

it('converte o formato da versão antiga do site', () => {
    sessionStorage.setItem(KEY, JSON.stringify({
        simulationMode: 'full',
        subject: null,
        reviewQueue: [],
        editionSelected: '47',
        currentIndex: 2,
        correctAnswers: 1,
        totalQuestions: 80,
        arrayAnswers: [
            { question_id: 1, subject: 'etica', selected_option: 'a', is_correct: true },
            { question_id: 2, subject: 'etica', selected_option: 'c', is_correct: false },
        ],
        answers: ['a', 'c'],
        questionId: [1, 2],
        timerDurationMinutes: 300,
        timerDeadline: 5000,
        selectedAnswer: 'b',
        answerRevealed: true,
    }));

    expect(loadExam()).toMatchObject({
        version: 2,
        mode: 'full',
        edition: '47',
        subject: null,
        currentIndex: 2,
        answers: { 0: 'a', 1: 'c', 2: 'b' },
        revealed: [2],
        marked: [],
        timerDurationMinutes: 300,
        timerDeadline: 5000,
        legacyQuestionIds: [1, 2],
    });
});

it('JSON inválido devolve null e limpa a chave', () => {
    sessionStorage.setItem(KEY, '{quebrado');
    expect(loadExam()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
});

it('dados com formato errado devolvem null e limpam a chave', () => {
    sessionStorage.setItem(KEY, JSON.stringify({ version: 2, mode: 'outro' }));
    expect(loadExam()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
});

it('prova finalizada não é salva', () => {
    const state = examReducer(startedState(), { type: 'finish', by: 'user' });
    saveExam(state);
    expect(sessionStorage.getItem(KEY)).toBeNull();
});

it('clearExam remove o simulado salvo', () => {
    saveExam(startedState());
    clearExam();
    expect(loadExam()).toBeNull();
});

it('restoreState reordena as questões pelos ids salvos', () => {
    saveExam(startedState());
    const stored = loadExam()!;
    const questions = [makeQuestion(3), makeQuestion(1), makeQuestion(2), makeQuestion(9)];

    const state = restoreState(stored, questions, 2000)!;

    expect(state.questions.map(question => question.id)).toEqual([1, 2, 3]);
    expect(state.status).toBe('in_progress');
    expect(state.answers).toEqual({ 0: 'b' });
});

it('restoreState com o prazo vencido finaliza a prova por tempo', () => {
    saveExam(startedState());
    const stored = loadExam()!;

    const state = restoreState(stored, [makeQuestion(1), makeQuestion(2), makeQuestion(3)], stored.timerDeadline! + 1)!;

    expect(state.status).toBe('finished');
    expect(state.finishedBy).toBe('timeout');
});

it('restoreState devolve null se alguma questão salva sumiu', () => {
    saveExam(startedState());
    expect(restoreState(loadExam()!, [makeQuestion(1), makeQuestion(2)], 2000)).toBeNull();
});

it('restoreState do formato antigo usa as questões na ordem carregada e confere os ids respondidos', () => {
    const stored = {
        version: 2 as const, mode: 'full' as const, edition: '47', subject: null, reviewQueue: [],
        questionKeys: [], currentIndex: 1, answers: { 0: 'a' as const }, revealed: [], marked: [],
        timerDurationMinutes: null, timerDeadline: null, legacyQuestionIds: [1],
    };
    expect(restoreState(stored, [makeQuestion(1), makeQuestion(2)], 0)?.questions).toHaveLength(2);
    expect(restoreState({ ...stored, legacyQuestionIds: [7] }, [makeQuestion(1), makeQuestion(2)], 0)).toBeNull();
});

it('revisão com o mesmo id em edições diferentes volta com cada questão no lugar certo', () => {
    const q39 = makeQuestion(5, 'a', { edicao: '39', enunciado: 'Questão 5 do 39' });
    const q40 = makeQuestion(5, 'b', { edicao: '40', enunciado: 'Questão 5 do 40' });
    const state = examReducer(null, {
        type: 'start', questions: [q39, q40], mode: 'review', edition: 'revisao', subject: null,
        reviewQueue: [{ edition: '39', question_id: 5 }, { edition: '40', question_id: 5 }] as never,
        timerDurationMinutes: null, now: 1000,
    });
    saveExam(state);

    const restored = restoreState(loadExam()!, [q39, q40], 2000);

    expect(restored?.questions.map(question => question.enunciado)).toEqual(['Questão 5 do 39', 'Questão 5 do 40']);
});

function fakeToken(sub: string): string {
    const payload = btoa(JSON.stringify({ sub, auth_version: 0 })).replace(/=+$/, '');
    return `header.${payload}.assinatura`;
}

it('cada conta tem o seu simulado salvo; o visitante não vê o da conta', () => {
    localStorage.setItem('token_oab', fakeToken('7'));
    saveExam(startedState());
    expect(sessionStorage.getItem(storageKeyFor('aluno-7'))).not.toBeNull();

    localStorage.removeItem('token_oab');
    expect(loadExam()).toBeNull();

    localStorage.setItem('token_oab', fakeToken('8'));
    expect(loadExam()).toBeNull();

    localStorage.setItem('token_oab', fakeToken('7'));
    expect(loadExam()?.currentIndex).toBe(2);
    localStorage.removeItem('token_oab');
});

it('o simulado salvo antes da separação passa a ser de quem está logado', () => {
    saveExam(startedState());
    const old = sessionStorage.getItem(KEY)!;
    sessionStorage.removeItem(KEY);
    sessionStorage.setItem(LEGACY_STORAGE_KEY, old);
    localStorage.setItem('token_oab', fakeToken('7'));

    expect(loadExam()?.currentIndex).toBe(2);
    expect(sessionStorage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(storageKeyFor('aluno-7'))).toBe(old);

    localStorage.removeItem('token_oab');
    expect(loadExam()).toBeNull();
});

it('simulado rápido é salvo e volta (sem matéria, várias edições)', () => {
    const state = examReducer(null, {
        type: 'start', questions: [makeQuestion(3, 'a', { edicao: '45' }), makeQuestion(3, 'b', { edicao: '47' })],
        mode: 'quick', edition: 'varias', subject: null, reviewQueue: [], timerDurationMinutes: null, now: 0,
    });
    saveExam(state);
    expect(loadExam()).toMatchObject({ mode: 'quick', edition: 'varias', subject: null, questionKeys: ['45:3', '47:3'] });
});
