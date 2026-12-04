import { getToken, tokenClaims } from '@/api/client';

// Regras de sessão do aluno (mesmos valores do app antigo).
export const ACCOUNT_IDLE_LIMIT_MS = 60 * 60 * 1000;
export const ACTIVITY_SYNC_INTERVAL_MS = 2 * 60 * 1000;
export const IDLE_CHECK_INTERVAL_MS = 30_000;
// Presença ("Estudantes online"): o servidor considera online quem mandou sinal
// nos últimos 5 minutos, então 2 minutos entre envios tolera um atraso.
export const PRESENCE_INTERVAL_MS = 2 * 60 * 1000;
// Sem mexer no site por 15 minutos, a aba para de mandar presença até o aluno voltar.
export const PRESENCE_IDLE_MS = 15 * 60 * 1000;
export const LAST_ACTIVITY_KEY = 'account_last_activity_at';

export interface SessionUser {
    identity: string | null;
    sessionId: string | null;
    name: string;
    isAdmin: boolean;
    canUsePersonalTheme: boolean;
}

export function readStoredUser(): SessionUser | null {
    const token = getToken();
    if (!token) return null;
    const { sub, sid } = tokenClaims(token);
    return {
        identity: sub == null ? null : String(sub),
        sessionId: sid ?? null,
        name: localStorage.getItem('user_name') || 'Estudante',
        isAdmin: localStorage.getItem('is_admin') === 'true',
        canUsePersonalTheme: localStorage.getItem('can_use_personal_theme') === 'true',
    };
}

export function lastActivityAt(): number {
    return Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || 0;
}

export function isSessionIdle(now = Date.now()): boolean {
    const last = lastActivityAt();
    return Boolean(last) && now - last >= ACCOUNT_IDLE_LIMIT_MS;
}

/** Iniciais do nome para o avatar (até duas letras). */
export function initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'A';
}
