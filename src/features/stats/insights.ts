// Análises da tela de estatísticas calculadas no navegador a partir do histórico
// completo de simulados (GET /api/simulados/historico): visões do gráfico,
// filtro de período, matérias e mapa de constância.
import type { HistoryItem, StatsResponse } from '@/api/types';
import { authorialRunTitle } from '@/features/authorial/authorial';
import { editionLabel, isMultiEdition } from '@/features/exam/exam';
import { getSubjectLabel, normalizeSubject } from '@/features/exam/subjects';
import { mergeSubjects, type ChartPointInput, type SubjectStats } from './stats';

export type ChartView = 'simulado' | 'dia' | 'edicao' | 'materia';
export type Period = '7d' | '30d' | '90d' | 'tudo';

export const CHART_VIEWS: { id: ChartView; label: string }[] = [
    { id: 'simulado', label: 'Simulado' },
    { id: 'dia', label: 'Dia' },
    { id: 'edicao', label: 'Edição' },
    { id: 'materia', label: 'Matéria' },
];

export const PERIODS: { id: Period; label: string; days: number | null }[] = [
    { id: '7d', label: '7 dias', days: 7 },
    { id: '30d', label: '30 dias', days: 30 },
    { id: '90d', label: '90 dias', days: 90 },
    { id: 'tudo', label: 'Tudo', days: null },
];

export interface RunAnswer {
    subject: string;
    edition: string;
    correct: boolean;
}

export interface Run {
    /** Posição do simulado entre todos os do aluno (1 = o primeiro). */
    number: number;
    date: Date;
    edition: string;
    label?: string;
    score: number;
    total: number;
    /** Respostas por questão; vazio quando o histórico não pôde ser carregado. */
    answers: RunAnswer[];
}

const percent = (part: number, total: number) => (total ? Math.round((1000 * part) / total) / 10 : 0);

function toDate(value: unknown): Date | null {
    const date = new Date(String(value ?? ''));
    return Number.isNaN(date.getTime()) ? null : date;
}

function sortAndNumber(runs: Omit<Run, 'number'>[]): Run[] {
    return runs
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map((run, index) => ({ ...run, number: index + 1 }));
}

/** Simulados do histórico, do mais antigo para o mais novo. */
export function runsFromHistory(items: HistoryItem[]): Run[] {
    const runs: Omit<Run, 'number'>[] = [];
    for (const item of items) {
        const date = toDate(item.submitted_at);
        if (!date) continue;
        const edition = String(item.edition);
        runs.push({
            date,
            edition,
            label: item.authorial_session_id ? authorialRunTitle(item.authorial_mode, item.authorial_source) : undefined,
            score: Number(item.score) || 0,
            total: Number(item.total_questions) || 0,
            answers: (Array.isArray(item.answers) ? item.answers : [])
                .filter(answer => answer && typeof answer === 'object')
                .map(answer => ({
                    subject: normalizeSubject(answer.subject) || 'indefinida',
                    edition: item.authorial_session_id && typeof answer.question_id === 'string' ? 'ineditas'
                        : isMultiEdition(edition) && answer.edition !== undefined ? String(answer.edition) : edition,
                    correct: answer.is_correct === true,
                })),
        });
    }
    return sortAndNumber(runs);
}

/** Plano B quando o histórico falha: só os pontos de /api/estatisticas, sem matérias. */
export function runsFromEvolution(evolution: StatsResponse['evolution']): Run[] {
    const runs: Omit<Run, 'number'>[] = [];
    for (const item of evolution ?? []) {
        const date = toDate(item.submitted_at);
        if (!date) continue;
        runs.push({
            date,
            edition: String(item.edition),
            label: item.authorial_session_id ? authorialRunTitle(item.authorial_mode, item.authorial_source) : undefined,
            score: Number(item.score) || 0,
            total: Number(item.total_questions) || 0,
            answers: [],
        });
    }
    return sortAndNumber(runs);
}

