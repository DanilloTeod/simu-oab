import { useEffect, useRef } from 'react';
import type { Activity } from '@/features/stats/insights';
import styles from './ActivityMap.module.css';

const WEEKDAYS = ['', 'seg', '', 'qua', '', 'sex', ''];
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function cellTitle(day: Activity['weeks'][number][number]) {
    const date = day.date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
    if (!day.runs) return `${date}: sem estudo`;
    return `${date}: ${plural(day.questions, 'questão', 'questões')} em ${plural(day.runs, 'simulado', 'simulados')}`;
}

/** Mapa de constância: um quadradinho por dia, mais forte quanto mais questões no dia. */
export function ActivityMap({ activity }: { activity: Activity }) {
    const scrollRef = useRef<HTMLDivElement>(null);
    // No celular o mapa rola de lado: começa mostrando as semanas mais recentes.
    useEffect(() => {
        const element = scrollRef.current;
        if (element) element.scrollLeft = element.scrollWidth;
    }, []);

    const months = activity.weeks.map((week, index) => {
        const first = week[0].date;
        const previous = index > 0 ? activity.weeks[index - 1][0].date : null;
        return !previous || previous.getMonth() !== first.getMonth()
            ? first.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
            : '';
    });

    return (
        <div className={styles.wrap}>
            <dl className={styles.streaks}>
                <div>
                    <dt>Sequência atual</dt>
                    <dd>{plural(activity.currentStreak, 'dia', 'dias')}</dd>
                </div>
                <div>
                    <dt>Maior sequência</dt>
                    <dd>{plural(activity.bestStreak, 'dia', 'dias')}</dd>
                </div>
                <div>
                    <dt>Dias com estudo</dt>
                    <dd>{activity.activeDays} <small>em {activity.weeks.length} semanas</small></dd>
                </div>
            </dl>

            <div className={styles.scroll} ref={scrollRef}>
                <div
                    className={styles.grid}
                    role="img"
                    aria-label={`Mapa de constância: ${plural(activity.activeDays, 'dia', 'dias')} com estudo nas últimas ${activity.weeks.length} semanas. Sequência atual de ${plural(activity.currentStreak, 'dia', 'dias')}.`}
                    style={{ gridTemplateColumns: `auto repeat(${activity.weeks.length}, var(--cell))` }}
                >
                    {months.map((month, index) => (
                        <span key={`m${index}`} className={styles.month} style={{ gridRow: 1, gridColumn: index + 2 }}>{month}</span>
                    ))}
                    {WEEKDAYS.map((weekday, row) => (
                        <span key={`w${row}`} className={styles.weekday} style={{ gridRow: row + 2, gridColumn: 1 }}>{weekday}</span>
                    ))}
                    {activity.weeks.flatMap((week, column) => week.map((day, row) => (
                        <span
                            key={day.key}
                            className={`${styles.cell} ${styles[`level${day.level}`]} ${day.future ? styles.future : ''}`}
                            style={{ gridRow: row + 2, gridColumn: column + 2, animationDelay: `${column * 18}ms` }}
                            title={day.future ? undefined : cellTitle(day)}
                        />
                    )))}
                </div>
            </div>

            <div className={styles.scale} aria-hidden="true">
                menos
                {[0, 1, 2, 3, 4].map(level => <span key={level} className={`${styles.cell} ${styles[`level${level}`]}`} />)}
                mais
            </div>
        </div>
    );
}
