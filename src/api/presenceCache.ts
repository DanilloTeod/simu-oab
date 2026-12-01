import { STORAGE_KEYS } from './client';

/**
 * Último envio de presença deste navegador, compartilhado entre as abas.
 * Assim, com várias abas abertas, só uma conversa com o servidor e as outras
 * leem o total daqui.
 */
export interface PresencePing {
    at: number;
    total: number;
    loggedIn: boolean;
}

export function readPresencePing(): PresencePing | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.presenceLastPing);
        if (!raw) return null;
        const data = JSON.parse(raw) as Partial<PresencePing>;
        if (typeof data.at !== 'number' || !Number.isInteger(data.total) || typeof data.loggedIn !== 'boolean') return null;
        return data as PresencePing;
    } catch {
        return null;
    }
}

export function savePresencePing(ping: PresencePing): void {
    try {
        localStorage.setItem(STORAGE_KEYS.presenceLastPing, JSON.stringify(ping));
    } catch {
        // Sem localStorage cada aba só manda a própria presença.
    }
}
