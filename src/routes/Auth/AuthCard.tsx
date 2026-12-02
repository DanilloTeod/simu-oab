import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo/Logo';
import styles from './Auth.module.css';

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children?: ReactNode; footer?: ReactNode }) {
    return (
        <section className={styles.card} aria-labelledby="auth-title">
            <Logo size={36} className={styles.brand} />
            <h1 id="auth-title" className={styles.title}>{title}</h1>
            <p className={styles.subtitle}>{subtitle}</p>
            {children}
            {footer && <div className={styles.footer}>{footer}</div>}
        </section>
    );
}

export function FormAlert({ message }: { message?: string }) {
    if (!message) return null;
    return <p className={styles.alert} role="alert">{message}</p>;
}

export function ShowPasswords({ checked, onChange }: { checked: boolean; onChange(checked: boolean): void }) {
    return (
        <label className={styles.toggle}>
            <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
            Mostrar senhas
        </label>
    );
}
