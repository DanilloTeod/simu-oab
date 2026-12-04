import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadEditionQuestions, loadReviewQuestions } from '@/api/questions';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { useToast } from '@/components/Toast/ToastProvider';
import { getQuestionsForSimulation, isMultiEdition } from '@/features/exam/exam';
import { useExam } from '@/features/exam/ExamContext';
import { summarize } from '@/features/exam/examReducer';
import { clearExam, loadExam, questionRefsFromKeys, restoreState, type StoredExam } from '@/features/exam/examStorage';
import { useCountdown } from '@/features/exam/useCountdown';
import { useExamShortcuts } from '@/features/exam/useExamShortcuts';
import { useFocusMode } from '@/features/exam/useFocusMode';
import { useLeaveGuard } from '@/features/exam/useLeaveGuard';
import { useSubmitExam } from '@/features/exam/useSubmitExam';
import { Icon } from '@/components/Icon/Icon';
import type { Option } from '@/types/question';
import styles from './Exam.module.css';
import { ExamHeader } from './ExamHeader';
import { FocusLayout } from './FocusLayout';
import focusStyles from './FocusLayout.module.css';
import { QuestionMap } from './QuestionMap';
import { QuestionView } from './QuestionView';
import { TimerCard } from './TimerCard';

async function questionsFor(stored: StoredExam) {
    if (stored.mode === 'review') return loadReviewQuestions(stored.reviewQueue);
    // Várias edições: as questões foram sorteadas, então voltam pelas chaves salvas.
    if (isMultiEdition(stored.edition)) return loadReviewQuestions(questionRefsFromKeys(stored.questionKeys));
    return getQuestionsForSimulation(await loadEditionQuestions(stored.edition), stored.mode, stored.subject);
}

function blankMessage(blank: number, fullExam: boolean) {
    if (blank === 0) return 'Você respondeu todas as questões.';
    const quantidade = blank === 1 ? '1 questão' : `${blank} questões`;
    const regra = fullExam ? ' Questões anuladas valem ponto mesmo em branco.' : '';
    return `Você deixou ${quantidade} em branco.${regra} Finalizar mesmo assim?`;
}

/** Recupera a prova salva no sessionStorage quando /simulado abre sem prova na memória. */
function useRestoreExam(active: boolean) {
    const { dispatch } = useExam();
    const navigate = useNavigate();
    const notify = useToast();
    const started = useRef(false);

    useEffect(() => {
        // Ficou sem prova depois de ter uma (ex.: saiu da conta): tenta de novo.
        if (!active) {
            started.current = false;
            return;
        }
        if (started.current) return;
        started.current = true;
        const stored = loadExam();
        if (!stored) {
            navigate('/', { replace: true });
            return;
        }
        questionsFor(stored)
            .then(questions => {
                const state = restoreState(stored, questions, Date.now());
                if (!state) throw new Error('As questões deste simulado mudaram.');
                dispatch({ type: 'restore', state });
                if (state.status === 'in_progress') notify('Seu simulado foi restaurado de onde você parou.', 'info');
            })
            .catch(() => {
                clearExam();
                notify('Não foi possível restaurar o simulado. Comece um novo pela tela inicial.', 'error');
                navigate('/', { replace: true });
            });
    }, [active, dispatch, navigate, notify]);
}

