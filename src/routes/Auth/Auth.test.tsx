import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import { LocationDisplay, renderWithProviders } from '@/test/renderApp';
import { formErrorTarget } from './formError';
import ForgotPassword from './ForgotPassword';
import Login from './Login';
import Register from './Register';
import ResetPassword from './ResetPassword';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    login: vi.fn(),
    register: vi.fn(),
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    getProfile: vi.fn(async () => ({ nome: 'Aluno', email: 'a@b.c' })),
}));

beforeEach(() => vi.clearAllMocks());

describe('formErrorTarget', () => {
    it('manda cada mensagem para o campo certo, como na versão antiga', () => {
        expect(formErrorTarget('Email ou senha inválidos.')).toBe('form');
        expect(formErrorTarget('Credenciais inválidas')).toBe('form');
        expect(formErrorTarget('Senha atual incorreta.')).toBe('senhaAtual');
        expect(formErrorTarget('Este email já está cadastrado.')).toBe('email');
        expect(formErrorTarget('A senha deve ter pelo menos 8 caracteres.')).toBe('senha');
        expect(formErrorTarget('Informe seu nome.')).toBe('nome');
        expect(formErrorTarget('Erro interno.')).toBe(null);
    });
});

async function fillLogin(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('E-mail'), 'a@b.c');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

it('login com 401 mostra o erro do servidor junto ao formulário', async () => {
    vi.mocked(authApi.login).mockRejectedValue(new ApiError('Email ou senha inválidos.', 401));
    const user = userEvent.setup();
    renderWithProviders(<Login />, { route: '/entrar' });

    await fillLogin(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou senha inválidos.');
});

it('login certo vai para o next', async () => {
    vi.mocked(authApi.login).mockImplementation(async () => {
        localStorage.setItem('token_oab', 't');
        localStorage.setItem('user_name', 'Aluno');
        return {} as never;
    });
    const user = userEvent.setup();
    renderWithProviders(<><Login /><LocationDisplay /></>, { route: '/entrar?next=%2Fconta%2Fhistorico' });

    await fillLogin(user);

    expect(await screen.findByTestId('location')).toHaveTextContent('/conta/historico');
});

it('next para outro site é ignorado', async () => {
    vi.mocked(authApi.login).mockResolvedValue({} as never);
    const user = userEvent.setup();
    renderWithProviders(<><Login /><LocationDisplay /></>, { route: '/entrar?next=%2F%2Fevil.com' });

    await fillLogin(user);

    await vi.waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/'));
});

it('cadastro com senhas diferentes mostra o erro no campo de confirmação', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    await user.type(screen.getByLabelText('Nome completo'), 'Aluno');
    await user.type(screen.getByLabelText('E-mail'), 'a@b.c');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'outra1234');
    await user.click(screen.getByRole('button', { name: 'Criar minha conta' }));

    expect(screen.getByLabelText('Confirmar senha')).toHaveAccessibleDescription('As senhas não conferem.');
    expect(authApi.register).not.toHaveBeenCalled();
});

it('cadastro com email repetido mostra o erro no campo de e-mail', async () => {
    vi.mocked(authApi.register).mockRejectedValue(new ApiError('Este email já está cadastrado.', 409));
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    await user.type(screen.getByLabelText('Nome completo'), 'Aluno');
    await user.type(screen.getByLabelText('E-mail'), 'a@b.c');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'segredo123');
    await user.click(screen.getByRole('button', { name: 'Criar minha conta' }));

    expect(await screen.findByText('Este email já está cadastrado.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Este email já está cadastrado.');
});

it('"Mostrar senhas" revela os campos de senha', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar senhas' }));
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirmar senha')).toHaveAttribute('type', 'text');
});

it('recuperar senha avisa que o link foi enviado', async () => {
    vi.mocked(authApi.requestPasswordReset).mockResolvedValue({});
    const user = userEvent.setup();
    renderWithProviders(<ForgotPassword />, { route: '/recuperar-senha' });

    await user.type(screen.getByLabelText('E-mail'), 'a@b.c');
    await user.click(screen.getByRole('button', { name: 'Enviar link de recuperação' }));

    expect(authApi.requestPasswordReset).toHaveBeenCalledWith('a@b.c');
    expect(await screen.findByText('Se o e-mail estiver cadastrado, você receberá instruções para redefinir a senha.')).toBeInTheDocument();
});

it('ResetPassword sem reset_token mostra o link para pedir um novo', () => {
    renderWithProviders(<ResetPassword />, { route: '/redefinir-senha' });
    expect(screen.getByRole('link', { name: 'Solicitar outro link' })).toHaveAttribute('href', '/recuperar-senha');
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument();
});

it('ResetPassword redefine e volta para o login', async () => {
    vi.mocked(authApi.resetPassword).mockResolvedValue({});
    const user = userEvent.setup();
    renderWithProviders(<><ResetPassword /><LocationDisplay /></>, { route: '/redefinir-senha?reset_token=abc' });

    await user.type(screen.getByLabelText('Nova senha'), 'novasenha1');
    await user.type(screen.getByLabelText('Confirmar nova senha'), 'novasenha1');
    await user.click(screen.getByRole('button', { name: 'Redefinir senha' }));

    expect(authApi.resetPassword).toHaveBeenCalledWith('abc', 'novasenha1');
    expect(await screen.findByText('Senha redefinida. Entre com sua nova senha.')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/entrar');
});
