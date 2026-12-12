import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getAuthorialCatalog, getAuthorialPendingErrors, startAuthorialSession, type AuthorialCatalog, type AuthorialDifficulty, type AuthorialSource } from '@/api/authorial';
import { ApiError } from '@/api/client';
import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { Icon } from '@/components/Icon/Icon';
import { Select } from '@/components/Select/Select';
import { useAuth } from '@/features/auth/AuthContext';
import { AUTHORIAL_NOTICE, DIFFICULTIES, authorialSessionUrl, questionCount } from '@/features/authorial/authorial';
import { readAuthorialDraft, saveAuthorialDraft } from '@/features/authorial/authorialStorage';
import { getSubjectLabel } from '@/features/exam/exam';
import { SectionError, SectionLoading } from '../Account/SectionStatus';
import { useSection } from '../Account/useSection';
import styles from './Authorial.module.css';

const DIFFICULTY_LEVELS = Object.keys(DIFFICULTIES) as AuthorialDifficulty[];
const DIFFICULTY_OPTIONS = [
    { value: '', label: 'Qualquer dificuldade' },
    ...DIFFICULTY_LEVELS.map(value => ({ value, label: DIFFICULTIES[value] })),
];

const MODES = {
    treino: { label: 'Treino por matéria', description: 'Pratique uma disciplina por vez.', icon: 'pencil', path: '/ineditas' },
    inedito: { label: 'Simulado inédito', description: 'Resolva questões autorais de várias matérias.', icon: 'exam', path: '/ineditas?modo=inedito' },
    misto: { label: 'Simulado misto', description: 'Combine questões autorais e oficiais.', icon: 'grid', path: '/ineditas?modo=misto' },
    revisao: { label: 'Revisar erros', description: 'Refaça as questões autorais que errou.', icon: 'review', path: '/ineditas?modo=revisao' },
} as const;

type SetupMode = keyof typeof MODES;

function setupMode(value: string | null): SetupMode {
    return value === 'inedito' || value === 'misto' || value === 'revisao' ? value : 'treino';
}

const SOURCE_OPTIONS = [
    { value: 'authorial', label: 'Somente questões autorais' },
    { value: 'mixed', label: 'Questões autorais e oficiais' },
];

function quantityOptions(max: number, min: number) {
    const upper = Math.min(max, 80);
    return Array.from({ length: Math.max(0, upper - min + 1) }, (_, i) => {
        const value = String(i + min);
        return { value, label: value };
    });
}

function countAuthorial(subject: AuthorialCatalog['subjects'][number], difficulty: AuthorialDifficulty | '') {
    return difficulty ? subject[difficulty] : subject.facil + subject.media + subject.dificil;
}

function mixedCounts(authorial: number, official: number, separator = ' · ') {
    const authorialLabel = `${authorial} ${authorial === 1 ? 'autoral' : 'autorais'}`;
    const officialLabel = `${official} ${official === 1 ? 'oficial' : 'oficiais'}`;
    return authorialLabel + separator + officialLabel;
}

function CatalogStats({ catalog }: { catalog: AuthorialCatalog }) {
    const subjects = catalog.subjects.filter(subject => countAuthorial(subject, '') > 0).length;
    const levels = DIFFICULTY_LEVELS.filter(level => catalog.subjects.some(subject => subject[level] > 0)).length;

    return (
        <dl className={styles.catalog} aria-label="Acervo de questões autorais">
            {[
                { label: 'Questões autorais', total: catalog.total },
                { label: 'Matérias disponíveis', total: subjects },
                { label: 'Níveis de dificuldade', total: levels },
            ].map(({ label, total }) => (
                <div key={label}>
                    <dt>{label}</dt>
                    <dd>{total.toLocaleString('pt-BR')}</dd>
                </div>
            ))}
        </dl>
    );
}

