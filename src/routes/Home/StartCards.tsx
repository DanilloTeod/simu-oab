import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EDICOES, MATERIAS } from 'virtual:edicoes';
import { loadEditionQuestions } from '@/api/questions';
import { getPendingErrors } from '@/api/review';
import type { PendingErrorsResponse } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { Icon, type IconName } from '@/components/Icon/Icon';
import { Select } from '@/components/Select/Select';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
    getExamSubjects,
    getQuestionsForSimulation,
    getSubjectLabel,
    getTimerOptions,
    isMultiEdition,
    MULTI_EDITION,
    normalizeSubject,
    proportionalMinutes,
    SUBJECT_SIZE_OPTIONS,
} from '@/features/exam/exam';
import { useStartExam, type StartConfig } from '@/features/exam/useStartExam';
import { buildReviewQueue, groupPendingSubjects, REVIEW_SIZE_OPTIONS } from '@/features/review/review';
import type { SimulationMode } from '@/types/question';
import styles from './Home.module.css';

const LATEST_EDITION = EDICOES.at(-1) ?? '';
const EDITION_OPTIONS = [...EDICOES].reverse().map(ed => ({
    value: ed,
    label: ed === LATEST_EDITION ? `${ed}º Exame (recente)` : `${ed}º Exame`,
}));
const ALL_EDITIONS_LABEL = EDICOES.length > 1
    ? `Todas as edições (${EDICOES[0]}º ao ${LATEST_EDITION}º)`
    : 'Todas as edições';
const FULL_TIMER_HELP = 'A prova oficial tem 80 questões e duração de até 5 horas.';
const MULTI_COUNTS: Record<string, number> = Object.fromEntries(MATERIAS.map(item => [item.key, item.count]));

const plural = (count: number) => (count === 1 ? '1 questão' : `${count} questões`);
const minutesValue = (minutes: number | null) => (minutes === null ? 'none' : String(minutes));
const timerFact = (timer: string) => {
    if (timer === 'none') return 'sem cronômetro';
    const minutes = Number(timer);
    return minutes % 60 === 0 ? `${minutes / 60} ${minutes === 60 ? 'hora' : 'horas'}` : `${minutes} minutos`;
};

function subjectTimerHelp(subject: string, count: number, available: number, multi: boolean) {
    if (!subject || count <= 0) return 'Escolha a matéria para ver o tempo proporcional ao número de questões.';
    const pace = `${proportionalMinutes(count)} minutos no ritmo da prova oficial (5 horas para 80 questões). Você pode somar até 30 minutos.`;
    if (multi) {
        return `${getSubjectLabel(subject)} tem ${plural(available)} nas edições disponíveis. Serão sorteadas ${plural(count)}: ${pace}`;
    }
    return `${getSubjectLabel(subject)} tem ${plural(count)} nesta edição: ${pace}`;
}

/** Inicia o simulado e mostra o erro, se houver. */
function useStarter() {
    const notify = useToast();
    const startExam = useStartExam();
    const [starting, setStarting] = useState(false);
    const start = async (config: StartConfig) => {
        setStarting(true);
        try {
            await startExam(config);
        } catch (erro) {
            notify(erro instanceof Error ? erro.message : 'Não foi possível iniciar o simulado.', 'error');
            setStarting(false);
        }
    };
    return { starting, start };
}

/** Tempo escolhido; volta para o primeiro da lista quando o escolhido deixa de existir. */
function useTimer(options: { minutes: number | null }[]) {
    const [timer, setTimer] = useState(() => minutesValue(options[0].minutes));
    useEffect(() => {
        setTimer(current => (options.some(option => minutesValue(option.minutes) === current)
            ? current
            : minutesValue(options[0].minutes)));
    }, [options]);
    return [timer, setTimer] as const;
}

interface ShellProps {
    id: string;
    icon: IconName;
    title: string;
    text: string;
    facts: string[];
    highlighted: boolean;
    muted?: boolean;
    children: ReactNode;
}

