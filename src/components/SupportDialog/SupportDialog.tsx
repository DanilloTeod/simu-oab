import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '@/api/client';
import { sendSupportMessage, type SupportQuestion } from '@/api/support';
import { Button } from '@/components/Button/Button';
import fieldStyles from '@/components/Field.module.css';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './SupportDialog.module.css';

export const MIN_MESSAGE = 5;
export const MAX_MESSAGE = 2000;

interface Props {
    title: string;
    description: ReactNode;
    /** Questão atual quando o aluno reporta um erro durante a prova. */
    question?: SupportQuestion;
    placeholder?: string;
    onClose(): void;
}

/** Caixa de mensagem que manda um email ao suporte com os dados da conta e, se houver, da questão. */
export function SupportDialog({ title, description, question, placeholder, onClose }: Props) {
    const { user } = useAuth();
    const notify = useToast();
    const titleId = useId();
    const descriptionId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLFormElement>(null);
    const messageRef = useRef<HTMLTextAreaElement>(null);
    const [message, setMessage] = useState('');
    const [email, setEmail] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        messageRef.current?.focus();
        return () => {
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    const close = () => {
        if (!sending) onClose();
    };

    // Esc fecha; Tab fica preso dentro da caixa.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), textarea:not([disabled]), input:not([disabled])',
        );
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

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        const text = message.trim();
        if (text.length < MIN_MESSAGE) {
            setError(`Escreva pelo menos ${MIN_MESSAGE} caracteres.`);
            messageRef.current?.focus();
            return;
        }
        setError(null);
        setSending(true);
        try {
            await sendSupportMessage({
                tipo: question ? 'questao' : 'suporte',
                mensagem: text,
                email_contato: !user && email.trim() ? email.trim() : undefined,
                pagina: window.location.pathname,
                questao: question,
            });
            notify(question ? 'Erro reportado. Obrigado por avisar!' : 'Mensagem enviada ao suporte.', 'success');
            onClose();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Não foi possível enviar agora. Tente de novo.');
            setSending(false);
        }
    };

    return (
        <div className={styles.backdrop} onMouseDown={event => event.target === event.currentTarget && close()}>
            <form
                ref={dialogRef}
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                onKeyDown={onKeyDown}
                onSubmit={submit}
                noValidate
            >
                <h2 id={titleId} className={styles.title}>{title}</h2>
                <div id={descriptionId} className={styles.description}>{description}</div>

                <div className={fieldStyles.field}>
                    <label className={fieldStyles.label} htmlFor={messageId}>Mensagem</label>
                    <textarea
                        ref={messageRef}
                        id={messageId}
                        className={`${fieldStyles.control} ${styles.textarea}`}
                        value={message}
                        onChange={event => setMessage(event.target.value)}
                        maxLength={MAX_MESSAGE}
                        rows={5}
                        placeholder={placeholder}
                        aria-invalid={error ? true : undefined}
                        disabled={sending}
                    />
                    <p className={fieldStyles.hint}>{message.length}/{MAX_MESSAGE}</p>
                </div>

                {!user && (
                    <TextField
                        label="Seu email (opcional)"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={event => setEmail(event.target.value)}
                        hint="Para o suporte conseguir te responder."
                        disabled={sending}
                    />
                )}

                <p className={styles.privacy}>
                    {user
                        ? 'Junto com a mensagem vão o seu nome, o email da conta e a data e hora do envio.'
                        : 'Junto com a mensagem vão a data e hora do envio. Entre na sua conta para o suporte saber quem é você.'}
                </p>

                {error && <p className={fieldStyles.error} role="alert">{error}</p>}

                <div className={styles.actions}>
                    <Button variant="secondary" onClick={close} disabled={sending}>Cancelar</Button>
                    <Button type="submit" loading={sending} loadingLabel="Enviando...">Enviar</Button>
                </div>
            </form>
        </div>
    );
}
