import { screen, within as inside } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import { AppRoutes } from './index';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));

it('rota desconhecida mostra a página 404', () => {
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/qualquer-coisa' });
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
});

it('/admin sem conta de administrador vai para o login', () => {
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/admin' });
    expect(screen.getByTestId('location')).toHaveTextContent('/entrar?next=%2Fadmin');
});

it('/admin logado sem ser admin volta para o início', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Aluno');
    localStorage.setItem('is_admin', 'false');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/admin' });
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
});

it('link antigo /?reset_token= vai para /redefinir-senha', () => {
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/?reset_token=abc' });
    expect(screen.getByTestId('location')).toHaveTextContent('/redefinir-senha?reset_token=abc');
});

it('/conta sem login vai para o login', () => {
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/conta/historico' });
    expect(screen.getByTestId('location')).toHaveTextContent('/entrar?next=%2Fconta%2Fhistorico');
});

it('o menu lateral mostra Admin só para administradores', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('is_admin', 'true');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    renderWithProviders(<><AppRoutes /><LocationDisplay /></>, { route: '/qualquer' });
    expect(screen.getAllByRole('link', { name: 'Admin' }).length).toBeGreaterThan(0);
});

it('trocar de tela volta para o topo da página', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { route: '/qualquer-coisa' });
    scrollTo.mockClear();

    await user.click(screen.getAllByRole('link', { name: /Entrar/ })[0]);

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
});

it('no celular, o cabeçalho tem sair da conta e o link do admin', async () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Admin');
    localStorage.setItem('is_admin', 'true');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    renderWithProviders(<AppRoutes />, { route: '/' });

    const header = screen.getAllByRole('banner')[0];
    expect(inside(header).getByRole('button', { name: 'Sair da conta' })).toBeInTheDocument();
    expect(inside(header).getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
});

it('no menu lateral, a conta mostra o nome completo e um botão Sair com texto', async () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('user_name', 'Felipe Augusto de Souza');
    localStorage.setItem('account_last_activity_at', String(Date.now()));
    renderWithProviders(<AppRoutes />, { route: '/qualquer' });

    const account = screen.getByRole('group', { name: 'Sua conta' });
    expect(inside(account).getByRole('link', { name: /Felipe Augusto de Souza/ })).toHaveAttribute('title', 'Felipe Augusto de Souza');
    expect(inside(account).getByRole('button', { name: 'Sair da conta' })).toHaveTextContent('Sair');
    expect(inside(account).getByRole('button', { name: 'Trocar tema' })).toBeInTheDocument();
});

it('sem login, o menu lateral mostra o que a conta grátis libera, com os links de cadastro e entrada', () => {
    renderWithProviders(<AppRoutes />, { route: '/qualquer' });
    expect(screen.queryByRole('group', { name: 'Sua conta' })).not.toBeInTheDocument();
    const panel = screen.getByRole('region', { name: 'Com uma conta grátis' });
    expect(panel).toHaveTextContent('Revisão das questões que errou');
    expect(inside(panel).getByRole('link', { name: 'Criar conta grátis' })).toHaveAttribute('href', '/cadastro');
    expect(inside(panel).getByRole('link', { name: 'Já tenho conta' })).toHaveAttribute('href', '/entrar');
});

it('o título da aba acompanha a tela aberta', () => {
    renderWithProviders(<AppRoutes />, { route: '/entrar' });
    expect(document.title).toBe('Entrar · Simu OAB');
});