/** Cartão de um tipo de simulado: cabeçalho, campos e o botão próprio no fim. */
function ModeCard({ id, icon, title, text, facts, highlighted, muted, children }: ShellProps) {
    const ref = useRef<HTMLElement>(null);
    // Links como /?modo=materia (páginas de matéria, menu "Revisar erros") levam direto ao cartão.
    useEffect(() => {
        if (highlighted) ref.current?.scrollIntoView?.({ block: 'center' });
    }, [highlighted]);
    return (
        <Card
            ref={ref}
            className={[styles.modeCard, highlighted && styles.modeCardHighlighted, muted && styles.modeCardMuted].filter(Boolean).join(' ')}
            aria-labelledby={`${id}-title`}
        >
            <span className={styles.modeIcon} aria-hidden="true"><Icon name={icon} /></span>
            <h3 id={`${id}-title`} className={styles.modeTitle}>{title}</h3>
            <p className={styles.modeText}>{text}</p>
            {facts.length > 0 && (
                <ul className={styles.facts} aria-label={`Resumo: ${title}`}>
                    {facts.map(fact => <li key={fact}>{fact}</li>)}
                </ul>
            )}
            {children}
        </Card>
    );
}

function MoreOptions({ children }: { children: ReactNode }) {
    return (
        <details className={styles.more}>
            <summary>Mais opções</summary>
            <div className={styles.moreFields}>{children}</div>
        </details>
    );
}

function FullCard({ highlighted }: { highlighted: boolean }) {
    const { starting, start } = useStarter();
    const [edition, setEdition] = useState(LATEST_EDITION);
    const options = useMemo(() => getTimerOptions('full'), []);
    const [timer, setTimer] = useTimer(options);

    return (
        <ModeCard
            id="modo-prova"
            icon="exam"
            title="Prova completa"
            text="As 80 questões de um exame, na ordem original."
            facts={['80 questões', timerFact(timer)]}
            highlighted={highlighted}
        >
            <Select label="Edição da prova" value={edition} onChange={event => setEdition(event.target.value)} options={EDITION_OPTIONS} />
            <MoreOptions>
                <Select
                    label="Tempo do simulado"
                    value={timer}
                    onChange={event => setTimer(event.target.value)}
                    hint={FULL_TIMER_HELP}
                    options={options.map(option => ({ value: minutesValue(option.minutes), label: option.label }))}
                />
            </MoreOptions>
            <Button
                block
                variant="secondary"
                className={styles.cardButton}
                loading={starting}
                loadingLabel="Carregando questões..."
                onClick={() => start({ mode: 'full', edition, subject: null, reviewQueue: [], timerDurationMinutes: timer === 'none' ? null : Number(timer) })}
            >
                Fazer a prova
            </Button>
        </ModeCard>
    );
}

type EditionSubjects = { status: 'loading' } | { status: 'ready'; subjects: string[]; counts: Record<string, number> } | { status: 'error' };

