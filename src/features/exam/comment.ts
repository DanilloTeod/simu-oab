// Formato do gabarito comentado em public/data (campo "comentario"):
//   - blocos separados por uma linha em branco;
//   - "> texto" é uma citação (lei, súmula, julgado);
//   - "- A: correta. texto" ou "- B, C e D: incorretas." é a análise de alternativas;
//     citações e parágrafos logo abaixo de um item fazem parte dele;
//   - qualquer outro bloco é um parágrafo.
// Sem imports com "@/": o vite.config.ts carrega este arquivo (via staticPages) antes do alias existir.

export type Verdict = 'correta' | 'incorreta';

export type CommentText = { type: 'paragraph' | 'quote'; text: string };

export interface CommentItem {
    type: 'item';
    letters: ('a' | 'b' | 'c' | 'd')[];
    verdict: Verdict;
    /** Texto logo após o veredito, já sem a pontuação que o separava. */
    text: string;
    children: CommentText[];
}

export type CommentBlock = CommentText | CommentItem;

const ITEM = /^- ([A-D](?:(?:, | e )[A-D])*): (corretas?|incorretas?)([.,;:]?)\s*([\s\S]*)$/;

function textBlock(block: string): CommentText {
    return block.startsWith('> ')
        ? { type: 'quote', text: block.slice(2).trim() }
        : { type: 'paragraph', text: block.trim() };
}

export function parseComment(text: string | undefined): CommentBlock[] {
    const blocks: CommentBlock[] = [];
    let current: CommentItem | null = null;
    for (const raw of (text ?? '').split(/\n\s*\n/)) {
        const block = raw.replace(/\s*\n\s*/g, ' ').trim();
        if (!block) continue;
        const match = ITEM.exec(block);
        if (match) {
            const [, letters, verdict, punct, rest] = match;
            current = {
                type: 'item',
                letters: (letters.match(/[A-D]/g) ?? []).map(letter => letter.toLowerCase() as CommentItem['letters'][number]),
                verdict: verdict.startsWith('corret') ? 'correta' : 'incorreta',
                // "correta, já que..." continua a frase; depois de ponto, começa outra.
                text: punct === ',' || punct === ';' ? rest : rest.charAt(0).toUpperCase() + rest.slice(1),
                children: [],
            };
            blocks.push(current);
        } else if (current) {
            current.children.push(textBlock(block));
        } else {
            blocks.push(textBlock(block));
        }
    }
    return blocks;
}

/** Como o veredito do curso se compara com o gabarito oficial ("" = anulada ou sem gabarito). */
export function itemStatus(item: CommentItem, correct: string): 'correct' | 'wrong' | 'diverges' | 'unofficial' {
    if (!correct) return 'unofficial';
    const officialCorrect = item.letters.includes(correct as CommentItem['letters'][number]);
    const courseCorrect = item.verdict === 'correta';
    if (officialCorrect !== courseCorrect) return 'diverges';
    return officialCorrect ? 'correct' : 'wrong';
}

export function lettersLabel(letters: string[]): string {
    const upper = letters.map(letter => letter.toUpperCase());
    return upper.length > 1 ? `${upper.slice(0, -1).join(', ')} e ${upper.at(-1)}` : upper[0] ?? '';
}
