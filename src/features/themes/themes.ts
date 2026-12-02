// Temas de cor. Cada tema é um conjunto de variáveis CSS em src/styles/tokens.css,
// aplicado pelo atributo data-theme do <html>. O layout não muda entre temas.
import { syncThemeColor } from '@/features/pwa/viewport';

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

export const DEFAULT_THEME: ThemeId = 'ocean';
const STORAGE_KEY = 'site_theme';
/** Lista (JSON) dos temas extras liberados para a conta, vinda do backend. */
export const EXTRA_THEMES_KEY = 'extra_themes';

/** Temas que qualquer pessoa pode usar, com ou sem conta. */
export const BASE_THEME_IDS: readonly ThemeId[] = [
    'paper', 'paper-dark', 'ocean', 'ocean-dark', 'sunset', 'sunset-dark',
];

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

export function isBaseTheme(id: ThemeId): boolean {
    return BASE_THEME_IDS.includes(id);
}

/** Temas extras liberados no backend para a conta logada. */
export function unlockedThemes(): ThemeId[] {
    if (!localStorage.getItem('token_oab')) return [];
    let saved: unknown;
    try {
        saved = JSON.parse(localStorage.getItem(EXTRA_THEMES_KEY) ?? 'null');
    } catch {
        saved = null;
    }
    const ids = Array.isArray(saved) ? saved.filter(isThemeId) : [];
    // Sessões salvas antes da lista de temas extras só tinham esta permissão.
    if (localStorage.getItem('can_use_personal_theme') === 'true' && !ids.includes('personal')) ids.push('personal');
    return ids;
}

export function canUseTheme(id: ThemeId): boolean {
    return isBaseTheme(id) || unlockedThemes().includes(id);
}

/** Temas que aparecem no seletor para a conta atual. */
export function availableThemes(): readonly ThemeInfo[] {
    const unlocked = new Set(unlockedThemes());
    return THEMES.filter(theme => isBaseTheme(theme.id) || unlocked.has(theme.id));
}

/** Temas que só aparecem quando liberados pelo painel admin. */
export const EXTRA_THEMES: readonly ThemeInfo[] = THEMES.filter(theme => !isBaseTheme(theme.id));

/** Lê o tema salvo, corrige valores antigos ou não permitidos e aplica no <html>. */
export function applySavedTheme(): ThemeId {
    const saved = localStorage.getItem(STORAGE_KEY);
    const migrated = saved === 'purple' ? 'plum' : saved;
    let theme: ThemeId = isThemeId(migrated) ? migrated : DEFAULT_THEME;
    if (!canUseTheme(theme)) theme = DEFAULT_THEME;

    document.documentElement.dataset.theme = theme;
    syncThemeColor();
    return theme;
}

export function setSiteTheme(theme: string): boolean {
    if (!isThemeId(theme) || !canUseTheme(theme)) {
        return false;
    }
    localStorage.setItem(STORAGE_KEY, theme);
    applySavedTheme();
    return true;
}