function SubjectCard({ highlighted }: { highlighted: boolean }) {
    const notify = useToast();
    const { starting, start } = useStarter();
    const [params] = useSearchParams();
    const [edition, setEdition] = useState(MULTI_EDITION);
    // As páginas estáticas de matéria (/materias/<slug>) linkam para /?modo=materia&materia=<chave>.
    const wanted = normalizeSubject(params.get('materia') ?? '');
    const [subject, setSubject] = useState(wanted in MULTI_COUNTS ? wanted : '');
    // O link "Treinar <matéria>" da questão de exemplo muda a URL sem remontar o cartão.
    useEffect(() => {
        if (wanted in MULTI_COUNTS) {
            setEdition(MULTI_EDITION);
            setSubject(wanted);
        }
    }, [wanted]);
    const [size, setSize] = useState('20');
    const [single, setSingle] = useState<EditionSubjects>({ status: 'loading' });
    const multi = isMultiEdition(edition);

    // Com todas as edições, as matérias vêm prontas do build. Uma edição só: baixa o arquivo dela.
    useEffect(() => {
        if (multi) return;
        let active = true;
        setSingle({ status: 'loading' });
        loadEditionQuestions(edition)
            .then(questions => {
                if (!active) return;
                const list = getExamSubjects(questions);
                const counts = Object.fromEntries(list.map(item => [item, getQuestionsForSimulation(questions, 'subject', item).length]));
                setSingle({ status: 'ready', subjects: list, counts });
                setSubject(current => (list.includes(current) ? current : ''));
            })
            .catch((erro: Error) => {
                if (!active) return;
                setSingle({ status: 'error' });
                notify(erro.message || 'Não foi possível carregar as matérias desta edição.', 'error');
            });
        return () => { active = false; };
    }, [multi, edition, notify]);

    const ready = multi || single.status === 'ready';
    const subjects = multi ? MATERIAS.map(item => item.key) : single.status === 'ready' ? single.subjects : [];
    const counts = multi ? MULTI_COUNTS : single.status === 'ready' ? single.counts : {};
    const available = counts[subject] ?? 0;
    const chosenSize = size === 'all' ? null : Number(size);
    const count = multi && chosenSize !== null ? Math.min(available, chosenSize) : available;
    const options = useMemo(() => getTimerOptions('subject', count), [count]);
    const [timer, setTimer] = useTimer(options);

    const facts = subject && count > 0
        ? [plural(count), timerFact(timer)]
        : [multi ? 'todas as edições' : `${edition}º Exame`, 'tempo proporcional'];

    return (
        <ModeCard
            id="modo-materia"
            icon="grid"
            title="Por matéria"
            text="Treine uma disciplina, misturando questões de todas as edições."
            facts={facts}
            highlighted={highlighted}
        >
            <Select
                label="Matéria"
                value={subject}
                disabled={!ready}
                onChange={event => setSubject(event.target.value)}
                options={ready
                    ? [{ value: '', label: 'Escolha a matéria' }, ...subjects.map(item => ({ value: item, label: multi ? `${getSubjectLabel(item)} (${counts[item]})` : getSubjectLabel(item) }))]
                    : [{ value: '', label: single.status === 'loading' ? 'Carregando matérias...' : 'Não foi possível carregar as matérias' }]}
            />
            <MoreOptions>
                <Select
                    label="Edição da prova"
                    value={edition}
                    onChange={event => setEdition(event.target.value)}
                    options={[{ value: MULTI_EDITION, label: ALL_EDITIONS_LABEL }, ...EDITION_OPTIONS]}
                />
                {multi && (
                    <Select
                        label="Quantidade de questões"
                        value={size}
                        onChange={event => setSize(event.target.value)}
                        options={SUBJECT_SIZE_OPTIONS.map(item => ({ value: String(item), label: `Até ${item} questões` }))}
                    />
                )}
                <Select
                    label="Tempo do simulado"
                    value={timer}
                    onChange={event => setTimer(event.target.value)}
                    hint={subjectTimerHelp(subject, count, available, multi)}
                    options={options.map(option => ({ value: minutesValue(option.minutes), label: option.label }))}
                />
            </MoreOptions>
            <Button
                block
                variant="secondary"
                className={styles.cardButton}
                disabled={!ready || !subject}
                loading={starting}
                loadingLabel="Carregando questões..."
                onClick={() => start({
                    mode: 'subject',
                    edition,
                    subject,
                    reviewQueue: [],
                    timerDurationMinutes: timer === 'none' ? null : Number(timer),
                    size: multi ? chosenSize : null,
                })}
            >
                Treinar matéria
            </Button>
        </ModeCard>
    );
}

type ReviewState =
    | { status: 'loading' }
    | { status: 'ready'; data: PendingErrorsResponse }
    | { status: 'error'; message: string };

function AuthorialCard() {
    return (
        <ModeCard id="modo-ineditas" icon="pencil" title="Questões inéditas"
            text="Questões autorais para treinar por matéria ou montar um simulado com matérias variadas."
            facts={[]} highlighted={false}
        >
            <Link className={`${styles.secondaryLink} ${styles.cardLink}`} to="/ineditas">
                Explorar questões inéditas
            </Link>
        </ModeCard>
    );
}

const REVIEW_TEXT = 'Refaça as questões oficiais que você errou, começando pelas matérias com menor acerto. Ao acertar, a questão sai da lista.';

