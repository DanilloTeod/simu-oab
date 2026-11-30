import { useId } from 'react';
import { evolutionChartGeometry, formatPercentage, PASSING_PERCENTAGE, type ChartPointInput } from '@/features/stats/stats';
import styles from './EvolutionChart.module.css';

/** Linha do percentual de acertos por simulado, com a linha de aprovação tracejada. */
export function EvolutionChart({ points }: { points: ChartPointInput[] }) {
    const id = useId();
    const chart = evolutionChartGeometry(points);
    const left = chart.margin.left;
    const right = chart.width - chart.margin.right;
    const description = points.map((point, index) => `Simulado ${index + 1}: ${formatPercentage(point.percentage)}`).join('; ');

    return (
        <figure className={styles.figure}>
            <svg
                className={styles.chart}
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                role="img"
                aria-labelledby={`${id}-title ${id}-desc`}
                preserveAspectRatio="xMidYMid meet"
            >
                <title id={`${id}-title`}>Evolução do percentual de acertos por simulado</title>
                <desc id={`${id}-desc`}>{description}</desc>
                {chart.ticks.map(tick => (
                    <g key={tick.value}>
                        <line className={styles.grid} x1={left} x2={right} y1={tick.y} y2={tick.y} />
                        <text className={styles.axis} x={left - 8} y={tick.y + 4} textAnchor="end">{tick.value}%</text>
                    </g>
                ))}
                <line className={styles.pass} x1={left} x2={right} y1={chart.passY} y2={chart.passY} />
                {chart.points.length > 1 && (
                    <polyline className={styles.line} points={chart.points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')} />
                )}
                {chart.points.map((point, index) => (
                    <g key={index}>
                        <circle className={styles.dot} cx={point.x} cy={point.y} r={5}>
                            <title>{`${point.label}: ${formatPercentage(point.percentage)}`}</title>
                        </circle>
                        {point.showAxisLabel && (
                            <text className={styles.axis} x={point.x} y={chart.height - 12} textAnchor="middle">{index + 1}</text>
                        )}
                    </g>
                ))}
            </svg>
            <figcaption className={styles.legend}>
                <span className={styles.legendLine} aria-hidden="true" /> % de acertos
                <span className={styles.legendPass} aria-hidden="true" /> aprovação ({PASSING_PERCENTAGE}%) · eixo horizontal: ordem dos simulados
            </figcaption>
        </figure>
    );
}
