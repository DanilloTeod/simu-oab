import { useCallback, useState } from 'react';
import { getHistory } from '@/api/exams';
import { loadEditionQuestions } from '@/api/questions';
import type { HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { getSubjectLabel, isMultiEdition } from '@/features/exam/exam';
import type { Question } from '@/types/question';
import styles from './Account.module.css';
import { formatDate, runEditions } from './format';
import { RunReviewDialog } from './RunReviewDialog';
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

function runTitle(item: HistoryItem): string {
    return isMultiEdition(item.edition) ? 'Treino com várias edições' : `${item.edition}º Exame de Ordem`;
}

function HistoryRun({ item, banks }: { item: HistoryItem; banks: Map<string, Question[]> }) {
    const [open, setOpen] = useState(false);
    const empty = item.answers.length === 0;
    return (
        <li className={styles.run}>
            <button type="button" className={styles.runSummary} aria-haspopup="dialog" disabled={empty} onClick={() => setOpen(true)}>
                <span className={styles.runMain}>
                    <span className={styles.runLabel}>Simulado {item.id}</span>
                    <span className={styles.runTitle}>{runTitle(item)}</span>
                    <span className={styles.runMeta}>{subjectsOf(item)}</span>
                    <span className={styles.runMeta}>{formatDate(item.submitted_at)}</span>
                </span>
                <span className={styles.runScore}>
                    <strong>{item.score} / {item.total_questions}</strong>
                    <span>acertos</span>
                    <span className={styles.runToggle}>{empty ? 'Sem respostas registradas' : 'Ver questões'}</span>
                </span>
            </button>
            {open && <RunReviewDialog item={item} title={runTitle(item)} banks={banks} onClose={() => setOpen(false)} />}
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
