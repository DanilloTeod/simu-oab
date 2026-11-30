import { useEffect, useRef } from 'react';
import { touchSession } from '@/api/auth';
import {
    ACTIVITY_SYNC_INTERVAL_MS,
    IDLE_CHECK_INTERVAL_MS,
    isSessionIdle,
    LAST_ACTIVITY_KEY,
    lastActivityAt,
} from './session';

const INTERACTION_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'] as const;
const STORAGE_WRITE_INTERVAL_MS = 10_000;

/**
 * Encerra a sessão após 1 hora sem interação e, enquanto o aluno usa o site,
 * avisa o servidor a cada 2 minutos (o servidor pode devolver um token renovado).
 */
export function useInactivityLogout(enabled: boolean, onExpire: () => void): void {
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    useEffect(() => {
        if (!enabled) return;
        let lastSync = 0;
        let lastWrite = 0;
        let syncing = false;

        const expire = () => onExpireRef.current();

        const sync = () => {
            if (syncing) return;
            syncing = true;
            touchSession()
                .then(valid => {
                    lastSync = Date.now();
                    if (!valid) expire();
                })
                .catch(() => undefined)
                .finally(() => { syncing = false; });
        };

        const check = () => {
            if (isSessionIdle()) {
                expire();
                return;
            }
            const now = Date.now();
            if (now - lastActivityAt() <= ACTIVITY_SYNC_INTERVAL_MS && now - lastSync >= ACTIVITY_SYNC_INTERVAL_MS) sync();
        };

        const onInteraction = () => {
            const now = Date.now();
            if (isSessionIdle(now)) {
                expire();
                return;
            }
            if (now - lastWrite >= STORAGE_WRITE_INTERVAL_MS) {
                localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
                lastWrite = now;
            }
            if (now - lastSync >= ACTIVITY_SYNC_INTERVAL_MS) sync();
        };

        if (!lastActivityAt()) localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        check();
        INTERACTION_EVENTS.forEach(name => document.addEventListener(name, onInteraction, { passive: true }));
        document.addEventListener('visibilitychange', check);
        const interval = window.setInterval(check, IDLE_CHECK_INTERVAL_MS);

        return () => {
            INTERACTION_EVENTS.forEach(name => document.removeEventListener(name, onInteraction));
            document.removeEventListener('visibilitychange', check);
            window.clearInterval(interval);
        };
    }, [enabled]);
}