function ReviewCard({ highlighted }: { highlighted: boolean }) {
    const { user } = useAuth();
    if (!user) {
        return (
            <ModeCard id="modo-revisao" icon="review" title="Revisar erros" text={REVIEW_TEXT} facts={[]} highlighted={highlighted} muted>
                <p className={styles.cardNote}>
                    <Icon name="lock" /> Com uma conta grátis, as questões que você errar ficam guardadas para revisar depois.
                </p>
                <Link className={`${styles.secondaryLink} ${styles.cardLink}`} to="/entrar?next=%2F%3Fmodo%3Drevisao">
                    Entrar para revisar
                </Link>
                <Link className={styles.panelLink} to="/ineditas?modo=revisao">Revisar questões autorais</Link>
            </ModeCard>
        );
    }
    return <ReviewCardLogged highlighted={highlighted} />;
}

function ReviewCardLogged({ highlighted }: { highlighted: boolean }) {
    const { starting, start } = useStarter();
    const [review, setReview] = useState<ReviewState>({ status: 'loading' });
    const [reviewSubject, setReviewSubject] = useState('');
    const [reviewSize, setReviewSize] = useState('20');

    useEffect(() => {
        let active = true;
        getPendingErrors()
            .then(data => active && setReview({ status: 'ready', data }))
            .catch((erro: Error) => active && setReview({
                status: 'error',
                message: erro.message || 'Não foi possível carregar suas questões erradas.',
            }));
        return () => { active = false; };
    }, []);

    const pending = review.status === 'ready' ? review.data.questions ?? [] : [];
    const groups = review.status === 'ready' ? groupPendingSubjects(review.data.subjects) : [];
    const status = review.status === 'loading'
        ? 'Carregando suas questões erradas...'
        : review.status === 'error'
            ? review.message
            : pending.length === 0
                ? (review.data.total_pending === 0
                    ? 'Nenhuma questão errada pendente. Os erros dos seus simulados aparecem aqui.'
                    : 'Não foi possível montar a revisão.')
                : pending.length === 1
                    ? 'Você tem 1 questão errada para revisar.'
                    : `Você tem ${pending.length.toLocaleString('pt-BR')} questões erradas para revisar.`;

    return (
        <ModeCard
            id="modo-revisao"
            icon="review"
            title="Revisar erros"
            text={REVIEW_TEXT}
            facts={pending.length > 0 ? [`${plural(pending.length)} pendentes`] : []}
            highlighted={highlighted}
        >
            <p className={styles.reviewStatus} role="status">{status}</p>
            {pending.length > 0 && (
                <>
                    <Select
                        label="Matéria"
                        value={reviewSubject}
                        onChange={event => setReviewSubject(event.target.value)}
                        options={[
                            { value: '', label: `Todas as matérias (${pending.length})` },
                            ...groups.map(group => ({ value: group.key, label: `${group.label} (${group.pending})` })),
                        ]}
                    />
                    <MoreOptions>
                        <Select
                            label="Quantidade de questões"
                            value={reviewSize}
                            onChange={event => setReviewSize(event.target.value)}
                            options={REVIEW_SIZE_OPTIONS.map(item => ({
                                value: item === null ? 'all' : String(item),
                                label: item === null ? 'Todas as pendentes' : `Até ${item} questões`,
                            }))}
                        />
                    </MoreOptions>
                </>
            )}
            <Button
                block
                variant="secondary"
                className={styles.cardButton}
                disabled={pending.length === 0}
                loading={starting}
                loadingLabel="Carregando questões..."
                onClick={() => start({
                    mode: 'review',
                    edition: '',
                    subject: reviewSubject || null,
                    reviewQueue: buildReviewQueue(pending, reviewSubject || null, reviewSize === 'all' ? null : Number(reviewSize)),
                    timerDurationMinutes: null,
                })}
            >
                Iniciar revisão
            </Button>
            <Link className={styles.panelLink} to="/ineditas?modo=revisao">Revisar questões autorais</Link>
        </ModeCard>
    );
}

/** Modos disponíveis na página inicial. */
export function StartCards({ highlight }: { highlight: SimulationMode | null }) {
    return (
        <div className={styles.modes}>
            <FullCard highlighted={highlight === 'full'} />
            <SubjectCard highlighted={highlight === 'subject'} />
            <AuthorialCard />
            <ReviewCard highlighted={highlight === 'review'} />
        </div>
    );
}
