import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { correctAuthorialSession, getAuthorialSession, type AuthorialResult, type AuthorialSession, type AuthorialSessionQuestion } from '@/api/authorial';
import { ApiError } from '@/api/client';
import { loadEditions } from '@/api/questions';
import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { Icon } from '@/components/Icon/Icon';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import { Statement } from '@/components/Statement/Statement';
import { useAuth } from '@/features/auth/AuthContext';
import { AUTHORIAL_NOTICE, DIFFICULTIES, MODE_LABELS, questionCount } from '@/features/authorial/authorial';
import { clearAuthorialDraft, readAuthorialDraft, saveAuthorialDraft } from '@/features/authorial/authorialStorage';
import { getSubjectLabel } from '@/features/exam/exam';
import { OPTIONS, type Option, type Question } from '@/types/question';
import { SectionError, SectionLoading } from '../Account/SectionStatus';
import { useSection } from '../Account/useSection';
import styles from './Authorial.module.css';

async function loadSessionWithOfficialQuestions(id: string) {
    const session = await getAuthorialSession(id);
    const official = session.questions.filter(question => question.source === 'official');
    const editions = [...new Set(official.map(question => String(question.edition)))];
    const banks = await loadEditions(editions);
    const questions = new Map<string, Question>();
    for (const entry of official) {
        const question = banks.get(String(entry.edition))?.find(item => item.id === entry.question_id);
        if (!question) throw new Error('Uma questão oficial da sessão não está disponível. Tente recarregar.');
        questions.set(entry.id, question);
    }
    return { session, officialQuestions: questions };
}

function questionMeta(entry: AuthorialSessionQuestion): string {
    const subject = getSubjectLabel(entry.subject);
    if (entry.source === 'official') return 'Oficial · ' + entry.edition + 'º Exame da OAB · ' + subject;
    const status = entry.estado_revisao === 'AGUARDANDO_FONTE' ? 'Fonte em verificação' : 'Revisão jurídica independente pendente';
    return ['Autoral', subject, DIFFICULTIES[entry.difficulty], status].join(' · ');
}

function toReviewQuestion(
    entry: AuthorialSessionQuestion,
    slot: number,
    official: Question | undefined,
    solution: AuthorialResult['solutions'][string],
): Question | undefined {
    if (!solution) return undefined;
    if (entry.source === 'official') return official && { ...official, correta: solution.correta };
    const gabarito = solution.gabarito;
    return {
        id: slot,
        materia: entry.subject,
        enunciado: entry.enunciado,
        alternativas: entry.alternativas,
        correta: solution.correta,
        gabarito: gabarito && {
            ...gabarito,
            referencias: solution.referencias?.map(reference => ({
                titulo: reference.titulo ?? reference.source_id ?? 'Referência jurídica',
                localizadores: [reference.localizador],
                url: reference.url,
                trecho: reference.trecho,
            })),
        },
    };
}

function QuestionPicker({
    questions, heading, current, statusFor, goTo,
}: {
    questions: AuthorialSessionQuestion[];
    heading: string;
    current: number;
    statusFor(entry: AuthorialSessionQuestion): string;
    goTo(index: number): void;
}) {
    const grid = useRef<HTMLElement>(null);

    useEffect(() => {
        const map = grid.current;
        const cell = map?.querySelector<HTMLButtonElement>('[aria-current="step"]');
        if (!map || !cell || map.clientHeight === 0) return;
        const top = cell.offsetTop - 4;
        const bottom = cell.offsetTop + cell.offsetHeight + 4;
        if (top < map.scrollTop) map.scrollTop = top;
        if (bottom > map.scrollTop + map.clientHeight) map.scrollTop = bottom - map.clientHeight;
    }, [current]);

    return (
        <Card as="div" className={styles.map}>
            <details open>
                <summary>Mapa de questões</summary>
                <nav ref={grid} className={styles.mapGrid} aria-label={heading}>
                    {questions.map((entry, index) => {
                        const status = statusFor(entry);
                        return (
                            <button key={entry.id} type="button" data-status={status}
                                aria-current={current === index ? 'step' : undefined}
                                aria-label={'Questão ' + (index + 1) + ', ' + status}
                                onClick={() => goTo(index)}>
                                {index + 1}
                                {status === 'correta' && <span aria-hidden="true">✓</span>}
                                {status === 'incorreta' && <span aria-hidden="true">×</span>}
                            </button>
                        );
                    })}
                </nav>
            </details>
        </Card>
    );
}

