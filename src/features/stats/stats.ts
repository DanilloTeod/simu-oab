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
    /** Texto completo do ponto (leitores de tela). */
    label: string;
    /** Título da dica (ex.: "Simulado 3"); sem ele, "Simulado N". */
    title?: string;
    /** Rótulo no eixo horizontal; sem ele, a posição (1, 2, 3...). */
    axisLabel?: string;
    /** Linha secundária da dica (ex.: "45º Exame"). */
    detail?: string;
    /** Data já formatada para a dica. */
    date?: string;
}

export interface ChartPoint {
    x: number;
    y: number;
    label: string;
    percentage: number;
    passed: boolean;
    showAxisLabel: boolean;
}

export interface ChartGeometry {
    width: number;
    height: number;
    margin: { top: number; right: number; bottom: number; left: number };
    ticks: { value: number; y: number }[];
    passY: number;
    baseY: number;
    points: ChartPoint[];
    /** Curva suave que passa por todos os pontos (atributo `d` de um <path>). */
    linePath: string;
    /** Mesma curva fechada até o eixo de 0%, para a área com gradiente. */
    areaPath: string;
    goalY: number | null;
    trendLine: { x1: number; y1: number; x2: number; y2: number; slope: number } | null;
}

export interface ChartSize {
    width?: number;
    height?: number;
}

export interface ChartOptions {
    /** Meta pessoal do aluno (0 a 100), desenhada como uma segunda linha. */
    goal?: number | null;
    /** Desenha a linha de tendência (mínimos quadrados) quando há 3 pontos ou mais. */
    trend?: boolean;
}

// Coordenadas do gráfico de evolução; o SVG é desenhado pelo componente EvolutionChart.
// `size` vem da largura real do gráfico na tela, para o texto não encolher no celular.
export function evolutionChartGeometry(points: ChartPointInput[], size: ChartSize = {}, options: ChartOptions = {}): ChartGeometry {
    const width = Math.max(240, Math.round(size.width ?? 640));
    const height = Math.max(160, Math.round(size.height ?? 280));
    const margin = { top: 16, right: 20, bottom: 36, left: 44 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = (index: number) => margin.left
        + (points.length === 1 ? innerWidth / 2 : (innerWidth * index) / (points.length - 1));
    const y = (percentage: number) =>
        margin.top + innerHeight * (1 - Math.min(100, Math.max(0, percentage)) / 100);
    // Rótulos do eixo horizontal com pelo menos ~44px entre eles.
    const maxLabels = Math.max(2, Math.floor(innerWidth / 44));
    const step = Math.ceil(points.length / maxLabels);
    const baseY = y(0);

    const chartPoints = points.map((point, index) => ({
        x: x(index),
        y: y(point.percentage),
        label: point.label,
        percentage: point.percentage,
        passed: point.percentage >= PASSING_PERCENTAGE,
        showAxisLabel: index === points.length - 1
            ? true
            : index % step === 0 && (points.length - 1 - index) >= step / 2,
    }));
    const linePath = smoothPath(chartPoints);
    const areaPath = chartPoints.length > 1
        ? `${linePath} L${fmt(chartPoints[chartPoints.length - 1].x)},${fmt(baseY)} L${fmt(chartPoints[0].x)},${fmt(baseY)} Z`
        : '';

    return {
        width,
        height,
        margin,
        ticks: [0, 25, 50, 75, 100].map(value => ({ value, y: y(value) })),
        passY: y(PASSING_PERCENTAGE),
        baseY,
        points: chartPoints,
        linePath,
        areaPath,
        goalY: options.goal ? y(options.goal) : null,
        trendLine: trendGeometry(),
    };

    function trendGeometry() {
        if (!options.trend) return null;
        const fit = linearTrend(points.map(point => point.percentage));
        if (!fit) return null;
        const last = points.length - 1;
        return { x1: x(0), y1: y(fit.intercept), x2: x(last), y2: y(fit.intercept + fit.slope * last), slope: fit.slope };
    }
}

/** Reta de mínimos quadrados sobre os valores na ordem (x = 0, 1, 2...). Precisa de 3 pontos. */
export function linearTrend(values: number[]): { slope: number; intercept: number } | null {
    const n = values.length;
    if (n < 3) return null;
    const meanX = (n - 1) / 2;
    const meanY = values.reduce((sum, value) => sum + value, 0) / n;
    let numerator = 0;
    let denominator = 0;
    values.forEach((value, index) => {
        numerator += (index - meanX) * (value - meanY);
        denominator += (index - meanX) ** 2;
    });
    const slope = denominator ? numerator / denominator : 0;
    return { slope, intercept: meanY - slope * meanX };
}

const fmt = (value: number) => (Math.round(value * 10) / 10).toString();

/**
 * Curva monotônica (Fritsch–Carlson): suave, mas nunca passa acima de 100% nem abaixo de 0%
 * entre dois pontos, ao contrário de uma curva de Bézier comum.
 */
export function smoothPath(points: { x: number; y: number }[]): string {
    const n = points.length;
    if (n === 0) return '';
    if (n === 1) return `M${fmt(points[0].x)},${fmt(points[0].y)}`;

    const dx: number[] = [];
    const slope: number[] = [];
    for (let i = 0; i < n - 1; i++) {
        dx.push(points[i + 1].x - points[i].x);
        slope.push((points[i + 1].y - points[i].y) / (dx[i] || 1));
    }
    const tangent: number[] = [slope[0]];
    for (let i = 1; i < n - 1; i++) {
        tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
    }
    tangent.push(slope[n - 2]);
    for (let i = 0; i < n - 1; i++) {
        if (slope[i] === 0) {
            tangent[i] = 0;
            tangent[i + 1] = 0;
            continue;
        }
        const a = tangent[i] / slope[i];
        const b = tangent[i + 1] / slope[i];
        const h = a * a + b * b;
        if (h > 9) {
            const t = 3 / Math.sqrt(h);
            tangent[i] = t * a * slope[i];
            tangent[i + 1] = t * b * slope[i];
        }
    }

    let d = `M${fmt(points[0].x)},${fmt(points[0].y)}`;
    for (let i = 0; i < n - 1; i++) {
        const third = dx[i] / 3;
        d += ` C${fmt(points[i].x + third)},${fmt(points[i].y + tangent[i] * third)}`
            + ` ${fmt(points[i + 1].x - third)},${fmt(points[i + 1].y - tangent[i + 1] * third)}`
            + ` ${fmt(points[i + 1].x)},${fmt(points[i + 1].y)}`;
    }
    return d;
}

/** Resumo mostrado acima do gráfico. */
export function evolutionSummary(points: ChartPointInput[], goal: number | null = null) {
    if (!points.length) return null;
    const values = points.map(point => Number(point.percentage) || 0);
    const last = values[values.length - 1];
    const previous = values.length > 1 ? values[values.length - 2] : null;
    return {
        last,
        change: previous === null ? null : Math.round((last - previous) * 10) / 10,
        average: Math.round((10 * values.reduce((sum, value) => sum + value, 0)) / values.length) / 10,
        best: Math.max(...values),
        passed: values.filter(value => value >= PASSING_PERCENTAGE).length,
        reachedGoal: goal ? values.filter(value => value >= goal).length : null,
        total: values.length,
    };
}
