import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { getSupporters, getThankYouPreview, removeSupporter, thankSupporter, type Supporter, type SupporterList, type ThankYouPreview } from '@/api/donation';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import { formatValue } from '@/components/Donation/DonationDialog';
import { Icon } from '@/components/Icon/Icon';
import { useToast } from '@/components/Toast/ToastProvider';
import { initials } from '@/features/auth/session';
import styles from './Admin.module.css';

type Filter = 'pendentes' | 'agradecidos' | 'todos';

const FILTERS: { id: Filter; label: string }[] = [
    { id: 'pendentes', label: 'Aguardando' },
    { id: 'agradecidos', label: 'Agradecidos' },
    { id: 'todos', label: 'Todos' },
];

const DATE = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function when(iso: string): string {
    return DATE.format(new Date(iso));
}

/** O email de agradecimento, como o apoiador vai receber. */
function EmailPreview({ name, onClose }: { name: string; onClose(): void }) {
    const titleId = useId();
    const closeRef = useRef<HTMLButtonElement>(null);
    const [preview, setPreview] = useState<ThankYouPreview | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        const previousFocus = document.activeElement as HTMLElement | null;
        closeRef.current?.focus();
        getThankYouPreview(name)
            .then(data => alive && setPreview(data))
            .catch(err => alive && setError(err instanceof Error && err.message ? err.message : 'Não foi possível carregar a prévia.'));
        return () => {
            alive = false;
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, [name]);

    return (
        <div className={styles.previewBackdrop} onMouseDown={event => event.target === event.currentTarget && onClose()}>
            <div
                className={styles.previewDialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onKeyDown={event => event.key === 'Escape' && onClose()}
            >
                <div className={styles.previewHeader}>
                    <div>
                        <h2 id={titleId} className={styles.sectionTitle}>Prévia do email</h2>
                        {preview && <p className={styles.muted}>Assunto: {preview.assunto}</p>}
                    </div>
                    <Button ref={closeRef} variant="secondary" onClick={onClose}>Fechar</Button>
                </div>
                {!preview && !error && <p className={styles.muted} role="status">Carregando prévia...</p>}
                {error && <p className={styles.formError} role="alert">{error}</p>}
                {preview && (
                    // sandbox vazio: o HTML do email não roda scripts nem abre links aqui dentro.
                    <iframe className={styles.previewFrame} title="Email de agradecimento" sandbox="" srcDoc={preview.html} />
                )}
            </div>
        </div>
    );
}

function SupporterRow({ supporter, emailReady, onChanged, onRemoved, onPreview }: {
    supporter: Supporter;
    emailReady: boolean;
    onChanged(updated: Supporter): void;
    onRemoved(id: number): void;
    onPreview(name: string): void;
}) {
    const notify = useToast();
    const confirm = useConfirm();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState<'send' | 'remove' | null>(null);
    const thanked = supporter.agradecido_em !== null;

    const send = async () => {
        if (thanked) {
            const ok = await confirm({
                title: 'Reenviar o agradecimento?',
                message: `${supporter.nome} já recebeu o email em ${when(supporter.agradecido_em!)}. Enviar de novo para ${supporter.email}?`,
                confirmLabel: 'Reenviar',
            });
            if (!ok) return;
        }
        setBusy('send');
        try {
            const { apoiador } = await thankSupporter(supporter.id, thanked);
            onChanged(apoiador);
            notify(`Agradecimento enviado para ${supporter.email}.`, 'success');
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível enviar o email.', 'error');
        } finally {
            setBusy(null);
        }
    };

    const remove = async () => {
        const ok = await confirm({
            title: 'Remover este aviso?',
            message: `O aviso de ${supporter.nome} sai da lista e os dados são apagados. Use quando o Pix não aparecer no extrato.`,
            confirmLabel: 'Remover',
            danger: true,
        });
        if (!ok) return;
        setBusy('remove');
        try {
            await removeSupporter(supporter.id);
            onRemoved(supporter.id);
            notify('Aviso removido.', 'success');
        } catch (error) {
            notify(error instanceof Error && error.message ? error.message : 'Não foi possível remover.', 'error');
            setBusy(null);
        }
    };

    return (
        <li className={`${styles.student} ${open ? styles.studentOpen : ''}`}>
            <button type="button" className={styles.studentSummary} aria-expanded={open} onClick={() => setOpen(value => !value)}>
                <span className={`${styles.avatar} ${thanked ? '' : styles.avatarPending}`} aria-hidden="true">{initials(supporter.nome)}</span>
                <span className={styles.identity}>
                    <strong>{supporter.nome}</strong>
                    <span className={styles.muted}>{supporter.email}</span>
                    <span className={styles.badges}>
                        {thanked
                            ? <span className={styles.badgeOnline}><Icon name="check" size={12} /> Agradecido em {when(supporter.agradecido_em!)}</span>
                            : <span className={styles.badgePending}>Aguardando agradecimento</span>}
                        {supporter.valor !== null && <span className={styles.badge}>{formatValue(supporter.valor)}</span>}
                    </span>
                </span>
                <span className={styles.count}>{when(supporter.criado_em)}</span>
                <Icon name="chevron-down" size={18} className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
            </button>
            {open && (
                <div className={styles.studentContent}>
                    <div className={styles.supporterBody}>
                        <dl className={styles.supporterFacts}>
                            <div><dt>Avisou em</dt><dd>{when(supporter.criado_em)}</dd></div>
                            <div><dt>Valor informado</dt><dd>{supporter.valor === null ? 'Não informado' : formatValue(supporter.valor)}</dd></div>
                            <div><dt>Conta no site</dt><dd>{supporter.estudante_id ? `Sim (id ${supporter.estudante_id})` : 'Visitante'}</dd></div>
                            {thanked && <div><dt>Emails enviados</dt><dd>{supporter.envios}</dd></div>}
                        </dl>
                        {supporter.mensagem && <blockquote className={styles.supporterMessage}>{supporter.mensagem}</blockquote>}
                        <p className={styles.note}>
                            Confira no extrato do banco se o Pix de {supporter.nome}{supporter.valor !== null ? ` (${formatValue(supporter.valor)})` : ''} chegou antes de enviar.
                        </p>
                        <div className={styles.supporterActions}>
                            <Button variant="secondary" onClick={() => onPreview(supporter.nome)}>
                                Ver email
                            </Button>
                            <Button variant="secondary" loading={busy === 'remove'} loadingLabel="Removendo..." disabled={busy === 'send'} onClick={remove}>
                                <Icon name="trash" size={16} /> Remover aviso
                            </Button>
                            <Button
                                variant={thanked ? 'secondary' : 'primary'}
                                loading={busy === 'send'}
                                loadingLabel="Enviando..."
                                disabled={!emailReady || busy === 'remove'}
                                title={emailReady ? undefined : 'O envio de emails não está configurado no servidor.'}
                                onClick={send}
                            >
                                <Icon name="heart" size={16} /> {thanked ? 'Reenviar agradecimento' : 'Enviar agradecimento'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </li>
    );
}

/** Aba "Apoiadores": quem avisou que fez um Pix, e o botão que manda o email de agradecimento. */
export function Supporters({ onPendingChange }: { onPendingChange?(pending: number): void }) {
    const [data, setData] = useState<SupporterList | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<Filter>('pendentes');
    const [previewName, setPreviewName] = useState<string | null>(null);

    const load = useCallback(() => {
        setError(null);
        getSupporters()
            .then(result => {
                setData(result);
                // Sem pendentes, abre direto em "Todos" para a lista não parecer vazia.
                if (result.pendentes === 0 && result.apoiadores.length > 0) setFilter(current => (current === 'pendentes' ? 'todos' : current));
            })
            .catch(err => setError(err instanceof Error && err.message ? err.message : 'Não foi possível carregar os apoiadores.'));
    }, []);

    useEffect(load, [load]);

    const pending = data ? data.apoiadores.filter(item => item.agradecido_em === null).length : 0;
    useEffect(() => {
        if (data) onPendingChange?.(pending);
    }, [data, pending, onPendingChange]);

    const visible = useMemo(() => (data?.apoiadores ?? []).filter(item => {
        if (filter === 'pendentes') return item.agradecido_em === null;
        if (filter === 'agradecidos') return item.agradecido_em !== null;
        return true;
    }), [data, filter]);

    const update = (updated: Supporter) => setData(current => current && {
        ...current,
        apoiadores: current.apoiadores.map(item => (item.id === updated.id ? updated : item)),
    });
    const drop = (id: number) => setData(current => current && {
        ...current,
        apoiadores: current.apoiadores.filter(item => item.id !== id),
    });

    return (
        <section className={styles.listSection} aria-labelledby="admin-supporters-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-supporters-title" className={styles.sectionTitle}>Apoiadores</h2>
                    <p className={styles.sectionHint}>
                        Quem clicou em "Já fiz meu Pix". O Pix não avisa o site: confira no extrato do banco, abra a pessoa e clique em <strong>Enviar agradecimento</strong>.
                    </p>
                </div>
                <div className={styles.supporterHeadActions}>
                    <span className={styles.pill}>{pending} aguardando</span>
                    <Button variant="secondary" onClick={() => setPreviewName('Maria Silva')}>Ver email de agradecimento</Button>
                </div>
            </div>

            {data && !data.email_configurado && (
                <p className={styles.formError} role="alert">O envio de emails não está configurado no servidor (SMTP_* e MAIL_FROM). Os agradecimentos ficam desligados.</p>
            )}
            {!data && !error && <p className={styles.muted} role="status">Carregando apoiadores...</p>}
            {error && (
                <div className={styles.error}>
                    <p role="alert">{error}</p>
                    <Button onClick={load}>Tentar novamente</Button>
                </div>
            )}

            {data && data.apoiadores.length > 0 && (
                <div className={styles.toolbar}>
                    <div className={styles.filters} role="radiogroup" aria-label="Filtrar apoiadores">
                        {FILTERS.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                role="radio"
                                aria-checked={filter === item.id}
                                className={`${styles.filter} ${filter === item.id ? styles.filterActive : ''}`}
                                onClick={() => setFilter(item.id)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {data && (data.apoiadores.length === 0 ? (
                <p className={styles.empty}>Ninguém avisou um Pix ainda. Quando alguém clicar em "Já fiz meu Pix" na caixa de apoio, aparece aqui (e chega um email no suporte).</p>
            ) : visible.length === 0 ? (
                <p className={styles.empty}>{filter === 'pendentes' ? 'Nenhum agradecimento pendente.' : 'Nenhum apoiador neste filtro.'}</p>
            ) : (
                <ul className={styles.students}>
                    {visible.map(item => (
                        <SupporterRow
                            key={item.id}
                            supporter={item}
                            emailReady={data.email_configurado}
                            onChanged={update}
                            onRemoved={drop}
                            onPreview={setPreviewName}
                        />
                    ))}
                </ul>
            ))}

            {previewName && <EmailPreview name={previewName} onClose={() => setPreviewName(null)} />}
        </section>
    );
}
