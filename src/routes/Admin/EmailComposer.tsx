import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    cancelCustomEmail,
    createCustomEmail,
    getCustomEmails,
    previewCustomEmail,
    sendCustomEmailBatch,
    sendCustomEmailTest,
    type CustomEmail,
    type CustomEmailAudience,
    type CustomEmailContent,
    type CustomEmailPreview,
    type EmailQuota,
} from '@/api/admin';
import { ApiError } from '@/api/client';
import type { AdminDashboard } from '@/api/types';
import { Badge } from '@/components/Badge/Badge';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import fieldStyles from '@/components/Field.module.css';
import { Icon } from '@/components/Icon/Icon';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Admin.module.css';

type Students = AdminDashboard['students'];

const DRAFT_KEY = 'admin_email_draft';
const EMPTY: CustomEmailContent = { assunto: '', titulo: '', corpo: '', botao_texto: '', botao_url: '' };
const LIMITS = { assunto: 150, titulo: 120, corpo: 10000, botao_texto: 40, botao_url: 500 };
const PREVIEW_DELAY_MS = 600;
const MAX_LISTED = 60;

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function formatDate(value: string | null): string {
    return value ? DATE.format(new Date(value)) : '';
}

function message(err: unknown, fallback: string): string {
    return err instanceof Error && err.message ? err.message : fallback;
}

function readDraft(): CustomEmailContent {
    try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Partial<CustomEmailContent> | null;
        if (saved && typeof saved === 'object') {
            return Object.fromEntries(
                Object.keys(EMPTY).map(key => [key, typeof saved[key as keyof CustomEmailContent] === 'string' ? saved[key as keyof CustomEmailContent] : '']),
            ) as unknown as CustomEmailContent;
        }
    } catch {
        // Rascunho é só conveniência.
    }
    return EMPTY;
}

function saveDraft(content: CustomEmailContent) {
    try {
        if (Object.values(content).some(value => value.trim())) localStorage.setItem(DRAFT_KEY, JSON.stringify(content));
        else localStorage.removeItem(DRAFT_KEY);
    } catch {
        // Sem armazenamento (aba anônima): segue sem rascunho.
    }
}

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

/** Barra do envio em andamento (ou parado). */
function Progress({ email }: { email: CustomEmail }) {
    const done = email.enviados + email.falhas;
    const percent = email.total ? Math.round((done / email.total) * 100) : 100;
    return (
        <div className={styles.sendProgress}>
            <div className={styles.sendBar} role="progressbar" aria-valuemin={0} aria-valuemax={email.total} aria-valuenow={done} aria-label="Progresso do envio">
                <span style={{ width: `${percent}%` }} />
            </div>
            <p className={styles.muted}>
                {email.enviados} de {email.total} enviados
                {email.falhas > 0 && ` · ${plural(email.falhas, 'falha', 'falhas')}`}
                {email.ignorados > 0 && ` · ${email.ignorados} sem avisos`}
            </p>
        </div>
    );
}

