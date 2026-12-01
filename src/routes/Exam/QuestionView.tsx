import { useId } from 'react';
import { Badge } from '@/components/Badge/Badge';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { getSubjectLabel, isQuestionAnnulled } from '@/features/exam/exam';
import type { ExamState } from '@/features/exam/examReducer';
import type { Option } from '@/types/question';
import { AlternativeList } from './AlternativeList';
import styles from './Exam.module.css';
import { ReportErrorButton } from './ReportErrorButton';
import { RevealPanel } from './RevealPanel';
import { Statement } from '@/components/Statement/Statement';

interface Props {
    state: ExamState;
    onAnswer(option: Option): void;
    onReveal(): void;
    onToggleMark(): void;
    onPrev(): void;
    onNext(): void;
    onFinish(): void;
}

export function QuestionView({ state, onAnswer, onReveal, onToggleMark, onPrev, onNext, onFinish }: Props) {
    const index = state.currentIndex;
    const question = state.questions[index];
    const revealed = state.revealed.includes(index);
    const marked = state.marked.includes(index);
    const revealId = useId();
    const edition = question.edicao ?? state.edition;
    const last = index === state.questions.length - 1;

    return (
        <article className={styles.questionCard} aria-labelledby={`${revealId}-title`}>
            <div className={styles.questionMeta}>
                <h1 id={`${revealId}-title`} className={styles.questionNumber}>Questão {index + 1}</h1>
                <Badge>{getSubjectLabel(question.materia)}</Badge>
                <Badge tone="neutral">{edition}º Exame · nº {question.id}</Badge>
                <span className={styles.spacer} />
                <ReportErrorButton state={state} />
                <button
                    type="button"
                    className={`${styles.markButton} ${marked ? styles.markActive : ''}`}
                    aria-pressed={marked}
                    aria-label={marked ? 'Desmarcar questão' : 'Marcar para revisar'}
                    title="Marcar para revisar (M)"
                    onClick={onToggleMark}
                >
                    <Icon name="bookmark" />
                </button>
            </div>
            {isQuestionAnnulled(question) && (
                <p className={styles.annulled} role="note">Questão anulada pela banca: vale ponto para todos.</p>
            )}
            <Statement text={question.enunciado} />
            <AlternativeList
                question={question}
                selected={state.answers[index]}
                revealed={revealed}
                onSelect={onAnswer}
            />
            {revealed ? (
                <RevealPanel question={question} id={revealId} />
            ) : (
                <div>
                    <Button variant="secondary" onClick={onReveal} aria-controls={revealId} title="Ver resposta (R)">
                        Ver resposta
                    </Button>
                    <p className={styles.revealHint}>Ao ver a resposta, a alternativa desta questão fica travada.</p>
                </div>
            )}
            <div className={styles.questionNav}>
                <Button variant="secondary" onClick={onPrev} disabled={index === 0}>
                    <Icon name="chevron-left" size={16} /> Anterior
                </Button>
                {last ? (
                    <Button variant="primary" className={styles.nextButton} onClick={onFinish} title="Finalizar prova (F)">
                        Finalizar prova
                    </Button>
                ) : (
                    <Button variant="primary" className={styles.nextButton} onClick={onNext} aria-label="Próxima">
                        Próxima <Icon name="chevron-right" size={16} />
                    </Button>
                )}
            </div>
        </article>
    );
}
