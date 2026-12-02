import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { getPublicDonation } from '@/api/donation';
import { renderWithProviders } from '@/test/renderApp';
import { DonationButton } from './DonationButton';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/donation', () => ({ getPublicDonation: vi.fn(), setPublicDonationCache: vi.fn() }));

it('no topo da página inicial mostra um cartão com título, texto e botão', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue({
        ativo: true, titulo: 'Apoie o projeto', mensagem: '', texto_botao: 'Apoiar', locais: ['topo'],
        tipo_chave: 'email', chave: 'pix@example.com', nome_recebedor: 'Danillo', cidade: 'Brasilia',
        opcoes: [{ valor: null, payload: '000201' }],
    });
    renderWithProviders(<DonationButton place="topo" />);
    expect(await screen.findByRole('heading', { name: 'Apoie o projeto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apoiar' })).toBeInTheDocument();
});
