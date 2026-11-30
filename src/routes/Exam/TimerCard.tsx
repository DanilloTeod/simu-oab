import { formatTime } from '@/features/exam/timer';
import styles from './Exam.module.css';

export function TimerCard({ seconds, totalMinutes }: { seconds: number; totalMinutes: number }) {
    const total = totalMinutes * 60;
    const percent = total ? Math.max(0, Math.min(100, (seconds / total) * 100)) : 0;
    const low = seconds <= 5 * 60;
    return (
        <section className={styles.timerCard} aria-label="Cronômetro">
            <p className={styles.timerLabel}>Tempo restante</p>
            <p className={`${styles.timerValue} ${low ? styles.timerLow : ''}`} role="timer" aria-live="off">
                {formatTime(seconds, totalMinutes >= 60)}
            </p>
            <div className={styles.timerTrack} aria-hidden="true">
                <div className={styles.timerFill} style={{ width: `${percent}%` }} />
            </div>
        </section>
    );
}
