import type { ReactNode } from 'react';
import styles from './Account.module.css';

/** Bloco de configuração: título e explicação à esquerda, conteúdo em um cartão à direita. */
export function SettingsGroup({ id, title, description, children }: { id: string; title: string; description: ReactNode; children: ReactNode }) {
    return (
        <section className={styles.group} aria-labelledby={id}>
            <div className={styles.groupIntro}>
                <h2 id={id} className={styles.groupTitle}>{title}</h2>
                <p className={styles.groupDescription}>{description}</p>
            </div>
            <div className={styles.groupBody}>{children}</div>
        </section>
    );
}
