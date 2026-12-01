import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { updatePresence } from '@/api/presence';
import { savePresencePing } from '@/api/presenceCache';
import { PRESENCE_IDLE_MS, PRESENCE_INTERVAL_MS } from './session';
import { usePresence } from './usePresence';

vi.mock('@/api/presence', async () => {
    const cache = await vi.importActual<typeof import('@/api/presenceCache')>('@/api/presenceCache');
    return {
        updatePresence: vi.fn(async () => {
            cache.savePresencePing({ at: Date.now(), total: 7, loggedIn: false });
            return 7;
        }),
    };
});

let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(updatePresence).mockClear();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

async function advance(ms: number) {
    await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

function interact() {
    act(() => { window.dispatchEvent(new Event('pointerdown')); });
}

it('envia ao abrir e depois só a cada 2 minutos', async () => {
    const { result } = renderHook(() => usePresence('anon'));
    await advance(0);
    expect(updatePresence).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({ status: 'ok', total: 7 });

    await advance(PRESENCE_INTERVAL_MS / 2);
    expect(updatePresence).toHaveBeenCalledTimes(1);

    await advance(PRESENCE_INTERVAL_MS / 2);
    expect(updatePresence).toHaveBeenCalledTimes(2);

    // Em 1 hora com o aluno ativo: cerca de 30 envios (antes eram 120).
    for (let minute = 0; minute < 58; minute += 1) {
        interact();
        await advance(60_000);
    }
    expect(vi.mocked(updatePresence).mock.calls.length).toBeLessThanOrEqual(31);
});

it('não envia com a aba escondida e retoma ao voltar', async () => {
    visibility = 'hidden';
    renderHook(() => usePresence('anon'));
    await advance(PRESENCE_INTERVAL_MS * 3);
    expect(updatePresence).not.toHaveBeenCalled();

    visibility = 'visible';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await advance(0);
    expect(updatePresence).toHaveBeenCalledTimes(1);
});

it('voltar para a aba logo depois de um envio não manda outro', async () => {
    renderHook(() => usePresence('anon'));
    await advance(0);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await advance(0);
    expect(updatePresence).toHaveBeenCalledTimes(1);
});

it('usa o total que outra aba acabou de receber, sem chamar o servidor', async () => {
    savePresencePing({ at: Date.now(), total: 42, loggedIn: false });
    const { result } = renderHook(() => usePresence('anon'));
    await advance(0);
    expect(updatePresence).not.toHaveBeenCalled();
    expect(result.current).toEqual({ status: 'ok', total: 42 });
});

it('envia de novo quando o envio da outra aba era de outra conta (entrou ou saiu)', async () => {
    savePresencePing({ at: Date.now(), total: 42, loggedIn: true });
    renderHook(() => usePresence('anon'));
    await advance(0);
    expect(updatePresence).toHaveBeenCalledTimes(1);
});

it('para depois de 15 minutos sem interação e volta no primeiro clique', async () => {
    renderHook(() => usePresence('anon'));
    await advance(PRESENCE_IDLE_MS + PRESENCE_INTERVAL_MS);
    const callsWhenIdle = vi.mocked(updatePresence).mock.calls.length;

    await advance(PRESENCE_INTERVAL_MS * 5);
    expect(updatePresence).toHaveBeenCalledTimes(callsWhenIdle);

    interact();
    await advance(0);
    expect(updatePresence).toHaveBeenCalledTimes(callsWhenIdle + 1);
});
