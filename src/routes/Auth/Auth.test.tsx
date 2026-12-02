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
    confirmRegistration: vi.fn(),
    resendRegistrationCode: vi.fn(),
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

async function fillRegister(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Nome completo'), 'Aluno');
    await user.type(screen.getByLabelText('E-mail'), 'Aluno@B.c');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'segredo123');
    await user.click(screen.getByRole('button', { name: 'Criar minha conta' }));
}

it('cadastro pede o código enviado por email e entra ao confirmar', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ verificacao_pendente: true, email: 'aluno@b.c' });
    vi.mocked(authApi.confirmRegistration).mockImplementation(async () => {
        localStorage.setItem('token_oab', 't');
        localStorage.setItem('user_name', 'Aluno');
        return {} as never;
    });
    const user = userEvent.setup();
    renderWithProviders(<><Register /><LocationDisplay /></>, { route: '/cadastro?next=%2Fconta%2Fhistorico' });

    await fillRegister(user);

    expect(await screen.findByRole('heading', { name: 'Confirme seu email' })).toBeInTheDocument();
    expect(screen.getByText(/aluno@b\.c/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reenviar código em \d+s/ })).toBeDisabled();

    await user.type(screen.getByLabelText('Código de confirmação'), '123 456');
    expect(screen.getByLabelText('Código de confirmação')).toHaveValue('123456');
    await user.click(screen.getByRole('button', { name: 'Confirmar e entrar' }));

    expect(authApi.confirmRegistration).toHaveBeenCalledWith('aluno@b.c', '123456');
    expect(await screen.findByTestId('location')).toHaveTextContent('/conta/historico');
});

it('o link do email abre a confirmação com o código preenchido e tira o código do endereço', async () => {
    vi.mocked(authApi.confirmRegistration).mockResolvedValue({} as never);
    window.history.replaceState(null, '', '/cadastro#email=aluno%40b.c&codigo=654321');
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    expect(screen.getByRole('heading', { name: 'Confirme seu email' })).toBeInTheDocument();
    expect(screen.getByLabelText('Código de confirmação')).toHaveValue('654321');
    expect(window.location.hash).toBe('');
    // Só preenche: quem confirma é a pessoa.
    expect(authApi.confirmRegistration).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirmar e entrar' }));
    expect(authApi.confirmRegistration).toHaveBeenCalledWith('aluno@b.c', '654321');
});

it('"Colar código" pega os 6 números do que foi copiado', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ verificacao_pendente: true, email: 'aluno@b.c' });
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'readText').mockResolvedValue('Seu código: 7 5 5 4 3 2');
    renderWithProviders(<Register />, { route: '/cadastro' });

    await fillRegister(user);
    await user.click(await screen.findByRole('button', { name: /colar código/i }));
    expect(screen.getByLabelText('Código de confirmação')).toHaveValue('755432');
});

it('código errado mostra o erro do servidor no campo do código', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ verificacao_pendente: true, email: 'aluno@b.c' });
    vi.mocked(authApi.confirmRegistration).mockRejectedValue(new ApiError('Código incorreto. Restam 4 tentativas.', 400));
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    await fillRegister(user);
    await user.type(await screen.findByLabelText('Código de confirmação'), '000000');
    await user.click(screen.getByRole('button', { name: 'Confirmar e entrar' }));

    expect(await screen.findByText('Código incorreto. Restam 4 tentativas.')).toBeInTheDocument();
    expect(screen.getByLabelText('Código de confirmação')).toHaveAccessibleDescription('Código incorreto. Restam 4 tentativas.');
});

it('"Corrigir meus dados" volta para o formulário preenchido', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ verificacao_pendente: true, email: 'aluno@b.c' });
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/cadastro' });

    await fillRegister(user);
    await user.click(await screen.findByRole('button', { name: 'Corrigir meus dados' }));

    expect(screen.getByLabelText('Nome completo')).toHaveValue('Aluno');
    expect(screen.getByLabelText('E-mail')).toHaveValue('Aluno@B.c');
});

it('backend antigo (sem código) continua mandando para o login', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ mensagem: 'Estudante cadastrado com sucesso!' });
    const user = userEvent.setup();
    renderWithProviders(<><Register /><LocationDisplay /></>, { route: '/cadastro' });

    await fillRegister(user);

    expect(await screen.findByTestId('location')).toHaveTextContent('/entrar');
    expect(authApi.confirmRegistration).not.toHaveBeenCalled();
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
