import assert from 'node:assert/strict';
import { test } from 'vitest';
import type { HistoryItem } from '@/api/types';
import { activityCalendar, chartSeries, filterByPeriod, runsFromHistory, subjectOptions, subjectsFromRuns } from './insights';
import { readStatsPrefs, STATS_PREFS_KEY } from './prefs';

const NOW = new Date(2026, 11, 1, 18, 0);

function item(id: number, daysAgo: number, edition: string, answers: [string, boolean, string?][]): HistoryItem {
    const date = new Date(2026, 11, 1 - daysAgo, 10, 0);
    return {
        id,
        edition,
        total_questions: answers.length,
        score: answers.filter(([, correct]) => correct).length,
        submitted_at: date.toISOString(),
        answers: answers.map(([subject, is_correct, answerEdition], index) => ({
            question_id: index + 1,
            selected_option: 'a' as const,
            subject,
            is_correct,
            ...(answerEdition ? { edition: answerEdition } : {}),
        })),
    } as HistoryItem;
}

const HISTORY = [
    item(3, 0, '45', [['penal', true], ['penal', false], ['etica', true], ['etica', true]]),
    item(1, 40, '44', [['penal', false], ['etica', true]]),
    item(2, 3, '0', [['penal', true, '43'], ['etica', false, '44']]),
];

test('runsFromHistory ordena do mais antigo e numera', () => {
    const runs = runsFromHistory(HISTORY);
    assert.deepEqual(runs.map(run => run.number), [1, 2, 3]);
    assert.deepEqual(runs.map(run => run.edition), ['44', '0', '45']);
    assert.equal(runs[1].answers[0].edition, '43');
});

test('filterByPeriod mantém só os últimos dias', () => {
    const runs = runsFromHistory(HISTORY);
    assert.equal(filterByPeriod(runs, '7d', NOW).length, 2);
    assert.equal(filterByPeriod(runs, '90d', NOW).length, 3);
    assert.equal(filterByPeriod(runs, 'tudo', NOW).length, 3);
});

test('chartSeries monta as visões por simulado, edição e matéria', () => {
    const runs = runsFromHistory(HISTORY);
    assert.deepEqual(chartSeries(runs, 'simulado').map(point => point.percentage), [50, 50, 75]);
    const editions = chartSeries(runs, 'edicao');
    assert.deepEqual(editions.map(point => point.axisLabel), ['43', '44', '45']);
    assert.deepEqual(editions.map(point => point.percentage), [100, 33.3, 75]);
    const penal = chartSeries(runs, 'materia', 'penal');
    assert.deepEqual(penal.map(point => point.percentage), [0, 100, 50]);
    assert.equal(chartSeries(runs, 'dia').length, 3);
});

test('simulados mistos contam autorais por matéria sem criar edição histórica', () => {
    const mixed: HistoryItem = {
        ...item(4, 0, '0', [['civil', true, '43']]),
        authorial_session_id: 'sessao-mista',
        authorial_mode: 'simulation',
        authorial_source: 'mixed',
        score: 1,
        total_questions: 2,
        answers: [
            { question_id: 1, edition: 43, selected_option: 'a', subject: 'civil', is_correct: true },
            { question_id: 'AUT-ficticia-1', selected_option: 'b', subject: 'civil', is_correct: false },
        ],
    };
    const runs = runsFromHistory([mixed]);

    assert.equal(chartSeries(runs, 'simulado')[0].detail, 'Simulado misto');
    assert.deepEqual(chartSeries(runs, 'edicao').map(point => point.axisLabel), ['43']);
    assert.equal(chartSeries(runs, 'materia', 'civil')[0].percentage, 50);
});

test('subjectsFromRuns e subjectOptions usam as respostas', () => {
    const runs = runsFromHistory(HISTORY);
    const subjects = subjectsFromRuns(runs);
    assert.equal(subjects.length, 2);
    assert.ok(subjects[0].accuracy >= subjects[1].accuracy);
    assert.deepEqual(subjectOptions(runs).map(option => option.value).sort(), ['etica', 'penal']);
});

test('activityCalendar conta sequências e dias com estudo', () => {
    const history = [0, 1, 2, 5, 6, 7, 8].map((daysAgo, index) => item(index + 1, daysAgo, '45', [['penal', true]]));
    const activity = activityCalendar(runsFromHistory(history), NOW, 4);
    assert.equal(activity.weeks.length, 4);
    assert.ok(activity.weeks.every(week => week.length === 7));
    assert.equal(activity.currentStreak, 3);
    assert.equal(activity.bestStreak, 4);
    assert.equal(activity.activeDays, 7);
    const today = activity.weeks.at(-1)!.find(day => day.date.getDate() === 1 && day.date.getMonth() === 11)!;
    assert.equal(today.level, 1);
});

test('activityCalendar mantém a sequência quando ainda não estudou hoje', () => {
    const history = [1, 2].map((daysAgo, index) => item(index + 1, daysAgo, '45', [['penal', true]]));
    assert.equal(activityCalendar(runsFromHistory(history), NOW).currentStreak, 2);
});

test('readStatsPrefs ignora valores inválidos', () => {
    localStorage.setItem(STATS_PREFS_KEY, JSON.stringify({ view: 'x', period: '30d', goal: 500, trend: true, order: 'melhor' }));
    assert.deepEqual(readStatsPrefs(), { view: 'simulado', period: '30d', subject: '', goal: null, trend: true, order: 'melhor' });
    localStorage.setItem(STATS_PREFS_KEY, '{');
    assert.equal(readStatsPrefs().period, 'tudo');
    localStorage.removeItem(STATS_PREFS_KEY);
});
