import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'vitest';
import {
    editionLabel,
    getExamSubjects,
    getSubjectQuestionsAcrossEditions,
    isQuestionAnnulled,
    pickRandomQuestions,
    getQuestionsForSimulation,
    getSubjectLabel,
    getTimerOptions,
    normalizeSubject,
} from './exam';
import { formatTime } from './timer';
import { listEditions } from './editions';
import type { Question } from '@/types/question';

const DATA_DIR = join(process.cwd(), 'public/data');
const q = (fields: Partial<Question>) => fields as Question;

const EDITIONS = listEditions(await readdir(DATA_DIR));

async function loadExam(edition: string | number): Promise<Question[]> {
    const raw = await readFile(
        join(DATA_DIR, `questoes_oab_${edition}_tipo1.json`),
        'utf8',
    );
    return JSON.parse(raw).questoes;
}

test('prova completa contém as 80 questões na ordem de cada edição', async () => {
    for (const edition of EDITIONS) {
        const questions = await loadExam(edition);

        assert.equal(questions.length, 80, `edição ${edition}`);
        assert.deepEqual(
            getQuestionsForSimulation(questions, 'full', null),
            questions,
            `edição ${edition}`,
        );
    }
});

test('todas as matérias das edições publicadas podem ser selecionadas', async () => {
    for (const edition of EDITIONS) {
        const questions = await loadExam(edition);
        const subjects = getExamSubjects(questions);

        assert.ok(subjects.length >= 19, `edição ${edition}: ${subjects.length} matérias`);
        for (const question of questions) {
            assert.ok(
                subjects.includes(normalizeSubject(question.materia)),
                `edição ${edition} tem matéria não selecionável: ${question.materia}`,
            );
        }
    }
});

test('simulado por matéria filtra questões e normaliza nomes entre edições', async () => {
    const questions = await loadExam(47);
    const ethics = getQuestionsForSimulation(questions, 'subject', 'etica');

    assert.equal(ethics.length, 8);
    assert.ok(ethics.every(question => question.materia === 'etica'));
    assert.equal(normalizeSubject('filosofia'), normalizeSubject('filosofiadodireito'));
    assert.equal(normalizeSubject('processotrabalhista'), 'processualtrabalho');
    assert.equal(getSubjectLabel('processualdotrabalho'), 'Direito Processual do Trabalho');
});

test('tempos oferecem 5 horas ou sem limite para prova completa', () => {
    assert.deepEqual(
        getTimerOptions('full').map(option => option.minutes),
        [300, null],
    );
});

test('tempos por matéria seguem o ritmo oficial (5h para 80 questões) e somam até 30 minutos', () => {
    assert.deepEqual(
        getTimerOptions('subject', 8).map(option => option.minutes),
        [null, 30, 35, 40, 45, 50, 55, 60],
    );
    assert.deepEqual(
        getTimerOptions('subject', 2).map(option => option.minutes),
        [null, 8, 13, 18, 23, 28, 33, 38],
    );
    assert.equal(getTimerOptions('subject', 2)[1].label, '8 minutos — tempo proporcional a 2 questões');
    assert.equal(getTimerOptions('subject', 1)[1].minutes, 4);
});

test('sem matéria escolhida, o tempo por matéria só oferece sem limite', () => {
    assert.deepEqual(getTimerOptions('subject').map(option => option.minutes), [null]);
    assert.deepEqual(getTimerOptions('subject', 0).map(option => option.minutes), [null]);
});

test('prova completa exibe horas, minutos e segundos no cronômetro', () => {
    assert.equal(formatTime(18_000, true), '05:00:00');
    assert.equal(formatTime(3_599, true), '00:59:59');
    assert.equal(formatTime(3_599), '59:59');
});

test('lista de edições vem dos arquivos de public/data, em ordem numérica', () => {
    assert.deepEqual(
        listEditions([
            'questoes_oab_100_tipo1.json',
            'questoes_oab_9_tipo1.json',
            'questoes_oab_40_tipo1.json',
            'questoes_oab_40_tipo2.json',
            'leiame.txt',
        ]),
        ['9', '40', '100'],
    );
    assert.ok(EDITIONS.length >= 9);
    assert.equal(EDITIONS.at(-1), String(Math.max(...EDITIONS.map(Number))));
});

