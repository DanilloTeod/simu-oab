import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/features/auth/AuthContext';

export type SectionState<T> =
    | { status: 'loading' }
    | { status: 'ready'; data: T }
    | { status: 'error'; message: string };

/**
 * Carrega os dados de uma seção da conta. Ignora respostas que chegam depois de
 * sair da seção e, se o servidor recusar a sessão (401), atualiza o login para o
 * guarda da rota mandar o aluno para /entrar.
 */
export function useSection<T>(load: () => Promise<T>): [SectionState<T>, () => void] {
    const { syncFromStorage } = useAuth();
    const [state, setState] = useState<SectionState<T>>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        setState({ status: 'loading' });
        load()
            .then(data => active && setState({ status: 'ready', data }))
            .catch((error: unknown) => {
                if (!active) return;
                if (error instanceof ApiError && error.status === 401) syncFromStorage();
                setState({ status: 'error', message: error instanceof Error && error.message ? error.message : 'Tente novamente em alguns instantes.' });
            });
        return () => {
            active = false;
        };
    }, [load, attempt, syncFromStorage]);

    return [state, useCallback(() => setAttempt(value => value + 1), [])];
}
