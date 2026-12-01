import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '@/api/client';
import { updatePresence } from '@/api/presence';
import { readPresencePing } from '@/api/presenceCache';
import { PRESENCE_IDLE_MS, PRESENCE_INTERVAL_MS } from './session';

export type PresenceState = { status: 'loading' } | { status: 'ok'; total: number } | { status: 'error' };

const INTERACTION_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'] as const;
// Folga para os relógios das abas não fazerem duas delas enviarem no mesmo ciclo.
const SHARED_PING_SLACK_MS = 10_000;

/**
 * Marca este navegador como online e devolve o total de estudantes online.
 *
 * Para gastar pouco do servidor:
 * - envia a cada 2 minutos, e só com a aba visível;
 * - para quando o aluno fica 15 minutos sem mexer no site e volta no primeiro clique ou tecla;
 * - com várias abas abertas, só uma envia; as outras usam o total que ela recebeu.
 */
export function usePresence(userKey: string): PresenceState {
    const [state, setState] = useState<PresenceState>({ status: 'loading' });

    useEffect(() => {
        let active = true;
        let sending = false;
        let lastInteraction = Date.now();

        const loggedIn = () => Boolean(localStorage.getItem(STORAGE_KEYS.token));

        /** Total recente enviado por esta ou outra aba, se ainda valer para a conta atual. */
        const recentPing = (now: number) => {
            const ping = readPresencePing();
            if (!ping || ping.loggedIn !== loggedIn()) return null;
            const age = now - ping.at;
            return age >= 0 && age < PRESENCE_INTERVAL_MS - SHARED_PING_SLACK_MS ? ping : null;
        };

        const tick = () => {
            if (!active || sending || document.visibilityState === 'hidden') return;
            const now = Date.now();
            const shared = recentPing(now);
            if (shared) {
                setState({ status: 'ok', total: shared.total });
                return;
            }
            if (now - lastInteraction >= PRESENCE_IDLE_MS) return;
            sending = true;
            updatePresence()
                .then(total => active && setState({ status: 'ok', total }))
                .catch(() => active && setState({ status: 'error' }))
                .finally(() => { sending = false; });
        };

        const onInteraction = () => {
            const wasIdle = Date.now() - lastInteraction >= PRESENCE_IDLE_MS;
            lastInteraction = Date.now();
            if (wasIdle) tick();
        };

        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return;
            lastInteraction = Date.now();
            tick();
        };

        // Outra aba acabou de enviar: mostra o mesmo total sem chamar o servidor.
        const onStorage = (event: StorageEvent) => {
            if (event.key !== STORAGE_KEYS.presenceLastPing) return;
            const shared = recentPing(Date.now());
            if (shared && active) setState({ status: 'ok', total: shared.total });
        };

        tick();
        // Conferir a cada minuto é barato (só lê o localStorage); o envio continua a cada 2 minutos.
        const interval = window.setInterval(tick, PRESENCE_INTERVAL_MS / 2);
        INTERACTION_EVENTS.forEach(name => window.addEventListener(name, onInteraction, { passive: true, capture: true }));
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('storage', onStorage);
        return () => {
            active = false;
            window.clearInterval(interval);
            INTERACTION_EVENTS.forEach(name => window.removeEventListener(name, onInteraction, { capture: true }));
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('storage', onStorage);
        };
    }, [userKey]);

    return state;
}
