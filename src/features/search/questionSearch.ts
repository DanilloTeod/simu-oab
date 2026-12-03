// Busca de questões feita toda no navegador. O índice (edição, número, matéria e enunciado
// de cada questão) é gerado no build em `virtual:indice-busca` e só é baixado quando a busca
// é aberta. Sem imports com "@/" para poder ser testado e usado em qualquer lugar.
import { getSubjectLabel } from '../exam/subjects';

/** [edição, número da questão, matéria (já normalizada), enunciado] */
export type IndexEntry = [string, number, string, string];

export interface SearchItem {
    edition: string;
    id: number;
    subject: string;
    subjectLabel: string;
    statement: string;
    /** Enunciado sem acento e em minúsculas, com o mesmo tamanho do original (para o trecho). */
    folded: string;
    foldedSubject: string;
}

export interface SearchResult {
    item: SearchItem;
    score: number;
    /** Trecho do enunciado para mostrar, com as partes encontradas marcadas. */
    snippet: SnippetPart[];
}

export interface SnippetPart {
    text: string;
    match: boolean;
}

export interface ParsedQuery {
    numbers: number[];
    words: string[];
    phrase: string;
}

/** Tira acentos e põe em minúsculas sem mudar o tamanho do texto (um caractere vira um). */
export function fold(text: string): string {
    let out = '';
    for (const char of text) {
        const base = char.normalize('NFD')[0] ?? char;
        const lower = base.toLowerCase();
        // Mantém o tamanho em unidades UTF-16 igual ao original.
        out += lower.length === char.length ? lower : char;
    }
    return out;
}

// Palavras que só dizem "estou procurando uma questão" e não filtram nada.
const IGNORED = new Set(['questao', 'questoes', 'q', 'exame', 'edicao', 'ed', 'oab', 'n', 'no', 'numero', 'prova']);

export function parseQuery(query: string): ParsedQuery {
    const numbers: number[] = [];
    const words: string[] = [];
    const raw = fold(query)
        // "41º", "41ª", "41o", "q37", "n.37" viram só o número.
        .replace(/(\d+)(?:\s*[ºª°]|[oa])(?![\p{L}\d])/gu, '$1 ')
        .replace(/\bq\.?\s*(\d)/g, '$1')
        .replace(/\bn\.?\s*(\d)/g, '$1');
    for (const token of raw.split(/[^\p{L}\d]+/u)) {
        if (!token) continue;
        if (/^\d+$/.test(token)) numbers.push(Number(token));
        else if (token.length >= 2 && !IGNORED.has(token)) words.push(token);
    }
    return { numbers, words, phrase: words.join(' ') };
}

export function buildSearchItems(entries: readonly IndexEntry[]): SearchItem[] {
    return entries.map(([edition, id, subject, statement]) => {
        const subjectLabel = getSubjectLabel(subject);
        return {
            edition,
            id,
            subject,
            subjectLabel,
            statement,
            folded: fold(statement),
            foldedSubject: fold(`${subjectLabel} ${subject}`),
        };
    });
}

const isWordStart = (text: string, index: number) => index === 0 || !/[\p{L}\d]/u.test(text[index - 1]);

function scoreWords(item: SearchItem, words: string[]): number | null {
    let score = 0;
    for (const word of words) {
        let best = 0;
        if (item.foldedSubject.includes(word)) best = 20;
        const at = item.folded.indexOf(word);
        if (at >= 0) {
            let points = 10;
            // Começo de palavra vale mais ("usucap" acha "usucapião" antes de "cusucap...").
            let index = at;
            while (index >= 0) {
                if (isWordStart(item.folded, index)) {
                    points = 12;
                    break;
                }
                index = item.folded.indexOf(word, index + 1);
            }
            best = Math.max(best, points);
        }
        if (!best) return null;
        score += best;
    }
    return score;
}

const SNIPPET_BEFORE = 50;
const SNIPPET_LENGTH = 170;

/** Trecho do enunciado em volta da primeira palavra encontrada, com as palavras marcadas. */
export function makeSnippet(item: SearchItem, words: string[]): SnippetPart[] {
    const { statement, folded } = item;
    let start = 0;
    const positions = words.map(word => folded.indexOf(word)).filter(index => index >= 0);
    if (positions.length) start = Math.max(0, Math.min(...positions) - SNIPPET_BEFORE);
    if (start > 0) {
        const space = statement.indexOf(' ', start);
        if (space >= 0 && space - start < 20) start = space + 1;
    }
    let end = Math.min(statement.length, start + SNIPPET_LENGTH);
    if (end < statement.length) {
        const space = statement.lastIndexOf(' ', end);
        if (space > start + 60) end = space;
    }

    // Marca cada ocorrência das palavras dentro do trecho.
    const marked = new Array<boolean>(end - start).fill(false);
    const window = folded.slice(start, end);
    for (const word of words) {
        let index = window.indexOf(word);
        while (index >= 0) {
            marked.fill(true, index, index + word.length);
            index = window.indexOf(word, index + word.length);
        }
    }
    const parts: SnippetPart[] = [];
    if (start > 0) parts.push({ text: '…', match: false });
    let from = 0;
    for (let index = 1; index <= marked.length; index++) {
        if (index === marked.length || marked[index] !== marked[from]) {
            parts.push({ text: statement.slice(start + from, start + index), match: marked[from] });
            from = index;
        }
    }
    if (end < statement.length) parts.push({ text: '…', match: false });
    return parts;
}

export const MAX_RESULTS = 60;

/**
 * Busca por número ("37"), edição e número ("41 37", "41º q37"), matéria ("penal")
 * ou trecho do enunciado ("usucapião extraordinária"). Tudo junto também funciona:
 * "41 penal" traz as questões de Penal do 41º Exame.
 */
export function searchQuestions(items: readonly SearchItem[], query: string, limit = MAX_RESULTS): { results: SearchResult[]; total: number } {
    const { numbers, words, phrase } = parseQuery(query);
    if (!numbers.length && !words.length) return { results: [], total: 0 };
    const editions = new Set(items.map(item => item.edition));
    const [first, second] = numbers;
    const pair = numbers.length >= 2 && editions.has(String(first));

    const results: SearchResult[] = [];
    for (const item of items) {
        let score = 0;
        if (pair) {
            if (item.edition !== String(first) || item.id !== second) continue;
            score += 1000;
        } else if (numbers.length) {
            // Um número só: pode ser a questão (37) ou a edição (41). A questão vem antes.
            const n = first;
            if (item.id === n) score += 100;
            else if (item.edition === String(n)) score += 40;
            else continue;
        }
        if (words.length) {
            const wordScore = scoreWords(item, words);
            if (wordScore === null) continue;
            score += wordScore;
            if (words.length > 1 && item.folded.includes(phrase)) score += 30;
        }
        results.push({ item, score, snippet: [] });
    }

    results.sort((a, b) =>
        b.score - a.score
        || Number(b.item.edition) - Number(a.item.edition)
        || a.item.id - b.item.id);
    return {
        results: results.slice(0, limit).map(result => ({ ...result, snippet: makeSnippet(result.item, words) })),
        total: results.length,
    };
}
