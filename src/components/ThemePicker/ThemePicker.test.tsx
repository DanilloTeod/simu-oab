import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ThemeProvider } from '@/features/themes/ThemeContext';
import { ThemePicker } from './ThemePicker';

it('o seletor do menu também troca a fonte', async () => {
    const user = userEvent.setup();
    render(<ThemeProvider><ThemePicker /></ThemeProvider>);

    await user.click(screen.getByRole('button', { name: 'Trocar tema' }));
    const fonts = screen.getByRole('group', { name: 'Escolha a fonte' });
    await user.click(within(fonts).getByRole('button', { name: /Serifada/ }));

    expect(document.documentElement.dataset.font).toBe('serif');
    expect(within(fonts).getByRole('button', { name: /Serifada/ })).toHaveAttribute('aria-pressed', 'true');
});
