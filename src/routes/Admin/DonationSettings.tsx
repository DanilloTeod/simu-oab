import { useEffect, useId, useState, type FormEvent } from 'react';
import { getAdminDonation, saveAdminDonation, type AdminDonation, type DonationConfig, type DonationPlace, type PixKeyType } from '@/api/donation';
import { Button } from '@/components/Button/Button';
import { DonationDialog, KEY_TYPE_LABEL } from '@/components/Donation/DonationDialog';
import { publishDonationUpdate } from '@/components/Donation/useDonation';
import fieldStyles from '@/components/Field.module.css';
import { Select } from '@/components/Select/Select';
import { TextField } from '@/components/TextField/TextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { SettingsGroup } from '@/routes/Account/SettingsGroup';
import styles from './Admin.module.css';

const PLACES: { id: DonationPlace; label: string; hint: string }[] = [
    { id: 'topo', label: 'Topo da página inicial', hint: 'cartão ao lado de "Bom te ver de novo"' },
    { id: 'rodape', label: 'Rodapé da página inicial', hint: 'ao lado de "Falar com o suporte"' },
    { id: 'inicio', label: 'Faixa na página inicial', hint: 'logo acima do rodapé' },
    { id: 'menu', label: 'Menu lateral', hint: 'em todas as páginas; no celular, no fim da página' },
];

const KEY_HINT: Record<PixKeyType, string> = {
    cpf: 'Com ou sem pontos, ex.: 123.456.789-09.',
    cnpj: 'Com ou sem pontos, ex.: 12.345.678/0001-95.',
    email: 'O email cadastrado como chave no banco.',
    telefone: 'DDD + número, ex.: (11) 91234-5678.',
    aleatoria: 'A chave de 36 caracteres que o banco gerou.',
};

const BRL_INPUT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

function valuesToText(values: number[]): string {
    return values.map(value => BRL_INPUT.format(value).replace(/\./g, '')).join(' ');
}

/** "5 10,50 20" → [5, 10.5, 20]; devolve null se algum pedaço não for número. */
export function parseValues(text: string): number[] | null {
    const parts = text.split(/[\s;]+/).filter(Boolean);
    const values = parts.map(part => Number(part.replace(/^R\$/i, '').replace(',', '.')));
    return values.every(value => Number.isFinite(value)) ? values : null;
}

type State =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; saved: AdminDonation };

