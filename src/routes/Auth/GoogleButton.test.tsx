import { screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import type { GoogleCredentialResponse } from '@/features/auth/googleIdentity';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import Login from './Login';

let callback: ((response: GoogleCredentialResponse) => void) | undefined;
const google = {
    initialize: vi.fn((config: { callback(response: GoogleCredentialResponse): void }) => { callback = config.callback; }),
    renderButton: vi.fn(),
    disableAutoSelect: vi.fn(),
};

vi.mock('@/features/auth/googleIdentity', () => ({
    GOOGLE_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com',
    loadGoogleIdentity: vi.fn(async () => google),
}));
vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    loginWithGoogle: vi.fn(),
    getProfile: vi.fn(async () => ({ nome: 'Aluno', email: 'a@b.c' })),
}));

beforeEach(() => {
    vi.clearAllMocks();
    callback = undefined;
});

it('mostra o botão do Google na tela de login', async () => {
    renderWithProviders(<Login />, { route: '/entrar' });
    await waitFor(() => expect(google.renderButton).toHaveBeenCalledTimes(1));
    expect(google.initialize).toHaveBeenCalledWith(expect.objectContaining({
        client_id: 'cliente-teste.apps.googleusercontent.com',
    }));
    expect(google.renderButton.mock.calls[0][0]).toBe(screen.getByTestId('google-button'));
    expect(screen.getByText('ou')).toBeInTheDocument();
});

it('login pelo Google certo vai para o next', async () => {
    vi.mocked(authApi.loginWithGoogle).mockImplementation(async () => {
        localStorage.setItem('token_oab', 't');
        localStorage.setItem('user_name', 'Aluno');
        return {} as never;
    });
    renderWithProviders(<><Login /><LocationDisplay /></>, { route: '/entrar?next=%2Fconta%2Fhistorico' });
    await waitFor(() => expect(callback).toBeDefined());

    callback!({ credential: 'id-token' });

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/conta/historico'));
    expect(authApi.loginWithGoogle).toHaveBeenCalledWith('id-token');
});

it('erro do servidor aparece no topo do formulário', async () => {
    vi.mocked(authApi.loginWithGoogle).mockRejectedValue(
        new ApiError('Sua conta Google não tem um email confirmado.', 401),
    );
    renderWithProviders(<Login />, { route: '/entrar' });
    await waitFor(() => expect(callback).toBeDefined());

    callback!({ credential: 'id-token' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Sua conta Google não tem um email confirmado.');
});
