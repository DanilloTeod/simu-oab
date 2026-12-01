import { useNotificationSettings } from '@/components/Toast/ToastProvider';
import styles from './Account.module.css';

export function NotificationSettings() {
    const { enabled, setEnabled } = useNotificationSettings();
    return (
        <label className={styles.switchRow}>
            <span className={styles.switchText}>
                <strong>Notificações do site</strong>
                <span>
                    {enabled
                        ? 'Avisos no canto da tela, com som, quando algo é salvo ou muda.'
                        : 'Desativadas. Só avisos de erro aparecem, sem som.'}
                </span>
            </span>
            <input
                type="checkbox"
                role="switch"
                className={styles.switch}
                checked={enabled}
                onChange={event => setEnabled(event.target.checked)}
            />
        </label>
    );
}
