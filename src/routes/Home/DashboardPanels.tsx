import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getHistory, getStats } from '@/api/exams';
import type { HistoryItem, StatsResponse } from '@/api/types';
import { Card } from '@/components/Card/Card';
import { editionLabel } from '@/features/exam/exam';
import { authorialRunTitle } from '@/features/authorial/authorial';
import { accuracyLevel, formatPercentage, mergeSubjects } from '@/features/stats/stats';
import styles from './Home.module.css';
import { useOutbox } from '@/features/outbox/OutboxContext';

type Load<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error' };

function examTitle(item: HistoryItem) {
    if (item.authorial_session_id) return authorialRunTitle(item.authorial_mode, item.authorial_source);
    return editionLabel(item.edition);
}

export function DashboardPanels() {
    const [stats, setStats] = useState<Load<StatsResponse>>({ status: 'loading' });
    const [recent, setRecent] = useState<Load<HistoryItem[]>>({ status: 'loading' });

    // Recarrega quando um envio guardado na fila é salvo depois.
    const { savedVersion } = useOutbox();

    useEffect(() => {
        let active = true;
        getStats().then(data => active && setStats({ status: 'ready', data })).catch(() => active && setStats({ status: 'error' }));
        getHistory(1, 3).then(page => active && setRecent({ status: 'ready', data: page.items })).catch(() => active && setRecent({ status: 'error' }));
        return () => { active = false; };
    }, [savedVersion]);

    // As 5 matérias com menor acerto: é onde vale a pena estudar.
    const weakest = stats.status === 'ready' ? mergeSubjects(stats.data.subjects).slice(-5).reverse() : [];

    return (
        <div className={styles.panels}>
            <Card aria-labelledby="panel-subjects">
                <h2 id="panel-subjects" className={styles.panelTitle}>Onde focar</h2>
                {stats.status === 'loading' && <p className={styles.muted}>Carregando...</p>}
                {stats.status === 'error' && <p className={styles.muted}>Não foi possível carregar suas estatísticas.</p>}
                {stats.status === 'ready' && weakest.length === 0 && (
                    <p className={styles.muted}>Faça seu primeiro simulado para ver seu acerto por matéria.</p>
                )}
                {weakest.length > 0 && (
                    <ul className={styles.bars}>
                        {weakest.map(subject => (
                            <li key={subject.key} className={styles.barRow}>
                                <span className={styles.barLabel}>{subject.label}</span>
                                <span className={styles.barTrack} aria-hidden="true">
                                    <span
                                        className={`${styles.barFill} ${accuracyLevel(subject.accuracy) === 'weak' ? styles.weak : ''}`}
                                        style={{ width: `${Math.max(2, subject.accuracy)}%` }}
                                    />
                                </span>
                                <span className={styles.barValue}>{formatPercentage(subject.accuracy)}</span>
                            </li>
                        ))}
                    </ul>
                )}
                <Link className={styles.panelLink} to="/conta/estatisticas">Ver estatísticas completas</Link>
            </Card>
            <Card aria-labelledby="panel-recent">
                <h2 id="panel-recent" className={styles.panelTitle}>Últimos simulados</h2>
                {recent.status === 'loading' && <p className={styles.muted}>Carregando...</p>}
                {recent.status === 'error' && <p className={styles.muted}>Não foi possível carregar seu histórico.</p>}
                {recent.status === 'ready' && recent.data.length === 0 && (
                    <p className={styles.muted}>Seus simulados aparecem aqui quando você terminar o primeiro.</p>
                )}
                {recent.status === 'ready' && recent.data.length > 0 && (
                    <ul className={styles.recent}>
                        {recent.data.map(item => (
                            <li key={item.id} className={styles.recentRow}>
                                <span>{examTitle(item)}</span>
                                <span className={styles.score}>{item.score}/{item.total_questions}</span>
                            </li>
                        ))}
                    </ul>
                )}
                <Link className={styles.panelLink} to="/conta/historico">Ver histórico completo</Link>
            </Card>
        </div>
    );
}
