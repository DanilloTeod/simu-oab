import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AppProviders } from '@/test/renderApp';
import { useAuth } from './AuthContext';

vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    getProfile: vi.fn(async () => {
        localStorage.setItem('user_name', 'Aluno');
        return { id: 1, nome: 'Aluno', email: 'a@b.c', is_admin: false, can_use_personal_theme: false };
    }),
    touchSession: vi.fn(async () => true),
    logout: vi.fn(async () => {
        localStorage.removeItem('token_oab');
        localStorage.removeItem('user_name');
    }),
}));
vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));

const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter><AppProviders>{children}</AppProviders></MemoryRouter>
);

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

it('lê o usuário salvo no navegador', async () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Maria');
    localStorage.setItem('is_admin', 'true');
    localStorage.setItem('account_last_activity_at', String(Date.now()));

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user?.name).toBe('Maria');
    expect(result.current.user?.isAdmin).toBe(true);
    await waitFor(() => expect(result.current.user?.name).toBe('Aluno'));
});

it('sem token não há usuário', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
});

it('logout limpa as chaves da sessão', async () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Maria');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => result.current.logout());

    expect(result.current.user).toBeNull();
    expect(localStorage.getItem('token_oab')).toBeNull();
    expect(localStorage.getItem('user_name')).toBeNull();
});

it('encerra a sessão depois de 1 hora sem atividade e avisa', async () => {
    vi.useFakeTimers();
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Maria');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => { await Promise.resolve(); });

    await act(async () => { vi.advanceTimersByTime(60 * 60 * 1000); });

    expect(result.current.user).toBeNull();
    expect(document.body).toHaveTextContent('Sua sessão foi encerrada após uma hora de inatividade.');
});

it('sessão já vencida ao abrir o site é encerrada', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Maria');
    localStorage.setItem('account_last_activity_at', String(Date.now() - 2 * 60 * 60 * 1000));

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user).toBeNull();
});
