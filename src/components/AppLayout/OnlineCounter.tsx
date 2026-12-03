import { usePresenceState } from '@/features/auth/PresenceContext';
import styles from './AppLayout.module.css';

/** Só aparece quando há número: um "-" enquanto carrega (ou com o servidor fora) parecia erro. */
export function OnlineCounter() {
    const presence = usePresenceState();
    if (presence.status !== 'ok') return null;
    return (
        <p className={styles.online} role="status" aria-live="polite" data-status={presence.status}>
            <span className={styles.onlineDot} aria-hidden="true" />
            Estudantes online: {presence.total}
        </p>
    );
}
