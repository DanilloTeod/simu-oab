import { usePresenceState } from '@/features/auth/PresenceContext';
import styles from './AppLayout.module.css';

export function OnlineCounter() {
    const presence = usePresenceState();
    const label = presence.status === 'ok' ? `Estudantes online: ${presence.total}` : 'Estudantes online: -';
    return (
        <p className={styles.online} role="status" aria-live="polite" data-status={presence.status}>
            <span className={styles.onlineDot} aria-hidden="true" />
            {label}
        </p>
    );
}
