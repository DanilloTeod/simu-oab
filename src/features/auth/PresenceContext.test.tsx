import { waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { updatePresence } from '@/api/presence';
import { renderWithProviders } from '@/test/renderApp';

vi.mock('@/api/presence', () => ({ updatePresence: vi.fn(async () => 3) }));

it('a presença é enviada em qualquer tela, inclusive fora do menu lateral (como na prova)', async () => {
    renderWithProviders(<p>tela sem layout</p>, { route: '/simulado' });
    await waitFor(() => expect(updatePresence).toHaveBeenCalled());
});
