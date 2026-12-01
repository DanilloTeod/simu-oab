import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { sendSupportMessage } from '@/api/support';
import { SiteCredits } from '@/components/AppLayout/SiteCredits';
import { renderWithProviders } from '@/test/renderApp';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/support', () => ({ sendSupportMessage: vi.fn(async () => undefined) }));

beforeEach(() => {
    localStorage.clear();
    vi.mocked(sendSupportMessage).mockReset().mockResolvedValue(undefined);
});

it('o botão de suporte da página inicial envia a mensagem com o email de contato do visitante', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SiteCredits />);

    await user.click(screen.getByRole('button', { name: /falar com o suporte/i }));
    const dialog = screen.getByRole('dialog', { name: 'Falar com o suporte' });
    expect(dialog).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mensagem'), 'Meu histórico não aparece.');
    await user.type(screen.getByLabelText('Seu email (opcional)'), 'eu@example.com');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sendSupportMessage).toHaveBeenCalledWith(expect.objectContaining({
        tipo: 'suporte',
        mensagem: 'Meu histórico não aparece.',
        email_contato: 'eu@example.com',
        questao: undefined,
    }));
    expect(await screen.findByText('Mensagem enviada ao suporte.')).toBeInTheDocument();
});

it('mensagem curta demais não é enviada', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SiteCredits />);

    await user.click(screen.getByRole('button', { name: /falar com o suporte/i }));
    await user.type(screen.getByLabelText('Mensagem'), 'oi');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('pelo menos 5 caracteres');
    expect(sendSupportMessage).not.toHaveBeenCalled();
});

it('erro do servidor (ex.: limite de envios) aparece na caixa e ela continua aberta', async () => {
    vi.mocked(sendSupportMessage).mockRejectedValue(
        new ApiError('Muitas tentativas. Aguarde antes de tentar novamente.', 429),
    );
    const user = userEvent.setup();
    renderWithProviders(<SiteCredits />);

    await user.click(screen.getByRole('button', { name: /falar com o suporte/i }));
    await user.type(screen.getByLabelText('Mensagem'), 'Mensagem de teste');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('Esc fecha a caixa sem enviar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SiteCredits />);

    await user.click(screen.getByRole('button', { name: /falar com o suporte/i }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sendSupportMessage).not.toHaveBeenCalled();
});
