import styles from './Statement.module.css';
import { splitStatement } from './statement';

/** Enunciado da questão em parágrafos, com o comando final ("assinale...") em destaque. */
export function Statement({ text, className = '' }: { text: string; className?: string }) {
    return (
        <div className={`${styles.statement} ${className}`} data-testid="statement">
            {splitStatement(text).map((part, index) => (
                <p key={index} className={part.command ? styles.command : undefined}>{part.text}</p>
            ))}
        </div>
    );
}
