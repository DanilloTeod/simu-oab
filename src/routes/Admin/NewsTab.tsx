import { useEffect, useId, useState, type FormEvent } from 'react';
import { createNews, deleteNews, getAdminNews, resetLatestNewsDate, updateNews, type AdminNewsItem, type NewsInput, type NewsType } from '@/api/news';
import { Button } from '@/components/Button/Button';
import { useConfirm } from '@/components/ConfirmDialog/ConfirmProvider';
import fieldStyles from '@/components/Field.module.css';
import { Select } from '@/components/Select/Select';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { formatNewsDate, TIPO_LABEL } from '@/features/novidades/novidades';
import { SettingsGroup } from '@/routes/Account/SettingsGroup';
import styles from './Admin.module.css';

/** Data de hoje no fuso do navegador, em AAAA-MM-DD. */
function today() {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function emptyForm(): NewsInput {
    return { data: today(), tipo: 'novo', titulo: '', texto: '', itens: [], link_to: '', link_label: '', publicada: true };
}

function toForm(item: AdminNewsItem): NewsInput {
    return {
        data: item.data,
        tipo: item.tipo,
        titulo: item.titulo,
        texto: item.texto,
        itens: item.itens,
        link_to: item.link?.to ?? '',
        link_label: item.link?.label ?? '',
        publicada: item.publicada,
    };
}

type State =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; items: AdminNewsItem[] };

