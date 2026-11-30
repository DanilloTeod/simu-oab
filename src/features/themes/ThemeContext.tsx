import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { applySavedFont, FONTS, setSiteFont, type FontId, type FontInfo } from './fonts';
import { applySavedTheme, canUsePersonalTheme, PERSONAL_THEME, setSiteTheme, THEMES, type ThemeId, type ThemeInfo } from './themes';

interface ThemeContextValue {
    theme: ThemeId;
    /** Temas que esta conta pode escolher (o pessoal só com permissão do backend). */
    available: readonly ThemeInfo[];
    setTheme(id: ThemeId): boolean;
    font: FontId;
    fonts: readonly FontInfo[];
    setFont(id: FontId): void;
    /** Reaplica o tema salvo; chamar depois de login, logout ou atualização do perfil. */
    refresh(): void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setThemeState] = useState<ThemeId>(() => applySavedTheme());
    const [personalAllowed, setPersonalAllowed] = useState(canUsePersonalTheme);

    const [font, setFontState] = useState<FontId>(() => applySavedFont());
    const setFont = useCallback((id: FontId) => {
        if (setSiteFont(id)) setFontState(id);
    }, []);

    const refresh = useCallback(() => {
        setPersonalAllowed(canUsePersonalTheme());
        setThemeState(applySavedTheme());
    }, []);

    const setTheme = useCallback((id: ThemeId) => {
        const ok = setSiteTheme(id);
        if (ok) setThemeState(id);
        return ok;
    }, []);

    const value = useMemo<ThemeContextValue>(() => ({
        theme,
        available: personalAllowed ? THEMES : THEMES.filter(item => item.id !== PERSONAL_THEME),
        setTheme,
        font,
        fonts: FONTS,
        setFont,
        refresh,
    }), [theme, personalAllowed, setTheme, font, setFont, refresh]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);
    if (!context) throw new Error('useTheme precisa estar dentro de <ThemeProvider>.');
    return context;
}
