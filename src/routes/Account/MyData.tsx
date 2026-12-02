import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { deleteMyAccount, downloadMyData } from '@/api/auth';
import { Button } from '@/components/Button/Button';
import dialogStyles from '@/components/ConfirmDialog/ConfirmDialog.module.css';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './Account.module.css';
import { SettingsGroup } from './SettingsGroup';

/** Direitos da LGPD que o aluno exerce sozinho: baixar os dados e excluir a conta. */
export function MyData() {
    const notify = useToast();
    const [downloading, setDownloading] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const download = async () => {
        setDownloading(true);
        try {
            const data = await downloadMyData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'meus-dados-simu-oab.json';
            document.body.append(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            notify('Arquivo com seus dados baixado.', 'success');
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível baixar seus dados.', 'error');
        } finally {
            setDownloading(false);
        }
    };

    return (
        <>
            <SettingsGroup
                id="my-data-title"
                title="Seus dados"
                description={<>Baixe uma cópia de tudo o que guardamos sobre você. Veja a <Link to="/privacidade">Política de privacidade</Link>.</>}
            >
                <div className={styles.dataRow}>
                    <p className={styles.dataText}>Um arquivo JSON com sua conta, todos os simulados e as respostas da revisão de erros.</p>
                    <Button variant="secondary" onClick={download} loading={downloading} loadingLabel="Preparando...">Baixar meus dados</Button>
                </div>
            </SettingsGroup>
            <SettingsGroup
                id="delete-account-title"
                title="Excluir conta"
                description="Apaga sua conta, seus simulados e suas estatísticas. Não dá para desfazer."
            >
                <div className={styles.dataRow}>
                    <p className={styles.dataText}>Seu nome e email saem do sistema e o histórico é apagado de vez.</p>
                    <Button variant="danger" onClick={() => setDeleting(true)}>Excluir minha conta</Button>
                </div>
            </SettingsGroup>
            {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
        </>
    );
}

function DeleteAccountDialog({ onClose }: { onClose(): void }) {
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const notify = useToast();
    const navigate = useNavigate();
    const { syncFromStorage } = useAuth();
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        inputRef.current?.focus();
        return () => {
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    // Esc cancela; Tab fica preso dentro do diálogo.
    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape' && !loading) {
            event.preventDefault();
            onClose();
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>('input, button:not([disabled]), a[href]');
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
        if (!password) {
            setError('Digite sua senha para confirmar.');
            return;
        }
        setError(null);
        setLoading(true);
        try {
            await deleteMyAccount(password);
            syncFromStorage();
            notify('Sua conta foi excluída.', 'success');
            navigate('/', { replace: true });
        } catch (erro) {
            setError(erro instanceof Error && erro.message ? erro.message : 'Não foi possível excluir a conta.');
            setLoading(false);
        }
    };

    return createPortal(
        <div className={dialogStyles.backdrop} onMouseDown={event => event.target === event.currentTarget && !loading && onClose()}>
            <div
                ref={dialogRef}
                className={dialogStyles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={messageId}
                onKeyDown={onKeyDown}
            >
                <h2 id={titleId} className={dialogStyles.title}>Excluir sua conta?</h2>
                <p id={messageId} className={dialogStyles.message}>
                    Sua conta, todos os simulados, as estatísticas e a lista de erros para revisar serão apagados.
                    {' '}<strong>Não dá para desfazer.</strong> Se quiser guardar uma cópia, baixe seus dados antes.
                </p>
                <form className={styles.inlineForm} onSubmit={submit}>
                    <TextField
                        ref={inputRef}
                        label="Digite sua senha para confirmar"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={event => {
                            setPassword(event.target.value);
                            setError(null);
                        }}
                        error={error}
                        hint={<>Entrou com o Google e não tem senha? <Link to="/recuperar-senha">Crie uma</Link> primeiro.</>}
                    />
                    <div className={dialogStyles.actions}>
                        <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Cancelar</Button>
                        <Button type="submit" variant="danger" loading={loading} loadingLabel="Excluindo...">Excluir conta</Button>
                    </div>
                </form>
            </div>
        </div>,
        document.body,
    );
}
