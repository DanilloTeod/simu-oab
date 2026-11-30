import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
    as?: 'section' | 'div' | 'article';
    padded?: boolean;
}

export function Card({ as: Tag = 'section', padded = true, className, ...rest }: CardProps) {
    return <Tag className={[styles.card, padded && styles.padded, className].filter(Boolean).join(' ')} {...rest} />;
}