function SetupForm({ mode, catalog, pending = 0 }: { mode: SetupMode; catalog?: AuthorialCatalog; pending?: number }) {
    const { user, syncFromStorage } = useAuth();
    const navigate = useNavigate();
    const confirm = useConfirm();
    const active = useRef(true);
    const [subject, setSubject] = useState('');
    const [subjects, setSubjects] = useState<string[]>([]);
    const [difficulty, setDifficulty] = useState<AuthorialDifficulty | ''>('');
    const [source, setSource] = useState<AuthorialSource>('authorial');
    const [quantity, setQuantity] = useState(10);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState('');
    const review = mode === 'revisao';
    const training = mode === 'treino';
    const mixed = mode === 'misto' || (training && source === 'mixed');

    useEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);

    const authorialBySubject = new Map(catalog?.subjects.map(item => [item.subject, countAuthorial(item, difficulty)]));
    const officialBySubject = new Map(catalog?.official_subjects.map(item => [item.subject, item.total]));
    const subjectKeys = new Set(authorialBySubject.keys());
    if (mode === 'misto') officialBySubject.forEach((_, key) => subjectKeys.add(key));
    const subjectOptions = [...subjectKeys]
        .map(value => ({
            value,
            label: getSubjectLabel(value),
            authorial: authorialBySubject.get(value) ?? 0,
            official: officialBySubject.get(value) ?? 0,
        }))
        .sort((first, second) => first.label.localeCompare(second.label, 'pt-BR'));
    const selectedSubject = training ? (subject || subjectOptions[0]?.value) : undefined;
    const includedSubjects = training ? [selectedSubject] : subjects;
    const matching = subjectOptions.filter(item => includedSubjects.length === 0 || includedSubjects.includes(item.value));
    const authorialCount = matching.reduce((sum, item) => sum + item.authorial, 0);
    const officialCount = matching.reduce((sum, item) => sum + item.official, 0);
    const max = review ? pending
        : mixed ? (authorialCount && officialCount ? authorialCount + officialCount : 0)
            : authorialCount;
    const min = mixed ? 2 : 1;
    const sizes = quantityOptions(max, min);
    const selectedQuantity = Math.max(min, Math.min(quantity, max, 80));
    const summary = review
        ? (pending ? questionCount(pending) + ' para revisar.' : 'Nenhum erro em questões autorais pendente.')
        : mixed
            ? `${mixedCounts(authorialCount, officialCount, ' e ')} disponíveis.`
            : `${questionCount(authorialCount)} ${authorialCount === 1 ? 'disponível' : 'disponíveis'}.`;

    const start = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (starting || sizes.length === 0) return;
        setError('');
        setStarting(true);
        try {
            if (readAuthorialDraft(user) && !await confirm({
                title: 'Iniciar outra sessão?',
                message: 'O progresso local da sessão em andamento será substituído se a nova sessão for iniciada.',
                confirmLabel: 'Iniciar nova sessão',
                cancelLabel: 'Manter sessão atual',
            })) return;
            if (!active.current) return;
            const session = await startAuthorialSession({
                mode: review ? 'review' : training ? 'training' : 'simulation',
                source: mixed ? 'mixed' : 'authorial',
                quantity: selectedQuantity,
                subject: selectedSubject,
                ...(subjects.length > 0 ? { subjects } : {}),
                difficulty: !review && difficulty ? difficulty : undefined,
            });
            if (!active.current) return;
            saveAuthorialDraft(user, { id: session.id, index: 0, answers: {} });
            navigate(authorialSessionUrl(session.id));
        } catch (failure) {
            if (!active.current) return;
            if (failure instanceof ApiError && failure.status === 401) syncFromStorage();
            setError(failure instanceof Error ? failure.message : 'Não foi possível iniciar a sessão.');
        } finally {
            if (active.current) setStarting(false);
        }
    };

    return (
        <Card className={styles.setup} aria-labelledby="authorial-setup-title">
            <h2 id="authorial-setup-title">{MODES[mode].label}</h2>
            <form className={styles.form} onSubmit={start}>
                <fieldset className={styles.fields} disabled={starting}>
                    <legend className="visually-hidden">Opções da sessão</legend>
                    {training && (
                        <>
                            <Select label="Matéria" options={subjectOptions.map(({ value, label, authorial, official }) => ({
                                value,
                                label: `${label} (${mixed ? mixedCounts(authorial, official) : authorial})`,
                            }))} value={selectedSubject ?? ''} onChange={event => setSubject(event.target.value)} />
                            <Select label="Origem das questões" options={SOURCE_OPTIONS} value={source} onChange={event => setSource(event.target.value as AuthorialSource)} />
                        </>
                    )}
                    {!review && <Select label="Dificuldade das autorais" options={DIFFICULTY_OPTIONS} value={difficulty} onChange={event => setDifficulty(event.target.value as AuthorialDifficulty | '')} />}
                    {sizes.length > 0 && (
                        <Select label="Quantidade de questões" options={sizes} value={String(selectedQuantity)} onChange={event => setQuantity(Number(event.target.value))} />
                    )}
                    {!training && !review && (
                        <details className={styles.subjectFilter}>
                            <summary>{subjects.length ? `Matérias selecionadas (${subjects.length})` : 'Matérias (todas)'}</summary>
                            <div className={styles.subjectTools}>
                                <p className={styles.muted}>Sem seleção, o simulado inclui todas as matérias.</p>
                                <div className={styles.bulkActions}>
                                    <Button variant="ghost" disabled={subjects.length === subjectOptions.length}
                                        onClick={() => setSubjects(subjectOptions.map(({ value }) => value))}>Selecionar todas</Button>
                                    <Button variant="ghost" disabled={subjects.length === 0}
                                        onClick={() => setSubjects([])}>Limpar seleção</Button>
                                </div>
                            </div>
                            <fieldset className={styles.subjectList}>
                                <legend className="visually-hidden">Matérias do simulado</legend>
                                {subjectOptions.map(({ label, value, authorial, official }) => (
                                    <label key={value}>
                                        <input type="checkbox" checked={subjects.includes(value)}
                                            aria-labelledby={`authorial-subject-${value}`} aria-describedby={`authorial-count-${value}`}
                                            onChange={event => {
                                                const checked = event.target.checked;
                                                setSubjects(previous => checked ? [...previous, value] : previous.filter(item => item !== value));
                                            }} />
                                        <span>
                                            <span className={styles.subjectName} id={`authorial-subject-${value}`}>{label}</span>
                                            <span className={styles.subjectCount} id={`authorial-count-${value}`}>
                                                {mixed ? mixedCounts(authorial, official) : questionCount(authorial)}
                                            </span>
                                        </span>
                                    </label>
                                ))}
                            </fieldset>
                        </details>
                    )}
                </fieldset>
                {error && <p className={styles.error} role="alert">{error}</p>}
                <div className={styles.setupFooter}>
                    <div role="status">
                        <p className={styles.availability}>{summary}</p>
                        {mixed && max === 0 && <p className={styles.muted}>Selecione filtros com questões das duas origens.</p>}
                    </div>
                    <Button type="submit" disabled={sizes.length === 0} loading={starting} loadingLabel="Montando sessão...">
                        {review ? 'Iniciar revisão' : training ? 'Iniciar treino' : 'Iniciar simulado'}
                    </Button>
                </div>
            </form>
        </Card>
    );
}

