import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/renderApp';
import App from './App';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));

it('renderiza a aplicação com o menu', () => {
    renderWithProviders(<App />, { route: '/qualquer' });
    expect(screen.getAllByText('Simu OAB').length).toBeGreaterThan(0);
});
