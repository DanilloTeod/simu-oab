import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DeleteSimulationsChoice } from '@/api/admin';
import { Button } from '@/components/Button/Button';
import dialogStyles from '@/components/ConfirmDialog/ConfirmDialog.module.css';
import styles from './Admin.module.css';

interface Props {
    studentId: number;
    studentName: string;
    simulationCount: number;
    onFinish(choice: DeleteSimulationsChoice | null): void;
}

/** Pergunta o que fazer com os simulados antes de excluir uma conta. */
export function DeleteAccountDialog({ studentId, studentName, simulationCount, onFinish }: Props) {
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const firstOptionRef = useRef<HTMLInputElement>(null);
    const [choice, setChoice] = useState<DeleteSimulationsChoice>('manter');

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        firstOptionRef.current?.focus();
        return () => {
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    // Esc cancela; Tab fica preso dentro do diálogo.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onFinish(null);
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('input:checked, button:not([disabled])');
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

    // Portal: fora da lista de alunos, para nada da linha aparecer por cima.
    return createPortal(
        <div className={dialogStyles.backdrop} onMouseDown={event => event.target === event.currentTarget && onFinish(null)}>
            <div
                ref={dialogRef}
                className={dialogStyles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={messageId}
                onKeyDown={onKeyDown}
            >
                <h2 id={titleId} className={dialogStyles.title}>Excluir a conta de {studentName}?</h2>
                <p id={messageId} className={dialogStyles.message}>
                    Nome, email e senha serão removidos e a conta não poderá mais entrar. Escolha o que fazer com {simulations} desta conta.
                </p>
                <fieldset className={styles.deleteChoices}>
                    <legend className="visually-hidden">O que fazer com os simulados</legend>
                    <label className={styles.deleteChoice}>
                        <input
                            ref={firstOptionRef}
                            type="radio"
                            name="simulados"
                            value="manter"
                            checked={choice === 'manter'}
                            onChange={() => setChoice('manter')}
                        />
                        <span>
                            <strong>Manter os simulados</strong>
                            <span className={styles.muted}>Continuam nas estatísticas com o apelido userdeleted{studentId}. O nome e o email antigos ficam visíveis só aqui no painel, em Contas excluídas.</span>
                        </span>
                    </label>
                    <label className={styles.deleteChoice}>
                        <input
                            type="radio"
                            name="simulados"
                            value="apagar"
                            checked={choice === 'apagar'}
                            onChange={() => setChoice('apagar')}
                        />
                        <span>
                            <strong>Apagar os simulados também</strong>
                            <span className={styles.muted}>Todos os simulados e respostas da revisão de erros são apagados, e o nome e o email não ficam guardados. Não dá para desfazer.</span>
                        </span>
                    </label>
                </fieldset>
                <div className={dialogStyles.actions}>
                    <Button variant="secondary" onClick={() => onFinish(null)}>Cancelar</Button>
                    <Button variant="danger" onClick={() => onFinish(choice)}>
                        {choice === 'apagar' ? 'Excluir conta e simulados' : 'Excluir conta'}
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
