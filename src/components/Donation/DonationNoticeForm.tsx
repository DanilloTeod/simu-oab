import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { getProfile } from '@/api/auth';
import { ApiError } from '@/api/client';
import { sendDonationNotice } from '@/api/donation';
import { Button } from '@/components/Button/Button';
import fieldStyles from '@/components/Field.module.css';
import { Icon } from '@/components/Icon/Icon';
import { TextField } from '@/components/TextField/TextField';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './Donation.module.css';

export const MAX_NOTICE_MESSAGE = 500;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
    /** Valor escolhido na caixa do Pix (null = qualquer valor). */
    value: number | null;
    /** Prévia no painel admin: mostra o formulário, mas não envia. */
    preview?: boolean;
    onBack(): void;
    onSent(): void;
}

function valueText(value: number | null): string {
    if (value === null) return '';
    return Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',');
}

/** "Já fiz meu Pix": nome e email para receber o agradecimento depois que o Pix for conferido. */
export function DonationNoticeForm({ value, preview = false, onBack, onSent }: Props) {
    const { user } = useAuth();
    const messageId = useId();
    const nameRef = useRef<HTMLInputElement>(null);
    const [name, setName] = useState(user?.name ?? '');
    const [email, setEmail] = useState('');
    const [amount, setAmount] = useState(valueText(value));
    const [message, setMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        nameRef.current?.focus();
        if (!user) return;
        // Com sessão, já preenche com os dados da conta (a pessoa pode mudar).
        let alive = true;
        getProfile()
            .then(profile => {
                if (!alive) return;
                setName(current => current || profile.nome);
                setEmail(current => current || profile.email);
            })
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, [user]);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (name.trim().length < 2) {
            setError('Informe seu nome.');
            return;
        }
        if (!EMAIL.test(email.trim())) {
            setError('Informe um email válido para receber o agradecimento.');
            return;
        }
        if (preview) {
            setError('Prévia do painel: aqui o aviso não é enviado.');
            return;
        }
        setError(null);
        setSending(true);
        try {
            await sendDonationNotice({
                nome: name.trim(),
                email: email.trim(),
                valor: amount.trim() || undefined,
                mensagem: message.trim() || undefined,
            });
            onSent();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Não foi possível enviar agora. Tente de novo.');
            setSending(false);
        }
    };

    return (
        <form className={styles.notice} onSubmit={submit} noValidate>
            <p className={styles.message}>
                Conte quem você é e, assim que o Pix for conferido no banco, você recebe um email de agradecimento.
            </p>
            <TextField
                ref={nameRef}
                label="Seu nome"
                autoComplete="name"
                value={name}
                onChange={event => setName(event.target.value)}
                maxLength={120}
                disabled={sending}
            />
            <TextField
                label="Seu email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                maxLength={150}
                disabled={sending}
            />
            <TextField
                label="Valor do Pix (opcional)"
                inputMode="decimal"
                placeholder="Ex.: 10"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                maxLength={12}
                hint="Ajuda a achar o seu Pix no extrato."
                disabled={sending}
            />
            <div className={fieldStyles.field}>
                <label className={fieldStyles.label} htmlFor={messageId}>Recado (opcional)</label>
                <textarea
                    id={messageId}
                    className={`${fieldStyles.control} ${styles.noticeTextarea}`}
                    value={message}
                    onChange={event => setMessage(event.target.value)}
                    maxLength={MAX_NOTICE_MESSAGE}
                    rows={3}
                    disabled={sending}
                />
            </div>
            <p className={styles.safety}>
                Seu nome e email são usados só para conferir o Pix e mandar o agradecimento.{' '}
                <a href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a>.
            </p>
            {error && <p className={fieldStyles.error} role="alert">{error}</p>}
            <div className={styles.noticeActions}>
                <Button variant="secondary" onClick={onBack} disabled={sending}>
                    <Icon name="chevron-left" size={16} /> Voltar ao Pix
                </Button>
                <Button type="submit" loading={sending} loadingLabel="Enviando...">Avisar</Button>
            </div>
        </form>
    );
}

/** Tela final, depois do aviso enviado. */
export function DonationThanks({ onClose }: { onClose(): void }) {
    return (
        <div className={styles.thanks} role="status">
            <span className={styles.thanksIcon} aria-hidden="true"><Icon name="heart" size={28} /></span>
            <h3 className={styles.thanksTitle}>Muito obrigado!</h3>
            <p className={styles.message}>
                Recebemos o seu aviso. Assim que o Pix for conferido, você recebe um email de agradecimento.
            </p>
            <Button block onClick={onClose}>Fechar</Button>
        </div>
    );
}
