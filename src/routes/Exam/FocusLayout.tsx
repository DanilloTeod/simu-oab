import type { ReactNode } from 'react';
import { LogoMark } from '@/components/Logo/Logo';
import { questionStatus, type ExamState } from '@/features/exam/examReducer';
import { formatTime } from '@/features/exam/timer';
import { examTitle } from './ExamHeader';
import styles from './FocusLayout.module.css';
import { QuestionMap } from './QuestionMap';

interface Props {
    state: ExamState;
    seconds: number | null;
    mapOpen: boolean;
    onToggleMap(): void;
    onGo(index: number): void;
    onLeave(): void;
    onFinish(): void;
    /** Botão que liga/desliga o modo foco. */
    focusToggle: ReactNode;
    children: ReactNode;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Layout "C · Modo foco": sem menu nem painel lateral, só a questão no centro. */
export function FocusLayout({ state, seconds, mapOpen, onToggleMap, onGo, onLeave, onFinish, focusToggle, children }: Props) {
    const total = state.questions.length;
    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <span className={styles.brand} aria-hidden="true"><LogoMark size={20} />simu<span className={styles.slash}>/</span>oab</span>
                <span className={styles.title}>{examTitle(state)}</span>
                <span className={styles.spacer} />
                <span className={styles.counter}>{pad(state.currentIndex + 1)}/{pad(total)}</span>
                {seconds !== null && (
                    <span
                        className={`${styles.timer} ${seconds <= 5 * 60 ? styles.timerLow : ''}`}
                        role="timer"
                        aria-label="Tempo restante"
                        aria-live="off"
                    >
                        {formatTime(seconds, true)}
                    </span>
                )}
                <div className={styles.actions}>
                    <button type="button" className={styles.ghost} aria-expanded={mapOpen} onClick={onToggleMap}>Mapa</button>
                    {focusToggle}
                    <button type="button" className={styles.ghost} onClick={onLeave}>Sair</button>
                    <button type="button" className={styles.ghost} onClick={onFinish} title="Finalizar prova (F)">Finalizar</button>
                </div>
            </header>
            <div className={styles.ticks} aria-hidden="true">
                {state.questions.map((question, index) => (
                    <span key={`${question.edicao ?? ''}-${question.id}`} className={`${styles.tick} ${styles[`tick_${questionStatus(state, index)}`]}`} />
                ))}
            </div>
            {mapOpen && (
                <div className={styles.mapPanel}>
                    <QuestionMap state={state} onGo={onGo} />
                </div>
            )}
            <main className={styles.main}>
                <div className={styles.column}>{children}</div>
            </main>
            <footer className={styles.footer}>
                A–D responde · M marca · R resposta · ← → navega · F finaliza · Shift+F sai do foco
            </footer>
        </div>
    );
}