export default function Exam() {
    const { state, dispatch } = useExam();
    const navigate = useNavigate();
    const confirm = useConfirm();
    const notify = useToast();
    const submit = useSubmitExam();
    const [mapOpen, setMapOpen] = useState(false);
    const [focus, toggleFocus] = useFocusMode();
    const submitted = useRef(false);
    const inProgress = state?.status === 'in_progress';

    useRestoreExam(!state);
    useLeaveGuard(inProgress);

    // Prova finalizada (pelo aluno ou pelo tempo): salva e abre o resultado.
    useEffect(() => {
        if (state?.status !== 'finished' || submitted.current) return;
        submitted.current = true;
        clearExam();
        if (state.finishedBy === 'timeout') notify('O tempo acabou. Confira as questões que você conseguiu responder.', 'info');
        // O resultado abre na hora; o envio ao servidor segue em segundo plano e avisa por notificação.
        void submit(state);
        navigate('/resultado', { replace: true });
    }, [state, submit, navigate, notify]);

    // Nova questão: volta para o topo do enunciado.
    const currentIndex = state?.currentIndex;
    useEffect(() => {
        if (currentIndex !== undefined) window.scrollTo(0, 0);
    }, [currentIndex]);

    const expire = useCallback(() => dispatch({ type: 'finish', by: 'timeout' }), [dispatch]);
    const seconds = useCountdown(inProgress ? state.timerDeadline : null, expire);

    const askFinish = useCallback(async () => {
        if (!state || state.status !== 'in_progress') return;
        const { blank } = summarize(state);
        const ok = await confirm({
            title: 'Finalizar a prova?',
            message: blankMessage(blank, state.mode === 'full'),
            confirmLabel: 'Finalizar',
        });
        if (ok) dispatch({ type: 'finish', by: 'user' });
    }, [state, confirm, dispatch]);

    const askLeave = useCallback(async () => {
        const ok = await confirm({
            title: 'Sair do simulado?',
            message: 'Seu progresso fica salvo nesta aba. Você pode continuar pela tela inicial.',
            confirmLabel: 'Sair',
        });
        if (ok) navigate('/');
    }, [confirm, navigate]);

    const answer = useCallback((option: Option) => dispatch({ type: 'answer', option }), [dispatch]);

    useExamShortcuts({
        answer,
        next: () => dispatch({ type: 'next' }),
        prev: () => dispatch({ type: 'prev' }),
        toggleMark: () => dispatch({ type: 'toggleMark' }),
        reveal: () => dispatch({ type: 'reveal' }),
        finish: askFinish,
        toggleFocus,
    }, inProgress);

    if (!state || state.status !== 'in_progress') {
        return <p className={styles.loading} role="status">Carregando simulado...</p>;
    }

    const goTo = (index: number) => {
        dispatch({ type: 'goTo', index });
        setMapOpen(false);
    };
    const toggleMap = () => setMapOpen(open => !open);
    const question = (
        <QuestionView
            state={state}
            onAnswer={answer}
            onReveal={() => dispatch({ type: 'reveal' })}
            onToggleMark={() => dispatch({ type: 'toggleMark' })}
            onPrev={() => dispatch({ type: 'prev' })}
            onNext={() => dispatch({ type: 'next' })}
            onFinish={askFinish}
        />
    );
    const focusToggle = (
        <button
            type="button"
            className={focus ? focusStyles.ghost : styles.focusToggle}
            aria-pressed={focus}
            onClick={toggleFocus}
            title="Modo foco (Shift+F)"
            aria-label="Modo foco"
        >
            <Icon name="focus" />
            <span className={styles.wideOnly}>Modo foco</span>
        </button>
    );

    if (focus) {
        return (
            <FocusLayout
                state={state}
                seconds={seconds}
                mapOpen={mapOpen}
                onToggleMap={toggleMap}
                onGo={goTo}
                onLeave={askLeave}
                onFinish={askFinish}
                focusToggle={focusToggle}
            >
                {question}
            </FocusLayout>
        );
    }

    return (
        <div className={styles.page}>
            <ExamHeader
                state={state}
                onLeave={askLeave}
                onFinish={askFinish}
                mapOpen={mapOpen}
                onToggleMap={toggleMap}
                seconds={seconds}
                extra={focusToggle}
            />
            <div className={styles.body}>
                {question}
                <aside className={`${styles.side} ${mapOpen ? styles.sideOpen : ''}`}>
                    {seconds !== null && state.timerDurationMinutes && (
                        <TimerCard seconds={seconds} totalMinutes={state.timerDurationMinutes} />
                    )}
                    <QuestionMap state={state} onGo={goTo} />
                    <p className={styles.shortcuts}>Atalhos: A–D responde · ← → navega · M marca · R resposta · F finaliza · Shift+F modo foco</p>
                </aside>
            </div>
        </div>
    );
}
