import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import styles from '@/components/Field.module.css';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    error?: string | null;
    hint?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
    { label, error, hint, id, className, ...rest },
    ref,
) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;
    const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

    return (
        <div className={[styles.field, className].filter(Boolean).join(' ')}>
            <label className={styles.label} htmlFor={inputId}>{label}</label>
            <input
                ref={ref}
                id={inputId}
                className={styles.control}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                {...rest}
            />
            {hint && <p id={hintId} className={styles.hint}>{hint}</p>}
            {error && <p id={errorId} className={styles.error}>{error}</p>}
        </div>
    );
});
