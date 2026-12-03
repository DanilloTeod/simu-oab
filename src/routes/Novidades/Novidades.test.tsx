import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { getLatestNewsDate, getNews, type NewsItem } from '@/api/news';
import { formatNewsDate } from '@/features/novidades/novidades';
import { SEEN_KEY } from '@/features/novidades/seen';
import { renderWithProviders } from '@/test/renderApp';
import { AppRoutes } from '../index';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));
vi.mock('@/api/news', () => ({ getNews: vi.fn(), getLatestNewsDate: vi.fn() }));

const ITEMS: NewsItem[] = [
    { id: 2, data: '2026-12-03', tipo: 'novo', titulo: 'Mapa da prova', texto: 'Revise questão por questão.', itens: ['Só erros'], link: { to: '/conta/historico', label: 'Abrir meu histórico' } },
    { id: 1, data: '2026-12-02', tipo: 'correcao', titulo: 'Gabaritos conferidos', texto: 'Conferimos com a FGV.', itens: [], link: null },
];

beforeEach(() => {
    localStorage.clear();
    vi.mocked(getNews).mockResolvedValue({ ultima: '2026-12-03', novidades: ITEMS });
    vi.mocked(getLatestNewsDate).mockResolvedValue('2026-12-03');
});

it('formata a data por extenso', () => {
    expect(formatNewsDate('2026-12-03')).toBe('3 de dezembro de 2026');
});

it('o menu mostra "Novo" até o aluno abrir a página de novidades', async () => {
    renderWithProviders(<AppRoutes />, { route: '/privacidade' });
    const menu = screen.getByRole('complementary', { name: 'Menu principal' });
    const link = within(menu).getByRole('link', { name: /Novidades/ });
    expect(await within(link).findByText('Novo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novidades (há novidades)' })).toBeInTheDocument();

    await userEvent.click(link);
    expect(screen.getByRole('heading', { level: 1, name: 'Novidades' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Mapa da prova' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir meu histórico' })).toHaveAttribute('href', '/conta/historico');
    expect(screen.getByText('3 de dezembro de 2026')).toBeInTheDocument();
    expect(localStorage.getItem(SEEN_KEY)).toBe('2026-12-03');
    expect(within(link).queryByText('Novo')).not.toBeInTheDocument();
});

it('sem novidade nova, o menu fica sem aviso', async () => {
    localStorage.setItem(SEEN_KEY, '2026-12-03');
    renderWithProviders(<AppRoutes />, { route: '/privacidade' });
    await screen.findAllByRole('link', { name: 'Novidades' });
    expect(screen.queryByText('Novo')).not.toBeInTheDocument();
});

it('destaca o que saiu desde a última visita', async () => {
    localStorage.setItem(SEEN_KEY, '2026-12-02');
    renderWithProviders(<AppRoutes />, { route: '/novidades' });
    expect(await screen.findAllByText('Desde sua última visita')).toHaveLength(1);
});

it('avisa quando não consegue carregar', async () => {
    vi.mocked(getNews).mockRejectedValue(new Error('fora'));
    renderWithProviders(<AppRoutes />, { route: '/novidades' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar as novidades');
});
