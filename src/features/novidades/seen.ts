import { useEffect, useState, useSyncExternalStore } from 'react';
import { getLatestNewsDate } from '@/api/news';

// Guarda a data da última novidade que o aluno já viu, para acender o aviso de "novo" no menu.
export const SEEN_KEY = 'novidades_vistas';
const EVENT = 'novidades-vistas';

export function readSeen(): string | null {
    try {
        return localStorage.getItem(SEEN_KEY);
    } catch {
        return null;
    }
}

/** Marca como vistas as novidades até `latest` (ao abrir a página de novidades). */
export function markSeen(latest: string | null) {
    if (!latest) return;
    try {
        if ((localStorage.getItem(SEEN_KEY) ?? '') >= latest) return;
        localStorage.setItem(SEEN_KEY, latest);
    } catch {
        // Sem localStorage (aba anônima): o aviso volta na próxima visita.
    }
    window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener('storage', onChange);
    };
}

/** true quando há novidade publicada mais recente que a última vista. */
export function useHasUnseenNews(): boolean {
    const seen = useSyncExternalStore(subscribe, readSeen, () => null);
    const [latest, setLatest] = useState<string | null>(null);
    useEffect(() => {
        let alive = true;
        getLatestNewsDate().then(value => alive && setLatest(value));
        return () => {
            alive = false;
        };
    }, []);
    return Boolean(latest) && (seen ?? '') < (latest ?? '');
}
