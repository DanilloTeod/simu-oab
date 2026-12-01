import { Link } from 'react-router-dom';
import { getStats } from '@/api/exams';
import { EvolutionChart } from '@/components/EvolutionChart/EvolutionChart';
import { editionLabel } from '@/features/exam/exam';
import { accuracyLevel, formatPercentage, mergeSubjects } from '@/features/stats/stats';
import styles from './Account.module.css';
import { formatDate, formatNumber, formatShortDate } from './format';
import { PanelHeading, SectionError, SectionLoading } from './SectionStatus';
import { useSection } from './useSection';

export default function Stats() {
    const [state, retry] = useSection(getStats);
    if (state.status === 'loading') return <SectionLoading text="Calculando suas estatísticas..." />;
    if (state.status === 'error') return <SectionError message={state.message} onRetry={retry} />;

    const data = state.data;
    const subjects = mergeSubjects(data.subjects);
    const reliable = subjects.filter(item => item.answered >= 3);
    const best = reliable[0];
    const worst = reliable[reliable.length - 1];
    const points = (data.evolution ?? []).map((item, index) => ({
        percentage: Number(item.percentage) || 0,
        label: `Simulado ${index + 1} · ${editionLabel(item.edition)} · ${formatDate(item.submitted_at)}`,
        edition: editionLabel(item.edition),
        date: formatShortDate(item.submitted_at),
    }));

    return (
        <>
            <PanelHeading title="Suas estatísticas" subtitle="Acompanhe seu volume de estudo, seus pontos fortes e sua evolução.">
                {data.questions_answered > data.correct_answers && (
                    <Link className={styles.primaryLink} to="/?modo=revisao">Revisar erros</Link>
                )}
            </PanelHeading>

            <div className={styles.tiles}>
                <div className={styles.tile}>
                    <span className={styles.tileValue}>{formatNumber(data.completed_simulations)}</span>
                    <span className={styles.tileLabel}>{data.completed_simulations === 1 ? 'simulado concluído' : 'simulados concluídos'}</span>
                </div>
                <div className={styles.tile}>
                    <span className={styles.tileValue}>{formatNumber(data.questions_answered)}</span>
                    <span className={styles.tileLabel}>{data.questions_answered === 1 ? 'questão resolvida' : 'questões resolvidas'}</span>
                </div>
                <div className={`${styles.tile} ${styles.tileAccent}`}>
                    <span className={styles.tileValue}>{formatPercentage(data.overall_accuracy)}</span>
                    <span className={styles.tileLabel}>taxa de acerto geral</span>
                </div>
            </div>

            {!data.completed_simulations ? (
                <div className={styles.empty}>
                    <strong>Você ainda não concluiu nenhum simulado.</strong>
                    <p>Faça seu primeiro simulado para ver suas estatísticas.</p>
                </div>
            ) : (
                <>
                    {data.questions_answered >= 10 && (
                        <p className={styles.motivation}>Você já resolveu {formatNumber(data.questions_answered)} questões — continue assim!</p>
                    )}
                    <section className={styles.block} aria-labelledby="stats-subjects-title">
                        <h3 id="stats-subjects-title" className={styles.blockTitle}>Taxa de acerto por disciplina</h3>
                        {best && worst && best.key !== worst.key && (
                            <p className={styles.insight}>
                                Ponto forte: <strong>{best.label}</strong> ({formatPercentage(best.accuracy)}). A reforçar:{' '}
                                <strong>{worst.label}</strong> ({formatPercentage(worst.accuracy)}).
                            </p>
                        )}
                        <ul className={styles.bars}>
                            {subjects.map(item => (
                                <li key={item.key}>
                                    <div className={styles.barHeader}>
                                        <span>{item.label}</span>
                                        <strong>{formatPercentage(item.accuracy)} <small>({item.correct}/{item.answered})</small></strong>
                                    </div>
                                    <div className={styles.barTrack} role="img" aria-label={`${item.label}: ${formatPercentage(item.accuracy)} de acertos`}>
                                        <span
                                            className={`${styles.barFill} ${styles[`level_${accuracyLevel(item.accuracy)}`]}`}
                                            style={{ width: `${Math.min(100, Math.max(0, item.accuracy))}%` }}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                    <section className={styles.block} aria-labelledby="stats-evolution-title">
                        <h3 id="stats-evolution-title" className={styles.blockTitle}>Evolução nos últimos simulados</h3>
                        {points.length ? <EvolutionChart points={points} /> : <p className={styles.muted}>Sem dados suficientes.</p>}
                    </section>
                </>
            )}
        </>
    );
}
