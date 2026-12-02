import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { getAdminDonation, saveAdminDonation, type AdminDonation } from '@/api/donation';
import { renderWithProviders } from '@/test/renderApp';
import { DonationSettings } from './DonationSettings';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/donation', () => ({
    getAdminDonation: vi.fn(),
    saveAdminDonation: vi.fn(),
    setPublicDonationCache: vi.fn(),
    getPublicDonation: vi.fn(async () => ({ ativo: false })),
}));

const SAVED: AdminDonation = {
    config: {
        ativo: false, tipo_chave: 'email', chave: '', nome_recebedor: '', cidade: '', descricao_pix: '',
        valores: [], titulo: 'Apoie o projeto', mensagem: 'Ajude', texto_botao: 'Apoie o projeto', locais: ['rodape'],
    },
    publico: { ativo: false },
    previa: null,
    atualizado_em: null,
};

it('o admin liga o apoio, preenche a chave e salva', async () => {
    vi.mocked(getAdminDonation).mockResolvedValue(SAVED);
    vi.mocked(saveAdminDonation).mockImplementation(async config => ({ ...SAVED, config, atualizado_em: '2026-12-02T12:00:00Z' }));
    const user = userEvent.setup();
    renderWithProviders(<DonationSettings />);

    expect(await screen.findByText('Desligado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver como fica' })).toBeDisabled();
    await user.click(screen.getByLabelText('Mostrar o botão no site'));
    await user.type(screen.getByLabelText('Chave'), 'pix@example.com');
    await user.type(screen.getByLabelText('Nome de quem recebe'), 'Danillo');
    await user.type(screen.getByLabelText('Cidade'), 'Brasilia');
    await user.type(screen.getByLabelText('Valores sugeridos (opcional)'), '2 5 10,50 15 20 30 50 100');
    await user.click(screen.getByLabelText(/menu lateral/i));
    expect(screen.getByText(/alterações não salvas/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(saveAdminDonation).toHaveBeenCalledWith(expect.objectContaining({
        ativo: true,
        chave: 'pix@example.com',
        valores: [2, 5, 10.5, 15, 20, 30, 50, 100],
        locais: ['rodape', 'menu'],
    }));
    expect(await screen.findByText('No ar')).toBeInTheDocument();
    expect(screen.queryByText(/alterações não salvas/)).not.toBeInTheDocument();
});
