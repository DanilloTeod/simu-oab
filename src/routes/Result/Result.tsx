import { useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { QuestionReview, reviewOutcome } from '@/components/QuestionReview/QuestionReview';
import { useAuth } from '@/features/auth/AuthContext';
import { getSubjectLabel } from '@/features/exam/exam';
import { useExam } from '@/features/exam/ExamContext';
import { summarize, type ExamState } from '@/features/exam/examReducer';
import { examTitle } from '@/routes/Exam/ExamHeader';
import { formatPercentage, PASSING_PERCENTAGE } from '@/features/stats/stats';
import { ReviewMap, useReviewNavigation } from '@/components/ReviewMap/ReviewMap';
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
    const nav = useReviewNavigation(outcomes);
    const { current } = nav;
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
                        <p className={styles.timeout} role="note">O tempo acabou. Questões anuladas valem ponto mesmo em branco.</p>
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
                    <ReviewMap
                        outcomes={outcomes}
                        visible={nav.visible}
                        current={current}
                        onGo={nav.select}
                        onlyErrors={nav.onlyErrors}
                        onOnlyErrorsChange={nav.setOnlyErrors}
                    />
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
                            <Button variant="secondary" disabled={nav.previous === undefined} onClick={() => nav.previous !== undefined && nav.select(nav.previous)}>
                                <Icon name="chevron-left" /> Anterior
                            </Button>
                            <Button
                                variant="secondary"
                                aria-label="Próxima"
                                disabled={nav.next === undefined}
                                onClick={() => nav.next !== undefined && nav.select(nav.next)}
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
