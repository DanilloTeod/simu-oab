import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authApi from '@/api/auth';
import { ApiError, STORAGE_KEYS } from '@/api/client';
import { updatePresence } from '@/api/presence';
import { useToast } from '@/components/Toast/ToastProvider';
import { useTheme } from '@/features/themes/ThemeContext';
import { isSessionIdle, readStoredUser, type SessionUser } from './session';
import { useInactivityLogout } from './useInactivityLogout';

interface AuthContextValue {
    user: SessionUser | null;
    login(email: string, senha: string): Promise<void>;
    /** Sai da conta. A mensagem opcional aparece como notificação. */
    logout(message?: string): void;
    /** Relê os dados da conta no servidor (nome, admin, tema pessoal). */
    refresh(): Promise<void>;
    /** Atualiza o estado depois que outra parte do app mudou a sessão (ex.: 401). */
    syncFromStorage(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const IDLE_MESSAGE = 'Sua sessão foi encerrada após uma hora de inatividade.';

function initialUser(): SessionUser | null {
    if (readStoredUser() && isSessionIdle()) {
        void authApi.logout().catch(() => undefined);
        return null;
    }
    return readStoredUser();
}

function sameUser(a: SessionUser | null, b: SessionUser | null): boolean {
    if (a === null || b === null) return a === b;
    return a.identity === b.identity && a.sessionId === b.sessionId && a.name === b.name
        && a.isAdmin === b.isAdmin && a.canUsePersonalTheme === b.canUsePersonalTheme;
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<SessionUser | null>(initialUser);
    const notify = useToast();
    const { refresh: refreshTheme } = useTheme();

    const syncFromStorage = useCallback(() => {
        // Mantém o mesmo objeto quando nada mudou: quem depende de `user`
        // (ex.: a lista de erros da revisão) não recarrega à toa.
        const next = readStoredUser();
        setUser(current => (sameUser(current, next) ? current : next));
        refreshTheme();
    }, [refreshTheme]);

    const refresh = useCallback(async () => {
        try {
            await authApi.getProfile();
        } catch (erro) {
            if (!(erro instanceof ApiError && erro.status === 401)) throw erro;
        } finally {
            syncFromStorage();
        }
    }, [syncFromStorage]);

    const login = useCallback(async (email: string, senha: string) => {
        await authApi.login(email, senha);
        syncFromStorage();
    }, [syncFromStorage]);

    const logout = useCallback((message?: string) => {
        void authApi.logout().catch(() => {
            if (!message) notify('Você saiu neste navegador. O servidor não confirmou o encerramento da sessão.', 'error');
        });
        syncFromStorage();
        updatePresence().catch(() => undefined);
        if (message) notify(message, 'info');
    }, [notify, syncFromStorage]);

    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key === STORAGE_KEYS.token || event.key === null) syncFromStorage();
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [syncFromStorage]);

    const expire = useCallback(() => logout(IDLE_MESSAGE), [logout]);
    useInactivityLogout(user !== null, expire);

    // Ao abrir o site logado, confirma no servidor as permissões da conta.
    useEffect(() => {
        if (readStoredUser()) refresh().catch(() => undefined);
    }, [refresh]);

    const value = useMemo<AuthContextValue>(
        () => ({ user, login, logout, refresh, syncFromStorage }),
        [user, login, logout, refresh, syncFromStorage],
    );
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
    return context;
}
