import { ApiError, clearSession, request, STORAGE_KEYS } from './client';
import { updatePresence } from './presence';
import type { LoginResponse, Profile, ProfileUpdate, ProfileUpdateResponse, RegisterResponse } from './types';

function storeExtraThemes(themes: unknown): void {
    const list = Array.isArray(themes) ? themes.filter(item => typeof item === 'string') : [];
    localStorage.setItem(STORAGE_KEYS.extraThemes, JSON.stringify(list));
}

function storeLogin(data: LoginResponse): void {
    localStorage.setItem(STORAGE_KEYS.token, data.token);
    localStorage.setItem(STORAGE_KEYS.userName, data.estudante.nome);
    localStorage.setItem(STORAGE_KEYS.isAdmin, String(data.is_admin === true));
    localStorage.setItem(STORAGE_KEYS.canUsePersonalTheme, String(data.can_use_personal_theme === true));
    storeExtraThemes(data.extra_themes);
    localStorage.setItem(STORAGE_KEYS.lastActivity, String(Date.now()));
}

export async function login(email: string, senha: string): Promise<LoginResponse> {
    const data = await request<LoginResponse>('/api/login', { method: 'POST', json: { email, senha } });
    storeLogin(data);
    // A presença passa a contar este navegador como aluno logado.
    await updatePresence().catch(() => undefined);
    return data;
}

/**
 * Primeira etapa do cadastro: o servidor guarda os dados e manda um código por email.
 * `verificacao_pendente` só vem do backend com confirmação por código; sem ele, a
 * conta já foi criada (versão antiga) e basta entrar.
 */
export async function register(nome: string, email: string, senha: string): Promise<RegisterResponse> {
    const data = await request<RegisterResponse | null>('/api/cadastro', { method: 'POST', json: { nome, email, senha } });
    return data ?? {};
}

/** Segunda etapa: confere o código, cria a conta e já deixa o aluno logado. */
export async function confirmRegistration(email: string, codigo: string): Promise<LoginResponse> {
    const data = await request<LoginResponse>('/api/cadastro/confirmar', { method: 'POST', json: { email, codigo } });
    storeLogin(data);
    await updatePresence().catch(() => undefined);
    return data;
}

export async function resendRegistrationCode(email: string): Promise<{ mensagem?: string }> {
    return request('/api/cadastro/reenviar', { method: 'POST', json: { email } });
}

export function logout(): void {
    clearSession();
}

/** Renova a atividade da sessão. Devolve false se o servidor recusou o token. */
export async function touchSession(): Promise<boolean> {
    try {
        const data = await request<{ token?: string }>('/api/sessao/atividade', { method: 'POST', auth: true });
        if (data?.token) localStorage.setItem(STORAGE_KEYS.token, data.token);
        return true;
    } catch (erro) {
        if (erro instanceof ApiError && erro.status === 401) return false;
        throw erro;
    }
}

export async function requestPasswordReset(email: string): Promise<{ mensagem?: string }> {
    return request('/api/senha/recuperar', { method: 'POST', json: { email } });
}

export async function resetPassword(token: string, senha: string): Promise<{ mensagem?: string }> {
    return request('/api/senha/redefinir', { method: 'POST', json: { token, senha } });
}

export async function getProfile(): Promise<Profile> {
    const data = await request<Profile>('/api/perfil', { auth: true });
    localStorage.setItem(STORAGE_KEYS.canUsePersonalTheme, String(data.can_use_personal_theme === true));
    storeExtraThemes(data.extra_themes);
    localStorage.setItem(STORAGE_KEYS.isAdmin, String(data.is_admin === true));
    if (data.nome) localStorage.setItem(STORAGE_KEYS.userName, data.nome);
    return data;
}

export async function updateProfile(changes: ProfileUpdate): Promise<ProfileUpdateResponse> {
    const data = await request<ProfileUpdateResponse>('/api/perfil', {
        method: 'PATCH',
        auth: true,
        json: changes,
        keepSessionOn401: true,
    });
    if (data.estudante?.nome) localStorage.setItem(STORAGE_KEYS.userName, data.estudante.nome);
    if (data.token) {
        localStorage.setItem(STORAGE_KEYS.token, data.token);
        localStorage.setItem(STORAGE_KEYS.lastActivity, String(Date.now()));
    }
    return data;
}

/** Entra (ou cria a conta) com o ID token do botão do Google. */
export async function loginWithGoogle(credential: string): Promise<LoginResponse> {
    const data = await request<LoginResponse>('/api/login/google', { method: 'POST', json: { credential } });
    storeLogin(data);
    await updatePresence().catch(() => undefined);
    return data;
}

/** Cópia de tudo o que o servidor guarda sobre a conta (LGPD: acesso e portabilidade). */
export async function downloadMyData(): Promise<unknown> {
    return request('/api/perfil/dados', { auth: true });
}

/** O próprio aluno exclui a conta; o servidor apaga simulados e respostas. */
export async function deleteMyAccount(senhaAtual: string): Promise<{ mensagem?: string }> {
    const data = await request<{ mensagem?: string }>('/api/perfil', {
        method: 'DELETE',
        auth: true,
        json: { senha_atual: senhaAtual },
        keepSessionOn401: true,
    });
    clearSession();
    return data;
}
