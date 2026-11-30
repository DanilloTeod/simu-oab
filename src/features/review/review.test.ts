import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
    buildReviewQueue,
    groupPendingSubjects,
    isValidReviewQueue,
    resolveReviewQuestions,
} from './review';
import type { Question } from '@/types/question';

const pendentes = [
    { edition: 45, question_id: 2, subject: 'penal' },
    { edition: 46, question_id: 70, subject: 'processotrabalhista' },
    { edition: 47, question_id: 71, subject: 'processualtrabalho' },
    { edition: 46, question_id: 3, subject: 'civil' },
];

test('agrupa matérias pendentes com grafias diferentes mantendo a ordem', () => {
    const grupos = groupPendingSubjects([
        { subject: 'penal', pending: 1 },
        { subject: 'processotrabalhista', pending: 1 },
        { subject: 'processualtrabalho', pending: 2 },
    ]);
    assert.deepEqual(grupos.map(g => [g.key, g.pending]), [
        ['penal', 1],
        ['processualtrabalho', 3],
    ]);
    assert.equal(grupos[1].label, 'Direito Processual do Trabalho');
});

test('fila de revisão filtra por matéria normalizada e respeita o limite', () => {
    assert.deepEqual(buildReviewQueue(pendentes, 'processualtrabalho'), [
        { edition: '46', question_id: 70 },
        { edition: '47', question_id: 71 },
    ]);
    assert.deepEqual(buildReviewQueue(pendentes, null, 2), [
        { edition: '45', question_id: 2 },
        { edition: '46', question_id: 70 },
    ]);
    assert.equal(buildReviewQueue(pendentes).length, 4);
});

test('resolve questões de várias edições e ignora anuladas ou inexistentes', () => {
    const porEdicao = new Map([
        ['45', [{ id: 2, correta: 'a', alternativas: {}, materia: 'penal' } as unknown as Question]],
        ['46', [{ id: 3, correta: null, alternativas: {}, materia: 'civil' } as unknown as Question]],
    ]);
    const questoes = resolveReviewQuestions([
        { edition: '45', question_id: 2 },
        { edition: '46', question_id: 3 },
        { edition: '47', question_id: 9 },
    ], porEdicao);
    assert.equal(questoes.length, 1);
    assert.equal(questoes[0].edicao, '45');
    assert.equal(questoes[0].id, 2);
});

test('valida a fila salva no progresso do simulado', () => {
    assert.equal(isValidReviewQueue([{ edition: '45', question_id: 2 }]), true);
    assert.equal(isValidReviewQueue([{ edition: 45, question_id: 2 }]), false);
    assert.equal(isValidReviewQueue(null), false);
});
