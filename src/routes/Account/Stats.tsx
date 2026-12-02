import { useCallback, useMemo } from 'react';
import { useOutbox } from '@/features/outbox/OutboxContext';
import { Link } from 'react-router-dom';
import { getAllHistory, getStats } from '@/api/exams';
import type { HistoryItem, StatsResponse } from '@/api/types';
import { ActivityMap } from '@/components/ActivityMap/ActivityMap';
import { EvolutionChart } from '@/components/EvolutionChart/EvolutionChart';
import {
    activityCalendar,
    CHART_VIEWS,
    chartSeries,
    filterByPeriod,
    PERIODS,
    runsFromEvolution,
    runsFromHistory,
    subjectOptions,
    subjectsFromRuns,
    type Run,
} from '@/features/stats/insights';
import { GOAL_OPTIONS, useStatsPrefs } from '@/features/stats/prefs';
import { accuracyLevel, formatPercentage, mergeSubjects } from '@/features/stats/stats';
import { useCountUp } from '@/features/stats/useCountUp';
import styles from './Account.module.css';
import { formatNumber } from './format';
import { PanelHeading, SectionError, SectionLoading } from './SectionStatus';
import { useSection } from './useSection';

interface StatsData {
    stats: StatsResponse;
    /** null quando o histórico não carregou: o gráfico usa só os últimos pontos do resumo. */
    history: HistoryItem[] | null;
}

async function loadStats(): Promise<StatsData> {
    const [stats, history] = await Promise.all([
        getStats(),
        getAllHistory().catch(() => null),
    ]);
    return { stats, history: Array.isArray(history) ? history : null };
}

const VIEW_HINT: Record<string, string> = {
    simulado: 'Cada ponto é um simulado, na ordem em que você fez.',
    dia: 'Cada ponto junta os simulados de um dia.',
    edicao: 'Cada ponto é o seu acerto nas questões de uma edição do exame.',
    materia: 'Cada ponto é o seu acerto na matéria escolhida em um simulado.',
};

