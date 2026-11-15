import { getSubjectLabel, normalizeSubject } from "./exam.js";

export const PASSING_PERCENTAGE = 50; // 40 de 80 questões na 1ª fase

export function formatPercentage(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0%';
    return `${number.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

// Junta matérias com grafias diferentes (aliases) e ordena da mais forte para a mais fraca.
export function mergeSubjects(subjects) {
    const merged = new Map();
    for (const item of Array.isArray(subjects) ? subjects : []) {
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

export function accuracyLevel(accuracy) {
    if (accuracy >= 70) return 'strong';
    if (accuracy >= PASSING_PERCENTAGE) return 'medium';
    return 'weak';
}

function escapeXml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
}

// Gráfico de linhas em SVG puro (sem dependências). `points`: [{ percentage, label }]
export function buildEvolutionChart(points) {
    const width = 640;
    const height = 280;
    const margin = { top: 16, right: 20, bottom: 36, left: 44 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;
    const x = index => margin.left
        + (points.length === 1 ? innerWidth / 2 : (innerWidth * index) / (points.length - 1));
    const y = percentage => margin.top + innerHeight * (1 - Math.min(100, Math.max(0, percentage)) / 100);

    const grid = [0, 25, 50, 75, 100].map(tick => `
        <line class="chart-grid" x1="${margin.left}" x2="${width - margin.right}" y1="${y(tick)}" y2="${y(tick)}"/>
        <text class="chart-axis" x="${margin.left - 8}" y="${y(tick) + 4}" text-anchor="end">${tick}%</text>`).join('');

    const coordinates = points.map((point, index) => `${x(index).toFixed(1)},${y(point.percentage).toFixed(1)}`);
    const line = points.length > 1
        ? `<polyline class="chart-line" points="${coordinates.join(' ')}"/>`
        : '';
    const dots = points.map((point, index) => `
        <circle class="chart-dot" cx="${x(index).toFixed(1)}" cy="${y(point.percentage).toFixed(1)}" r="5">
            <title>${escapeXml(point.label)}: ${escapeXml(formatPercentage(point.percentage))}</title>
        </circle>`).join('');
    const xLabels = points.map((_, index) => {
        const isEdge = index === 0 || index === points.length - 1;
        const step = Math.ceil(points.length / 8);
        return (isEdge || index % step === 0)
            ? `<text class="chart-axis" x="${x(index).toFixed(1)}" y="${height - 12}" text-anchor="middle">${index + 1}</text>`
            : '';
    }).join('');

    const description = points
        .map((point, index) => `Simulado ${index + 1}: ${formatPercentage(point.percentage)}`)
        .join('; ');

    return `
        <svg class="evolution-chart" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="chart-title chart-desc" preserveAspectRatio="xMidYMid meet">
            <title id="chart-title">Evolução do percentual de acertos por simulado</title>
            <desc id="chart-desc">${escapeXml(description)}</desc>
            ${grid}
            <line class="chart-pass" x1="${margin.left}" x2="${width - margin.right}" y1="${y(PASSING_PERCENTAGE)}" y2="${y(PASSING_PERCENTAGE)}"/>
            ${line}${dots}${xLabels}
        </svg>`;
}
