import { questionStatus, type ExamState, type QuestionStatus } from '@/features/exam/examReducer';
import styles from './Exam.module.css';

const STATUS_LABEL: Record<QuestionStatus, string> = {
    current: 'atual',
    revealed: 'conferida',
    answered: 'respondida',
    marked: 'marcada para revisar',
    blank: 'em branco',
};

export function QuestionMap({ state, onGo }: { state: ExamState; onGo(index: number): void }) {
    const answered = Object.keys(state.answers).length;
    return (
        <nav className={styles.mapCard} aria-label="Mapa da prova">
            <div className={styles.mapHeader}>
                <h2 className={styles.mapTitle}>Mapa da prova</h2>
                <span className={styles.mapCount}>{answered} de {state.questions.length} respondidas</span>
            </div>
            <ol className={styles.mapGrid}>
                {state.questions.map((question, index) => {
                    const status = questionStatus(state, index);
                    const marked = state.marked.includes(index);
                    return (
                        <li key={`${question.edicao ?? ''}-${question.id}`}>
                            <button
                                type="button"
                                className={`${styles.mapCell} ${styles[`cell_${status}`]} ${marked ? styles.cellMarked : ''}`}
                                aria-label={`Questão ${index + 1}, ${STATUS_LABEL[status]}${marked && status !== 'marked' ? ', marcada' : ''}`}
                                aria-current={status === 'current' ? 'step' : undefined}
                                onClick={() => onGo(index)}
                            >
                                {index + 1}
                            </button>
                        </li>
                    );
                })}
            </ol>
            <ul className={styles.legend} aria-hidden="true">
                <li><span className={`${styles.swatch} ${styles.cell_answered}`} />Respondida</li>
                <li><span className={`${styles.swatch} ${styles.cell_revealed}`} />Conferida</li>
                <li><span className={`${styles.swatch} ${styles.cellMarked}`} />Marcada</li>
                <li><span className={`${styles.swatch} ${styles.cell_blank}`} />Em branco</li>
            </ul>
        </nav>
    );
}
