import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { Icon } from '@/components/Icon/Icon';
import styles from '@/components/Field.module.css';

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    label: string;
    options: SelectOption[];
    hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
    { label, options, hint, id, className, ...rest },
    ref,
) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const hintId = `${selectId}-hint`;
    return (
        <div className={[styles.field, className].filter(Boolean).join(' ')}>
            <label className={styles.label} htmlFor={selectId}>{label}</label>
            <div className={styles.selectWrap}>
                <select ref={ref} id={selectId} className={`${styles.control} ${styles.select}`} aria-describedby={hint ? hintId : undefined} {...rest}>
                    {options.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                </select>
                <Icon name="chevron-down" className={styles.chevron} />
            </div>
            {hint && <p id={hintId} className={styles.hint}>{hint}</p>}
        </div>
    );
});
