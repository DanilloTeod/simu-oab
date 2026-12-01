import { request, STORAGE_KEYS } from './client';
import { savePresencePing } from './presenceCache';

function presenceSessionId(): string {
    let id = localStorage.getItem(STORAGE_KEYS.presenceSession);
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(STORAGE_KEYS.presenceSession, id);
    }
    return id;
}

/** Marca este navegador como online e devolve o total de estudantes online. */
export async function updatePresence(): Promise<number> {
    const loggedIn = Boolean(localStorage.getItem(STORAGE_KEYS.token));
    const data = await request<{ online_total: number }>('/api/presenca', {
        method: 'POST',
        auth: loggedIn,
        json: { session_id: presenceSessionId() },
    });
    if (!Number.isInteger(data.online_total) || data.online_total < 0) {
        throw new Error('O servidor retornou uma contagem de estudantes online inválida.');
    }
    savePresencePing({ at: Date.now(), total: data.online_total, loggedIn });
    return data.online_total;
}
