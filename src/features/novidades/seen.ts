import { useSyncExternalStore } from 'react';
import { ULTIMA_NOVIDADE } from './novidades';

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

/** Marca todas as novidades atuais como vistas (ao abrir a página de novidades). */
export function markSeen() {
    try {
        localStorage.setItem(SEEN_KEY, ULTIMA_NOVIDADE);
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

/** true quando há novidade mais recente que a última vista. */
export function useHasUnseenNews(): boolean {
    const seen = useSyncExternalStore(subscribe, readSeen, () => null);
    return Boolean(ULTIMA_NOVIDADE) && (seen ?? '') < ULTIMA_NOVIDADE;
}
