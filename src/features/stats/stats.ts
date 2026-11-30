import { getSubjectLabel, normalizeSubject } from '@/features/exam/exam';

export const PASSING_PERCENTAGE = 50; // 40 de 80 questões na 1ª fase

export function formatPercentage(value: unknown): string {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0%';
    return `${number.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

export interface SubjectStatsInput {
    subject: string;
    answered: number;
    correct: number;
}

export interface SubjectStats {
    key: string;
    label: string;
    answered: number;
    correct: number;
    accuracy: number;
}

// Junta matérias com grafias diferentes (aliases) e ordena da mais forte para a mais fraca.
export function mergeSubjects(subjects: unknown): SubjectStats[] {
    const merged = new Map<string, { key: string; answered: number; correct: number }>();
    for (const item of (Array.isArray(subjects) ? subjects : []) as Partial<SubjectStatsInput>[]) {
        const key = normalizeSubject(item.subject) || 'indefinida';
        const current = merged.get(key) || { key, answered: 0, correct: 0 };
        current.answered += Number(item.answered) || 0;
        current.correct += Number(item.correct) || 0;
        merged.set(key, current);
    }

    return [...merged.values()]
        .map(item => ({
            ...item,
            label: getSubjectLabel(item.key),
            accuracy: item.answered
                ? Math.round((1000 * item.correct) / item.answered) / 10
                : 0,
        }))
        .sort((a, b) => b.accuracy - a.accuracy || b.answered - a.answered
            || a.label.localeCompare(b.label, 'pt-BR'));
}

export type AccuracyLevel = 'strong' | 'medium' | 'weak';

export function accuracyLevel(accuracy: number): AccuracyLevel {
    if (accuracy >= 70) return 'strong';
    if (accuracy >= PASSING_PERCENTAGE) return 'medium';
    return 'weak';
}

export interface ChartPointInput {
    percentage: number;
    label: string;
}

export interface ChartGeometry {
    width: number;
    height: number;
    margin: { top: number; right: number; bottom: number; left: number };
    ticks: { value: number; y: number }[];
    passY: number;
    points: { x: number; y: number; label: string; percentage: number; showAxisLabel: boolean }[];
}

// Coordenadas do gráfico de linhas de evolução; o SVG é desenhado pelo componente EvolutionChart.
export function evolutionChartGeometry(points: ChartPointInput[]): ChartGeometry {
    const width = 640;
    const height = 280;
    const margin = { top: 16, right: 20, bottom: 36, left: 44 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = (index: number) => margin.left
        + (points.length === 1 ? innerWidth / 2 : (innerWidth * index) / (points.length - 1));
    const y = (percentage: number) =>
        margin.top + innerHeight * (1 - Math.min(100, Math.max(0, percentage)) / 100);
    const step = Math.ceil(points.length / 8);

    return {
        width,
        height,
        margin,
        ticks: [0, 25, 50, 75, 100].map(value => ({ value, y: y(value) })),
        passY: y(PASSING_PERCENTAGE),
        points: points.map((point, index) => ({
            x: x(index),
            y: y(point.percentage),
            label: point.label,
            percentage: point.percentage,
            showAxisLabel: index === 0 || index === points.length - 1 || index % step === 0,
        })),
    };
}