test('questão anulada (correta: null) não quebra e conta como acerto', async () => {
    const { isQuestionAnnulled, getCorrectOption, isAnswerCorrect } = await import('./exam');
    const questions = await loadExam(47);
    const anulada = questions.find(question => question.id === 47);

    assert.equal(anulada?.correta, null);
    assert.equal(isQuestionAnnulled(anulada), true);
    assert.equal(getCorrectOption(anulada), '');
    for (const letra of ['a', 'b', 'c', 'd']) {
        assert.equal(isAnswerCorrect(anulada, letra), true);
    }

    const normal = q({ correta: 'C' });
    assert.equal(isQuestionAnnulled(normal), false);
    assert.equal(getCorrectOption(normal), 'c');
    assert.equal(isAnswerCorrect(normal, 'c'), true);
    assert.equal(isAnswerCorrect(normal, 'a'), false);
    assert.equal(isQuestionAnnulled(null), false);

    for (const [edition, id] of [[40, 5], [42, 43]]) {
        const marcada = (await loadExam(edition)).find(question => question.id === id);
        assert.equal(isQuestionAnnulled(marcada), true, `edição ${edition}, questão ${id}`);
        assert.equal(isAnswerCorrect(marcada, 'b'), true, `edição ${edition}, questão ${id}`);
    }
    assert.equal(isQuestionAnnulled(q({ correta: '*' })), true);
    assert.equal(isQuestionAnnulled(q({ correta: 'anulada' })), true);
    assert.equal(isAnswerCorrect(undefined, 'a'), false);
});

test('todas as questões de todas as edições têm gabarito comentado completo', async () => {
    for (const edition of EDITIONS) {
        const questions = await loadExam(edition);
        const incompletas = questions
            .filter(question => !question.gabarito?.resumo?.trim() || !question.gabarito.explicacao?.trim()
                || !['a', 'b', 'c', 'd'].every(letter => question.gabarito?.alternativas[letter as 'a']?.trim()))
            .map(question => question.id);
        assert.deepEqual(incompletas, [], `edição ${edition}`);
    }
});

test('treino com várias edições junta a matéria de todas as edições, sem as anuladas', async () => {
    const banks = new Map(await Promise.all(EDITIONS.map(async edition => [edition, await loadExam(edition)] as const)));
    const etica = getSubjectQuestionsAcrossEditions(banks, 'etica');
    assert.ok(etica.length > 40, 'ética deve ter dezenas de questões somando as edições');
    assert.ok(etica.every(question => question.edicao && normalizeSubject(question.materia) === 'etica'));
    assert.ok(etica.every(question => !isQuestionAnnulled(question)));
    assert.equal(new Set(etica.map(question => question.edicao)).size, EDITIONS.length);
    // Ids se repetem entre edições, mas edição + id é único.
    assert.equal(new Set(etica.map(question => `${question.edicao}:${question.id}`)).size, etica.length);
});

test('pickRandomQuestions sorteia sem repetir e respeita o limite', () => {
    const questions = Array.from({ length: 10 }, (_, index) => q({ id: index + 1 }));
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picked = pickRandomQuestions(questions, 4, random);
    assert.equal(picked.length, 4);
    assert.equal(new Set(picked.map(question => question.id)).size, 4);
    assert.equal(pickRandomQuestions(questions, null, random).length, 10);
    assert.equal(pickRandomQuestions(questions, 40, random).length, 10);
});

test('editionLabel nomeia edição, várias edições e revisão', () => {
    assert.equal(editionLabel('45'), '45º Exame');
    assert.equal(editionLabel(0), 'Várias edições');
    assert.equal(editionLabel('varias'), 'Várias edições');
    assert.equal(editionLabel('revisao'), 'Revisão de erros');
});
