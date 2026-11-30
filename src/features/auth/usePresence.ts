import { useEffect, useState } from 'react';
import { updatePresence } from '@/api/presence';
import { PRESENCE_INTERVAL_MS } from './session';

export type PresenceState = { status: 'loading' } | { status: 'ok'; total: number } | { status: 'error' };

/** Marca este navegador como online a cada 30 s (com a aba visível) e devolve o total. */
export function usePresence(userKey: string): PresenceState {
    const [state, setState] = useState<PresenceState>({ status: 'loading' });

    useEffect(() => {
        let active = true;
        const ping = () => {
            if (document.visibilityState === 'hidden') return;
            updatePresence()
                .then(total => active && setState({ status: 'ok', total }))
                .catch(() => active && setState({ status: 'error' }));
        };
        ping();
        const interval = window.setInterval(ping, PRESENCE_INTERVAL_MS);
        const onVisible = () => document.visibilityState === 'visible' && ping();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            active = false;
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [userKey]);

    return state;
}
