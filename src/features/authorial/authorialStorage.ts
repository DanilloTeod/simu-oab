import type { AuthorialAnswers } from '@/api/authorial';
import type { SessionUser } from '@/features/auth/session';
import { isOption } from '@/types/question';

interface AuthorialDraft {
    id: string;
    index: number;
    answers: AuthorialAnswers;
}

const STORAGE_KEY = 'simu-oab:authorial-draft:v1';

function draftOwner(user: SessionUser | null): string | null {
    return user?.identity && user.sessionId ? JSON.stringify([user.identity, user.sessionId]) : null;
}

export function readAuthorialDraft(user: SessionUser | null): AuthorialDraft | null {
    const owner = draftOwner(user);
    if (!owner) return null;
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const { owner: previousOwner, id, index, answers } = JSON.parse(raw);
        if (previousOwner !== owner || typeof id !== 'string' || !Number.isInteger(index)
            || index < 0 || !answers || typeof answers !== 'object' || Array.isArray(answers)) return null;
        return { id, index, answers: Object.fromEntries(Object.entries(answers).filter((entry): entry is [string, NonNullable<AuthorialAnswers[string]>] => isOption(entry[1]))) };
    } catch {
        return null;
    }
}

export function saveAuthorialDraft(user: SessionUser | null, draft: AuthorialDraft): void {
    const owner = draftOwner(user);
    if (!owner) return;
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, owner }));
    } catch {
        // A sessão continua disponível enquanto a página está aberta.
    }
}

export function clearAuthorialDraft(user: SessionUser | null, id: string): void {
    if (readAuthorialDraft(user)?.id !== id) return;
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // O resultado salvo no servidor continua sendo a fonte da correção.
    }
}