/** Aba do admin para escrever, editar e apagar as novidades da página /novidades. */
export function NewsTab() {
    const notify = useToast();
    const confirm = useConfirm();
    const ids = { texto: useId(), itens: useId() };
    const [state, setState] = useState<State>({ status: 'loading' });
    const [form, setForm] = useState<NewsInput>(emptyForm);
    const [itemsText, setItemsText] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const load = () =>
        getAdminNews()
            .then(data => setState({ status: 'ready', items: data.novidades }))
            .catch(err => setState({ status: 'error', message: err instanceof Error ? err.message : 'Não foi possível carregar.' }));

    useEffect(() => {
        void load();
    }, []);

    const set = <K extends keyof NewsInput>(key: K, value: NewsInput[K]) => setForm(current => ({ ...current, [key]: value }));

    const reset = () => {
        setForm(emptyForm());
        setItemsText('');
        setEditingId(null);
        setError(null);
    };

    const startEdit = (item: AdminNewsItem) => {
        setForm(toForm(item));
        setItemsText(item.itens.join('\n'));
        setEditingId(item.id);
        setError(null);
        document.getElementById('news-form-title')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (form.titulo.trim().length < 3 || !form.texto.trim()) {
            setError('Preencha o título (pelo menos 3 letras) e o texto.');
            return;
        }
        const input = { ...form, itens: itemsText.split('\n').map(line => line.trim()).filter(Boolean) };
        setError(null);
        setSaving(true);
        try {
            if (editingId) await updateNews(editingId, input);
            else await createNews(input);
            resetLatestNewsDate();
            notify(
                editingId ? 'Novidade atualizada.' : input.publicada ? 'Novidade publicada. Os alunos veem em até 5 minutos.' : 'Rascunho salvo.',
                'success',
            );
            reset();
            await load();
        } catch (err) {
            setError(err instanceof Error && err.message ? err.message : 'Não foi possível salvar.');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (item: AdminNewsItem) => {
        const ok = await confirm({
            title: 'Apagar esta novidade?',
            message: `"${item.titulo}" sai da página de novidades. Não dá para desfazer.`,
            confirmLabel: 'Apagar',
            danger: true,
        });
        if (!ok) return;
        try {
            await deleteNews(item.id);
            resetLatestNewsDate();
            if (editingId === item.id) reset();
            notify('Novidade apagada.', 'success');
            await load();
        } catch (err) {
            notify(err instanceof Error && err.message ? err.message : 'Não foi possível apagar.', 'error');
        }
    };

    return (
        <div className={styles.settings}>
            <SettingsGroup
                id="news-form-title"
                title={editingId ? 'Editar novidade' : 'Nova novidade'}
                description={<>Aparece na página <a href="/novidades" target="_blank" rel="noopener noreferrer">Novidades</a> e acende o selo "Novo" no menu de quem ainda não viu. Use só para mudanças grandes.</>}
            >
                <form className={styles.newsForm} onSubmit={submit} noValidate>
                    <div className={styles.newsRow}>
                        <TextField label="Data" type="date" value={form.data} onChange={event => set('data', event.target.value)} required />
                        <Select
                            label="Tipo"
                            value={form.tipo}
                            onChange={event => set('tipo', event.target.value as NewsType)}
                            options={(Object.keys(TIPO_LABEL) as NewsType[]).map(id => ({ value: id, label: TIPO_LABEL[id] }))}
                        />
                    </div>
                    <TextField label="Título" value={form.titulo} onChange={event => set('titulo', event.target.value)} maxLength={120} required />
                    <div className={fieldStyles.field}>
                        <label className={fieldStyles.label} htmlFor={ids.texto}>Texto</label>
                        <textarea
                            id={ids.texto}
                            className={`${fieldStyles.control} ${styles.newsText}`}
                            value={form.texto}
                            onChange={event => set('texto', event.target.value)}
                            maxLength={1000}
                            rows={4}
                            required
                        />
                    </div>
                    <div className={fieldStyles.field}>
                        <label className={fieldStyles.label} htmlFor={ids.itens}>Detalhes (opcional, um por linha)</label>
                        <textarea
                            id={ids.itens}
                            className={`${fieldStyles.control} ${styles.newsText}`}
                            value={itemsText}
                            onChange={event => setItemsText(event.target.value)}
                            rows={3}
                        />
                    </div>
                    <div className={styles.newsRow}>
                        <TextField
                            label="Link (opcional)"
                            value={form.link_to}
                            onChange={event => set('link_to', event.target.value)}
                            placeholder="/conta/historico"
                            maxLength={200}
                            hint="Página do site, começando com /."
                        />
                        <TextField
                            label="Texto do link"
                            value={form.link_label}
                            onChange={event => set('link_label', event.target.value)}
                            placeholder="Abrir meu histórico"
                            maxLength={60}
                        />
                    </div>
                    <label className={styles.checkbox}>
                        <input type="checkbox" checked={form.publicada} onChange={event => set('publicada', event.target.checked)} />
                        Publicar agora (desmarcado = rascunho, só aparece aqui)
                    </label>
                    {error && <p className={styles.formError} role="alert">{error}</p>}
                    <div className={styles.formActions}>
                        {editingId && <Button variant="ghost" onClick={reset}>Cancelar edição</Button>}
                        <Button type="submit" loading={saving} loadingLabel="Salvando...">
                            {editingId ? 'Salvar alterações' : form.publicada ? 'Publicar novidade' : 'Salvar rascunho'}
                        </Button>
                    </div>
                </form>
            </SettingsGroup>

            <SettingsGroup id="news-list-title" title="Novidades" description="Da mais recente para a mais antiga.">
                {state.status === 'loading' && <p className={styles.muted} role="status">Carregando novidades...</p>}
                {state.status === 'error' && <p className={styles.formError} role="alert">{state.message}</p>}
                {state.status === 'ready' && state.items.length === 0 && <p className={styles.muted}>Nenhuma novidade ainda.</p>}
                {state.status === 'ready' && state.items.length > 0 && (
                    <ul className={styles.newsList}>
                        {state.items.map(item => (
                            <li key={item.id} className={styles.newsItem}>
                                <div className={styles.newsInfo}>
                                    <span className={styles.newsTitle}>{item.titulo}</span>
                                    <span className={styles.badges}>
                                        <span className={styles.note}>{formatNewsDate(item.data)}</span>
                                        <span className={styles.badge}>{TIPO_LABEL[item.tipo]}</span>
                                        {!item.publicada && <span className={styles.badgeAdmin}>Rascunho</span>}
                                    </span>
                                </div>
                                <div className={styles.actions}>
                                    <Button variant="secondary" onClick={() => startEdit(item)} aria-label={`Editar ${item.titulo}`}>Editar</Button>
                                    <Button variant="ghost" onClick={() => remove(item)} aria-label={`Apagar ${item.titulo}`}>Apagar</Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </SettingsGroup>
        </div>
    );
}
