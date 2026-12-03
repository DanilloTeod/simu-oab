import type { ReactNode } from 'react';
import { getCorrectOption, isQuestionAnnulled } from '@/features/exam/exam';
import { itemStatus, lettersLabel, parseComment, type CommentItem, type CommentText } from '@/features/exam/comment';
import type { Question } from '@/types/question';
import styles from './Comment.module.css';

function TextBlock({ block }: { block: CommentText }) {
    return block.type === 'quote'
        ? <blockquote className={styles.quote}>{block.text}</blockquote>
        : <p className={styles.paragraph}>{block.text}</p>;
}

const STATUS_LABEL = { correct: 'Correta', wrong: 'Incorreta' } as const;

function Item({ item, correct }: { item: CommentItem; correct: string }) {
    const status = itemStatus(item, correct);
    const plural = item.letters.length > 1;
    let label: string;
    if (status === 'correct' || status === 'wrong') label = `${STATUS_LABEL[status]}${plural ? 's' : ''}`;
    else if (status === 'unofficial') label = `Para o curso: ${item.verdict}${plural ? 's' : ''}`;
    else label = item.letters.includes(correct as CommentItem['letters'][number])
        ? `Correta pela FGV (o curso diz ${item.verdict})`
        : `Incorreta pela FGV (o curso diz ${item.verdict})`;
    return (
        <li className={`${styles.item} ${styles[status]}`}>
            <div className={styles.itemHead}>
                <span className={styles.letters}>{plural ? `Alternativas ${lettersLabel(item.letters)}` : `Alternativa ${lettersLabel(item.letters)}`}</span>
                <span className={styles.verdict}>{label}</span>
            </div>
            {item.text && <p className={styles.paragraph}>{item.text}</p>}
            {item.children.map((child, index) => <TextBlock key={index} block={child} />)}
        </li>
    );
}

/**
 * Gabarito comentado: aviso destacado quando o comentário (de um curso preparatório)
 * diverge da FGV ou a questão foi anulada, depois o comentário em parágrafos,
 * citações separadas e as alternativas analisadas em lista.
 */
export function Comment({ question }: { question: Pick<Question, 'comentario' | 'aviso' | 'correta' | 'anulada'> }) {
    const annulled = isQuestionAnnulled(question as Question);
    const correct = getCorrectOption(question as Question);
    const blocks = parseComment(question.comentario);
    const items: CommentItem[] = [];
    const out: ReactNode[] = [];
    const flush = (key: number) => {
        if (items.length === 0) return;
        out.push(<ul key={`list-${key}`} className={styles.list}>{items.splice(0).map((item, index) => <Item key={index} item={item} correct={correct} />)}</ul>);
    };
    blocks.forEach((block, index) => {
        if (block.type === 'item') { items.push(block); return; }
        flush(index);
        out.push(<TextBlock key={index} block={block} />);
    });
    flush(blocks.length);

    return (
        <div className={styles.comment}>
            {question.aviso && (
                <div className={styles.alert} role="note">
                    <p className={styles.alertTitle}>
                        {annulled ? 'Questão anulada pela banca' : `Gabarito oficial da FGV: letra ${correct.toUpperCase()}`}
                    </p>
                    <p className={styles.alertText}>{question.aviso}</p>
                </div>
            )}
            {question.aviso && blocks.length > 0 && <p className={styles.source}>Comentário de um curso preparatório:</p>}
            {blocks.length === 0 ? <p className={styles.paragraph}>Gabarito comentado não disponível.</p> : out}
        </div>
    );
}
