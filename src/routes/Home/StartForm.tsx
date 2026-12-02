import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EDICOES } from 'virtual:edicoes';
import { loadEditionQuestions, loadEditions } from '@/api/questions';
import { getPendingErrors } from '@/api/review';
import type { PendingErrorsResponse } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { Select } from '@/components/Select/Select';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
    getExamSubjects,
    getQuestionsForSimulation,
    getSubjectLabel,
    getSubjectQuestionsAcrossEditions,
    getTimerOptions,
    normalizeSubject,
    isMultiEdition,
    MULTI_EDITION,
    proportionalMinutes,
    SUBJECT_SIZE_OPTIONS,
} from '@/features/exam/exam';
import { useStartExam } from '@/features/exam/useStartExam';
import { buildReviewQueue, groupPendingSubjects, REVIEW_SIZE_OPTIONS } from '@/features/review/review';
import type { SimulationMode } from '@/types/question';
import styles from './Home.module.css';

const MODE_HELP: Record<SimulationMode, string> = {
    full: 'Responda às 80 questões da edição escolhida, na ordem original da prova.',
    subject: 'Treine uma matéria com questões de todas as edições, sorteadas e misturadas, ou só com as de uma edição.',
    quick: 'Responda a 10 questões sorteadas de todas as matérias e edições, sem cronômetro.',
    review: 'Refaça as questões que você errou nos simulados, começando pelas matérias com menor taxa de acerto. Acertou na revisão? A questão sai da lista.',
};

const FULL_TIMER_HELP = 'A prova oficial tem 80 questões e duração de até 5 horas.';

const LATEST_EDITION = EDICOES.at(-1) ?? '';
const ALL_EDITIONS_LABEL = EDICOES.length > 1
    ? `Todas as edições (${EDICOES[0]}º ao ${LATEST_EDITION}º)`
    : 'Todas as edições';

const plural = (count: number) => (count === 1 ? '1 questão' : `${count} questões`);

function subjectTimerHelp(subject: string, count: number, available: number, multi: boolean) {
    if (!subject || count <= 0) return 'Escolha a matéria para ver o tempo proporcional ao número de questões.';
    const pace = `${proportionalMinutes(count)} minutos no ritmo da prova oficial (5 horas para 80 questões). Você pode somar até 30 minutos.`;
    if (multi) {
        return `${getSubjectLabel(subject)} tem ${plural(available)} nas edições disponíveis. Serão sorteadas ${plural(count)}: ${pace}`;
    }
    return `${getSubjectLabel(subject)} tem ${plural(count)} nesta edição: ${pace}`;
}

const minutesValue = (minutes: number | null) => (minutes === null ? 'none' : String(minutes));

type SubjectsState = { status: 'loading' } | { status: 'ready'; subjects: string[]; counts: Record<string, number> } | { status: 'error' };
type ReviewState =
    | { status: 'anonymous' }
    | { status: 'loading' }
    | { status: 'ready'; data: PendingErrorsResponse }
    | { status: 'error'; message: string };

