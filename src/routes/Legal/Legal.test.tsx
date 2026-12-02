import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import { AppRoutes } from '../index';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    deleteMyAccount: vi.fn(),
    downloadMyData: vi.fn(),
}));

beforeEach(() => {
    vi.clearAllMocks();
});

it('/privacidade e /termos abrem as páginas e linkam uma à outra', async () => {
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/privacidade' });
    expect(screen.getByRole('heading', { level: 1, name: 'Política de privacidade' })).toBeInTheDocument();
    expect(screen.getAllByText('simuoabsupport@gmail.com').length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('link', { name: 'Termos de uso' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeInTheDocument();
});

it('o cadastro avisa que criar a conta aceita os termos e a política', () => {
    renderWithProviders(<AppRoutes />, { route: '/cadastro' });
    expect(screen.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute('href', '/termos');
    expect(screen.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute('href', '/privacidade');
});

function login() {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
}

it('Segurança exclui a conta com a senha e volta para o início deslogado', async () => {
    login();
    vi.mocked(authApi.deleteMyAccount).mockImplementation(async () => {
        localStorage.removeItem('token_oab');
        localStorage.removeItem('user_name');
        return { mensagem: 'ok' };
    });
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/conta/senha' });

    await userEvent.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir sua conta?' });
    await userEvent.type(screen.getByLabelText('Digite sua senha para confirmar'), 'minha-senha');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir conta' }));

    expect(authApi.deleteMyAccount).toHaveBeenCalledWith('minha-senha');
    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
});

it('senha errada mantém o diálogo aberto com o erro', async () => {
    login();
    vi.mocked(authApi.deleteMyAccount).mockRejectedValue(new ApiError('Senha atual incorreta.', 401));
    renderWithProviders(<AppRoutes />, { route: '/conta/senha' });

    await userEvent.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
    await userEvent.type(screen.getByLabelText('Digite sua senha para confirmar'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir conta' }));

    expect(await screen.findByText('Senha atual incorreta.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('Baixar meus dados pede os dados ao servidor', async () => {
    login();
    vi.mocked(authApi.downloadMyData).mockResolvedValue({ conta: {} });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    renderWithProviders(<AppRoutes />, { route: '/conta/senha' });

    await userEvent.click(screen.getByRole('button', { name: 'Baixar meus dados' }));
    expect(authApi.downloadMyData).toHaveBeenCalled();
    expect(await screen.findByText('Arquivo com seus dados baixado.')).toBeInTheDocument();
});
