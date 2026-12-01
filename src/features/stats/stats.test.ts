import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
    accuracyLevel,
    evolutionChartGeometry,
    evolutionSummary,
    linearTrend,
    smoothPath,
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

test('smoothPath passa por todos os pontos sem sair do intervalo', () => {
    const points = [{ x: 0, y: 100 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 100 }];
    const d = smoothPath(points);
    assert.ok(d.startsWith('M0,100'));
    assert.ok(d.endsWith('30,100'));
    const numbers = d.match(/-?[\d.]+/g)!.map(Number);
    const ys = numbers.filter((_, index) => index % 2 === 1);
    assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 100);
});

test('evolutionChartGeometry usa a largura da tela e fecha a área no 0%', () => {
    const chart = evolutionChartGeometry([{ percentage: 40, label: 'a' }, { percentage: 80, label: 'b' }], { width: 360, height: 220 });
    assert.equal(chart.width, 360);
    assert.equal(chart.points[1].x, 360 - 20);
    assert.ok(chart.areaPath.endsWith('Z'));
    assert.deepEqual(chart.points.map(point => point.passed), [false, true]);
});

test('evolutionSummary calcula último, variação, média e aprovações', () => {
    assert.equal(evolutionSummary([]), null);
    assert.deepEqual(evolutionSummary([
        { percentage: 40, label: 'a' },
        { percentage: 60, label: 'b' },
        { percentage: 50, label: 'c' },
    ]), { last: 50, change: -10, average: 50, best: 60, passed: 2, reachedGoal: null, total: 3 });
});

test('linearTrend acha a reta dos valores e precisa de 3 pontos', () => {
    assert.equal(linearTrend([10, 20]), null);
    assert.deepEqual(linearTrend([10, 20, 30]), { slope: 10, intercept: 10 });
});

test('evolutionChartGeometry desenha meta e tendência quando pedidas', () => {
    const points = [40, 50, 60].map(percentage => ({ percentage, label: 'x' }));
    const plain = evolutionChartGeometry(points);
    assert.equal(plain.goalY, null);
    assert.equal(plain.trendLine, null);
    const chart = evolutionChartGeometry(points, {}, { goal: 70, trend: true });
    assert.ok(chart.goalY! < chart.passY);
    assert.ok(chart.trendLine!.slope > 0);
    assert.ok(chart.trendLine!.y2 < chart.trendLine!.y1);
    assert.equal(evolutionSummary(points, 50)!.reachedGoal, 2);
});