export function StartForm({ mode }: { mode: SimulationMode }) {
    const { user } = useAuth();
    const notify = useToast();
    const startExam = useStartExam();
    const [edition, setEdition] = useState(mode === 'subject' ? MULTI_EDITION : LATEST_EDITION);
    const [subjectSize, setSubjectSize] = useState('20');
    const [params] = useSearchParams();
    // As páginas estáticas de matéria (/materias/<slug>) linkam para /?modo=materia&materia=<chave>.
    const [subject, setSubject] = useState(() => (mode === 'subject' ? normalizeSubject(params.get('materia') ?? '') : ''));
    const [timer, setTimer] = useState(() => minutesValue(getTimerOptions(mode)[0].minutes));
    const [reviewSubject, setReviewSubject] = useState('');
    const [reviewSize, setReviewSize] = useState('20');
    const [subjects, setSubjects] = useState<SubjectsState>({ status: 'loading' });
    const [review, setReview] = useState<ReviewState>({ status: 'loading' });
    const [starting, setStarting] = useState(false);

    const multi = mode === 'subject' && isMultiEdition(edition);
    const available = mode === 'subject' && subjects.status === 'ready' ? subjects.counts[subject] ?? 0 : 0;
    const chosenSize = subjectSize === 'all' ? null : Number(subjectSize);
    const subjectCount = multi && chosenSize !== null ? Math.min(available, chosenSize) : available;
    const timerOptions = useMemo(() => getTimerOptions(mode, subjectCount), [mode, subjectCount]);

    // Trocar de matéria muda os tempos: se o escolhido sumiu da lista, volta para o primeiro.
    useEffect(() => {
        setTimer(current => (timerOptions.some(option => minutesValue(option.minutes) === current)
            ? current
            : minutesValue(timerOptions[0].minutes)));
    }, [timerOptions]);

    // Ao trocar de modo, volta para o tempo padrão do modo. "Todas as edições"
    // só existe no modo matéria, e é o padrão dele.
    useEffect(() => {
        setTimer(minutesValue(getTimerOptions(mode)[0].minutes));
        setEdition(current => {
            if (mode === 'subject') return MULTI_EDITION;
            return isMultiEdition(current) ? LATEST_EDITION : current;
        });
    }, [mode]);

    useEffect(() => {
        if (mode !== 'subject') return;
        let active = true;
        setSubjects({ status: 'loading' });
        const load = isMultiEdition(edition)
            ? loadEditions(EDICOES).then(banks => {
                const list = getExamSubjects([...banks.values()].flat());
                return { list, count: (item: string) => getSubjectQuestionsAcrossEditions(banks, item).length };
            })
            : loadEditionQuestions(edition).then(questions => ({
                list: getExamSubjects(questions),
                count: (item: string) => getQuestionsForSimulation(questions, 'subject', item).length,
            }));
        load
            .then(({ list, count }) => {
                if (!active) return;
                const counts = Object.fromEntries(list.map(item => [item, count(item)]));
                setSubjects({ status: 'ready', subjects: list, counts });
                setSubject(current => (list.includes(current) ? current : ''));
            })
            .catch((erro: Error) => {
                if (!active) return;
                setSubjects({ status: 'error' });
                notify(erro.message || 'Não foi possível carregar as matérias desta edição.', 'error');
            });
        return () => { active = false; };
    }, [mode, edition, notify]);

    useEffect(() => {
        if (mode !== 'review') return;
        if (!user) {
            setReview({ status: 'anonymous' });
            return;
        }
        let active = true;
        setReview({ status: 'loading' });
        getPendingErrors()
            .then(data => active && setReview({ status: 'ready', data }))
            .catch((erro: Error) => active && setReview({
                status: 'error',
                message: erro.message || 'Não foi possível carregar suas questões erradas.',
            }));
        return () => { active = false; };
    }, [mode, user]);

    const pendingQuestions = review.status === 'ready' ? review.data.questions ?? [] : [];
    const pendingGroups = review.status === 'ready' ? groupPendingSubjects(review.data.subjects) : [];

    const canStart = !starting && (
        mode === 'full'
        || (mode === 'subject' && subjects.status === 'ready' && Boolean(subject))
        || (mode === 'review' && pendingQuestions.length > 0)
    );

    const onStart = async () => {
        setStarting(true);
        try {
            const size = reviewSize === 'all' ? null : Number(reviewSize);
            const isMulti = mode === 'subject' && isMultiEdition(edition);
            await startExam({
                mode,
                edition,
                subject: mode === 'subject' ? subject : mode === 'review' ? reviewSubject || null : null,
                reviewQueue: mode === 'review' ? buildReviewQueue(pendingQuestions, reviewSubject || null, size) : [],
                timerDurationMinutes: timer === 'none' ? null : Number(timer),
                size: isMulti ? chosenSize : null,
            });
        } catch (erro) {
            notify(erro instanceof Error ? erro.message : 'Não foi possível iniciar o simulado.', 'error');
            setStarting(false);
        }
    };

    return (
        <Card className={styles.form} aria-labelledby="start-form-title">
            <h2 id="start-form-title" className="visually-hidden">Configurar simulado</h2>
            <p className={styles.help}>{MODE_HELP[mode]}</p>

            {mode !== 'review' && (
                <div className={styles.fields}>
                    <Select
                        label="Edição da prova"
                        value={edition}
                        onChange={event => setEdition(event.target.value)}
                        options={[
                            ...(mode === 'subject' ? [{ value: MULTI_EDITION, label: ALL_EDITIONS_LABEL }] : []),
                            ...[...EDICOES].reverse().map(ed => ({ value: ed, label: `${ed}º Exame de Ordem Unificado` })),
                        ]}
                    />
                    {mode === 'subject' && (
                        <Select
                            label="Matéria"
                            value={subject}
                            disabled={subjects.status !== 'ready'}
                            onChange={event => setSubject(event.target.value)}
                            options={subjects.status === 'ready'
                                ? [{ value: '', label: 'Selecione uma matéria' }, ...subjects.subjects.map(item => ({ value: item, label: multi ? `${getSubjectLabel(item)} (${subjects.counts[item]})` : getSubjectLabel(item) }))]
                                : [{ value: '', label: subjects.status === 'loading' ? 'Carregando matérias...' : 'Não foi possível carregar as matérias' }]}
                        />
                    )}
                    {multi && (
                        <Select
                            label="Quantidade de questões"
                            value={subjectSize}
                            onChange={event => setSubjectSize(event.target.value)}
                            options={SUBJECT_SIZE_OPTIONS.map(size => ({ value: String(size), label: `Até ${size} questões` }))}
                        />
                    )}
                    <Select
                        label="Tempo do simulado"
                        value={timer}
                        onChange={event => setTimer(event.target.value)}
                        hint={mode === 'full' ? FULL_TIMER_HELP : subjectTimerHelp(subject, subjectCount, available, multi)}
                        options={timerOptions.map(option => ({ value: minutesValue(option.minutes), label: option.label }))}
                    />
                </div>
            )}

            {mode === 'review' && (
                <div className={styles.fields}>
                    <p className={styles.reviewStatus} role="status">
                        {review.status === 'anonymous' && 'Entre na sua conta para revisar as questões que você errou.'}
                        {review.status === 'loading' && 'Carregando suas questões erradas...'}
                        {review.status === 'error' && review.message}
                        {review.status === 'ready' && (pendingQuestions.length === 0
                            ? (review.data.total_pending === 0
                                ? 'Nenhuma questão errada pendente. Faça um simulado logado e seus erros aparecem aqui.'
                                : 'Não foi possível montar a revisão.')
                            : pendingQuestions.length === 1
                                ? 'Você tem 1 questão errada para revisar.'
                                : `Você tem ${pendingQuestions.length.toLocaleString('pt-BR')} questões erradas para revisar.`)}
                    </p>
                    {review.status === 'anonymous' && (
                        <Link className={styles.inlineLink} to="/entrar?next=%2F%3Fmodo%3Drevisao">Entrar na conta</Link>
                    )}
                    {pendingQuestions.length > 0 && (
                        <>
                            <Select
                                label="Matéria"
                                value={reviewSubject}
                                onChange={event => setReviewSubject(event.target.value)}
                                options={[
                                    { value: '', label: `Todas as matérias (${pendingQuestions.length})` },
                                    ...pendingGroups.map(group => ({ value: group.key, label: `${group.label} (${group.pending})` })),
                                ]}
                            />
                            <Select
                                label="Quantidade de questões"
                                value={reviewSize}
                                onChange={event => setReviewSize(event.target.value)}
                                options={REVIEW_SIZE_OPTIONS.map(size => ({
                                    value: size === null ? 'all' : String(size),
                                    label: size === null ? 'Todas as pendentes' : `Até ${size} questões`,
                                }))}
                            />
                        </>
                    )}
                </div>
            )}

            <Button size="lg" block disabled={!canStart} loading={starting} loadingLabel="Carregando questões..." onClick={onStart}>
                {mode === 'review' ? 'Iniciar revisão' : 'Iniciar simulado'}
            </Button>
        </Card>
    );
}
