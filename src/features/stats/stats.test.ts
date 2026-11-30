import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
    accuracyLevel,
    evolutionChartGeometry,
    formatPercentage,
    mergeSubjects,
} from './stats';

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

test('evolutionChartGeometry posiciona um ponto por simulado', () => {
    const chart = evolutionChartGeometry([
        { percentage: 40, label: 'Simulado 1' },
        { percentage: 70, label: 'Simulado 2' },
    ]);
    assert.equal(chart.width, 640);
    assert.equal(chart.height, 280);
    assert.equal(chart.points.length, 2);
    assert.equal(chart.points[0].x, 44);
    assert.equal(chart.points[1].x, 640 - 20);
    assert.deepEqual(chart.ticks.map(tick => tick.value), [0, 25, 50, 75, 100]);
    assert.ok(chart.points[1].y < chart.points[0].y);
});

test('evolutionChartGeometry centraliza um único ponto', () => {
    const chart = evolutionChartGeometry([{ percentage: 50, label: 'x' }]);
    assert.equal(chart.points[0].x, 44 + (640 - 64) / 2);
});

test('evolutionChartGeometry limita percentuais entre 0 e 100', () => {
    const chart = evolutionChartGeometry([{ percentage: 140, label: 'x' }, { percentage: -5, label: 'y' }]);
    assert.equal(chart.points[0].y, 16);
    assert.equal(chart.points[1].y, 280 - 36);
});
