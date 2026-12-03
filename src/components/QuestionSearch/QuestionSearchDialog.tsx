import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { loadEditionQuestions } from '@/api/questions';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { QuestionReview } from '@/components/QuestionReview/QuestionReview';
import { Statement } from '@/components/Statement/Statement';
import { editionLabel, getSubjectLabel } from '@/features/exam/exam';
import { MAX_RESULTS, searchQuestions, type SearchItem } from '@/features/search/questionSearch';
import { loadSearchIndex } from '@/features/search/searchIndex';
import { OPTIONS, type Option, type Question } from '@/types/question';
import styles from './QuestionSearch.module.css';

const EXAMPLES = ['41 37', 'usucapião', 'processual penal', '47 ética'];

// A última busca continua lá quando a janela é aberta de novo.
let lastQuery = '';

interface Target {
    edition: string;
    id: number;
}

/**
 * Busca de questões: pelo número ("37"), edição e número ("41 37"), matéria ou trecho do
 * enunciado. Ao escolher um resultado, a questão abre na própria janela com o gabarito comentado.
 */
export function QuestionSearchDialog({ onClose }: { onClose(): void }) {
    const titleId = useId();
    const listId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);

    const [items, setItems] = useState<SearchItem[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [query, setQuery] = useState(lastQuery);
    const deferredQuery = useDeferredValue(query);
    const [active, setActive] = useState(0);
    const [target, setTarget] = useState<Target | null>(null);

    useEffect(() => {
        let alive = true;
        loadSearchIndex()
            .then(loaded => alive && setItems(loaded))
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        lastQuery = query;
    }, [query]);

    // Foco no campo, página de trás parada, e o foco volta para o botão ao fechar.
    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        inputRef.current?.focus();
        inputRef.current?.select();
        return () => {
            document.body.style.overflow = previousOverflow;
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    const { results, total } = useMemo(() => (items ? searchQuestions(items, deferredQuery) : { results: [], total: 0 }), [items, deferredQuery]);

    useEffect(() => {
        setActive(0);
    }, [deferredQuery]);

    useEffect(() => {
        listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
    }, [active]);

    const backToResults = () => setTarget(null);

    // Ao voltar da questão para os resultados, o foco volta para o campo (Esc de novo fecha).
    const [visited, setVisited] = useState(false);
    useEffect(() => {
        if (target) setVisited(true);
        else if (visited) inputRef.current?.focus();
    }, [target, visited]);

    const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (!results.length) return;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive(index => Math.min(results.length - 1, index + 1));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive(index => Math.max(0, index - 1));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const chosen = results[active]?.item;
            if (chosen) setTarget({ edition: chosen.edition, id: chosen.id });
        }
    };

    // Esc volta da questão para os resultados, e dos resultados fecha. Tab fica dentro da janela.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            if (target) backToResults();
            else onClose();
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

    const hasQuery = query.trim().length > 0;

    return createPortal(
        <div className={styles.backdrop} onMouseDown={event => event.target === event.currentTarget && onClose()}>
            <div ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown}>
                <h2 id={titleId} className="visually-hidden">Buscar questões</h2>
                {target ? (
                    <QuestionView key={`${target.edition}-${target.id}`} target={target} onBack={backToResults} onGo={setTarget} onClose={onClose} />
                ) : (
                    <>
                        <div className={styles.searchBar}>
                            <Icon name="search" />
                            <input
                                ref={inputRef}
                                className={styles.input}
                                type="search"
                                inputMode="search"
                                enterKeyHint="search"
                                autoComplete="off"
                                spellCheck={false}
                                placeholder="Número, edição, matéria ou trecho do enunciado"
                                aria-label="Buscar questões"
                                role="combobox"
                                aria-expanded={results.length > 0}
                                aria-controls={listId}
                                aria-autocomplete="list"
                                aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                                onKeyDown={onInputKeyDown}
                            />
                            <button type="button" className={styles.close} aria-label="Fechar" onClick={onClose}>
                                <Icon name="x" />
                            </button>
                        </div>

                        <div className={styles.body}>
                            {failed ? (
                                <p className={styles.empty}>Não foi possível carregar a busca. Confira sua conexão e tente de novo.</p>
                            ) : !hasQuery ? (
                                <div className={styles.tips}>
                                    <p>Procure uma questão de qualquer edição:</p>
                                    <ul>
                                        <li><strong>41 37</strong> para a questão 37 do 41º Exame</li>
                                        <li><strong>37</strong> para a questão 37 de todas as edições</li>
                                        <li>um trecho do enunciado ou o nome da matéria</li>
                                    </ul>
                                    <div className={styles.examples}>
                                        {EXAMPLES.map(example => (
                                            <button key={example} type="button" className={styles.example} onClick={() => {
                                                setQuery(example);
                                                inputRef.current?.focus();
                                            }}>
                                                {example}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : !items ? (
                                <p className={styles.empty} role="status">Carregando as questões…</p>
                            ) : (
                                <>
                                    <p className={styles.count} role="status">
                                        {results.length === 0
                                            ? 'Nenhuma questão encontrada.'
                                            : total > MAX_RESULTS
                                                ? `${total} questões encontradas. Mostrando as ${MAX_RESULTS} primeiras: escreva mais para filtrar.`
                                                : `${results.length} ${results.length === 1 ? 'questão encontrada' : 'questões encontradas'}`}
                                    </p>
                                    <ul ref={listRef} id={listId} className={styles.results} role="listbox" aria-label="Resultados">
                                        {results.map(({ item, snippet }, index) => (
                                            <li
                                                key={`${item.edition}-${item.id}`}
                                                id={`${listId}-${index}`}
                                                data-index={index}
                                                role="option"
                                                aria-selected={index === active}
                                                className={`${styles.result} ${index === active ? styles.resultActive : ''}`}
                                                onMouseMove={() => index !== active && setActive(index)}
                                                onClick={() => setTarget({ edition: item.edition, id: item.id })}
                                            >
                                                <span className={styles.resultHead}>
                                                    <strong>{editionLabel(item.edition)} · Questão {item.id}</strong>
                                                    <span className={styles.subject}>{item.subjectLabel}</span>
                                                </span>
                                                <span className={styles.snippet}>
                                                    {snippet.map((part, partIndex) => (part.match ? <mark key={partIndex}>{part.text}</mark> : part.text))}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                        </div>
                        <footer className={styles.hints} aria-hidden="true">
                            <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
                            <span><kbd>Enter</kbd> abrir</span>
                            <span><kbd>Esc</kbd> fechar</span>
                        </footer>
                    </>
                )}
            </div>
        </div>,
        document.body,
    );
}

interface ViewProps {
    target: Target;
    onBack(): void;
    onGo(target: Target): void;
    onClose(): void;
}

/** A questão escolhida: o aluno pode tentar responder antes de ver o gabarito comentado. */
function QuestionView({ target, onBack, onGo, onClose }: ViewProps) {
    const [questions, setQuestions] = useState<Question[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [answer, setAnswer] = useState<Option | undefined>();
    const [revealed, setRevealed] = useState(false);
    const backRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        let alive = true;
        loadEditionQuestions(target.edition)
            .then(loaded => alive && setQuestions(loaded))
            .catch(() => alive && setFailed(true));
        backRef.current?.focus();
        return () => {
            alive = false;
        };
    }, [target.edition]);

    const index = questions?.findIndex(question => question.id === target.id) ?? -1;
    const question = index >= 0 ? questions![index] : undefined;
    const previous = index > 0 ? questions![index - 1] : undefined;
    const next = questions && index >= 0 && index < questions.length - 1 ? questions[index + 1] : undefined;
    const heading = `Questão ${target.id}`;
    const meta = `${editionLabel(target.edition)} OAB · ${getSubjectLabel(question?.materia)}`;

    const choose = (option: Option) => {
        setAnswer(option);
        setRevealed(true);
    };

    return (
        <>
            <header className={styles.viewHeader}>
                <button ref={backRef} type="button" className={styles.back} onClick={onBack}>
                    <Icon name="chevron-left" /> Resultados
                </button>
                <button type="button" className={styles.close} aria-label="Fechar" onClick={onClose}>
                    <Icon name="x" />
                </button>
            </header>
            <div className={styles.body}>
                {failed ? (
                    <p className={styles.empty}>Não foi possível carregar esta questão. Confira sua conexão e tente de novo.</p>
                ) : !questions ? (
                    <p className={styles.empty} role="status">Carregando a questão…</p>
                ) : !question ? (
                    <p className={styles.empty}>Questão não encontrada.</p>
                ) : revealed ? (
                    <QuestionReview heading={heading} meta={meta} question={question} answer={answer} hideStatus={!answer} />
                ) : (
                    <article className={styles.question}>
                        <h3 className={styles.questionTitle}>{heading}</h3>
                        <p className={styles.questionMeta}>{meta}</p>
                        <Statement text={question.enunciado} />
                        <p className={styles.tryHint}>Tente responder antes de ver o gabarito:</p>
                        <div className={styles.options}>
                            {OPTIONS.map(option => (
                                <button key={option} type="button" className={styles.option} onClick={() => choose(option)}>
                                    <span className={styles.letter}>{option.toUpperCase()}</span>
                                    <span>{question.alternativas[option]}</span>
                                </button>
                            ))}
                        </div>
                        <Button variant="secondary" onClick={() => setRevealed(true)}>Ver gabarito comentado</Button>
                    </article>
                )}
            </div>
            <footer className={styles.footer}>
                <Button variant="secondary" disabled={!previous} onClick={() => previous && onGo({ edition: target.edition, id: previous.id })}>
                    <Icon name="chevron-left" /> Anterior
                </Button>
                <Button variant="secondary" aria-label="Próxima" disabled={!next} onClick={() => next && onGo({ edition: target.edition, id: next.id })}>
                    Próxima <Icon name="chevron-right" />
                </Button>
            </footer>
        </>
    );
}
