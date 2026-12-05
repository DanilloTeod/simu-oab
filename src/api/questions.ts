import { resolveReviewQuestions, type ReviewItem } from '@/features/review/review';
import type { Question } from '@/types/question';

// As questões são arquivos estáticos em public/data, servidos pelo próprio site.
const cache = new Map<string, Promise<Question[]>>();

export function loadEditionQuestions(edition: string): Promise<Question[]> {
    let pending = cache.get(edition);
    if (!pending) {
        pending = fetchEdition(edition);
        pending.catch(() => cache.delete(edition));
        cache.set(edition, pending);
    }
    return pending;
}

async function fetchEdition(edition: string): Promise<Question[]> {
    // A versão 2 usa gabarito estruturado. Revalida o arquivo a cada nova sessão da página.
    const response = await fetch(`/data/questoes_oab_${edition}_tipo1.json?v=2`, { cache: 'no-cache' });
    if (!response.ok) {
        throw new Error(`Não foi possível carregar as questões do Exame ${edition}. Status ${response.status}.`);
    }
    const data = await response.json();
    if (!Array.isArray(data?.questoes)) {
        throw new Error(`O arquivo do Exame ${edition} não contém uma lista de questões válida.`);
    }
    return data.questoes as Question[];
}

/** Carrega as questões da fila de revisão, que podem vir de várias edições. */
export async function loadReviewQuestions(queue: ReviewItem[]): Promise<Question[]> {
    const editions = [...new Set(queue.map(item => String(item.edition)))];
    return resolveReviewQuestions(queue, await loadEditions(editions));
}

/** Carrega várias edições de uma vez. Devolve Map(edição → questões). */
export async function loadEditions(editions: readonly string[]): Promise<Map<string, Question[]>> {
    const loaded = await Promise.all(
        editions.map(async edition => [edition, await loadEditionQuestions(edition)] as const),
    );
    return new Map(loaded);
}

/** Só para testes. */
export function clearQuestionCache(): void {
    cache.clear();
}
