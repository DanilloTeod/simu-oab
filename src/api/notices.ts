import { request } from './client';

/** Preferência "receber avisos por email", pelo link do rodapé do email (sem login). */
export async function getEmailNotices(token: string): Promise<{ aceita_avisos: boolean }> {
    return request(`/api/avisos?t=${encodeURIComponent(token)}`);
}

export async function setEmailNotices(token: string, aceita: boolean): Promise<{ aceita_avisos: boolean }> {
    return request('/api/avisos', { method: 'POST', json: { t: token, aceita_avisos: aceita } });
}
