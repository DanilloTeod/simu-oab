import { getCorrectOption, isQuestionAnnulled } from '@/features/exam/exam';
import type { Question } from '@/types/question';
import styles from './Exam.module.css';
import { splitComment } from './comment';

const ANNULLED_TEXT = 'Esta questão foi anulada pela banca. No Exame da OAB, questões anuladas são pontuadas para todos os candidatos, por isso ela conta como acerto qualquer que seja a alternativa marcada.';

export function Comment({ text }: { text?: string }) {
    if (!text?.trim()) return <p>Gabarito comentado não disponível.</p>;
    return (
        <>
            {splitComment(text).map((part, index) => (
                <p key={index}>{part.lead && <strong>{part.lead}</strong>}{part.body}</p>
            ))}
        </>
    );
}

export function RevealPanel({ question, id }: { question: Question; id: string }) {
    const correct = getCorrectOption(question);
    return (
        <section id={id} className={styles.reveal} aria-live="polite" aria-label="Resposta e comentário">
            {isQuestionAnnulled(question) ? (
                <>
                    <p className={styles.revealTitle}>Questão anulada pela banca: vale ponto para todos.</p>
                    <p>{ANNULLED_TEXT}</p>
                </>
            ) : (
                <>
                    <p className={styles.revealTitle}>Resposta correta: {correct.toUpperCase()}.</p>
                    {correct && <p className={styles.revealAlternative}>{question.alternativas[correct]}</p>}
                </>
            )}
            <div className={styles.comment}><Comment text={question.comentario} /></div>
        </section>
    );
}
