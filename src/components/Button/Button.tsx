import { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: 'md' | 'lg';
    block?: boolean;
    /** Mostra "Aguarde..." (ou loadingLabel) e desabilita o botão. */
    loading?: boolean;
    loadingLabel?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    { variant = 'primary', size = 'md', block = false, loading = false, loadingLabel = 'Aguarde...', className, children, disabled, type = 'button', ...rest },
    ref,
) {
    const classes = [styles.button, styles[variant], styles[size], block && styles.block, className]
        .filter(Boolean)
        .join(' ');
    return (
        <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
            {loading ? loadingLabel : children}
        </button>
    );
});
