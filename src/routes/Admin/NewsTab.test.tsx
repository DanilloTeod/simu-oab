import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { createNews, deleteNews, getAdminNews, updateNews, type AdminNewsItem } from '@/api/news';
import { renderWithProviders } from '@/test/renderApp';
import { NewsTab } from './NewsTab';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/news', () => ({
    getAdminNews: vi.fn(),
    createNews: vi.fn(),
    updateNews: vi.fn(),
    deleteNews: vi.fn(),
    resetLatestNewsDate: vi.fn(),
}));

const ITEM: AdminNewsItem = {
    id: 7, data: '2026-12-02', tipo: 'correcao', titulo: 'Gabaritos conferidos', texto: 'Conferimos com a FGV.',
    itens: ['36 questões corrigidas'], link: null, publicada: true, atualizado_em: null,
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAdminNews).mockResolvedValue({ novidades: [ITEM] });
});

it('publica uma novidade nova com detalhes e link', async () => {
    vi.mocked(createNews).mockImplementation(async input => ({ ...ITEM, id: 8, ...input, link: null, atualizado_em: null }));
    const user = userEvent.setup();
    renderWithProviders(<NewsTab />);
    expect(await screen.findByText('Gabaritos conferidos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publicar novidade' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o título');
    expect(createNews).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Título'), 'Busca de questões');
    await user.type(screen.getByLabelText('Texto'), 'Ache pelo número.');
    await user.type(screen.getByLabelText('Detalhes (opcional, um por linha)'), 'Pelo número{enter}{enter}Pelo enunciado');
    await user.type(screen.getByLabelText('Link (opcional)'), '/');
    await user.type(screen.getByLabelText('Texto do link'), 'Experimentar');
    await user.click(screen.getByRole('button', { name: 'Publicar novidade' }));

    expect(createNews).toHaveBeenCalledWith(expect.objectContaining({
        titulo: 'Busca de questões',
        texto: 'Ache pelo número.',
        itens: ['Pelo número', 'Pelo enunciado'],
        link_to: '/',
        link_label: 'Experimentar',
        publicada: true,
    }));
    expect(getAdminNews).toHaveBeenCalledTimes(2);
});

it('edita como rascunho e apaga', async () => {
    vi.mocked(updateNews).mockResolvedValue(ITEM);
    vi.mocked(deleteNews).mockResolvedValue();
    const user = userEvent.setup();
    renderWithProviders(<NewsTab />);

    await user.click(await screen.findByRole('button', { name: 'Editar Gabaritos conferidos' }));
    expect(screen.getByLabelText('Título')).toHaveValue('Gabaritos conferidos');
    expect(screen.getByLabelText('Detalhes (opcional, um por linha)')).toHaveValue('36 questões corrigidas');
    await user.click(screen.getByLabelText(/Publicar agora/));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(updateNews).toHaveBeenCalledWith(7, expect.objectContaining({ publicada: false, tipo: 'correcao' }));

    await user.click(screen.getByRole('button', { name: 'Apagar Gabaritos conferidos' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    expect(deleteNews).toHaveBeenCalledWith(7);
});
