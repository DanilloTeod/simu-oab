import styles from './Statement.module.css';
import { splitStatement } from './splitStatement';

/** Enunciado da questão em parágrafos, ocupando a largura do cartão. */
export function Statement({ text, className = '' }: { text: string; className?: string }) {
    return (
        <div className={`${styles.statement} ${className}`} data-testid="statement">
            {splitStatement(text).map((part, index) => <p key={index}>{part}</p>)}
        </div>
    );
}
