// Dados calculados no build a partir de public/data (ver o plugin em vite.config.ts)
// e expostos em `virtual:edicoes`. Assim a tela inicial mostra as matérias e a
// questão de exemplo sem baixar os arquivos de questões.
// Sem imports com "@/": o vite.config.ts carrega este arquivo antes do alias existir.
import type { Gabarito } from './comment';
import { getSubjectLabel, normalizeSubject } from './subjects';

const OPTION_KEYS = ['a', 'b', 'c', 'd'] as const;

export interface CatalogQuestion {
    id: number;
    materia: string;
    enunciado: string;
    alternativas: Partial<Record<(typeof OPTION_KEYS)[number], string>>;
    correta: string | null;
    anulada?: boolean;
    gabarito?: Gabarito;
}

export interface SubjectCount {
    key: string;
    label: string;
    count: number;
}

export interface SampleQuestion {
    edicao: string;
    id: number;
    materia: string;
    enunciado: string;
    alternativas: Record<(typeof OPTION_KEYS)[number], string>;
    correta: (typeof OPTION_KEYS)[number];
    gabarito: Gabarito;
}

/** Mesma regra de exam.ts: anulada pela banca ou sem gabarito de a a d. */
function validAnswer(question: CatalogQuestion) {
    if (question.anulada === true) return null;
    const correta = String(question.correta ?? '').trim().toLowerCase();
    return (OPTION_KEYS as readonly string[]).includes(correta) ? correta as (typeof OPTION_KEYS)[number] : null;
}

/** Quantas questões válidas cada matéria tem somando todas as edições, em ordem alfabética. */
export function countSubjects(editions: { questions: CatalogQuestion[] }[]): SubjectCount[] {
    const counts = new Map<string, number>();
    for (const { questions } of editions) {
        for (const question of questions) {
            const key = normalizeSubject(question.materia);
            if (!key || !validAnswer(question)) continue;
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    return [...counts]
        .map(([key, count]) => ({ key, label: getSubjectLabel(key), count }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

const MIN_COMMENT = 80;
const MAX_TEXT = 900;

/**
 * Questão de exemplo da tela inicial: da edição mais recente, com gabarito comentado
 * e curta o bastante para caber sem rolar muito. Sempre a mesma para a mesma base.
 */
export function pickSampleQuestion(edition: string, questions: CatalogQuestion[]): SampleQuestion | null {
    const size = (question: CatalogQuestion) => question.enunciado.length
        + OPTION_KEYS.reduce((total, key) => total + (question.alternativas[key]?.length ?? 0), 0);
    const candidates = questions.filter(question => validAnswer(question)
        // Sem divergência com a FGV: o exemplo da tela inicial deve ser simples.
        && question.gabarito && !question.gabarito.divergencia
        && (question.gabarito.explicacao?.trim().length ?? 0) >= MIN_COMMENT
        && OPTION_KEYS.every(key => question.alternativas[key]?.trim())
        && size(question) <= MAX_TEXT);
    if (candidates.length === 0) return null;
    // A maior entre as que cabem: curtas demais costumam ser pouco representativas.
    const chosen = candidates.reduce((best, question) => (size(question) > size(best) ? question : best));
    return {
        edicao: edition,
        id: chosen.id,
        materia: normalizeSubject(chosen.materia),
        enunciado: chosen.enunciado,
        alternativas: chosen.alternativas as SampleQuestion['alternativas'],
        correta: validAnswer(chosen)!,
        gabarito: chosen.gabarito!,
    };
}

/** Índice da busca de questões: [edição, número, matéria, enunciado] de cada questão. */
export function buildSearchIndex(editions: { edition: string; questions: CatalogQuestion[] }[]): [string, number, string, string][] {
    return editions.flatMap(({ edition, questions }) =>
        questions.map(question => [edition, question.id, normalizeSubject(question.materia), question.enunciado] as [string, number, string, string]));
}
