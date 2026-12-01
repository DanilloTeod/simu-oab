import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
    evolutionChartGeometry,
    evolutionSummary,
    formatPercentage,
    PASSING_PERCENTAGE,
    type ChartPointInput,
} from '@/features/stats/stats';
import styles from './EvolutionChart.module.css';

/** Largura real do gráfico na tela, para desenhar o SVG em pixels (texto do mesmo tamanho no celular e no computador). */
function useWidth() {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState<number | null>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(([entry]) => {
            const next = Math.round(entry.contentRect.width);
            if (next > 0) setWidth(next);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    return [ref, width] as const;
}

function trendText(slope: number) {
    if (slope > 0.5) return 'subindo';
    if (slope < -0.5) return 'caindo';
    return 'estável';
}

function formatChange(change: number) {
    const sign = change > 0 ? '+' : change < 0 ? '−' : '';
    return `${sign}${Math.abs(change).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} p.p.`;
}

/**
 * Curva do percentual de acertos por simulado: área com gradiente na cor do tema,
 * pontos verdes (≥ 50%) ou vermelhos (< 50%), linha de aprovação e dica ao passar o mouse,
 * tocar ou navegar com as setas do teclado.
 */
export interface EvolutionChartProps {
    points: ChartPointInput[];
    /** Meta pessoal (%), ou null para não mostrar. */
    goal?: number | null;
    /** Mostra a linha de tendência. */
    trend?: boolean;
}

export function EvolutionChart({ points, goal = null, trend = false }: EvolutionChartProps) {
    const id = useId();
    const [plotRef, measured] = useWidth();
    const [active, setActive] = useState<number | null>(null);
    const width = measured ?? 640;
    const chart = evolutionChartGeometry(points, { width, height: width < 480 ? 220 : 260 }, { goal, trend });
    const summary = evolutionSummary(points, goal);
    const left = chart.margin.left;
    const right = chart.width - chart.margin.right;
    const description = points.map(point => `${point.label}: ${formatPercentage(point.percentage)}`).join('; ');
    const activePoint = active === null ? null : chart.points[active];
    const activeInput = active === null ? null : points[active];

    function nearest(event: PointerEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - box.left) / (box.width || 1)) * chart.width;
        let best = 0;
        chart.points.forEach((point, index) => {
            if (Math.abs(point.x - x) < Math.abs(chart.points[best].x - x)) best = index;
        });
        setActive(best);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const last = chart.points.length - 1;
        const current = active ?? last;
        const next = {
            ArrowLeft: Math.max(0, current - 1),
            ArrowRight: Math.min(last, current + 1),
            Home: 0,
            End: last,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        setActive(next);
    }

    // Dica: centralizada no ponto, presa às bordas e abaixo do ponto quando ele está no topo.
    let tipClass = styles.tip;
    if (activePoint) {
        if (activePoint.x < 90) tipClass += ` ${styles.tipStart}`;
        else if (activePoint.x > chart.width - 90) tipClass += ` ${styles.tipEnd}`;
        if (activePoint.y < 84) tipClass += ` ${styles.tipBelow}`;
    }

    return (
        <figure className={styles.figure}>
            {summary && (
                <dl className={styles.summary}>
                    <div className={styles.stat}>
                        <dt>Último</dt>
                        <dd>
                            {formatPercentage(summary.last)}
                            {summary.change !== null && summary.change !== 0 && (
                                <span className={summary.change > 0 ? styles.up : styles.down}>
                                    <span aria-hidden="true">{summary.change > 0 ? '↑' : '↓'}</span> {formatChange(summary.change)}
                                </span>
                            )}
                        </dd>
                    </div>
                    <div className={styles.stat}>
                        <dt>Média</dt>
                        <dd>{formatPercentage(summary.average)}</dd>
                    </div>
                    <div className={styles.stat}>
                        <dt>Melhor</dt>
                        <dd>{formatPercentage(summary.best)}</dd>
                    </div>
                    <div className={styles.stat}>
                        <dt>Acima de {PASSING_PERCENTAGE}%</dt>
                        <dd>{summary.passed} <small>de {summary.total}</small></dd>
                    </div>
                    {goal !== null && summary.reachedGoal !== null && (
                        <div className={styles.stat}>
                            <dt>Na meta ({goal}%)</dt>
                            <dd>{summary.reachedGoal} <small>de {summary.total}</small></dd>
                        </div>
                    )}
                </dl>
            )}

            <div
                ref={plotRef}
                className={styles.plot}
                tabIndex={0}
                aria-label="Gráfico de evolução. Use as setas para ver cada simulado."
                onKeyDown={onKeyDown}
                onFocus={() => setActive(current => current ?? chart.points.length - 1)}
                onBlur={() => setActive(null)}
            >
                <svg
                    className={styles.chart}
                    viewBox={`0 0 ${chart.width} ${chart.height}`}
                    role="img"
                    aria-labelledby={`${id}-title ${id}-desc`}
                    preserveAspectRatio="xMidYMid meet"
                    onPointerMove={nearest}
                    onPointerDown={nearest}
                    onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}
                >
                    <title id={`${id}-title`}>Evolução do percentual de acertos por simulado</title>
                    <desc id={`${id}-desc`}>{description}</desc>
                    <defs>
                        <linearGradient id={`${id}-area`} x1="0" x2="0" y1={chart.margin.top} y2={chart.baseY} gradientUnits="userSpaceOnUse">
                            <stop offset="0%" className={styles.areaTop} />
                            <stop offset="100%" className={styles.areaBottom} />
                        </linearGradient>
                    </defs>

                    <rect className={styles.passZone} x={left} y={chart.margin.top} width={right - left} height={chart.passY - chart.margin.top} />
                    {chart.ticks.map(tick => (
                        <g key={tick.value}>
                            {tick.value !== PASSING_PERCENTAGE && (
                                <line className={tick.value === 0 ? styles.baseline : styles.grid} x1={left} x2={right} y1={tick.y} y2={tick.y} />
                            )}
                            <text className={tick.value === PASSING_PERCENTAGE ? styles.axisPass : styles.axis} x={left - 10} y={tick.y + 4} textAnchor="end">
                                {tick.value}%
                            </text>
                        </g>
                    ))}
                    <line className={styles.pass} x1={left} x2={right} y1={chart.passY} y2={chart.passY} />
                    {chart.goalY !== null && goal !== null && (
                        <g>
                            <line className={styles.goal} x1={left} x2={right} y1={chart.goalY} y2={chart.goalY} />
                            {goal !== PASSING_PERCENTAGE && goal % 25 !== 0 && (
                                <text className={styles.axisGoal} x={left - 10} y={chart.goalY + 4} textAnchor="end">{goal}%</text>
                            )}
                        </g>
                    )}

                    {chart.areaPath && <path className={styles.area} d={chart.areaPath} fill={`url(#${id}-area)`} />}
                    {chart.points.length > 1 && <path className={styles.line} d={chart.linePath} pathLength={1} />}
                    {chart.trendLine && (
                        <line
                            className={styles.trend}
                            x1={chart.trendLine.x1}
                            y1={chart.trendLine.y1}
                            x2={chart.trendLine.x2}
                            y2={chart.trendLine.y2}
                        />
                    )}

                    {activePoint && (
                        <line className={styles.cursor} x1={activePoint.x} x2={activePoint.x} y1={chart.margin.top} y2={chart.baseY} />
                    )}
                    {chart.points.map((point, index) => point.showAxisLabel && (
                        <text key={index} className={styles.axis} x={point.x} y={chart.height - 12} textAnchor="middle">{points[index].axisLabel ?? index + 1}</text>
                    ))}
                    {chart.points.map((point, index) => (
                        <circle
                            key={index}
                            className={`${styles.dot} ${point.passed ? styles.dotPass : styles.dotFail} ${index === active ? styles.dotActive : ''}`}
                            cx={point.x}
                            cy={point.y}
                            r={index === active ? 6 : 4}
                        />
                    ))}
                </svg>

                {activePoint && activeInput && (
                    <div
                        className={tipClass}
                        style={{ left: `${(activePoint.x / chart.width) * 100}%`, top: `${(activePoint.y / chart.height) * 100}%` }}
                        aria-live="polite"
                    >
                        <span className={styles.tipTitle}>{activeInput.title ?? `Simulado ${active! + 1}`}</span>
                        <strong className={activePoint.passed ? styles.up : styles.down}>{formatPercentage(activeInput.percentage)}</strong>
                        {activeInput.detail && <span>{activeInput.detail}</span>}
                        {activeInput.date && <span className={styles.tipDate}>{activeInput.date}</span>}
                    </div>
                )}
            </div>

            <figcaption className={styles.legend}>
                <span className={styles.legendItem}><span className={`${styles.legendDot} ${styles.dotPass}`} aria-hidden="true" /> acima de {PASSING_PERCENTAGE}%</span>
                <span className={styles.legendItem}><span className={`${styles.legendDot} ${styles.dotFail}`} aria-hidden="true" /> abaixo de {PASSING_PERCENTAGE}%</span>
                <span className={styles.legendItem}><span className={styles.legendPass} aria-hidden="true" /> aprovação ({PASSING_PERCENTAGE}%)</span>
                {goal !== null && (
                    <span className={styles.legendItem}><span className={styles.legendGoal} aria-hidden="true" /> sua meta ({goal}%)</span>
                )}
                {chart.trendLine && (
                    <span className={styles.legendItem}>
                        <span className={styles.legendTrend} aria-hidden="true" /> tendência: {trendText(chart.trendLine.slope)}
                    </span>
                )}
            </figcaption>
        </figure>
    );
}
