import { useCallback, useMemo, useRef, useState } from 'react';
import { getHistory } from '@/api/exams';
import { loadEditionQuestions } from '@/api/questions';
import type { HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { QuestionReview, reviewOutcome } from '@/components/QuestionReview/QuestionReview';
import { ReviewMap, useReviewNavigation } from '@/components/ReviewMap/ReviewMap';
import { editionLabel, getSubjectLabel, isMultiEdition } from '@/features/exam/exam';
import type { Question } from '@/types/question';
import styles from './Account.module.css';
import { answerEdition, findAnswerQuestion, formatDate, runEditions } from './format';
import { PanelHeading, SectionError, SectionLoading } from './SectionStatus';
import { useSection } from './useSection';
import { useOutbox } from '@/features/outbox/OutboxContext';

async function loadQuestionBanks(items: HistoryItem[]): Promise<Map<string, Question[]>> {
    const editions = [...new Set(items.flatMap(runEditions))];
    // Uma edição que falha não impede o resto do histórico: só fica sem enunciado.
    const banks = await Promise.all(editions.map(async edition => {
        const questions = await loadEditionQuestions(edition).catch(() => [] as Question[]);
        return [edition, questions] as const;
    }));
    return new Map(banks);
}

function subjectsOf(item: HistoryItem): string {
    const subjects = [...new Set(item.answers.map(answer => answer.subject).filter(Boolean))];
    return subjects.length ? subjects.map(getSubjectLabel).join(' · ') : 'Matéria não identificada';
}

/** Revisão de um simulado salvo: uma questão por vez e o mapa da prova ao lado, como no simulado. */
function RunReview({ item, banks }: { item: HistoryItem; banks: Map<string, Question[]> }) {
    const questions = useMemo(() => item.answers.map(answer => findAnswerQuestion(item, answer, banks)), [item, banks]);
    const outcomes = useMemo(
        () => item.answers.map((answer, index) => reviewOutcome(questions[index], answer.selected_option, answer.is_correct)),
        [item, questions],
    );
    const nav = useReviewNavigation(outcomes);
    const detailRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<HTMLElement>(null);
    const go = (index: number | undefined) => {
        if (index === undefined) return;
        nav.select(index);
        // Questões longas: ao trocar, volta para o começo da questão se ele saiu da tela.
        const top = detailRef.current?.getBoundingClientRect().top;
        if (top !== undefined && (top < 0 || top > window.innerHeight * 0.6)) {
            detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }
    };
    const { current } = nav;
    const answer = current === undefined ? undefined : item.answers[current];

    return (
        <div className={styles.review}>
            <aside ref={mapRef} className={styles.reviewMap}>
                <ReviewMap
                    outcomes={outcomes}
                    visible={nav.visible}
                    current={current}
                    onGo={go}
                    onlyErrors={nav.onlyErrors}
                    onOnlyErrorsChange={nav.setOnlyErrors}
                />
            </aside>
            {current !== undefined && answer && (
                <div ref={detailRef} className={styles.reviewDetail}>
                    <QuestionReview
                        heading={`Questão ${current + 1} de ${item.answers.length}`}
                        question={questions[current]}
                        answer={answer.selected_option}
                        savedCorrect={answer.is_correct}
                        meta={`${editionLabel(answerEdition(item, answer))} OAB · Questão original ${answer.question_id} · ${getSubjectLabel(answer.subject)}`}
                    />
                    <div className={styles.reviewNav}>
                        <Button variant="secondary" disabled={nav.previous === undefined} onClick={() => go(nav.previous)}>
                            <Icon name="chevron-left" /> Anterior
                        </Button>
                        <Button
                            variant="secondary"
                            className={styles.reviewMapJump}
                            onClick={() => mapRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })}
                        >
                            Mapa
                        </Button>
                        <Button variant="secondary" aria-label="Próxima" disabled={nav.next === undefined} onClick={() => go(nav.next)}>
                            Próxima <Icon name="chevron-right" />
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}

function HistoryRun({ item, banks }: { item: HistoryItem; banks: Map<string, Question[]> }) {
    const [open, setOpen] = useState(false);
    const contentId = `history-run-${item.id}`;
    return (
        <li className={styles.run}>
            <button type="button" className={styles.runSummary} aria-expanded={open} aria-controls={contentId} onClick={() => setOpen(value => !value)}>
                <span className={styles.runMain}>
                    <span className={styles.runLabel}>Simulado {item.id}</span>
                    <span className={styles.runTitle}>{isMultiEdition(item.edition) ? 'Treino com várias edições' : `${item.edition}º Exame de Ordem`}</span>
                    <span className={styles.runMeta}>{subjectsOf(item)}</span>
                    <span className={styles.runMeta}>{formatDate(item.submitted_at)}</span>
                </span>
                <span className={styles.runScore}>
                    <strong>{item.score} / {item.total_questions}</strong>
                    <span>acertos</span>
                    <span className={styles.runToggle}>{open ? 'Ocultar questões' : 'Ver questões'}</span>
                </span>
            </button>
            {open && (
                <div id={contentId} className={styles.runContent}>
                    {item.answers.length === 0
                        ? <p className={styles.muted}>Este simulado não possui respostas registradas.</p>
                        : <RunReview item={item} banks={banks} />}
                </div>
            )}
        </li>
    );
}

export default function History() {
    const [page, setPage] = useState(1);
    // Recarrega quando um simulado guardado na fila do navegador é salvo depois.
    const { savedVersion } = useOutbox();
    const load = useCallback(async () => {
        void savedVersion;
        const result = await getHistory(page);
        return { ...result, banks: await loadQuestionBanks(result.items) };
    }, [page, savedVersion]);
    const [state, retry] = useSection(load);

    if (state.status === 'loading') return <SectionLoading text="Carregando seu histórico..." />;
    if (state.status === 'error') return <SectionError message={state.message} onRetry={retry} />;

    const { items, total, totalPages, banks } = state.data;
    const goTo = (next: number) => {
        setPage(next);
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
    };

    return (
        <>
            <PanelHeading title="Histórico de simulados" subtitle="Seus resultados e a revisão das questões respondidas.">
                <span className={styles.count}>{total} {total === 1 ? 'simulado' : 'simulados'}</span>
            </PanelHeading>
            {items.length === 0 ? (
                <div className={styles.empty}>
                    <strong>Nenhum simulado salvo ainda.</strong>
                    <p>Quando você concluir um simulado conectado à sua conta, ele aparecerá aqui.</p>
                </div>
            ) : (
                <ul className={styles.runs}>
                    {items.map(item => <HistoryRun key={item.id} item={item} banks={banks} />)}
                </ul>
            )}
            {totalPages > 1 && (
                <nav className={styles.pagination} aria-label="Paginação do histórico">
                    <Button variant="secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}>← Anterior</Button>
                    <span>Página {page} de {totalPages}</span>
                    <Button variant="secondary" disabled={page >= totalPages} onClick={() => goTo(page + 1)}>Próxima →</Button>
                </nav>
            )}
        </>
    );
}
