// Temas de cor. Cada tema é um conjunto de variáveis CSS em src/styles/tokens.css,
// aplicado pelo atributo data-theme do <html>. O layout não muda entre temas.

export type ThemeId =
    | 'paper' | 'mist' | 'ocean' | 'forest' | 'plum' | 'sunset'
    | 'paper-dark' | 'mist-dark' | 'ocean-dark' | 'forest-dark' | 'sunset-dark'
    | 'personal';

export interface ThemeInfo {
    id: ThemeId;
    label: string;
    /** [fundo, destaque], usados na amostra do seletor. */
    swatch: [string, string];
}

/** Tema liberado pelo backend (can_use_personal_theme) para contas específicas. */
export const PERSONAL_THEME: ThemeId = 'personal';
export const DEFAULT_THEME: ThemeId = 'ocean';
const STORAGE_KEY = 'site_theme';

export const THEMES: readonly ThemeInfo[] = [
    { id: 'paper', label: 'Papel', swatch: ['#fafafa', '#171717'] },
    { id: 'mist', label: 'Névoa', swatch: ['#f4f4f5', '#52525b'] },
    { id: 'ocean', label: 'Oceano', swatch: ['#eff6ff', '#2563eb'] },
    { id: 'forest', label: 'Floresta', swatch: ['#f0fdf4', '#15803d'] },
    { id: 'plum', label: 'Ameixa', swatch: ['#faf5ff', '#7e22ce'] },
    { id: 'sunset', label: 'Pôr do sol', swatch: ['#fff7ed', '#c2410c'] },
    { id: 'paper-dark', label: 'Papel escuro', swatch: ['#111111', '#d4d4d4'] },
    { id: 'mist-dark', label: 'Névoa escura', swatch: ['#111216', '#a1a1aa'] },
    { id: 'ocean-dark', label: 'Oceano noturno', swatch: ['#07111f', '#60a5fa'] },
    { id: 'forest-dark', label: 'Floresta noturna', swatch: ['#09170f', '#4ade80'] },
    { id: 'sunset-dark', label: 'Pôr do sol noturno', swatch: ['#1d100b', '#fb923c'] },
    { id: 'personal', label: 'Roxo personalizado', swatch: ['#120d1b', '#9632ed'] },
];

const THEME_IDS = new Set<string>(THEMES.map(theme => theme.id));

export function isThemeId(value: unknown): value is ThemeId {
    return typeof value === 'string' && THEME_IDS.has(value);
}

export function canUsePersonalTheme(): boolean {
    return Boolean(localStorage.getItem('token_oab'))
        && localStorage.getItem('can_use_personal_theme') === 'true';
}

/** Lê o tema salvo, corrige valores antigos ou não permitidos e aplica no <html>. */
export function applySavedTheme(): ThemeId {
    const saved = localStorage.getItem(STORAGE_KEY);
    const migrated = saved === 'purple' ? 'plum' : saved;
    let theme: ThemeId = isThemeId(migrated) ? migrated : DEFAULT_THEME;
    if (theme === PERSONAL_THEME && !canUsePersonalTheme()) theme = DEFAULT_THEME;

    document.documentElement.dataset.theme = theme;
    return theme;
}

export function setSiteTheme(theme: string): boolean {
    if (!isThemeId(theme) || (theme === PERSONAL_THEME && !canUsePersonalTheme())) {
        return false;
    }
    localStorage.setItem(STORAGE_KEY, theme);
    applySavedTheme();
    return true;
}