function SessionContent({ session, officialQuestions }: { session: AuthorialSession; officialQuestions: Map<string, Question> }) {
    const { user, syncFromStorage } = useAuth();
    const [draft] = useState(() => readAuthorialDraft(user));
    const [index, setIndex] = useState(() => draft?.id === session.id ? Math.min(draft.index, session.questions.length - 1) : 0);
    const [answers, setAnswers] = useState(() => draft?.id === session.id ? draft.answers : {});
    const [result, setResult] = useState(session.result);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const questionHeading = useRef<HTMLHeadingElement>(null);
    const resultHeading = useRef<HTMLHeadingElement>(null);
    const reviewStart = useRef<HTMLDivElement>(null);
    const moveFocus = useRef(false);
    const confirm = useConfirm();

    const entry = session.questions[index];
    const official = entry ? officialQuestions.get(entry.id) : undefined;
    const answered = session.questions.filter(question => (result?.answers ?? answers)[question.id]).length;
    const mixed = session.questions.some(question => question.source === 'official');
    const modeTitle = mixed ? (session.mode === 'training' ? 'Treino misto' : 'Simulado misto') : MODE_LABELS[session.mode];
    const returnUrl = session.mode === 'review' ? '/ineditas?modo=revisao'
        : session.mode === 'simulation' ? (mixed ? '/ineditas?modo=misto' : '/ineditas?modo=inedito')
            : '/ineditas';

    useEffect(() => {
        if (session.result) clearAuthorialDraft(user, session.id);
    }, [session.result, session.id, user]);

    useEffect(() => {
        if (!moveFocus.current) return;
        moveFocus.current = false;
        const target = result ? reviewStart.current : questionHeading.current;
        target?.focus();
        target?.scrollIntoView?.({ block: 'nearest' });
    }, [index, result]);

    function goTo(nextIndex: number) {
        if (nextIndex === index) {
            (result ? reviewStart.current : questionHeading.current)?.focus();
            return;
        }
        moveFocus.current = true;
        setIndex(nextIndex);
        if (!result && !submitting) saveAuthorialDraft(user, { id: session.id, index: nextIndex, answers });
    }

    function choose(option: Option | undefined) {
        const next = { ...answers };
        if (option) next[entry.id] = option;
        else delete next[entry.id];
        setAnswers(next);
        saveAuthorialDraft(user, { id: session.id, index, answers: next });
    }

    async function submit() {
        const blank = session.questions.length - answered;
        const accepted = await confirm({
            title: 'Finalizar e corrigir?',
            message: blank > 0
                ? questionCount(blank) + (blank === 1 ? ' ficará' : ' ficarão') + ' em branco. O gabarito será liberado ao finalizar.'
                : 'O gabarito será liberado e suas respostas serão registradas.',
            confirmLabel: 'Corrigir sessão',
            cancelLabel: 'Continuar respondendo',
        });
        if (!accepted) return;
        setError('');
        setSubmitting(true);
        try {
            const submitted = Object.fromEntries(session.questions.flatMap(question => answers[question.id] ? [[question.id, answers[question.id]]] : []));
            const corrected = await correctAuthorialSession(session.id, submitted);
            clearAuthorialDraft(user, session.id);
            setIndex(0);
            setResult(corrected);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 401) syncFromStorage();
            setError(failure instanceof Error ? failure.message : 'Não foi possível corrigir a sessão. Tente novamente.');
        } finally {
            setSubmitting(false);
        }
    }

    useEffect(() => {
        if (result) resultHeading.current?.focus();
    }, [result]);

    if (!entry) return <p role="alert">Esta sessão está sem questões.</p>;
    const question = entry.source === 'authorial' ? entry : official;
    const heading = 'Questão ' + (index + 1) + ' de ' + session.questions.length;
    const isLastQuestion = index === session.questions.length - 1;
    const selected = answers[entry.id];
    const corrected = result && toReviewQuestion(entry, index + 1, official, result.solutions[entry.id]);
    const statusFor = (item: AuthorialSessionQuestion) => {
        if (!result) return answers[item.id] ? 'respondida' : 'em branco';
        const choice = result.answers[item.id];
        return choice ? (choice === result.solutions[item.id]?.correta ? 'correta' : 'incorreta') : 'em branco';
    };

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <Link className={styles.textLink} to={returnUrl}><Icon name="chevron-left" /> Questões inéditas</Link>
                <h1>{modeTitle}</h1>
                <p>{AUTHORIAL_NOTICE}</p>
            </header>
            {result && (
                <Card className={styles.result}>
                    <h2 ref={resultHeading} tabIndex={-1}>Resultado da sessão</h2>
                    <p><strong className={styles.score}>{result.score} / {result.total_questions}</strong> acertos</p>
                    <div className={styles.actions}>
                        <Link className={styles.textLink} to={returnUrl}>{session.mode === 'review' ? 'Voltar aos erros pendentes' : 'Montar outra sessão'}</Link>
                        {session.mode !== 'review' && <Link className={styles.textLink} to="/conta/historico">Ver meu histórico</Link>}
                    </div>
                </Card>
            )}
            <div className={styles.sessionLayout}>
                <div className={styles.questionColumn}>
                    {result ? (
                        <div ref={reviewStart} tabIndex={-1} role="region" aria-label={heading}>
                            <QuestionReview heading={heading} question={corrected || undefined} answer={result.answers[entry.id]} meta={questionMeta(entry)} />
                        </div>
                    ) : (
                        <Card className={styles.question} aria-labelledby="authorial-question-heading">
                            <header className={styles.questionHeader}>
                                <h2 id="authorial-question-heading" ref={questionHeading} tabIndex={-1}>{heading}</h2>
                                <p>{questionMeta(entry)}</p>
                            </header>
                            {question && (
                                <>
                                    <Statement text={question.enunciado} />
                                    <fieldset className={styles.options} disabled={submitting}>
                                        <legend className="visually-hidden">Alternativas da questão {index + 1}</legend>
                                        {OPTIONS.map(option => (
                                            <label className={styles.option} key={option}>
                                                <input type="radio" name="authorial-option" value={option} checked={selected === option} onChange={() => choose(option)} />
                                                <strong>{option.toUpperCase()}</strong>
                                                <span>{question.alternativas[option]}</span>
                                            </label>
                                        ))}
                                    </fieldset>
                                    {selected && <Button className={styles.clear} variant="ghost" disabled={submitting} onClick={() => choose(undefined)}>Limpar resposta</Button>}
                                </>
                            )}
                        </Card>
                    )}
                    <nav className={styles.questionNavigation} aria-label="Navegação entre questões">
                        <Button variant="secondary" disabled={index === 0} onClick={() => goTo(index - 1)}><Icon name="chevron-left" /> Anterior</Button>
                        {!result && isLastQuestion ? (
                            <Button onClick={submit} loading={submitting} loadingLabel="Corrigindo...">Finalizar sessão</Button>
                        ) : (
                            <Button variant="secondary" disabled={isLastQuestion} onClick={() => goTo(index + 1)}>Próxima <Icon name="chevron-right" /></Button>
                        )}
                    </nav>
                </div>
                <aside className={styles.sidebar} aria-label={result ? 'Revisão da sessão' : 'Acompanhamento da sessão'}>
                    {!result && (
                        <Card className={styles.progress} aria-label="Progresso">
                            <p role="status">{answered} de {session.questions.length} respondidas</p>
                            <progress value={answered} max={session.questions.length} aria-label="Questões respondidas" />
                            <Button onClick={submit} loading={submitting} loadingLabel="Corrigindo...">Finalizar sessão</Button>
                            {error && <p className={styles.error} role="alert">{error}</p>}
                        </Card>
                    )}
                    <QuestionPicker questions={session.questions} current={index} statusFor={statusFor}
                        heading={result ? 'Mapa do resultado' : 'Mapa da sessão'} goTo={goTo} />
                </aside>
            </div>
        </div>
    );
}

function SessionLoader({ id }: { id: string }) {
    const load = useCallback(() => loadSessionWithOfficialQuestions(id), [id]);
    const [state, retry] = useSection(load);
    if (state.status === 'loading') return <SectionLoading text="Carregando sua sessão..." />;
    if (state.status === 'error') {
        return (
            <div className={styles.page}>
                <Link className={styles.textLink} to="/ineditas">Voltar para questões inéditas</Link>
                <SectionError message={state.message} onRetry={retry} />
            </div>
        );
    }
    return <SessionContent {...state.data} />;
}

export default function AuthorialSessionPage() {
    const { id = '' } = useParams<'id'>();
    const { user } = useAuth();
    return <SessionLoader key={JSON.stringify([user?.identity, user?.sessionId, id])} id={id} />;
}
