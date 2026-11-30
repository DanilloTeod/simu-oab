// Fonte do texto do site (inclusive o enunciado das questões), escolhida pelo aluno.
// Aplicada pelo atributo data-font do <html>; as famílias ficam em src/styles/tokens.css.

export type FontId = 'sans' | 'serif';

export interface FontInfo {
    id: FontId;
    label: string;
    /** Família usada para desenhar o nome da opção no seletor. */
    sample: string;
}

export const DEFAULT_FONT: FontId = 'sans';
const STORAGE_KEY = 'site_font';

export const FONTS: readonly FontInfo[] = [
    { id: 'sans', label: 'Padrão', sample: "'Inter', system-ui, sans-serif" },
    { id: 'serif', label: 'Serifada (editorial)', sample: "'Source Serif 4', Georgia, serif" },
];

export function isFontId(value: unknown): value is FontId {
    return FONTS.some(font => font.id === value);
}

export function applySavedFont(): FontId {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(STORAGE_KEY);
    } catch {
        // Sem armazenamento: fica a padrão.
    }
    const font = isFontId(saved) ? saved : DEFAULT_FONT;
    document.documentElement.dataset.font = font;
    return font;
}

export function setSiteFont(font: string): boolean {
    if (!isFontId(font)) return false;
    try {
        localStorage.setItem(STORAGE_KEY, font);
    } catch {
        // Vale só para esta visita.
    }
    document.documentElement.dataset.font = font;
    return true;
}
