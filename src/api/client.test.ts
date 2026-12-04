import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError, API_BASE_URL, request } from './client';

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', ...headers },
    });
}

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

it('request sem auth não envia Authorization', async () => {
    localStorage.setItem('token_oab', 'abc');
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    await request('/api/qualquer');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE_URL}/api/qualquer`);
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
});

it('request com auth envia o token salvo', async () => {
    localStorage.setItem('token_oab', 'abc');
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    await request('/api/perfil', { auth: true });

    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer abc');
});

it('401 autenticado limpa a sessão local e rejeita com status 401', async () => {
    localStorage.setItem('token_oab', 'abc');
    localStorage.setItem('user_name', 'Aluno');
    fetchMock.mockResolvedValue(jsonResponse({ erro: 'Token expirado' }, 401));

    const erro = (await request('/api/perfil', { auth: true }).catch((e: unknown) => e)) as ApiError;

    expect(erro).toBeInstanceOf(ApiError);
    expect(erro.status).toBe(401);
    expect(localStorage.getItem('token_oab')).toBeNull();
    expect(localStorage.getItem('user_name')).toBeNull();
});

it('a mensagem de erro do servidor vira a mensagem do ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ erro: 'Email já cadastrado.' }, 400));

    await expect(request('/api/cadastro', { method: 'POST' })).rejects.toThrow('Email já cadastrado.');
});

it('auth sem token rejeita sem chamar o servidor', async () => {
    const erro = (await request('/api/perfil', { auth: true }).catch((e: unknown) => e)) as ApiError;

    expect(erro).toBeInstanceOf(ApiError);
    expect(erro.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
});

it('falha de rede vira ApiError com status 0 e mensagem amigável', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const erro = (await request('/api/login', { method: 'POST' }).catch((e: unknown) => e)) as ApiError;

    expect(erro).toBeInstanceOf(ApiError);
    expect(erro.status).toBe(0);
    expect(erro.message).toBe('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
});

it('keepSessionOn401 não limpa a sessão (ex.: senha atual incorreta no perfil)', async () => {
    localStorage.setItem('token_oab', 'abc');
    fetchMock.mockResolvedValue(jsonResponse({ erro: 'Senha atual incorreta.' }, 401));

    const erro = (await request('/api/perfil', { method: 'PATCH', auth: true, keepSessionOn401: true }).catch((e: unknown) => e)) as ApiError;

    expect(erro.message).toBe('Senha atual incorreta.');
    expect(erro.status).toBe(401);
    expect(localStorage.getItem('token_oab')).toBe('abc');
});

it('GET tenta de novo quando o servidor está fora e avisa enquanto espera', async () => {
    const { serverStatus } = await import('./serverStatus');
    fetchMock
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockResolvedValueOnce(jsonResponse({}, 503))
        .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const vistos: boolean[] = [];
    const parar = serverStatus.subscribe(() => vistos.push(serverStatus.isWaiting()));

    const data = await request<{ ok: boolean }>('/api/qualquer', { retry: [1, 1, 1] });

    parar();
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(vistos).toEqual([true, false]);
});

it('desiste depois das tentativas e devolve o último erro', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 502));

    const erro = (await request('/api/qualquer', { retry: [1, 1] }).catch((e: unknown) => e)) as ApiError;

    expect(erro.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('POST comum não repete (poderia duplicar), mas POST com chave repete e manda o header', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await request('/api/cadastro', { method: 'POST', json: {} }).catch(() => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReset().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(jsonResponse({ ok: true }, 201));
    await request('/api/simulados/salvar', {
        method: 'POST', json: {}, idempotencyKey: 'chave-de-teste-1', retry: [1],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new Headers(fetchMock.mock.calls[1][1].headers).get('Idempotency-Key')).toBe('chave-de-teste-1');
});

it('erro 400 não é repetido', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ erro: 'Inválido' }, 400));
    await expect(request('/api/qualquer', { retry: [1, 1] })).rejects.toThrow('Inválido');
    expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('um envio em repetição não usa o token de outra sessão', async () => {
    localStorage.setItem('token_oab', 'sessao-a');
    fetchMock.mockImplementationOnce(async () => {
        localStorage.setItem('token_oab', 'sessao-b');
        throw new TypeError('Falha temporária');
    });
    await expect(request('/api/simulados/salvar', {
        method: 'POST', auth: true, idempotencyKey: 'envio-a', retry: [1],
    })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token_oab')).toBe('sessao-b');
});

it('a resposta atrasada da sessão anterior não limpa a sessão atual', async () => {
    localStorage.setItem('token_oab', 'sessao-a');
    fetchMock.mockImplementationOnce(async () => {
        localStorage.setItem('token_oab', 'sessao-b');
        return jsonResponse({}, 401);
    });
    await expect(request('/api/perfil', { auth: true })).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem('token_oab')).toBe('sessao-b');
});
