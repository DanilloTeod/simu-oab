import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    accuracyLevel,
    buildEvolutionChart,
    formatPercentage,
    mergeSubjects,
} from '../src/js/stats.js';

test('mergeSubjects junta aliases e ordena do ponto mais forte ao mais fraco', () => {
    const resultado = mergeSubjects([
        { subject: 'processotrabalhista', answered: 4, correct: 1 },
        { subject: 'processualtrabalho', answered: 4, correct: 3 },
        { subject: 'etica', answered: 5, correct: 5 },
    ]);

    assert.equal(resultado.length, 2);
    assert.equal(resultado[0].key, 'etica');
    assert.equal(resultado[0].accuracy, 100);
    assert.equal(resultado[1].key, 'processualtrabalho');
    assert.equal(resultado[1].answered, 8);
    assert.equal(resultado[1].accuracy, 50);
});

test('mergeSubjects tolera entrada inválida', () => {
    assert.deepEqual(mergeSubjects(null), []);
    assert.equal(mergeSubjects([{ subject: 'civil' }])[0].accuracy, 0);
});

test('accuracyLevel classifica o desempenho', () => {
    assert.equal(accuracyLevel(80), 'strong');
    assert.equal(accuracyLevel(55), 'medium');
    assert.equal(accuracyLevel(20), 'weak');
});

test('formatPercentage usa formato brasileiro', () => {
    assert.equal(formatPercentage(66.7), '66,7%');
    assert.equal(formatPercentage('x'), '0%');
});

test('buildEvolutionChart gera SVG acessível e escapa rótulos', () => {
    const svg = buildEvolutionChart([
        { percentage: 40, label: '<script>alert(1)</script>' },
        { percentage: 70, label: 'Simulado 2' },
    ]);

    assert.match(svg, /<svg[^>]+role="img"/);
    assert.match(svg, /<polyline/);
    assert.ok(!svg.includes('<script>'));
    assert.equal((svg.match(/<circle/g) || []).length, 2);
});

test('buildEvolutionChart funciona com um único ponto', () => {
    const svg = buildEvolutionChart([{ percentage: 55, label: 'Simulado 1' }]);
    assert.ok(!svg.includes('<polyline'));
    assert.equal((svg.match(/<circle/g) || []).length, 1);
});
