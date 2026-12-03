import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { HistoryItem } from '@/api/types';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { QuestionReview, reviewOutcome } from '@/components/QuestionReview/QuestionReview';
import { ReviewMap, useReviewNavigation } from '@/components/ReviewMap/ReviewMap';
import { editionLabel, getSubjectLabel } from '@/features/exam/exam';
import type { Question } from '@/types/question';
import { answerEdition, findAnswerQuestion, formatDate } from './format';
import styles from './RunReviewDialog.module.css';

function scrollTo(target: HTMLElement | null) {
    const body = target?.closest<HTMLElement>('[data-review-body]');
    if (!body || !target) return;
    const offset = target.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
    body.scrollTo?.({ top: Math.max(0, offset - 8), behavior: 'smooth' });
}

const isPhone = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 640px)').matches);

interface Props {
    item: HistoryItem;
    title: string;
    banks: Map<string, Question[]>;
    onClose(): void;
}

/**
 * Revisão de um simulado do histórico numa janela por cima da lista (tela cheia no celular):
 * mapa da prova em cima e a questão na largura toda, uma por vez.
 */
export function RunReviewDialog({ item, title, banks, onClose }: Props) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const detailRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);

    const questions = useMemo(() => item.answers.map(answer => findAnswerQuestion(item, answer, banks)), [item, banks]);
    const outcomes = useMemo(
        () => item.answers.map((answer, index) => reviewOutcome(questions[index], answer.selected_option, answer.is_correct)),
        [item, questions],
    );
    const nav = useReviewNavigation(outcomes);
    // No celular o mapa começa recolhido para a questão aparecer logo; no computador fica sempre aberto.
    const [mapOpen, setMapOpen] = useState(() => !isPhone());
    const { current } = nav;
    const answer = current === undefined ? undefined : item.answers[current];

    // Foco entra na janela, a página de trás não rola, e ao fechar o foco volta para o botão.
    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);


    // Ao trocar de questão, volta para o começo dela (depois que o mapa recolhe, no celular).
    const [scrollRequest, setScrollRequest] = useState(0);
    useEffect(() => {
        if (scrollRequest) scrollTo(detailRef.current);
    }, [scrollRequest]);

    const go = (index: number | undefined) => {
        if (index === undefined) return;
        nav.select(index);
        if (isPhone()) setMapOpen(false);
        setScrollRequest(value => value + 1);
    };

    const showMap = () => {
        setMapOpen(true);
        bodyRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
    };

    // Esc fecha; Tab fica preso dentro da janela.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };

    return createPortal(
        <div className={styles.backdrop} onMouseDown={event => event.target === event.currentTarget && onClose()}>
            <div ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown}>
                <header className={styles.header}>
                    <div className={styles.headerText}>
                        <h2 id={titleId} className={styles.title}>{title}</h2>
                        <p className={styles.meta}>
                            <span>Simulado {item.id}</span>
                            <span>{formatDate(item.submitted_at)}</span>
                            <strong>{item.score} de {item.total_questions} acertos</strong>
                        </p>
                    </div>
                    <button ref={closeRef} type="button" className={styles.close} aria-label="Fechar" onClick={onClose}>
                        <Icon name="x" />
                    </button>
                </header>

                <div ref={bodyRef} className={styles.body} data-review-body>
                    <button
                        type="button"
                        className={styles.mapToggle}
                        aria-expanded={mapOpen}
                        onClick={() => setMapOpen(value => !value)}
                    >
                        <span>Mapa da prova</span>
                        <span className={styles.mapToggleHint}>{mapOpen ? 'Recolher' : 'Ver as questões'}</span>
                    </button>
                    <div className={`${styles.map} ${mapOpen ? styles.mapOpen : ''}`}>
                        <ReviewMap
                            dense
                            outcomes={outcomes}
                            visible={nav.visible}
                            current={current}
                            onGo={go}
                            onlyErrors={nav.onlyErrors}
                            onOnlyErrorsChange={nav.setOnlyErrors}
                        />
                    </div>
                    {current !== undefined && answer && (
                        <div ref={detailRef} className={styles.detail}>
                            <QuestionReview
                                heading={`Questão ${current + 1} de ${item.answers.length}`}
                                question={questions[current]}
                                answer={answer.selected_option}
                                savedCorrect={answer.is_correct}
                                meta={`${editionLabel(answerEdition(item, answer))} OAB · Questão original ${answer.question_id} · ${getSubjectLabel(answer.subject)}`}
                            />
                        </div>
                    )}
                </div>

                <footer className={styles.footer}>
                    <Button variant="secondary" disabled={nav.previous === undefined} onClick={() => go(nav.previous)}>
                        <Icon name="chevron-left" /> Anterior
                    </Button>
                    <button type="button" className={styles.mapJump} onClick={showMap}>
                        Mapa
                    </button>
                    <Button variant="secondary" aria-label="Próxima" disabled={nav.next === undefined} onClick={() => go(nav.next)}>
                        Próxima <Icon name="chevron-right" />
                    </Button>
                </footer>
            </div>
        </div>,
        document.body,
    );
}