export function DonationSettings() {
    const notify = useToast();
    const messageId = useId();
    const [state, setState] = useState<State>({ status: 'loading' });
    const [form, setForm] = useState<DonationConfig | null>(null);
    const [valuesText, setValuesText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [preview, setPreview] = useState(false);

    const apply = (data: AdminDonation) => {
        setState({ status: 'ready', saved: data });
        setForm(data.config);
        setValuesText(valuesToText(data.config.valores));
    };

    useEffect(() => {
        let alive = true;
        getAdminDonation()
            .then(data => alive && apply(data))
            .catch(err => alive && setState({ status: 'error', message: err instanceof Error ? err.message : 'Não foi possível carregar.' }));
        return () => {
            alive = false;
        };
    }, []);

    if (state.status === 'loading' || (state.status === 'ready' && !form)) {
        return <p className={styles.muted} role="status">Carregando configuração do apoio...</p>;
    }
    if (state.status === 'error' || !form) {
        return <p className={styles.formError} role="alert">{state.status === 'error' ? state.message : ''}</p>;
    }

    const set = <K extends keyof DonationConfig>(key: K, value: DonationConfig[K]) => {
        setForm(current => (current ? { ...current, [key]: value } : current));
    };
    const togglePlace = (place: DonationPlace, on: boolean) => {
        set('locais', on ? [...form.locais, place] : form.locais.filter(item => item !== place));
    };

    const parsedValues = parseValues(valuesText);
    const dirty = JSON.stringify({ ...form, valores: parsedValues }) !== JSON.stringify(state.saved.config);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (!parsedValues) {
            setError('Valores sugeridos: use só números separados por espaço, ex.: 5 10 20.');
            return;
        }
        setError(null);
        setSaving(true);
        try {
            const result = await saveAdminDonation({ ...form, valores: parsedValues });
            apply(result);
            publishDonationUpdate(result.publico);
            notify(result.config.ativo ? 'Apoio via Pix salvo e visível no site.' : 'Apoio via Pix salvo (desligado).', 'success');
        } catch (err) {
            setError(err instanceof Error && err.message ? err.message : 'Não foi possível salvar.');
        } finally {
            setSaving(false);
        }
    };

    const updatedAt = state.saved.atualizado_em
        ? new Date(state.saved.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        : null;
    const live = state.saved.config.ativo;

    return (
        <form className={styles.settings} onSubmit={submit} noValidate>
            <SettingsGroup
                id="donation-status-title"
                title="Botão de apoio"
                description="Um botão discreto que abre o QR code e a chave Pix. Não registra cliques nem envia nada sobre quem abriu."
            >
                <div className={styles.donationStatus}>
                    <label className={styles.checkbox}>
                        <input type="checkbox" checked={form.ativo} onChange={event => set('ativo', event.target.checked)} />
                        Mostrar o botão no site
                    </label>
                    <span className={live ? styles.badgeOnline : styles.badge}>{live ? 'No ar' : 'Desligado'}</span>
                </div>
                <p className={styles.note}>
                    {updatedAt ? `Última alteração em ${updatedAt}.` : 'Ainda não configurado.'} Depois de salvar, o site pode levar até 1 minuto para mostrar a mudança.
                </p>
            </SettingsGroup>

            <SettingsGroup
                id="donation-pix-title"
                title="Chave Pix"
                description="Para onde vai o dinheiro. Nome e cidade aparecem no app do banco de quem paga, então use os mesmos do seu cadastro no banco."
            >
                <div className={styles.donationFields}>
                    <Select
                        label="Tipo de chave"
                        value={form.tipo_chave}
                        onChange={event => set('tipo_chave', event.target.value as PixKeyType)}
                        options={(Object.keys(KEY_TYPE_LABEL) as PixKeyType[]).map(id => ({ value: id, label: KEY_TYPE_LABEL[id] }))}
                    />
                    <TextField
                        label="Chave"
                        value={form.chave}
                        onChange={event => set('chave', event.target.value)}
                        maxLength={100}
                        autoComplete="off"
                        spellCheck={false}
                        hint={KEY_HINT[form.tipo_chave]}
                    />
                    <TextField
                        label="Nome de quem recebe"
                        value={form.nome_recebedor}
                        onChange={event => set('nome_recebedor', event.target.value)}
                        maxLength={25}
                        hint="Até 25 letras; acentos são removidos no código Pix."
                    />
                    <TextField
                        label="Cidade"
                        value={form.cidade}
                        onChange={event => set('cidade', event.target.value)}
                        maxLength={15}
                        hint="Até 15 letras."
                    />
                    <TextField
                        label="Descrição no Pix (opcional)"
                        value={form.descricao_pix}
                        onChange={event => set('descricao_pix', event.target.value)}
                        maxLength={40}
                        hint='Aparece no comprovante em alguns bancos, ex.: "Apoio Simu OAB".'
                    />
                    <TextField
                        label="Valores sugeridos (opcional)"
                        value={valuesText}
                        onChange={event => setValuesText(event.target.value)}
                        inputMode="decimal"
                        placeholder="5 10 20"
                        hint='Até 8, separados por espaço. "Qualquer valor" sempre aparece.'
                        error={parsedValues ? null : 'Use só números, ex.: 5 10 20.'}
                    />
                </div>
            </SettingsGroup>

            <SettingsGroup
                id="donation-text-title"
                title="Texto e lugar"
                description="O que aparece no botão e na caixa que abre ao clicar."
            >
                <div className={styles.donationFields}>
                    <TextField label="Texto do botão" value={form.texto_botao} onChange={event => set('texto_botao', event.target.value)} maxLength={30} />
                    <TextField label="Título da caixa" value={form.titulo} onChange={event => set('titulo', event.target.value)} maxLength={60} />
                    <div className={`${fieldStyles.field} ${styles.donationWide}`}>
                        <label className={fieldStyles.label} htmlFor={messageId}>Mensagem</label>
                        <textarea
                            id={messageId}
                            className={`${fieldStyles.control} ${styles.donationTextarea}`}
                            value={form.mensagem}
                            onChange={event => set('mensagem', event.target.value)}
                            maxLength={400}
                            rows={4}
                        />
                        <p className={fieldStyles.hint}>{form.mensagem.length}/400 · texto simples, sem links nem formatação.</p>
                    </div>
                    <fieldset className={`${styles.donationPlaces} ${styles.donationWide}`}>
                        <legend className={fieldStyles.label}>Onde o botão aparece</legend>
                        {PLACES.map(place => (
                            <label key={place.id} className={styles.checkbox}>
                                <input
                                    type="checkbox"
                                    checked={form.locais.includes(place.id)}
                                    onChange={event => togglePlace(place.id, event.target.checked)}
                                />
                                <span>{place.label} <span className={styles.muted}>({place.hint})</span></span>
                            </label>
                        ))}
                    </fieldset>
                </div>
            </SettingsGroup>

            {error && <p className={styles.formError} role="alert">{error}</p>}
            {dirty && !error && (
                <p className={styles.unsaved} role="status">
                    Há alterações não salvas. Clique em <strong>Salvar</strong> para o botão mudar no site.
                </p>
            )}
            <div className={styles.actions}>
                <Button
                    variant="secondary"
                    disabled={!state.saved.previa?.ativo}
                    title={state.saved.previa ? undefined : 'Salve a chave, o nome e a cidade para ver a prévia.'}
                    onClick={() => setPreview(true)}
                >
                    {dirty ? 'Ver como fica (versão salva)' : 'Ver como fica'}
                </Button>
                <Button type="submit" disabled={!dirty} loading={saving} loadingLabel="Salvando...">Salvar</Button>
            </div>
            {preview && state.saved.previa?.ativo && (
                <DonationDialog donation={state.saved.previa} preview onClose={() => setPreview(false)} />
            )}
        </form>
    );
}
