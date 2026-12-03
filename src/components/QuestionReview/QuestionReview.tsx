import type { ReactNode } from 'react';
import { getCorrectOption, getSubjectLabel, isAnswerCorrect, isQuestionAnnulled } from '@/features/exam/exam';
import { Comment } from '@/routes/Exam/RevealPanel';
import { OPTIONS, type Option, type Question } from '@/types/question';
import styles from './QuestionReview.module.css';
import { Statement } from '@/components/Statement/Statement';

export type ReviewOutcome = 'correct' | 'wrong' | 'blank' | 'annulled' | 'unknown';

export const OUTCOME_LABEL: Record<ReviewOutcome, string> = {
    correct: 'Acertou',
    wrong: 'Errou',
    blank: 'Em branco',
    annulled: 'Anulada',
    unknown: 'Gabarito indisponível',
};

/**
 * Situação de uma questão já respondida. `savedCorrect` é o que o servidor gravou,
 * usado quando a questão não tem gabarito local (como no histórico antigo).
 */
export function reviewOutcome(question: Question | undefined, answer: Option | undefined, savedCorrect?: boolean): ReviewOutcome {
    if (question && isQuestionAnnulled(question)) return 'annulled';
    if (!answer) return 'blank';
    if (question && getCorrectOption(question)) return isAnswerCorrect(question, answer) ? 'correct' : 'wrong';
    if (savedCorrect !== undefined) return savedCorrect ? 'correct' : 'wrong';
    return 'unknown';
}

interface Props {
    /** Título, ex.: "Questão 3 de 80". */
    heading: ReactNode;
    question: Question | undefined;
    answer: Option | undefined;
    savedCorrect?: boolean;
    /** Linha de contexto abaixo do título (edição, matéria). */
    meta?: ReactNode;
    /** Esconde a etiqueta "Acertou/Errou/Em branco" (busca de questões, sem resposta do aluno). */
    hideStatus?: boolean;
}

const ANNULLED_TEXT = 'Esta questão foi anulada pela banca e conta como acerto para todos os candidatos.';

/** Uma questão corrigida: enunciado, alternativas marcadas e o gabarito comentado. */
export function QuestionReview({ heading, question, answer, savedCorrect, meta, hideStatus = false }: Props) {
    const outcome = reviewOutcome(question, answer, savedCorrect);
    const correct = getCorrectOption(question);
    return (
        <article className={`${styles.review} ${styles[hideStatus && outcome === 'blank' ? 'unknown' : outcome]}`}>
            <header className={styles.header}>
                <h2 className={styles.heading}>{heading}</h2>
                {!hideStatus && <span className={`${styles.status} ${styles[`status_${outcome}`]}`}>{OUTCOME_LABEL[outcome]}</span>}
            </header>
            {(meta || question) && (
                <p className={styles.meta}>{meta ?? getSubjectLabel(question?.materia)}</p>
            )}
            {!question ? (
                <p className={styles.missing}>Não foi possível carregar o enunciado desta questão.</p>
            ) : (
                <>
                    <Statement text={question.enunciado} />
                    <ul className={styles.options}>
                        {OPTIONS.map(option => {
                            const isAnswer = option === answer;
                            const isCorrect = option === correct;
                            return (
                                <li
                                    key={option}
                                    className={`${styles.option} ${isCorrect ? styles.optionCorrect : ''} ${isAnswer && !isCorrect ? styles.optionWrong : ''}`}
                                >
                                    <span className={styles.letter}>{option.toUpperCase()}</span>
                                    <span className={styles.optionText}>{question.alternativas[option]}</span>
                                    {isAnswer && <span className={styles.tag}>Sua resposta</span>}
                                    {isCorrect && <span className={styles.tag}>Gabarito</span>}
                                </li>
                            );
                        })}
                    </ul>
                    {outcome === 'annulled' && <p className={styles.note} role="note">{ANNULLED_TEXT}</p>}
                    <section className={styles.comment} aria-label="Gabarito comentado">
                        <h3 className={styles.commentTitle}>Gabarito comentado</h3>
                        <Comment text={question.comentario} />
                    </section>
                </>
            )}
        </article>
    );
}
