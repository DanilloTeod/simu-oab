import { useMemo, useState } from 'react';
import { OUTCOME_LABEL, type ReviewOutcome } from '@/components/QuestionReview/QuestionReview';
import styles from './ReviewMap.module.css';

interface Props {
    /** Situação de cada questão, na ordem da prova. */
    outcomes: ReviewOutcome[];
    /** Índices mostrados no mapa (todos, ou só os erros quando o filtro está ligado). */
    visible: number[];
    current: number | undefined;
    onGo(index: number): void;
    onlyErrors: boolean;
    onOnlyErrorsChange(value: boolean): void;
    /** Faixa larga e baixa (janela do histórico): números menores, cabeçalho numa linha só. */
    dense?: boolean;
}

const LEGEND: { outcome: ReviewOutcome; label: string }[] = [
    { outcome: 'correct', label: 'Acertou' },
    { outcome: 'wrong', label: 'Errou' },
    { outcome: 'blank', label: 'Em branco' },
    { outcome: 'annulled', label: 'Anulada' },
];

/** Mapa da prova já corrigida: mesma grade do simulado em andamento, colorida por acerto e erro. */
export function ReviewMap({ outcomes, visible, current, onGo, onlyErrors, onOnlyErrorsChange, dense = false }: Props) {
    const correct = outcomes.filter(outcome => outcome === 'correct' || outcome === 'annulled').length;
    const present = new Set(outcomes);
    const filter = (
        <label className={styles.filter}>
            <input type="checkbox" checked={onlyErrors} onChange={event => onOnlyErrorsChange(event.target.checked)} />
            Só erros
        </label>
    );
    return (
        <div className={`${styles.card} ${dense ? styles.dense : ''}`}>
            <div className={styles.header}>
                <h2 className={styles.title}>Mapa da prova</h2>
                {!dense && <span className={styles.count}>{correct} de {outcomes.length} acertos</span>}
                {dense && filter}
            </div>
            {!dense && filter}
            <nav aria-label="Questões da prova">
                <ol className={styles.grid}>
                    {visible.map(index => (
                        <li key={index}>
                            <button
                                type="button"
                                className={`${styles.cell} ${styles[`cell_${outcomes[index]}`]} ${index === current ? styles.cellCurrent : ''}`}
                                aria-label={`Questão ${index + 1}, ${OUTCOME_LABEL[outcomes[index]].toLowerCase()}`}
                                aria-current={index === current ? 'true' : undefined}
                                onClick={() => onGo(index)}
                            >
                                {index + 1}
                            </button>
                        </li>
                    ))}
                </ol>
            </nav>
            {visible.length === 0 && <p className={styles.empty}>Você não errou nenhuma questão.</p>}
            <ul className={styles.legend} aria-hidden="true">
                {LEGEND.filter(item => item.outcome !== 'annulled' || present.has('annulled')).map(item => (
                    <li key={item.outcome}><span className={`${styles.swatch} ${styles[`swatch_${item.outcome}`]}`} />{item.label}</li>
                ))}
            </ul>
        </div>
    );
}

const isError = (outcome: ReviewOutcome) => outcome === 'wrong' || outcome === 'blank';

/** Estado da navegação pela prova corrigida: filtro "Só erros", questão aberta e vizinhas. */
export function useReviewNavigation(outcomes: ReviewOutcome[]) {
    const [onlyErrors, setOnlyErrors] = useState(false);
    const visible = useMemo(
        () => outcomes.flatMap((outcome, index) => (!onlyErrors || isError(outcome) ? [index] : [])),
        [outcomes, onlyErrors],
    );
    const [selected, setSelected] = useState(0);
    // Ao filtrar, a questão aberta passa a ser a primeira que continua na lista.
    const current = visible.includes(selected) ? selected : visible[0];
    const position = current === undefined ? -1 : visible.indexOf(current);
    return {
        onlyErrors,
        setOnlyErrors,
        visible,
        current,
        select: setSelected,
        previous: position > 0 ? visible[position - 1] : undefined,
        next: position >= 0 && position < visible.length - 1 ? visible[position + 1] : undefined,
    };
}
