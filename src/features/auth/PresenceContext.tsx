import { createContext, useContext, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { usePresence, type PresenceState } from './usePresence';

const PresenceContext = createContext<PresenceState>({ status: 'loading' });

/**
 * Mantém este navegador marcado como online em todas as telas, inclusive na prova
 * (que fica fora do menu lateral). O contador só lê o valor daqui.
 */
export function PresenceProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const presence = usePresence(user?.name ?? 'anon');
    return <PresenceContext.Provider value={presence}>{children}</PresenceContext.Provider>;
}

export function usePresenceState(): PresenceState {
    return useContext(PresenceContext);
}
