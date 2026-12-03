import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QUESTAO_EXEMPLO } from 'virtual:edicoes';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import reviewStyles from '@/components/QuestionReview/QuestionReview.module.css';
import { Statement } from '@/components/Statement/Statement';
import { getSubjectLabel } from '@/features/exam/exam';
import { OPTIONS, type Option, type Question } from '@/types/question';
import styles from './Home.module.css';

/**
 * Uma questão real da edição mais recente para o visitante experimentar antes de começar:
 * responde e já vê o gabarito comentado, como no simulado. Escolhida no build (catalog.ts).
 */
export function SampleQuestion() {
    const [answer, setAnswer] = useState<Option | null>(null);
    if (!QUESTAO_EXEMPLO) return null;
    const sample = QUESTAO_EXEMPLO;
    const question: Question = { ...sample, edicao: sample.edicao };
    const subject = getSubjectLabel(sample.materia);
    const meta = `${sample.edicao}º Exame · ${subject}`;

    return (
        <section className={styles.sample} aria-labelledby="sample-title">
            <div className={styles.sampleHead}>
                <h2 id="sample-title" className={styles.sectionTitle}>Experimente uma questão</h2>
                {!answer && <p className={styles.sampleHint}>Escolha uma alternativa para ver o gabarito comentado.</p>}
            </div>
            {answer ? (
                <>
                    <QuestionReview heading="Questão de exemplo" question={question} answer={answer} meta={meta} />
                    <div className={styles.sampleActions}>
                        <Link className={styles.secondaryLink} to={`/?modo=materia&materia=${encodeURIComponent(sample.materia)}`}>
                            Treinar {subject}
                        </Link>
                        <button type="button" className={styles.textButton} onClick={() => setAnswer(null)}>Responder de novo</button>
                    </div>
                </>
            ) : (
                <article className={reviewStyles.review}>
                    <p className={reviewStyles.meta}>{meta}</p>
                    <Statement text={sample.enunciado} />
                    <div className={styles.sampleOptions} role="group" aria-label="Alternativas">
                        {OPTIONS.map(option => (
                            <button key={option} type="button" className={`${reviewStyles.option} ${styles.sampleOption}`} onClick={() => setAnswer(option)}>
                                <span className={reviewStyles.letter}>{option.toUpperCase()}</span>
                                <span className={reviewStyles.optionText}>{sample.alternativas[option]}</span>
                            </button>
                        ))}
                    </div>
                </article>
            )}
        </section>
    );
}
