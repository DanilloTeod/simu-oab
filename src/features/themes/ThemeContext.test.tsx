import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeContext';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

it('sem permissão, o tema pessoal não aparece na lista', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.available.map(theme => theme.id)).not.toContain('personal');
    expect(result.current.available).toHaveLength(11);
});

it('com permissão do backend, o tema pessoal aparece', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('can_use_personal_theme', 'true');
    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.available.map(theme => theme.id)).toContain('personal');
});

it('setTheme aplica e salva o tema', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    act(() => { result.current.setTheme('forest-dark'); });

    expect(result.current.theme).toBe('forest-dark');
    expect(document.documentElement.dataset.theme).toBe('forest-dark');
    expect(localStorage.getItem('site_theme')).toBe('forest-dark');
});

it('refresh reaplica o tema depois que a permissão muda', () => {
    localStorage.setItem('token_oab', 't');
    localStorage.setItem('can_use_personal_theme', 'true');
    localStorage.setItem('site_theme', 'personal');
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe('personal');

    localStorage.removeItem('token_oab');
    act(() => { result.current.refresh(); });

    expect(result.current.theme).toBe('ocean');
});
