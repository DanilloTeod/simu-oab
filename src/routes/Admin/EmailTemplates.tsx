import { useEffect, useState } from 'react';
import { getEmailTemplatePreview, getEmailTemplates, sendTestEmail, type EmailPreview, type EmailTemplateList } from '@/api/admin';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Admin.module.css';

/** Aba "Emails": cada email que o site envia, com prévia e envio de teste para o próprio admin. */
export function EmailTemplates() {
    const notify = useToast();
    const [data, setData] = useState<EmailTemplateList | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [preview, setPreview] = useState<EmailPreview | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const [to, setTo] = useState('');

    useEffect(() => {
        let alive = true;
        getEmailTemplates()
            .then(result => {
                if (!alive) return;
                setData(result);
                setTo(current => current || result.seu_email);
                setSelected(current => current ?? result.modelos[0]?.id ?? null);
            })
            .catch(err => alive && setError(err instanceof Error && err.message ? err.message : 'Não foi possível carregar os emails.'));
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        if (!selected) return;
        let alive = true;
        setPreview(null);
        setPreviewError(null);
        getEmailTemplatePreview(selected)
            .then(result => alive && setPreview(result))
            .catch(err => alive && setPreviewError(err instanceof Error && err.message ? err.message : 'Não foi possível carregar a prévia.'));
        return () => {
            alive = false;
        };
    }, [selected]);

    const sendTest = async () => {
        if (!selected) return;
        setSending(true);
        try {
            const result = await sendTestEmail(selected, to.trim() || undefined);
            notify(result.mensagem ?? 'Email de teste enviado.', 'success');
        } catch (err) {
            notify(err instanceof Error && err.message ? err.message : 'Não foi possível enviar o teste.', 'error');
        } finally {
            setSending(false);
        }
    };

    if (error) return <p className={styles.formError} role="alert">{error}</p>;
    if (!data) return <p className={styles.muted} role="status">Carregando emails...</p>;

    const current = data.modelos.find(item => item.id === selected);

    return (
        <section className={styles.listSection} aria-labelledby="admin-emails-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-emails-title" className={styles.sectionTitle}>Emails do site</h2>
                    <p className={styles.sectionHint}>
                        Veja como fica cada email e mande um teste para o endereço que quiser. Os testes usam dados de exemplo e chegam com &quot;[Teste]&quot; no assunto.
                    </p>
                </div>
            </div>
            {!data.email_configurado && (
                <p className={styles.formError} role="alert">O envio de emails não está configurado no servidor (SMTP_* e MAIL_FROM). Dá para ver as prévias, mas não enviar testes.</p>
            )}

            <div className={styles.emailLayout}>
                <ul className={styles.emailList} aria-label="Modelos de email">
                    {data.modelos.map(item => (
                        <li key={item.id}>
                            <button
                                type="button"
                                className={`${styles.emailItem} ${item.id === selected ? styles.emailItemActive : ''}`}
                                aria-current={item.id === selected ? 'true' : undefined}
                                onClick={() => setSelected(item.id)}
                            >
                                <strong>{item.nome}</strong>
                                <span className={styles.muted}>{item.destinatario}</span>
                            </button>
                        </li>
                    ))}
                </ul>

                <div className={styles.emailPreview}>
                    <p className={styles.emailSubject}>
                        <span className={styles.muted}>Assunto</span>
                        <strong>{preview?.assunto ?? current?.assunto ?? ''}</strong>
                    </p>
                    <form
                        className={styles.emailTestForm}
                        onSubmit={event => {
                            event.preventDefault();
                            sendTest();
                        }}
                    >
                        <TextField
                            label="Enviar teste para"
                            type="email"
                            autoComplete="email"
                            value={to}
                            onChange={event => setTo(event.target.value)}
                            placeholder={data.seu_email}
                            maxLength={150}
                        />
                        <Button type="submit" loading={sending} loadingLabel="Enviando..." disabled={!data.email_configurado || !selected}>
                            <Icon name="send" size={16} /> Enviar teste
                        </Button>
                    </form>
                    {!preview && !previewError && <p className={styles.muted} role="status">Carregando prévia...</p>}
                    {previewError && <p className={styles.formError} role="alert">{previewError}</p>}
                    {preview && (
                        // sandbox vazio: o HTML do email não roda scripts nem abre links aqui dentro.
                        <iframe className={styles.previewFrame} title={`Prévia: ${current?.nome ?? 'email'}`} sandbox="" srcDoc={preview.html} />
                    )}
                </div>
            </div>
        </section>
    );
}
