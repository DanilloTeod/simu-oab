import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './ToastProvider';

function Trigger({ message, type }: { message: string; type?: 'info' | 'success' | 'error' }) {
    const toast = useToast();
    return <button type="button" onClick={() => toast(message, type)}>disparar</button>;
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

it('mostra a notificação na região aria-live e some depois de 5 s', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ToastProvider><Trigger message="Resultado salvo no seu histórico." /></ToastProvider>);

    await user.click(screen.getByRole('button', { name: 'disparar' }));

    const region = screen.getByRole('region', { name: 'Notificações' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Resultado salvo no seu histórico.');

    act(() => { vi.advanceTimersByTime(5000); });
    expect(region).not.toHaveTextContent('Resultado salvo no seu histórico.');
});

it('erro fica até ser fechado e usa role alert', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ToastProvider><Trigger message="Falhou." type="error" /></ToastProvider>);

    await user.click(screen.getByRole('button', { name: 'disparar' }));
    act(() => { vi.advanceTimersByTime(10_000); });

    expect(screen.getByRole('alert')).toHaveTextContent('Falhou.');
    await user.click(screen.getByRole('button', { name: 'Fechar notificação' }));
    expect(screen.queryByRole('alert')).toBeNull();
});