function Segmented<T extends string>({ label, value, options, onChange }: {
    label: string;
    value: T;
    options: { id: T; label: string }[];
    onChange(value: T): void;
}) {
    return (
        <div className={styles.segmented} role="radiogroup" aria-label={label}>
            {options.map(option => (
                <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={value === option.id}
                    className={`${styles.segment} ${value === option.id ? styles.segmentActive : ''}`}
                    onClick={() => onChange(option.id)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

function CompactSelect({ label, value, options, onChange }: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange(value: string): void;
}) {
    return (
        <select className={styles.compactSelect} aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
            {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
    );
}

function Tile({ value, label, format, accent }: { value: number; label: string; format(value: number): string; accent?: boolean }) {
    const shown = useCountUp(value);
    return (
        <div className={`${styles.tile} ${accent ? styles.tileAccent : ''}`}>
            <span className={styles.tileValue}>{format(shown)}</span>
            <span className={styles.tileLabel}>{label}</span>
        </div>
    );
}

export default function Stats() {
    // Recarrega quando um simulado guardado na fila do navegador é salvo depois.
    const { savedVersion } = useOutbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const load = useCallback(() => loadStats(), [savedVersion]);
    const [state, retry] = useSection(load);
    if (state.status === 'loading') return <SectionLoading text="Calculando suas estatísticas..." />;
    if (state.status === 'error') return <SectionError message={state.message} onRetry={retry} />;
    return <StatsView data={state.data} />;
}

function StatsView({ data: { stats, history } }: { data: StatsData }) {
    const [prefs, setPrefs] = useStatsPrefs();
    const allRuns: Run[] = useMemo(
        () => (history?.length ? runsFromHistory(history) : runsFromEvolution(stats.evolution)),
        [history, stats.evolution],
    );
    const hasAnswers = allRuns.some(run => run.answers.length > 0);
    const runs = filterByPeriod(allRuns, prefs.period);
    const subjectsList = subjectOptions(allRuns);
    const subject = subjectsList.some(item => item.value === prefs.subject) ? prefs.subject : subjectsList[0]?.value ?? '';
    const views = hasAnswers ? CHART_VIEWS : CHART_VIEWS.filter(item => item.id === 'simulado' || item.id === 'dia');
    const view = views.some(item => item.id === prefs.view) ? prefs.view : 'simulado';
    const points = chartSeries(runs, view, subject);
    const periodLabel = prefs.period === 'tudo' ? 'desde o início' : `nos últimos ${PERIODS.find(item => item.id === prefs.period)!.label}`;

    const subjects = hasAnswers ? subjectsFromRuns(runs) : mergeSubjects(stats.subjects);
    const reliable = subjects.filter(item => item.answered >= 3);
    const best = reliable[0];
    const worst = reliable[reliable.length - 1];
    const orderedSubjects = prefs.order === 'pior' ? [...subjects].reverse() : subjects;
    const activity = useMemo(() => activityCalendar(allRuns), [allRuns]);

    return (
        <>
            <PanelHeading title="Suas estatísticas" subtitle="Acompanhe seu volume de estudo, seus pontos fortes e sua evolução.">
                {stats.questions_answered > stats.correct_answers && (
                    <Link className={styles.primaryLink} to="/?modo=revisao">Revisar erros</Link>
                )}
            </PanelHeading>

            <div className={styles.tiles}>
                <Tile
                    value={stats.completed_simulations}
                    format={value => formatNumber(Math.round(value))}
                    label={stats.completed_simulations === 1 ? 'simulado concluído' : 'simulados concluídos'}
                />
                <Tile
                    value={stats.questions_answered}
                    format={value => formatNumber(Math.round(value))}
                    label={stats.questions_answered === 1 ? 'questão resolvida' : 'questões resolvidas'}
                />
                <Tile
                    value={Number(stats.overall_accuracy) || 0}
                    format={value => formatPercentage(Math.round(value * 10) / 10)}
                    label="taxa de acerto geral"
                    accent
                />
            </div>

            {!stats.completed_simulations ? (
                <div className={styles.empty}>
                    <strong>Você ainda não concluiu nenhum simulado.</strong>
                    <p>Faça seu primeiro simulado para ver suas estatísticas.</p>
                </div>
            ) : (
                <>
                    {stats.questions_answered >= 10 && (
                        <p className={styles.motivation}>Você já resolveu {formatNumber(stats.questions_answered)} questões — continue assim!</p>
                    )}

                    <section className={styles.block} aria-labelledby="stats-evolution-title">
                        <div className={styles.blockHeading}>
                            <h3 id="stats-evolution-title" className={styles.blockTitle}>Evolução do seu desempenho</h3>
                            <Segmented label="Período" value={prefs.period} options={PERIODS} onChange={period => setPrefs({ period })} />
                        </div>
                        <div className={styles.toolbar} role="group" aria-label="Opções do gráfico">
                            <div className={styles.toolGroup}>
                                <span className={styles.toolLabel} aria-hidden="true">Ver por</span>
                                <Segmented label="Ver por" value={view} options={views} onChange={next => setPrefs({ view: next })} />
                                {view === 'materia' && subjectsList.length > 0 && (
                                    <CompactSelect
                                        label="Matéria"
                                        value={subject}
                                        options={subjectsList}
                                        onChange={value => setPrefs({ subject: value })}
                                    />
                                )}
                            </div>
                            <div className={styles.toolGroup}>
                                <span className={styles.toolLabel} aria-hidden="true">Meta</span>
                                <CompactSelect
                                    label="Sua meta"
                                    value={prefs.goal === null ? '' : String(prefs.goal)}
                                    options={[{ value: '', label: 'Sem meta' }, ...GOAL_OPTIONS.map(goal => ({ value: String(goal), label: `${goal}%` }))]}
                                    onChange={value => setPrefs({ goal: value ? Number(value) : null })}
                                />
                                <button
                                    type="button"
                                    className={`${styles.chip} ${prefs.trend ? styles.chipActive : ''}`}
                                    aria-pressed={prefs.trend}
                                    onClick={() => setPrefs({ trend: !prefs.trend })}
                                >
                                    <span className={styles.chipIcon} aria-hidden="true">↗</span>
                                    Tendência
                                </button>
                            </div>
                        </div>
                        <p className={styles.hint}>{VIEW_HINT[view]}</p>
                        {points.length ? (
                            <EvolutionChart key={`${view}-${prefs.period}-${subject}`} points={points} goal={prefs.goal} trend={prefs.trend} />
                        ) : (
                            <p className={styles.chartEmpty}>Nenhum simulado {periodLabel}. Escolha um período maior.</p>
                        )}
                    </section>

                    <section className={styles.block} aria-labelledby="stats-subjects-title">
                            <div className={styles.blockHeading}>
                                <h3 id="stats-subjects-title" className={styles.blockTitle}>
                                    Taxa de acerto por disciplina <small className={styles.titleNote}>{periodLabel}</small>
                                </h3>
                                <Segmented
                                    label="Ordem"
                                    value={prefs.order}
                                    options={[{ id: 'pior', label: 'Pior primeiro' }, { id: 'melhor', label: 'Melhor primeiro' }]}
                                    onChange={order => setPrefs({ order })}
                                />
                            </div>
                            {subjects.length === 0 ? (
                                <p className={styles.chartEmpty}>Nenhuma questão respondida {periodLabel}.</p>
                            ) : (
                                <>
                                    {best && worst && best.key !== worst.key && (
                                        <p className={styles.insight}>
                                            Ponto forte: <strong>{best.label}</strong> ({formatPercentage(best.accuracy)}). Onde focar:{' '}
                                            <strong>{worst.label}</strong> ({formatPercentage(worst.accuracy)}).
                                        </p>
                                    )}
                                    <ul className={styles.bars}>
                                        {orderedSubjects.map((item, index) => (
                                            <li key={item.key}>
                                                <div className={styles.barHeader}>
                                                    <span>{item.label}</span>
                                                    <strong>{formatPercentage(item.accuracy)} <small>({item.correct}/{item.answered})</small></strong>
                                                </div>
                                                <div className={styles.barTrack} role="img" aria-label={`${item.label}: ${formatPercentage(item.accuracy)} de acertos`}>
                                                    <span
                                                        className={`${styles.barFill} ${styles[`level_${accuracyLevel(item.accuracy)}`]}`}
                                                        style={{ width: `${Math.min(100, Math.max(0, item.accuracy))}%`, animationDelay: `${index * 40}ms` }}
                                                    />
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </section>

                    <section className={styles.block} aria-labelledby="stats-activity-title">
                        <h3 id="stats-activity-title" className={styles.blockTitle}>Constância</h3>
                        <ActivityMap activity={activity} />
                    </section>
                </>
            )}
        </>
    );
}
