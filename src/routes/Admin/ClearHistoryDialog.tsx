import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/Button/Button';
import dialogStyles from '@/components/ConfirmDialog/ConfirmDialog.module.css';
import { TextField } from '@/components/TextField/TextField';
import styles from './Admin.module.css';

interface Props {
    studentName: string;
    simulationCount: number;
    onFinish(confirmed: boolean): void;
}

/** Só libera o botão depois que o admin digita o nome do aluno. */
export function ClearHistoryDialog({ studentName, simulationCount, onFinish }: Props) {
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [typed, setTyped] = useState('');
    const matches = typed.trim() === studentName.trim();

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        inputRef.current?.focus();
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
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('input, button:not([disabled])');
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

    const simulations = simulationCount === 1 ? '1 simulado' : `${simulationCount} simulados`;

    return createPortal(
        <div className={dialogStyles.backdrop} onMouseDown={event => event.target === event.currentTarget && onFinish(false)}>
            <div
                ref={dialogRef}
                className={dialogStyles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={messageId}
                onKeyDown={onKeyDown}
            >
                <h2 id={titleId} className={dialogStyles.title}>Apagar o histórico de {studentName}?</h2>
                <p id={messageId} className={dialogStyles.message}>
                    Os {simulations}, todas as questões respondidas, as estatísticas e a lista de erros para revisar
                    serão apagados do banco de dados. A conta continua ativa. <strong>Não dá para desfazer.</strong>
                </p>
                <form
                    className={styles.confirmForm}
                    onSubmit={event => {
                        event.preventDefault();
                        if (matches) onFinish(true);
                    }}
                >
                    <TextField
                        ref={inputRef}
                        label={`Digite ${studentName} para confirmar`}
                        autoComplete="off"
                        spellCheck={false}
                        value={typed}
                        onChange={event => setTyped(event.target.value)}
                    />
                    <div className={dialogStyles.actions}>
                        <Button type="button" variant="secondary" onClick={() => onFinish(false)}>Cancelar</Button>
                        <Button type="submit" variant="danger" disabled={!matches}>Apagar histórico</Button>
                    </div>
                </form>
            </div>
        </div>,
        document.body,
    );
}
