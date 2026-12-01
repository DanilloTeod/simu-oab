import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ToastProvider, useNotificationSettings, useToast } from './ToastProvider';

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

function Toggle() {
    const { enabled, setEnabled } = useNotificationSettings();
    return <button type="button" onClick={() => setEnabled(!enabled)}>{enabled ? 'desligar' : 'ligar'}</button>;
}

it('com as notificações desativadas só os erros aparecem, e a escolha fica salva', async () => {
    localStorage.removeItem('site_notifications');
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = render(
        <ToastProvider><Toggle /><Trigger message="Salvo." /><Trigger message="Falhou." type="error" /></ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'desligar' }));
    const [info, error] = screen.getAllByRole('button', { name: 'disparar' });
    await user.click(info);
    expect(screen.getByRole('region', { name: 'Notificações' })).not.toHaveTextContent('Salvo.');
    await user.click(error);
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou.');
    expect(localStorage.getItem('site_notifications')).toBe('off');
    unmount();

    render(<ToastProvider><Toggle /><Trigger message="Salvo." /></ToastProvider>);
    expect(screen.getByRole('button', { name: 'ligar' })).toBeInTheDocument();
    localStorage.removeItem('site_notifications');
});
