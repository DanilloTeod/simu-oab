import { forwardRef, type HTMLAttributes } from 'react';
import styles from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
    as?: 'section' | 'div' | 'article';
    padded?: boolean;
}

export const Card = forwardRef<HTMLElement, CardProps>(function Card(
    { as: Tag = 'section', padded = true, className, ...rest },
    ref,
) {
    return <Tag ref={ref as never} className={[styles.card, padded && styles.padded, className].filter(Boolean).join(' ')} {...rest} />;
});
