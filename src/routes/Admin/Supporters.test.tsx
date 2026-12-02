import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { getSupporters, getThankYouPreview, thankSupporter, type Supporter } from '@/api/donation';
import { renderWithProviders } from '@/test/renderApp';
import { Supporters } from './Supporters';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/donation', () => ({
    getSupporters: vi.fn(),
    thankSupporter: vi.fn(),
    removeSupporter: vi.fn(),
    getThankYouPreview: vi.fn(),
    getPublicDonation: vi.fn(async () => ({ ativo: false })),
    setPublicDonationCache: vi.fn(),
}));

const MARIA: Supporter = {
    id: 7, nome: 'Maria Silva', email: 'maria@example.com', valor: 10.5, mensagem: 'Valeu!',
    estudante_id: null, criado_em: '2026-12-02T12:00:00Z', agradecido_em: null, envios: 0,
};

beforeEach(() => {
    vi.mocked(getSupporters).mockResolvedValue({ apoiadores: [MARIA], pendentes: 1, email_configurado: true });
});

it('o admin abre o apoiador e envia o agradecimento', async () => {
    vi.mocked(thankSupporter).mockResolvedValue({ apoiador: { ...MARIA, agradecido_em: '2026-12-02T13:00:00Z', envios: 1 } });
    const onPending = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Supporters onPendingChange={onPending} />);

    await user.click(await screen.findByRole('button', { name: /maria silva/i }));
    expect(screen.getByText('Valeu!')).toBeInTheDocument();
    expect(screen.getByText('Aguardando agradecimento')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /enviar agradecimento/i }));

    expect(thankSupporter).toHaveBeenCalledWith(7, false);
    expect(await screen.findByText('Agradecimento enviado para maria@example.com.')).toBeInTheDocument();
    expect(onPending).toHaveBeenLastCalledWith(0);
    // Some da lista "Aguardando" e aparece em "Agradecidos".
    expect(screen.getByText('Nenhum agradecimento pendente.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Agradecidos' }));
    expect(screen.getByText(/agradecido em/i)).toBeInTheDocument();
});

it('mostra a prévia do email num iframe isolado', async () => {
    vi.mocked(getThankYouPreview).mockResolvedValue({ assunto: 'Obrigado por apoiar o Simu OAB 💙', html: '<p>Olá</p>', texto: 'Olá' });
    const user = userEvent.setup();
    renderWithProviders(<Supporters />);

    await user.click(await screen.findByRole('button', { name: 'Ver email de agradecimento' }));
    const dialog = screen.getByRole('dialog', { name: 'Prévia do email' });
    const frame = await within(dialog).findByTitle('Email de agradecimento');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(within(dialog).getByText(/Obrigado por apoiar/)).toBeInTheDocument();
});

it('sem email configurado no servidor, o envio fica desligado', async () => {
    vi.mocked(getSupporters).mockResolvedValue({ apoiadores: [MARIA], pendentes: 1, email_configurado: false });
    const user = userEvent.setup();
    renderWithProviders(<Supporters />);

    await user.click(await screen.findByRole('button', { name: /maria silva/i }));
    expect(screen.getByRole('button', { name: /enviar agradecimento/i })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('não está configurado');
});
