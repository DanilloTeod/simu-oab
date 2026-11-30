import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/Button/Button';
import styles from './ConfirmDialog.module.css';

export interface ConfirmOptions {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

interface Pending extends ConfirmOptions {
    resolve(result: boolean): void;
}

const ConfirmContext = createContext<Confirm | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [pending, setPending] = useState<Pending | null>(null);

    const confirm = useCallback<Confirm>(options => new Promise(resolve => {
        setPending({ ...options, resolve });
    }), []);

    const finish = useCallback((result: boolean) => {
        setPending(current => {
            current?.resolve(result);
            return null;
        });
    }, []);

    // Trocar de tela (ex.: a prova acabou pelo tempo) cancela a pergunta aberta:
    // ela era sobre a tela anterior.
    const { pathname } = useLocation();
    useEffect(() => {
        finish(false);
    }, [pathname, finish]);

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {pending && <ConfirmDialog options={pending} onFinish={finish} />}
        </ConfirmContext.Provider>
    );
}

function ConfirmDialog({ options, onFinish }: { options: ConfirmOptions; onFinish(result: boolean): void }) {
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        confirmRef.current?.focus();
        return () => {
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    // Esc cancela; Tab fica preso dentro do diálogo.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onFinish(false);
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled])');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };

    return (
        <div className={styles.backdrop} onMouseDown={event => event.target === event.currentTarget && onFinish(false)}>
            <div
                ref={dialogRef}
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={messageId}
                onKeyDown={onKeyDown}
            >
                <h2 id={titleId} className={styles.title}>{options.title}</h2>
                <p id={messageId} className={styles.message}>{options.message}</p>
                <div className={styles.actions}>
                    <Button variant="secondary" onClick={() => onFinish(false)}>
                        {options.cancelLabel ?? 'Cancelar'}
                    </Button>
                    <Button ref={confirmRef} variant={options.danger ? 'danger' : 'primary'} onClick={() => onFinish(true)}>
                        {options.confirmLabel ?? 'Confirmar'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export function useConfirm(): Confirm {
    const context = useContext(ConfirmContext);
    if (!context) throw new Error('useConfirm precisa estar dentro de <ConfirmProvider>.');
    return context;
}
