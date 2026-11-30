import type { ReactNode } from 'react';
import styles from './Badge.module.css';

export function Badge({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'neutral' }) {
    return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
