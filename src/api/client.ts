// Cliente HTTP da API Flask (simu-oab-backend).
// Toda chamada ao servidor passa por `request`, que cuida da URL base,
// do token JWT e da limpeza da sessão quando o servidor recusa o token.
// Quando o servidor está fora por alguns segundos (Reload do PythonAnywhere,
// rede instável), leituras e envios com chave de idempotência tentam de novo
// sozinhos, esperando cada vez mais entre as tentativas (backoff exponencial).
import { serverStatus } from './serverStatus';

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

export function tokenClaims(token: string | null): { sub?: string | number; sid?: string; auth_version?: number } {
    try {
        const payload = token?.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
        return payload ? JSON.parse(atob(payload)) ?? {} : {};
    } catch {
        return {};
    }
}

/** Identifica a sessão em andamento mesmo quando o JWT é renovado. */
export function sessionKey(token: string | null = getToken()): string | null {
    if (!token) return null;
    const { sub, sid, auth_version } = tokenClaims(token);
    return sid && sub != null ? JSON.stringify([sub, sid, auth_version]) : token;
}

export function requireSameSession(expected: string | null): void {
    if (expected !== sessionKey()) throw new ApiError('A sessão mudou. Entre novamente para continuar.', 401);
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

/**
 * Espera antes de cada nova tentativa: 1 s, 2 s, 4 s, 8 s e 15 s (~30 s no total,
 * o tempo de um Reload). Cada espera ganha até 30% a mais ao acaso ("jitter")
 * para que vários alunos não voltem todos no mesmo segundo.
 */
export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 15000] as const;

/** Falhas que costumam passar sozinhas: sem resposta (rede/CORS de página de erro) e 502/503/504. */
export function isTransientError(erro: unknown): boolean {
    return erro instanceof ApiError && (erro.status === 0 || erro.status === 502 || erro.status === 503 || erro.status === 504);
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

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
    /**
     * Chave única do envio (header Idempotency-Key). Repetir a mesma chave não
     * salva de novo no servidor, então o envio pode ser repetido com segurança.
     */
    idempotencyKey?: string;
    /**
     * Tentar de novo quando o servidor está fora. Padrão: sim para GET e para
     * envios com idempotencyKey; não para o resto (um POST comum repetido pode
     * duplicar algo). Uma lista troca os tempos de espera.
     */
    retry?: boolean | readonly number[];
}

export interface ApiResponse<T> {
    data: T;
    headers: Headers;
}

/** Igual a `request`, mas devolve também os headers da resposta. */
export async function requestWithHeaders<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const { retry, ...rest } = options;
    const method = (options.method ?? 'GET').toUpperCase();
    const safeToRepeat = method === 'GET' || method === 'HEAD' || Boolean(options.idempotencyKey);
    const delays = Array.isArray(retry) ? retry : (retry ?? safeToRepeat) ? RETRY_DELAYS_MS : [];
    const session = options.auth ? sessionKey() : null;

    let stopWaiting: (() => void) | null = null;
    try {
        for (let attempt = 0; ; attempt++) {
            try {
                if (options.auth) requireSameSession(session);
                return await requestOnce<T>(path, rest, session);
            } catch (erro) {
                if (attempt >= delays.length || !isTransientError(erro)) throw erro;
                stopWaiting ??= serverStatus.startWaiting();
                await wait(delays[attempt] * (1 + Math.random() * 0.3));
            }
        }
    } finally {
        stopWaiting?.();
    }
}

async function requestOnce<T>(path: string, options: Omit<RequestOptions, 'retry'>, session: string | null): Promise<ApiResponse<T>> {
    const { auth = false, json, keepSessionOn401 = false, idempotencyKey, headers: extraHeaders, ...init } = options;
    const headers = new Headers(extraHeaders);
    const token = getToken();

    if (auth) {
        if (!token) throw new ApiError(SESSION_REQUIRED, 401);
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (json !== undefined) headers.set('Content-Type', 'application/json');
    if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);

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
    if (auth) requireSameSession(session);

    // 401/422 do flask-jwt-extended = token ausente, expirado ou inválido.
    if (auth && !keepSessionOn401 && (response.status === 401 || response.status === 422)) {
        if (token === getToken()) clearSession();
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
