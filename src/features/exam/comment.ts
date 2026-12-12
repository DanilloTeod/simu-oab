// Formato do gabarito comentado em public/data (campo "gabarito" de cada questão):
//   resumo       frase curta com a resposta;
//   explicacao   explicação objetiva;
//   lei          citação legal destacada (opcional): { fonte, texto };
//   alternativas fundamentação por alternativa: { a, b, c, d };
//   referencias  fontes jurídicas e bibliográficas (opcional);
//   atualizacao  nota posterior à prova e suas próprias referências (opcional);
//   divergencia  só quando o curso preparatório diverge da FGV ou a questão foi anulada:
//                { curso: letra que o curso marcou (ou null), motivo }.
// A FGV divulga só o gabarito oficial (letra e anulações); os comentários vêm dos
// cursos preparatórios e da curadoria do projeto.
// Sem imports com "@/": o vite.config.ts carrega este arquivo (via staticPages) antes do alias existir.

export type Letter = 'a' | 'b' | 'c' | 'd';

export const LETTERS: readonly Letter[] = ['a', 'b', 'c', 'd'];

export interface Gabarito {
    resumo: string;
    explicacao: string;
    lei?: { fonte: string; texto: string };
    alternativas: Record<Letter, string>;
    divergencia?: { curso: Letter | null; motivo: string };
    referencias?: CommentReference[];
    atualizacao?: { texto: string; referencias?: CommentReference[] };
}

export interface CommentReference {
    titulo: string;
    localizadores: string[];
    url?: string;
    trecho?: string;
    bibliografia?: {
        autor: string;
        obra: string;
        editora: string;
        edicao?: string;
        traducao?: string;
        ano?: string;
        natureza: 'primaria' | 'secundaria';
    };
}

export function referenceUrl(url?: string): string | undefined {
    if (!url) return undefined;
    try {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
    } catch {
        return undefined;
    }
}

export function referenceBibliography(reference: CommentReference): string {
    const book = reference.bibliografia;
    if (!book) return '';
    const nature = book.natureza === 'secundaria' ? 'Fonte secundária' : 'Fonte primária';
    return [book.autor, book.obra, book.edicao, book.traducao, book.editora, book.ano, nature]
        .filter(Boolean).join(' · ');
}

/** Situação de cada alternativa para mostrar ✓/✗ (anulada = sem gabarito oficial). */
export function letterStatus(letter: Letter, correct: string): 'correct' | 'wrong' | 'annulled' {
    if (!correct) return 'annulled';
    return letter === correct ? 'correct' : 'wrong';
}

/** Tira o "Correta:" que às vezes abre a frase da alternativa certa (o selo já diz isso). */
export function alternativeText(text: string): string {
    return text.replace(/^Correta(?::|\.)\s*/, '').replace(/^./, first => first.toUpperCase());
}
