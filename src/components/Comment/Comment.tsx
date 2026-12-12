import { getCorrectOption, isQuestionAnnulled } from '@/features/exam/exam';
import { alternativeText, LETTERS, letterStatus, referenceBibliography, referenceUrl, type CommentReference } from '@/features/exam/comment';
import type { Question } from '@/types/question';
import styles from './Comment.module.css';

type CommentQuestion = Pick<Question, 'gabarito' | 'correta' | 'anulada'>;

/** Caixa laranja no topo quando o curso preparatório diverge da FGV ou a questão foi anulada. */
function Divergence({ curso, motivo, correct, annulled }: { curso: string | null; motivo: string; correct: string; annulled: boolean }) {
    return (
        <div className={styles.alert} role="note">
            <p className={styles.alertTitle}>
                {annulled ? 'Atenção: questão anulada pela FGV' : 'Atenção: a FGV e o curso preparatório divergem'}
            </p>
            <div className={styles.cards}>
                <div className={styles.card}>
                    <span className={styles.cardLabel}>Gabarito oficial FGV</span>
                    <strong className={styles.cardValue}>{annulled ? 'Anulada' : `Letra ${correct.toUpperCase()}`}</strong>
                </div>
                <div className={styles.card}>
                    <span className={styles.cardLabel}>Curso preparatório</span>
                    <strong className={styles.cardValue}>{curso ? `Letra ${curso.toUpperCase()}` : annulled ? 'Sem letra' : 'Nenhuma'}</strong>
                </div>
            </div>
            {motivo && <p className={styles.alertText}><strong>Por quê:</strong> {motivo}</p>}
            {!annulled && <p className={styles.alertNote}>A explicação abaixo segue o gabarito oficial da FGV.</p>}
        </div>
    );
}

function References({ items, label }: { items?: CommentReference[]; label: string }) {
    if (!items?.length) return null;
    return (
        <details className={styles.references}>
            <summary>{label} ({items.length})</summary>
            <ul aria-label={label}>
                {items.map((reference, index) => {
                    const url = referenceUrl(reference.url);
                    const bibliography = referenceBibliography(reference);
                    return (
                        <li key={index}>
                            {url ? (
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                    {reference.titulo}<span className="visually-hidden"> (abre em nova aba)</span>
                                </a>
                            ) : <strong>{reference.titulo}</strong>}
                            {bibliography && <p>{bibliography}</p>}
                            {reference.localizadores.length > 0 && <p>{reference.localizadores.join(' · ')}</p>}
                            {reference.trecho && <blockquote className={styles.law}>{reference.trecho}</blockquote>}
                        </li>
                    );
                })}
            </ul>
        </details>
    );
}

export function Comment({ question }: { question: CommentQuestion }) {
    const gabarito = question.gabarito;
    if (!gabarito) return <div className={styles.comment}><p className={styles.paragraph}>Gabarito comentado não disponível.</p></div>;
    const annulled = isQuestionAnnulled(question as Question);
    const correct = getCorrectOption(question as Question);
    const curso = gabarito.divergencia?.curso ?? null;

    return (
        <div className={styles.comment}>
            {gabarito.divergencia && (
                <Divergence curso={curso} motivo={gabarito.divergencia.motivo} correct={correct} annulled={annulled} />
            )}
            <p className={styles.summary}>
                <span className={`${styles.badge} ${annulled ? styles.badgeAnnulled : ''}`}>
                    {annulled ? 'Anulada' : `Resposta: ${correct.toUpperCase()}`}
                </span>
                <span className={styles.summaryText}>{gabarito.resumo}</span>
            </p>
            {gabarito.explicacao && <p className={styles.paragraph}>{gabarito.explicacao}</p>}
            {gabarito.lei && (
                <blockquote className={styles.law}>
                    <span className={styles.lawSource}>{gabarito.lei.fonte}:</span> “{gabarito.lei.texto}”
                </blockquote>
            )}
            <p className={styles.sectionTitle}>Fundamentação das alternativas</p>
            <ul className={styles.list} aria-label="Alternativas">
                {LETTERS.filter(letter => gabarito.alternativas[letter]).map(letter => {
                    const status = letterStatus(letter, correct);
                    const text = alternativeText(gabarito.alternativas[letter]);
                    return (
                        <li key={letter} className={`${styles.item} ${styles[status]}`}>
                            <span className={styles.mark} aria-hidden="true">{status === 'correct' ? '✓' : status === 'wrong' ? '✗' : '–'}</span>
                            <span className={styles.itemBody}>
                                <strong className={styles.letter}>
                                    {letter.toUpperCase()}
                                    <span className="visually-hidden">{status === 'correct' ? ' (correta)' : status === 'wrong' ? ' (incorreta)' : ''}</span>
                                </strong>
                                {text && <span> {text}</span>}
                                {curso === letter && <span className={styles.tag}>o curso marcou esta</span>}
                            </span>
                        </li>
                    );
                })}
            </ul>
            <References items={gabarito.referencias} label="Referências jurídicas e bibliográficas" />
            {gabarito.atualizacao && (
                <aside className={styles.update} aria-label="Atualização posterior à prova">
                    <p className={styles.sectionTitle}>Atualização posterior à prova</p>
                    <p className={styles.paragraph}>{gabarito.atualizacao.texto}</p>
                    <References items={gabarito.atualizacao.referencias} label="Referências da atualização" />
                </aside>
            )}
        </div>
    );
}