/** "Escrever email": o suporte escreve para alunos escolhidos ou para todos. */
export function EmailComposer({ students }: { students: Students | null }) {
    const notify = useToast();
    const confirm = useConfirm();
    const ids = { corpo: useId(), busca: useId() };
    const [content, setContent] = useState<CustomEmailContent>(readDraft);
    const [audience, setAudience] = useState<'todos' | 'selecionados'>('todos');
    const [selected, setSelected] = useState<number[]>([]);
    const [includeOptedOut, setIncludeOptedOut] = useState(false);
    const [search, setSearch] = useState('');
    const [preview, setPreview] = useState<CustomEmailPreview | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [history, setHistory] = useState<CustomEmail[] | null>(null);
    const [quota, setQuota] = useState<EmailQuota | null>(null);
    const [configured, setConfigured] = useState(true);
    const [testing, setTesting] = useState(false);
    const [creating, setCreating] = useState(false);
    const [running, setRunning] = useState<CustomEmail | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const alive = useRef(true);
    const stop = useRef(false);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            stop.current = true;
        };
    }, []);

    useEffect(() => saveDraft(content), [content]);

    const loadHistory = useCallback(async () => {
        try {
            const data = await getCustomEmails();
            if (!alive.current) return;
            setHistory(data.comunicados);
            setQuota(data.cota);
            setConfigured(data.email_configurado);
        } catch (err) {
            if (alive.current) setHistory(current => current ?? []);
            if (alive.current) setNotice(message(err, 'Não foi possível carregar os envios anteriores.'));
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const audienceBody: CustomEmailAudience = audience === 'todos'
        ? { publico: 'todos' }
        : { publico: 'selecionados', estudante_ids: selected, incluir_sem_avisos: includeOptedOut };
    const body = { ...content, ...audienceBody };
    const bodyKey = JSON.stringify(body);
    const ready = content.assunto.trim() !== '' && content.corpo.trim() !== '';

    // Prévia ao vivo, com uma pequena espera enquanto o admin digita.
    useEffect(() => {
        if (!ready) {
            setPreview(null);
            setPreviewError(null);
            return;
        }
        let current = true;
        const timer = window.setTimeout(() => {
            previewCustomEmail(JSON.parse(bodyKey))
                .then(result => {
                    if (!current) return;
                    setPreview(result);
                    setQuota(result.cota);
                    setPreviewError(null);
                })
                .catch(err => current && setPreviewError(message(err, 'Não foi possível montar a prévia.')));
        }, PREVIEW_DELAY_MS);
        return () => {
            current = false;
            window.clearTimeout(timer);
        };
    }, [bodyKey, ready]);

    const update = (field: keyof CustomEmailContent) => (event: { target: { value: string } }) => {
        setContent(current => ({ ...current, [field]: event.target.value }));
    };

    const byId = useMemo(() => new Map((students ?? []).map(student => [student.id, student])), [students]);
    const matches = useMemo(() => {
        const term = search.trim().toLowerCase();
        const list = (students ?? []).filter(student => !term || student.name.toLowerCase().includes(term) || student.email.toLowerCase().includes(term));
        return list.slice(0, MAX_LISTED);
    }, [students, search]);
    const selectedOptedOut = selected.filter(id => byId.get(id)?.accepts_notices === false).length;

    const toggle = (id: number) => {
        setSelected(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    };

    const run = useCallback(async (email: CustomEmail) => {
        stop.current = false;
        setRunning(email);
        setNotice(null);
        let last = email;
        while (!stop.current && alive.current) {
            try {
                const result = await sendCustomEmailBatch(last.id);
                last = result.comunicado;
                if (!alive.current) return;
                setRunning(result.comunicado);
                setQuota(result.cota);
                if (result.situacao === 'fim') {
                    notify(`Email enviado para ${plural(result.comunicado.enviados, 'aluno', 'alunos')}.`, 'success');
                    break;
                }
                if (result.situacao === 'limite') {
                    const when = result.cota.libera_em ? ` Abre vaga a partir de ${formatDate(result.cota.libera_em)}.` : '';
                    setNotice(
                        `Chegou ao limite de ${result.cota.limite_24h} emails em 24 horas (o Gmail bloqueia acima de ~500). `
                        + `Faltam ${result.comunicado.pendentes}; eles continuam na fila para você retomar em "Envios anteriores".${when}`,
                    );
                    break;
                }
            } catch (err) {
                if (!alive.current) return;
                setNotice(`${message(err, 'O envio parou.')} Você pode continuar depois em "Envios anteriores".`);
                break;
            }
        }
        if (!alive.current) return;
        setRunning(null);
        loadHistory();
    }, [loadHistory, notify]);

    const sendTest = async () => {
        setTesting(true);
        try {
            const result = await sendCustomEmailTest(body);
            notify(result.mensagem ?? 'Teste enviado para o seu email.', 'success');
        } catch (err) {
            notify(message(err, 'Não foi possível enviar o teste.'), 'error');
        } finally {
            setTesting(false);
        }
    };

    const send = async () => {
        if (!preview || preview.destinatarios === undefined) return;
        const total = preview.destinatarios;
        const left = quota ? quota.disponiveis : total;
        const parts = [
            `Assunto: "${preview.assunto}".`,
            'Cada aluno recebe o próprio email; ninguém vê o endereço dos outros.',
        ];
        if (preview.ignorados) parts.push(`${plural(preview.ignorados, 'aluno fica', 'alunos ficam')} de fora porque desligou os avisos.`);
        if (total > left) parts.push(`Nas próximas horas cabem só ${left} (limite de ${quota?.limite_24h} em 24 h). O resto fica na fila para você continuar depois.`);
        const ok = await confirm({
            title: `Enviar para ${plural(total, 'aluno', 'alunos')}?`,
            message: parts.join(' '),
            confirmLabel: 'Enviar agora',
        });
        if (!ok) return;
        setCreating(true);
        try {
            const result = await createCustomEmail(body, total);
            setContent(EMPTY);
            setSelected([]);
            setIncludeOptedOut(false);
            run(result.comunicado);
        } catch (err) {
            if (err instanceof ApiError && err.status === 409) setPreview(null);
            notify(message(err, 'Não foi possível começar o envio.'), 'error');
        } finally {
            setCreating(false);
        }
    };

    const cancel = async (email: CustomEmail) => {
        const ok = await confirm({
            title: 'Parar este envio?',
            message: `Quem ainda não recebeu (${email.pendentes}) sai da fila. Os emails já enviados não voltam.`,
            confirmLabel: 'Parar envio',
            danger: true,
        });
        if (!ok) return;
        stop.current = true;
        try {
            await cancelCustomEmail(email.id);
            notify('Envio parado.', 'success');
        } catch (err) {
            notify(message(err, 'Não foi possível parar o envio.'), 'error');
        }
        loadHistory();
    };

    const reuse = (email: CustomEmail) => {
        setContent({ assunto: email.assunto, titulo: email.titulo, corpo: email.corpo, botao_texto: email.botao_texto, botao_url: email.botao_url });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const recipients = preview?.destinatarios;
    const canSend = configured && ready && !running && !creating && recipients !== undefined && recipients > 0 && !previewError;

    return (
        <section className={styles.listSection} aria-labelledby="admin-compose-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-compose-title" className={styles.sectionTitle}>Escrever email</h2>
                    <p className={styles.sectionHint}>
                        Sai do email do suporte, com a logo e o visual dos outros emails, assinado por você. Cada aluno recebe o seu.
                    </p>
                </div>
            </div>
            {!configured && <p className={styles.formError} role="alert">O envio de emails não está configurado no servidor (SMTP_* e MAIL_FROM).</p>}

            {running && (
                <div className={styles.sendStatus} role="status" aria-live="polite">
                    <p><Icon name="send" size={16} /> <strong>Enviando &quot;{running.assunto}&quot;</strong></p>
                    <Progress email={running} />
                    <p className={styles.muted}>Deixe esta aba aberta até terminar. Se fechar, dá para continuar depois.</p>
                    <div>
                        <Button variant="secondary" onClick={() => cancel(running)}>Parar envio</Button>
                    </div>
                </div>
            )}
            {notice && !running && <p className={styles.composeNotice} role="alert">{notice}</p>}

            <div className={styles.composeLayout}>
                <form
                    className={styles.composeForm}
                    onSubmit={event => {
                        event.preventDefault();
                        send();
                    }}
                >
                    <fieldset className={styles.composeGroup}>
                        <legend>Para quem</legend>
                        <div className={styles.segmented} role="radiogroup" aria-label="Para quem">
                            {([['todos', 'Todos os alunos', 'users'], ['selecionados', 'Alunos escolhidos', 'user-plus']] as const).map(([value, label, icon]) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={audience === value}
                                    className={`${styles.segment} ${audience === value ? styles.segmentActive : ''}`}
                                    onClick={() => setAudience(value)}
                                >
                                    <Icon name={icon} size={16} /> {label}
                                </button>
                            ))}
                        </div>
                        {audience === 'todos' && (
                            <p className={styles.muted}>
                                Quem desligou &quot;Receber avisos por email&quot; fica de fora. O rodapé explica por que a pessoa recebeu e traz o link para parar de receber.
                            </p>
                        )}
                        {audience === 'selecionados' && (
                            <div className={styles.pickStudents}>
                                {selected.length > 0 && (
                                    <ul className={styles.chips} aria-label="Alunos escolhidos">
                                        {selected.map(id => (
                                            <li key={id}>
                                                <button type="button" className={styles.chip} onClick={() => toggle(id)} aria-label={`Tirar ${byId.get(id)?.name ?? `conta ${id}`}`}>
                                                    {byId.get(id)?.name ?? `Conta ${id}`} <Icon name="x" size={12} />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <label className={styles.search} htmlFor={ids.busca}>
                                    <Icon name="search" size={16} />
                                    <input id={ids.busca} type="search" placeholder="Buscar por nome ou email" value={search} onChange={event => setSearch(event.target.value)} />
                                </label>
                                {!students && <p className={styles.muted} role="status">Carregando alunos...</p>}
                                {students && (
                                    <ul className={styles.pickList} aria-label="Alunos">
                                        {matches.map(student => (
                                            <li key={student.id}>
                                                <label className={styles.pickItem}>
                                                    <input type="checkbox" checked={selected.includes(student.id)} onChange={() => toggle(student.id)} />
                                                    <span className={styles.pickText}>
                                                        <strong>{student.name}</strong>
                                                        <span className={styles.muted}>{student.email}</span>
                                                    </span>
                                                    {student.accepts_notices === false && <Badge tone="neutral">sem avisos</Badge>}
                                                </label>
                                            </li>
                                        ))}
                                        {matches.length === 0 && <li className={styles.muted}>Ninguém encontrado.</li>}
                                    </ul>
                                )}
                                {selectedOptedOut > 0 && (
                                    <label className={styles.checkRow}>
                                        <input type="checkbox" checked={includeOptedOut} onChange={event => setIncludeOptedOut(event.target.checked)} />
                                        <span>
                                            Enviar também para {selectedOptedOut === 1 ? 'o aluno que desligou' : `os ${selectedOptedOut} alunos que desligaram`} os avisos.
                                            <span className={styles.muted}> Use só para assuntos da própria conta.</span>
                                        </span>
                                    </label>
                                )}
                            </div>
                        )}
                    </fieldset>

                    <fieldset className={styles.composeGroup}>
                        <legend>Mensagem</legend>
                        <TextField label="Assunto" value={content.assunto} onChange={update('assunto')} maxLength={LIMITS.assunto} placeholder="Ex.: Chegou a 47ª edição no Simu OAB" required />
                        <TextField label="Título (opcional)" value={content.titulo} onChange={update('titulo')} maxLength={LIMITS.titulo} placeholder="Ex.: Olá, {nome}!" />
                        <div className={fieldStyles.field}>
                            <label className={fieldStyles.label} htmlFor={ids.corpo}>Texto</label>
                            <textarea
                                id={ids.corpo}
                                className={`${fieldStyles.control} ${styles.composeText}`}
                                value={content.corpo}
                                onChange={update('corpo')}
                                maxLength={LIMITS.corpo}
                                rows={9}
                                placeholder={'Escreva aqui. Deixe uma linha em branco entre os parágrafos.'}
                                aria-describedby={`${ids.corpo}-dica`}
                                required
                            />
                            <p id={`${ids.corpo}-dica`} className={fieldStyles.hint}>
                                <code>**negrito**</code> · linhas com <code>- </code> viram lista · <code>[texto](https://...)</code> vira link · <code>{'{nome}'}</code> vira o primeiro nome do aluno. Sem HTML.
                                <span className={styles.counter}>{content.corpo.length}/{LIMITS.corpo}</span>
                            </p>
                        </div>
                        <div className={styles.composeButtonRow}>
                            <TextField label="Botão (opcional)" value={content.botao_texto} onChange={update('botao_texto')} maxLength={LIMITS.botao_texto} placeholder="Ex.: Fazer o simulado" />
                            <TextField label="Link do botão" type="url" value={content.botao_url} onChange={update('botao_url')} maxLength={LIMITS.botao_url} placeholder="https://..." />
                        </div>
                    </fieldset>

                    <div className={styles.composeActions}>
                        <Button type="button" variant="secondary" onClick={sendTest} loading={testing} loadingLabel="Enviando..." disabled={!configured || !ready || Boolean(previewError)}>
                            <Icon name="flask" size={16} /> Enviar teste para mim
                        </Button>
                        <Button type="submit" loading={creating} loadingLabel="Preparando..." disabled={!canSend}>
                            <Icon name="send" size={16} />
                            {recipients === undefined || !ready ? 'Enviar' : `Enviar para ${plural(recipients, 'aluno', 'alunos')}`}
                        </Button>
                    </div>
                    {quota && (
                        <p className={styles.muted}>
                            {quota.usados_24h} de {quota.limite_24h} emails usados nas últimas 24 horas.
                            {preview?.ignorados ? ` ${plural(preview.ignorados, 'aluno fica', 'alunos ficam')} de fora (sem avisos).` : ''}
                        </p>
                    )}
                </form>

                <div className={styles.emailPreview}>
                    <p className={styles.emailSubject}>
                        <span className={styles.muted}>Prévia {audience === 'todos' ? '(com o seu nome no lugar de {nome})' : ''}</span>
                        <strong>{preview?.assunto ?? (content.assunto || 'Sem assunto')}</strong>
                    </p>
                    {!ready && <div className={styles.previewEmpty}><Icon name="mail" size={28} /><p>Escreva o assunto e o texto para ver como o email fica.</p></div>}
                    {ready && previewError && <p className={styles.formError} role="alert">{previewError}</p>}
                    {ready && !preview && !previewError && <p className={styles.muted} role="status">Montando prévia...</p>}
                    {ready && preview && (
                        // sandbox vazio: o HTML do email não roda scripts nem abre links aqui dentro.
                        <iframe className={styles.previewFrame} title="Prévia do email" sandbox="" srcDoc={preview.html} />
                    )}
                </div>
            </div>

            <div className={styles.sectionHeading}>
                <div>
                    <h3 className={styles.sectionTitle}>Envios anteriores</h3>
                    <p className={styles.sectionHint}>Os últimos 30 emails escritos aqui.</p>
                </div>
            </div>
            {!history && <p className={styles.muted} role="status">Carregando...</p>}
            {history && history.length === 0 && <p className={styles.muted}>Nenhum email enviado ainda.</p>}
            {history && history.length > 0 && (
                <ul className={styles.sentList}>
                    {history.map(email => (
                        <li key={email.id} className={styles.sentItem}>
                            <div className={styles.sentHead}>
                                <strong>{email.assunto}</strong>
                                <span className={styles.badges}>
                                    {email.status === 'pendente' && <Badge>na fila</Badge>}
                                    {email.status === 'concluido' && <Badge tone="neutral">enviado</Badge>}
                                    {email.status === 'cancelado' && <Badge tone="neutral">parado</Badge>}
                                </span>
                            </div>
                            <p className={styles.muted}>
                                {formatDate(email.criado_em)} · {email.publico === 'todos' ? 'Todos os alunos' : plural(email.total, 'aluno escolhido', 'alunos escolhidos')}
                            </p>
                            <Progress email={email} />
                            <div className={styles.sentActions}>
                                {email.status === 'pendente' && !running && (
                                    <>
                                        <Button variant="secondary" onClick={() => run(email)} disabled={!configured}>Continuar envio</Button>
                                        <Button variant="ghost" onClick={() => cancel(email)}>Parar</Button>
                                    </>
                                )}
                                <Button variant="ghost" onClick={() => reuse(email)}><Icon name="copy" size={15} /> Usar o texto</Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
