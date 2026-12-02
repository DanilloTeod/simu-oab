import { formatTime } from '@/features/exam/timer';
import type { ReactNode } from 'react';
import { Button } from '@/components/Button/Button';
import { editionLabel, getSubjectLabel } from '@/features/exam/exam';
import type { ExamState } from '@/features/exam/examReducer';
import styles from './Exam.module.css';

export function examTitle(state: Pick<ExamState, 'mode' | 'edition' | 'subject'>): string {
    if (state.mode === 'review') return 'Revisão de erros';
    if (state.mode === 'quick') return 'Simulado rápido · Várias matérias';
    if (state.mode === 'subject' && state.subject) return `${editionLabel(state.edition)} · ${getSubjectLabel(state.subject)}`;
    return `${state.edition}º Exame · Prova completa`;
}

interface Props {
    state: ExamState;
    onLeave(): void;
    onFinish(): void;
    onToggleMap(): void;
    mapOpen: boolean;
    /** Segundos restantes; null quando a prova não tem cronômetro. */
    seconds?: number | null;
    /** Controles extras (ex.: botão do modo foco). */
    extra?: ReactNode;
}

export function ExamHeader({ state, onLeave, onFinish, onToggleMap, mapOpen, seconds = null, extra }: Props) {
    return (
        <header className={styles.header}>
            <span className={styles.logo} aria-hidden="true">S</span>
            <p className={styles.headerTitle}>{examTitle(state)}</p>
            <span className={styles.spacer} />
            {seconds !== null && (
                <span
                    className={`${styles.headerTimer} ${seconds <= 5 * 60 ? styles.timerLow : ''}`}
                    role="timer"
                    aria-label="Tempo restante"
                    aria-live="off"
                >
                    {formatTime(seconds, seconds >= 3600)}
                </span>
            )}
            {extra}
            <Button variant="secondary" className={styles.mapToggle} aria-expanded={mapOpen} onClick={onToggleMap}>
                Mapa
            </Button>
            <Button variant="secondary" onClick={onLeave}>Sair</Button>
            <Button variant="primary" onClick={onFinish} title="Finalizar prova (F)" aria-label="Finalizar prova">
                Finalizar<span className={styles.wideOnly}>prova</span>
            </Button>
        </header>
    );
}
