import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { NOVIDADES, ULTIMA_NOVIDADE } from '@/features/novidades/novidades';
import { SEEN_KEY } from '@/features/novidades/seen';
import { renderWithProviders } from '@/test/renderApp';
import { AppRoutes } from '../index';
import { formatDate } from './Novidades';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));

beforeEach(() => {
    localStorage.clear();
});

it('as novidades estão em ordem da mais recente para a mais antiga, com datas válidas', () => {
    const datas = NOVIDADES.map(item => item.data);
    expect([...datas].sort().reverse()).toEqual(datas);
    for (const data of datas) expect(data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ULTIMA_NOVIDADE).toBe(datas[0]);
});

it('formata a data por extenso', () => {
    expect(formatDate('2026-12-03')).toBe('3 de dezembro de 2026');
});

it('o menu mostra "Novo" até o aluno abrir a página de novidades', async () => {
    renderWithProviders(<AppRoutes />, { route: '/privacidade' });
    const menu = screen.getByRole('complementary', { name: 'Menu principal' });
    const link = within(menu).getByRole('link', { name: /Novidades/ });
    expect(within(link).getByText('Novo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novidades (há novidades)' })).toBeInTheDocument();

    await userEvent.click(link);
    expect(screen.getByRole('heading', { level: 1, name: 'Novidades' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: NOVIDADES[0].titulo })).toBeInTheDocument();
    expect(localStorage.getItem(SEEN_KEY)).toBe(ULTIMA_NOVIDADE);
    expect(within(link).queryByText('Novo')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Novidades (há novidades)' })).not.toBeInTheDocument();
});

it('destaca o que saiu desde a última visita', () => {
    localStorage.setItem(SEEN_KEY, '2026-12-02');
    renderWithProviders(<AppRoutes />, { route: '/novidades' });
    const recentes = NOVIDADES.filter(item => item.data > '2026-12-02').length;
    expect(screen.getAllByText('Desde sua última visita')).toHaveLength(recentes);
});
