import { useEffect, useState } from 'react';
import { getProfile, updateProfile } from '@/api/auth';
import { useToast } from '@/components/Toast/ToastProvider';
import styles from './Account.module.css';

/** "Receber avisos por email": novidades que o suporte manda para todos os alunos. */
export function EmailNoticeSettings() {
    const notify = useToast();
    const [enabled, setEnabled] = useState<boolean | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let alive = true;
        Promise.resolve(getProfile())
            .then(profile => alive && setEnabled(profile?.aceita_avisos !== false))
            .catch(() => alive && setEnabled(null));
        return () => {
            alive = false;
        };
    }, []);

    const change = async (next: boolean) => {
        setSaving(true);
        setEnabled(next);
        try {
            await updateProfile({ aceita_avisos: next });
            notify(next ? 'Você vai receber os avisos por email.' : 'Pronto, você não vai mais receber avisos por email.', 'success');
        } catch (err) {
            setEnabled(!next);
            notify(err instanceof Error && err.message ? err.message : 'Não foi possível salvar.', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <label className={styles.switchRow}>
            <span className={styles.switchText}>
                <strong>Receber avisos por email</strong>
                <span>
                    {enabled === false
                        ? 'Desligado. Você só recebe emails da sua conta (código de cadastro, nova senha).'
                        : 'Novidades do site, como edições novas. Poucos por mês. Emails da sua conta chegam de qualquer jeito.'}
                </span>
            </span>
            <input
                type="checkbox"
                role="switch"
                className={styles.switch}
                checked={enabled !== false}
                disabled={enabled === null || saving}
                onChange={event => change(event.target.checked)}
            />
        </label>
    );
}
