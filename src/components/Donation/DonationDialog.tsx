import { useEffect, useId, useRef, useState } from 'react';
import type { PixKeyType, PublicDonation } from '@/api/donation';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { useToast } from '@/components/Toast/ToastProvider';
import { copyText } from './clipboard';
import styles from './Donation.module.css';
import { DonationNoticeForm, DonationThanks } from './DonationNoticeForm';
import { PixQrCode } from './PixQrCode';

type ActiveDonation = Extract<PublicDonation, { ativo: true }>;
type CopyTarget = 'codigo' | 'chave';
type Step = 'pix' | 'aviso' | 'obrigado';

export const KEY_TYPE_LABEL: Record<PixKeyType, string> = {
    cpf: 'CPF',
    cnpj: 'CNPJ',
    email: 'Email',
    telefone: 'Telefone',
    aleatoria: 'Chave aleatória',
};

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatValue(value: number): string {
    return Number.isInteger(value) ? `R$ ${value}` : BRL.format(value);
}

/** Mostra a chave como as pessoas costumam ler (o valor copiado é sempre o original). */
export function displayKey(type: PixKeyType, key: string): string {
    if (type === 'cpf' && key.length === 11) return key.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    if (type === 'cnpj' && key.length === 14) return key.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    if (type === 'telefone') return key.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
    return key;
}

/**
 * Caixa com QR code, Pix "copia e cola" e a chave. Abrir a caixa não envia nada ao servidor;
 * só o "Já fiz meu Pix", se a pessoa quiser, manda nome e email para o agradecimento.
 */
export function DonationDialog({ donation, onClose, preview = false }: { donation: ActiveDonation; onClose(): void; preview?: boolean }) {
    const notify = useToast();
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const [selected, setSelected] = useState(0);
    const [step, setStep] = useState<Step>('pix');
    // Botões que acabaram de copiar; cada um volta ao normal sozinho depois de 3 s.
    const [copied, setCopied] = useState<Record<CopyTarget, boolean>>({ codigo: false, chave: false });
    const copiedTimers = useRef<Partial<Record<CopyTarget, number>>>({});
    const option = donation.opcoes[selected] ?? donation.opcoes[0];

    useEffect(() => () => Object.values(copiedTimers.current).forEach(id => window.clearTimeout(id)), []);

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        closeRef.current?.focus();
        return () => {
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, []);

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
        }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]',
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

    const copy = async (what: CopyTarget, text: string, done: string) => {
        if (!(await copyText(text))) {
            notify('Não foi possível copiar. Selecione o texto e copie manualmente.', 'error');
            return;
        }
        notify(done, 'success');
        setCopied(current => ({ ...current, [what]: true }));
        window.clearTimeout(copiedTimers.current[what]);
        copiedTimers.current[what] = window.setTimeout(() => setCopied(current => ({ ...current, [what]: false })), 3000);
    };

    return (
        <div className={styles.backdrop} onMouseDown={event => event.target === event.currentTarget && onClose()}>
            <div
                ref={dialogRef}
                className={styles.dialog}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={step === 'pix' && donation.mensagem ? messageId : undefined}
                onKeyDown={onKeyDown}
            >
                <div className={styles.dialogHeader}>
                    <h2 id={titleId} className={styles.title}>{step === 'aviso' ? 'Já fiz meu Pix' : donation.titulo}</h2>
                    <button ref={closeRef} type="button" className={styles.close} aria-label="Fechar" onClick={onClose}>
                        <Icon name="x" />
                    </button>
                </div>
                {step === 'aviso' && (
                    <DonationNoticeForm
                        value={option.valor}
                        preview={preview}
                        onBack={() => setStep('pix')}
                        onSent={() => setStep('obrigado')}
                    />
                )}
                {step === 'obrigado' && <DonationThanks onClose={onClose} />}
                {step === 'pix' && (
                    <>
                        {donation.mensagem && <p id={messageId} className={styles.message}>{donation.mensagem}</p>}

                        {donation.opcoes.length > 1 && (
                            <div className={styles.values} role="radiogroup" aria-label="Valor do Pix">
                                {donation.opcoes.map((item, index) => (
                                    <button
                                        key={item.valor ?? 'livre'}
                                        type="button"
                                        role="radio"
                                        aria-checked={index === selected}
                                        className={`${styles.value} ${index === selected ? styles.valueActive : ''}`}
                                        onClick={() => setSelected(index)}
                                    >
                                        {item.valor === null ? 'Qualquer valor' : formatValue(item.valor)}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className={styles.qr}>
                            <PixQrCode
                                payload={option.payload}
                                label={`QR code do Pix${option.valor === null ? '' : ` de ${formatValue(option.valor)}`}`}
                            />
                            <p className={styles.qrHint}>Abra o app do banco, escolha Pix e leia o QR code.</p>
                        </div>

                        <Button
                            block
                            className={copied.codigo ? styles.copiedButton : undefined}
                            onClick={() => copy('codigo', option.payload, 'Código Pix copiado. Cole no app do banco em "Pix copia e cola".')}
                        >
                            {copied.codigo
                                ? <><Icon name="check" size={16} /> Código copiado</>
                                : <><Icon name="copy" size={16} /> Copiar código Pix (copia e cola)</>}
                        </Button>

                        <dl className={styles.details}>
                            <div>
                                <dt>Chave Pix ({KEY_TYPE_LABEL[donation.tipo_chave]})</dt>
                                <dd className={styles.keyRow}>
                                    <span className={styles.key}>{displayKey(donation.tipo_chave, donation.chave)}</span>
                                    <button
                                        type="button"
                                        className={`${styles.copyKey} ${copied.chave ? styles.copyKeyDone : ''}`}
                                        onClick={() => copy('chave', donation.chave, 'Chave Pix copiada.')}
                                    >
                                        {copied.chave
                                            ? <><Icon name="check" size={14} /> Chave copiada</>
                                            : <><Icon name="copy" size={14} /> Copiar chave</>}
                                    </button>
                                </dd>
                            </div>
                            <div>
                                <dt>Quem recebe</dt>
                                <dd>{donation.nome_recebedor} · {donation.cidade}</dd>
                            </div>
                        </dl>
                        <p className="visually-hidden" role="status" aria-live="polite">
                            {copied.codigo ? 'Código Pix copiado. ' : ''}{copied.chave ? 'Chave Pix copiada.' : ''}
                        </p>
                        <p className={styles.safety}>
                            Antes de confirmar, confira no app do banco se o nome de quem recebe é o mesmo daqui.
                        </p>
                        <div className={styles.noticeCall}>
                            <Button variant="secondary" block onClick={() => setStep('aviso')}>
                                <Icon name="heart" size={16} /> Já fiz meu Pix
                            </Button>
                            <p className={styles.safety}>Avise aqui para receber um agradecimento por email.</p>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