function ReviewSetup() {
    const [state, retry] = useSection(getAuthorialPendingErrors);
    if (state.status === 'loading') return <SectionLoading text="Carregando a revisão..." />;
    if (state.status === 'error') return <SectionError message={state.message} onRetry={retry} />;
    return <SetupForm mode="revisao" pending={state.data.total_pending} />;
}

export default function AuthorialSetup() {
    const { user } = useAuth();
    const [params] = useSearchParams();
    const mode = setupMode(params.get('modo'));
    const review = mode === 'revisao';
    const [catalog, retry] = useSection(getAuthorialCatalog);
    const active = readAuthorialDraft(user);
    const route = MODES[mode].path;
    const owner = user?.sessionId ?? user?.identity;

    return (
        <div className={styles.setupPage}>
            <header className={styles.header}>
                <h1>Questões inéditas</h1>
                <p>{AUTHORIAL_NOTICE}</p>
            </header>
            {catalog.status === 'ready' && <CatalogStats catalog={catalog.data} />}
            {active && (
                <Card className={styles.resume} aria-label="Sessão em andamento">
                    <p>Sessão em andamento</p>
                    <Link className={styles.primaryLink} to={authorialSessionUrl(active.id)}>Continuar sessão</Link>
                </Card>
            )}
            <nav aria-label="Opções de questões inéditas" className={styles.modeGrid}>
                {Object.entries(MODES).map(([key, { path, label, description, icon }]) => (
                    <Link key={key} className={styles.modeCard} to={path} aria-current={route === path ? 'page' : undefined}
                        aria-labelledby={`authorial-mode-${key}`} aria-describedby={`authorial-description-${key}`}>
                        <span className={styles.modeHeading}>
                            <Icon name={icon} />
                            <span id={`authorial-mode-${key}`}>{label}</span>
                            {route === path && <Icon name="check" size={16} />}
                        </span>
                        <span className={styles.modeDescription} id={`authorial-description-${key}`}>{description}</span>
                    </Link>
                ))}
            </nav>
            {user ? (
                <>
                    {review ? <ReviewSetup key={owner} /> : (
                        catalog.status === 'loading' ? <SectionLoading text="Carregando o acervo..." />
                            : catalog.status === 'error' ? <SectionError message={catalog.message} onRetry={retry} />
                                : catalog.data.total > 0 ? <SetupForm key={owner + ':' + mode} mode={mode} catalog={catalog.data} />
                                    : <Card><p role="status">Nenhuma questão autoral disponível no momento.</p></Card>
                    )}
                </>
            ) : (
                <Card className={styles.setup}>
                    <h2>{MODES[mode].label}</h2>
                    <p className={styles.muted}>Entre para responder, consultar os gabaritos e acompanhar seu desempenho.</p>
                    <div className={styles.actions}>
                        <Link className={styles.primaryLink} to={'/entrar?next=' + encodeURIComponent(route)}><Icon name="lock" /> Entrar na minha conta</Link>
                    </div>
                </Card>
            )}
        </div>
    );
}
