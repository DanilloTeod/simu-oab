import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { getPublicDonation, sendDonationNotice, type PublicDonation } from '@/api/donation';
import { renderWithProviders } from '@/test/renderApp';
import { parseValues } from '@/routes/Admin/DonationSettings';
import { SiteCredits } from '@/components/AppLayout/SiteCredits';
import { DonationButton } from './DonationButton';
import { displayKey } from './DonationDialog';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/donation', () => ({
    getPublicDonation: vi.fn(),
    setPublicDonationCache: vi.fn(),
    sendDonationNotice: vi.fn(async () => ({})),
}));

const ACTIVE: PublicDonation = {
    ativo: true,
    titulo: 'Apoie o projeto',
    mensagem: '<img src=x onerror=alert(1)>\nObrigado!',
    texto_botao: 'Apoiar',
    locais: ['rodape'],
    tipo_chave: 'cpf',
    chave: '52998224725',
    nome_recebedor: 'Danillo',
    cidade: 'Brasilia',
    opcoes: [
        { valor: null, payload: '00020126330014br.gov.bcb.pix011152998224725' },
        { valor: 10, payload: '00020126330014br.gov.bcb.pix0111529982247255405' },
    ],
};

beforeEach(() => {
    vi.mocked(getPublicDonation).mockReset();
});

it('desligado não mostra nada', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue({ ativo: false });
    renderWithProviders(<><SiteCredits /><DonationButton place="inicio" /></>);
    await waitFor(() => expect(getPublicDonation).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole('button', { name: /apoi/i })).not.toBeInTheDocument();
});

it('só aparece nos lugares escolhidos no admin', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue(ACTIVE);
    renderWithProviders(<DonationButton place="menu" />);
    await waitFor(() => expect(getPublicDonation).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('abre a caixa com QR code, valores e chave; a mensagem é texto puro', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue(ACTIVE);
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    renderWithProviders(<SiteCredits />);

    expect(await screen.findByRole('heading', { name: 'Apoie o projeto' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Apoiar' }));
    const dialog = screen.getByRole('dialog', { name: 'Apoie o projeto' });
    expect(dialog.querySelector('img')).toBeNull();
    expect(screen.getByText(/onerror=alert/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code do Pix' })).toBeInTheDocument();
    expect(screen.getByText('529.982.247-25')).toBeInTheDocument();
    expect(screen.getByText('Danillo · Brasilia')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'R$ 10' }));
    expect(screen.getByRole('img', { name: 'QR code do Pix de R$ 10' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /copiar código pix/i }));
    expect(writeText).toHaveBeenLastCalledWith(ACTIVE.ativo && ACTIVE.opcoes[1].payload);
    expect(screen.getByRole('button', { name: /código copiado/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /copiar chave/i }));
    expect(writeText).toHaveBeenLastCalledWith('52998224725');
    expect(screen.getByRole('button', { name: /chave copiada/i })).toBeInTheDocument();
    expect(screen.getAllByText('Chave Pix copiada.').length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('"Já fiz meu Pix" envia nome, email e o valor escolhido', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue(ACTIVE);
    const user = userEvent.setup();
    renderWithProviders(<SiteCredits />);

    await user.click(await screen.findByRole('button', { name: 'Apoiar' }));
    await user.click(screen.getByRole('radio', { name: 'R$ 10' }));
    await user.click(screen.getByRole('button', { name: /já fiz meu pix/i }));
    expect(screen.getByRole('dialog', { name: 'Já fiz meu Pix' })).toBeInTheDocument();
    expect(screen.getByLabelText('Valor do Pix (opcional)')).toHaveValue('10');

    await user.click(screen.getByRole('button', { name: 'Avisar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe seu nome');
    await user.type(screen.getByLabelText('Seu nome'), 'Maria Silva');
    await user.type(screen.getByLabelText('Seu email'), 'maria@example.com');
    await user.type(screen.getByLabelText('Recado (opcional)'), 'Valeu!');
    await user.click(screen.getByRole('button', { name: 'Avisar' }));

    expect(await screen.findByText('Muito obrigado!')).toBeInTheDocument();
    expect(sendDonationNotice).toHaveBeenCalledWith({
        nome: 'Maria Silva', email: 'maria@example.com', valor: '10', mensagem: 'Valeu!',
    });
    await user.click(screen.getAllByRole('button', { name: 'Fechar' }).at(-1)!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('formata chaves e lê os valores sugeridos', () => {
    expect(displayKey('telefone', '+5511912345678')).toBe('(11) 91234-5678');
    expect(displayKey('cnpj', '11222333000181')).toBe('11.222.333/0001-81');
    expect(parseValues('5 10,50  R$20')).toEqual([5, 10.5, 20]);
    expect(parseValues('')).toEqual([]);
    expect(parseValues('5 dez')).toBeNull();
});

it('o rodapé tem os ícones do GitHub e do LinkedIn', async () => {
    vi.mocked(getPublicDonation).mockResolvedValue({ ativo: false });
    renderWithProviders(<SiteCredits />);
    const github = screen.getByRole('link', { name: 'Código do Simu OAB no GitHub' });
    expect(github).toHaveAttribute('href', 'https://github.com/DanilloTeod/simu-oab');
    expect(github).toHaveAttribute('target', '_blank');
    expect(github).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'LinkedIn de Danillo Teodoro' })).toHaveAttribute('href', 'https://www.linkedin.com/in/danillo-teodoro/');
    await waitFor(() => expect(getPublicDonation).toHaveBeenCalled());
});