/** Início do dia local (meia-noite) de uma data. */
function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function dayKey(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Simulados dos últimos N dias (contando hoje). */
export function filterByPeriod(runs: Run[], period: Period, now = new Date()): Run[] {
    const days = PERIODS.find(item => item.id === period)?.days;
    if (!days) return runs;
    const from = addDays(startOfDay(now), -(days - 1));
    return runs.filter(run => run.date >= from);
}

const shortDate = (date: Date) => date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTime = (date: Date) => date.toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const plural = (count: number, one: string, many: string) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

/** Pontos do gráfico de evolução para a visão escolhida. */
export function chartSeries(runs: Run[], view: ChartView, subject = ''): ChartPointInput[] {
    if (view === 'dia') {
        const days = new Map<string, { date: Date; runs: number; score: number; total: number }>();
        for (const run of runs) {
            const key = dayKey(run.date);
            const day = days.get(key) ?? { date: startOfDay(run.date), runs: 0, score: 0, total: 0 };
            day.runs += 1;
            day.score += run.score;
            day.total += run.total;
            days.set(key, day);
        }
        return [...days.values()].map(day => ({
            percentage: percent(day.score, day.total),
            title: shortDate(day.date),
            axisLabel: day.date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
            detail: `${plural(day.runs, 'simulado', 'simulados')} · ${day.score}/${day.total} acertos`,
            label: `${shortDate(day.date)}: ${plural(day.runs, 'simulado', 'simulados')}, ${day.score} de ${day.total} acertos`,
        }));
    }

    if (view === 'edicao') {
        const editions = new Map<string, { answered: number; correct: number; runs: Set<number> }>();
        for (const run of runs) {
            if (run.edition === 'revisao') continue;
            for (const answer of run.answers) {
                if (isMultiEdition(answer.edition) || answer.edition === 'revisao' || answer.edition === 'ineditas') continue;
                const item = editions.get(answer.edition) ?? { answered: 0, correct: 0, runs: new Set<number>() };
                item.answered += 1;
                item.correct += Number(answer.correct);
                item.runs.add(run.number);
                editions.set(answer.edition, item);
            }
        }
        return [...editions.entries()]
            .sort(([a], [b]) => (Number(a) || 0) - (Number(b) || 0) || a.localeCompare(b))
            .map(([edition, item]) => ({
                percentage: percent(item.correct, item.answered),
                title: editionLabel(edition),
                axisLabel: edition,
                detail: `${item.correct}/${item.answered} acertos · ${plural(item.runs.size, 'simulado', 'simulados')}`,
                label: `${editionLabel(edition)}: ${item.correct} de ${item.answered} acertos`,
            }));
    }

    if (view === 'materia') {
        const points: ChartPointInput[] = [];
        for (const run of runs) {
            const answers = run.answers.filter(answer => answer.subject === subject);
            if (!answers.length) continue;
            const correct = answers.filter(answer => answer.correct).length;
            points.push({
                percentage: percent(correct, answers.length),
                title: `Simulado ${run.number}`,
                axisLabel: String(run.number),
                detail: `${correct}/${answers.length} em ${getSubjectLabel(subject)} · ${run.label ?? editionLabel(run.edition)}`,
                date: dateTime(run.date),
                label: `Simulado ${run.number}, ${getSubjectLabel(subject)}: ${correct} de ${answers.length} acertos`,
            });
        }
        return points;
    }

    return runs.map(run => ({
        percentage: percent(run.score, run.total),
        title: `Simulado ${run.number}`,
        axisLabel: String(run.number),
        detail: run.label ?? editionLabel(run.edition),
        date: dateTime(run.date),
        label: `Simulado ${run.number} · ${run.label ?? editionLabel(run.edition)} · ${dateTime(run.date)}`,
    }));
}

/** Taxa de acerto por matéria nos simulados escolhidos. */
export function subjectsFromRuns(runs: Run[]): SubjectStats[] {
    const inputs = runs.flatMap(run => run.answers.map(answer => ({
        subject: answer.subject,
        answered: 1,
        correct: Number(answer.correct),
    })));
    return mergeSubjects(inputs);
}

/** Matérias que aparecem no histórico, em ordem alfabética, para o seletor. */
export function subjectOptions(runs: Run[]): { value: string; label: string }[] {
    const keys = new Set(runs.flatMap(run => run.answers.map(answer => answer.subject)));
    return [...keys]
        .map(key => ({ value: key, label: getSubjectLabel(key) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

export interface ActivityDay {
    key: string;
    date: Date;
    questions: number;
    runs: number;
    /** 0 (nada) a 4 (muitas questões), para a intensidade da cor. */
    level: 0 | 1 | 2 | 3 | 4;
    future: boolean;
}

export interface Activity {
    /** Colunas = semanas (domingo a sábado), da mais antiga para a atual. */
    weeks: ActivityDay[][];
    currentStreak: number;
    bestStreak: number;
    activeDays: number;
}

function activityLevel(questions: number): ActivityDay['level'] {
    if (questions <= 0) return 0;
    if (questions <= 10) return 1;
    if (questions <= 30) return 2;
    if (questions <= 60) return 3;
    return 4;
}

/**
 * Mapa de constância das últimas `weekCount` semanas e sequências de dias seguidos.
 * A sequência atual vale até ontem: quem ainda não estudou hoje não a perde.
 */
export function activityCalendar(runs: Run[], now = new Date(), weekCount = 26): Activity {
    const perDay = new Map<string, { questions: number; runs: number }>();
    for (const run of runs) {
        const key = dayKey(run.date);
        const day = perDay.get(key) ?? { questions: 0, runs: 0 };
        day.questions += run.answers.length || run.total;
        day.runs += 1;
        perDay.set(key, day);
    }

    const today = startOfDay(now);
    const firstDay = addDays(today, -today.getDay() - 7 * (weekCount - 1));
    const weeks: ActivityDay[][] = [];
    let activeDays = 0;
    for (let week = 0; week < weekCount; week++) {
        const column: ActivityDay[] = [];
        for (let weekday = 0; weekday < 7; weekday++) {
            const date = addDays(firstDay, week * 7 + weekday);
            const key = dayKey(date);
            const day = perDay.get(key);
            const future = date > today;
            if (day && !future) activeDays += 1;
            column.push({
                key,
                date,
                questions: day?.questions ?? 0,
                runs: day?.runs ?? 0,
                level: future ? 0 : activityLevel(day?.questions ?? 0),
                future,
            });
        }
        weeks.push(column);
    }

    const studied = (date: Date) => perDay.has(dayKey(date));
    let currentStreak = 0;
    let cursor = studied(today) ? today : addDays(today, -1);
    while (studied(cursor)) {
        currentStreak += 1;
        cursor = addDays(cursor, -1);
    }

    let bestStreak = 0;
    let streak = 0;
    let previous: Date | null = null;
    for (const key of [...perDay.keys()].sort()) {
        const [year, month, day] = key.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        streak = previous && dayKey(addDays(previous, 1)) === key ? streak + 1 : 1;
        bestStreak = Math.max(bestStreak, streak);
        previous = date;
    }

    return { weeks, currentStreak, bestStreak, activeDays };
}
