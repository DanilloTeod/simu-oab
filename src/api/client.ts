// Cliente HTTP da API Flask (simu-oab-backend).
// Toda chamada ao servidor passa por `request`, que cuida da URL base,
// do token JWT e da limpeza da sessão quando o servidor recusa o token.

// VITE_API_URL troca o servidor sem mexer no código (ex.: uma prévia apontando
// para outro backend). Sem ela: servidor local no `npm run dev`, PythonAnywhere no build.
export const API_BASE_URL = (
    import.meta.env.VITE_API_URL
    || (import.meta.env.DEV ? 'http://127.0.0.1:5000' : 'https://danilloteod.pythonanywhere.com')
).replace(/\/+$/, '');

export const STORAGE_KEYS = {
    token: 'token_oab',
    userName: 'user_name',
    isAdmin: 'is_admin',
    canUsePersonalTheme: 'can_use_personal_theme',
    extraThemes: 'extra_themes',
    lastActivity: 'account_last_activity_at',
    presenceSession: 'presence_session_id',
    presenceLastPing: 'presence_last_ping',
} as const;

const NETWORK_ERROR = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
const SESSION_REQUIRED = 'Entre na sua conta para continuar.';

export class ApiError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

export function getToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.token);
}

/** Remove os dados da sessão do navegador (mantém tema e id de presença). */
export function clearSession(): void {
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.userName);
    localStorage.removeItem(STORAGE_KEYS.isAdmin);
    localStorage.removeItem(STORAGE_KEYS.canUsePersonalTheme);
    localStorage.removeItem(STORAGE_KEYS.extraThemes);
    localStorage.removeItem(STORAGE_KEYS.lastActivity);
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
    /** Envia o token JWT; sem token, falha com 401 antes de chamar o servidor. */
    auth?: boolean;
    /** Objeto enviado como JSON. */
    json?: unknown;
    /**
     * Não trata 401 como sessão expirada. Usado no PATCH /api/perfil, que responde
     * 401 quando a senha atual está errada.
     */
    keepSessionOn401?: boolean;
}

export interface ApiResponse<T> {
    data: T;
    headers: Headers;
}

/** Igual a `request`, mas devolve também os headers da resposta. */
export async function requestWithHeaders<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const { auth = false, json, keepSessionOn401 = false, headers: extraHeaders, ...init } = options;
    const headers = new Headers(extraHeaders);
    const token = getToken();

    if (auth) {
        if (!token) throw new ApiError(SESSION_REQUIRED, 401);
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (json !== undefined) headers.set('Content-Type', 'application/json');

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...init,
            headers,
            body: json === undefined ? undefined : JSON.stringify(json),
        });
    } catch {
        throw new ApiError(NETWORK_ERROR, 0);
    }

    const data = await response.json().catch(() => null);

    // 401/422 do flask-jwt-extended = token ausente, expirado ou inválido.
    if (auth && !keepSessionOn401 && (response.status === 401 || response.status === 422)) {
        clearSession();
        throw new ApiError(errorMessage(data) ?? 'Sua sessão expirou. Entre novamente.', 401);
    }
    if (!response.ok) {
        throw new ApiError(errorMessage(data) ?? `Erro inesperado do servidor (HTTP ${response.status}).`, response.status);
    }
    return { data: data as T, headers: response.headers };
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return (await requestWithHeaders<T>(path, options)).data;
}

function errorMessage(data: unknown): string | null {
    if (data && typeof data === 'object') {
        const { erro, message } = data as { erro?: unknown; message?: unknown };
        if (typeof erro === 'string' && erro) return erro;
        if (typeof message === 'string' && message) return message;
    }
    return null;
}
