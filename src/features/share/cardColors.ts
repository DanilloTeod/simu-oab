// Cores do cartão de resultado. As livres aparecem para todos; as exclusivas
// só para quem recebeu a liberação no painel admin (mesma lista dos temas extras).
import { STORAGE_KEYS } from '@/api/client';

export interface CardColor {
    id: string;
    label: string;
    exclusive: boolean;
    /** Fundo: gradiente de cima para baixo. */
    top: string;
    bottom: string;
    /** Anel, botão e etiqueta. */
    accent: string;
    /** Texto sobre a cor de destaque. */
    onAccent: string;
    /** Textos pequenos e rótulos. */
    soft: string;
    /** Texto principal. */
    text: string;
}

export const CARD_COLORS: readonly CardColor[] = [
    { id: 'gold', label: 'Dourado', exclusive: false, top: '#0a0a0a', bottom: '#1c1408', accent: '#f5b52e', onAccent: '#1c1408', soft: '#fcd98a', text: '#ffffff' },
    { id: 'blue', label: 'Azul', exclusive: false, top: '#020617', bottom: '#0c2a4a', accent: '#38bdf8', onAccent: '#020617', soft: '#bae6fd', text: '#ffffff' },
    { id: 'lightgreen', label: 'Verde claro', exclusive: false, top: '#03140d', bottom: '#0b3a24', accent: '#a3e635', onAccent: '#03140d', soft: '#d9f99d', text: '#ffffff' },
    { id: 'red', label: 'Vermelho', exclusive: false, top: '#140304', bottom: '#3f0a10', accent: '#f43f5e', onAccent: '#ffffff', soft: '#fecdd3', text: '#ffffff' },
    { id: 'pink', label: 'Rosa', exclusive: false, top: '#1a0516', bottom: '#4a0a3a', accent: '#f472b6', onAccent: '#1a0516', soft: '#fbcfe8', text: '#ffffff' },
    { id: 'card-purple-black', label: 'Roxo e preto', exclusive: true, top: '#000000', bottom: '#1e0b3a', accent: '#a855f7', onAccent: '#ffffff', soft: '#d8b4fe', text: '#ffffff' },
    { id: 'card-white-gray', label: 'Branco e cinza', exclusive: true, top: '#ffffff', bottom: '#d4d4d8', accent: '#3f3f46', onAccent: '#ffffff', soft: '#52525b', text: '#09090b' },
];

export const DEFAULT_CARD_COLOR = 'gold';
export const CARD_COLOR_KEY = 'share_card_color';
export const EXCLUSIVE_CARD_COLORS: readonly CardColor[] = CARD_COLORS.filter(color => color.exclusive);

function unlockedIds(): string[] {
    try {
        if (!localStorage.getItem(STORAGE_KEYS.token)) return [];
        const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.extraThemes) ?? '[]');
        return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string') : [];
    } catch {
        return [];
    }
}

/** Cores que a conta atual pode usar. */
export function availableCardColors(): CardColor[] {
    const unlocked = new Set(unlockedIds());
    return CARD_COLORS.filter(color => !color.exclusive || unlocked.has(color.id));
}

export function cardColor(id: string | null | undefined): CardColor {
    return CARD_COLORS.find(color => color.id === id) ?? CARD_COLORS[0];
}

/** Cor salva, se ainda for permitida; senão a padrão (dourado). */
export function savedCardColor(): string {
    let saved: string | null = null;
    try {
        saved = localStorage.getItem(CARD_COLOR_KEY);
    } catch {
        saved = null;
    }
    return availableCardColors().some(color => color.id === saved) ? (saved as string) : DEFAULT_CARD_COLOR;
}

export function saveCardColor(id: string): void {
    try {
        localStorage.setItem(CARD_COLOR_KEY, id);
    } catch {
        // Armazenamento bloqueado: a escolha vale só nesta tela.
    }
}
