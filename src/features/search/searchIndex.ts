import { buildSearchItems, type SearchItem } from './questionSearch';

// O índice vem num arquivo à parte (gerado no build) e só é baixado na primeira vez que a busca abre.
let pending: Promise<SearchItem[]> | null = null;

export function loadSearchIndex(): Promise<SearchItem[]> {
    if (!pending) {
        pending = import('virtual:indice-busca').then(module => buildSearchItems(module.INDICE));
        pending.catch(() => {
            pending = null;
        });
    }
    return pending;
}

/** Começa a baixar o índice antes do clique (mouse em cima ou foco no botão da busca). */
export function preloadSearchIndex(): void {
    loadSearchIndex().catch(() => undefined);
}
