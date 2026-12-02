import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { OUTCOME_LABEL, QuestionReview, reviewOutcome } from '@/components/QuestionReview/QuestionReview';
import { useAuth } from '@/features/auth/AuthContext';
import { getSubjectLabel } from '@/features/exam/exam';
import { useExam } from '@/features/exam/ExamContext';
import { summarize, type ExamState } from '@/features/exam/examReducer';
import { examTitle } from '@/routes/Exam/ExamHeader';
import { formatPercentage, PASSING_PERCENTAGE } from '@/features/stats/stats';
import { GuestInvite } from './GuestInvite';
import styles from './Result.module.css';
import { ShareResult } from './ShareResult';

export default function Result() {
    const { state } = useExam();
    if (state?.status !== 'finished') return <Navigate to="/" replace />;
    return <ResultView state={state} />;
}

function ResultView({ state }: { state: ExamState }) {
    const { user } = useAuth();
    const { total, correct, blank } = summarize(state);
    const percentage = total ? Math.round((correct / total) * 1000) / 10 : 0;
    const passed = percentage >= PASSING_PERCENTAGE;

    const outcomes = useMemo(
        () => state.questions.map((question, index) => reviewOutcome(question, state.answers[index])),
        [state],
    );
    const errors = outcomes.filter(outcome => outcome === 'wrong' || outcome === 'blank').length;
    const [onlyErrors, setOnlyErrors] = useState(false);
    const visible = useMemo(
        () => outcomes.flatMap((outcome, index) => (!onlyErrors || outcome === 'wrong' || outcome === 'blank' ? [index] : [])),
        [outcomes, onlyErrors],
    );
    const [selected, setSelected] = useState(0);
    // Ao filtrar, a questão aberta passa a ser a primeira que continua na lista.
    const current = visible.includes(selected) ? selected : visible[0];
    const position = current === undefined ? -1 : visible.indexOf(current);
    const question = current === undefined ? undefined : state.questions[current];

    return (
        <div className={styles.page}>
            <section className={styles.summary} aria-labelledby="result-title">
                <div className={styles.summaryText}>
                    <p className={styles.eyebrow}>{examTitle(state)}</p>
                    <h1 id="result-title" className={styles.title}>
                        {state.mode === 'review' ? 'Revisão concluída' : state.mode === 'quick' ? 'Simulado rápido concluído' : 'Simulado concluído'}
                    </h1>
                    {state.finishedBy === 'timeout' && (
                        <p className={styles.timeout} role="note">O tempo acabou. As questões sem resposta contam como erro.</p>
                    )}
                    <p className={styles.score}>
                        Você acertou <strong>{correct} de {total}</strong> questões
                        {blank > 0 && <> · {blank} em branco</>}.
                    </p>
                    {state.mode === 'full' && (
                        <p className={`${styles.band} ${passed ? styles.bandPass : styles.bandFail}`}>
                            {passed ? 'Acima' : 'Abaixo'} da linha de aprovação ({PASSING_PERCENTAGE}%)
                        </p>
                    )}
                </div>
                <div className={styles.percentage} aria-label="Percentual de acertos">
                    <span className={styles.percentageValue}>{formatPercentage(percentage)}</span>
                    <span className={styles.percentageLabel}>de acertos</span>
                </div>
                <div className={styles.actions}>
                    <Link className={styles.primaryLink} to="/">Novo simulado</Link>
                    <Link className={styles.secondaryLink} to="/?modo=revisao">Revisar erros</Link>
                </div>
            </section>

            {!user && state.mode !== 'review' && <GuestInvite errors={errors} />}
            {state.mode !== 'review' && (
                <ShareResult mode={state.mode} edition={state.edition} subject={state.subject} correct={correct} total={total} />
            )}

            <div className={styles.body}>
                <aside className={styles.side}>
                    <div className={styles.sideHeader}>
                        <h2 className={styles.sideTitle}>Questões</h2>
                        <label className={styles.filter}>
                            <input type="checkbox" checked={onlyErrors} onChange={event => setOnlyErrors(event.target.checked)} />
                            Só erros
                        </label>
                    </div>
                    <nav aria-label="Questões da prova">
                        <ol className={styles.grid}>
                            {visible.map(index => (
                                <li key={index}>
                                    <button
                                        type="button"
                                        className={`${styles.cell} ${styles[`cell_${outcomes[index]}`]} ${index === current ? styles.cellCurrent : ''}`}
                                        aria-label={`Questão ${index + 1}, ${OUTCOME_LABEL[outcomes[index]].toLowerCase()}`}
                                        aria-current={index === current ? 'true' : undefined}
                                        onClick={() => setSelected(index)}
                                    >
                                        {index + 1}
                                    </button>
                                </li>
                            ))}
                        </ol>
                    </nav>
                    {visible.length === 0 && <p className={styles.empty}>Você não errou nenhuma questão.</p>}
                </aside>

                {current !== undefined && (
                    <div className={styles.detail}>
                        <QuestionReview
                            heading={`Questão ${current + 1} de ${total}`}
                            question={question}
                            answer={state.answers[current]}
                            meta={`${question?.edicao ?? state.edition}º Exame · ${getSubjectLabel(question?.materia)}`}
                        />
                        <div className={styles.nav}>
                            <Button variant="secondary" disabled={position <= 0} onClick={() => setSelected(visible[position - 1])}>
                                <Icon name="chevron-left" /> Anterior
                            </Button>
                            <Button
                                variant="secondary"
                                aria-label="Próxima"
                                disabled={position >= visible.length - 1}
                                onClick={() => setSelected(visible[position + 1])}
                            >
                                Próxima <Icon name="chevron-right" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
