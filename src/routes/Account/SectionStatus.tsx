import { Button } from '@/components/Button/Button';
import styles from './Account.module.css';

export function SectionLoading({ text }: { text: string }) {
    return <p className={styles.loading} role="status">{text}</p>;
}

export function SectionError({ message, onRetry }: { message: string; onRetry(): void }) {
    return (
        <div className={styles.error}>
            <h2 className={styles.panelTitle}>Não foi possível carregar esta seção</h2>
            <p role="alert">{message}</p>
            <Button onClick={onRetry}>Tentar novamente</Button>
        </div>
    );
}

export function PanelHeading({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
    return (
        <div className={styles.panelHeading}>
            <div>
                <h2 className={styles.panelTitle}>{title}</h2>
                <p className={styles.subtitle}>{subtitle}</p>
            </div>
            {children}
        </div>
    );
}
