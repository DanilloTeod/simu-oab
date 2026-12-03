import { describe, expect, it } from 'vitest';
import { itemStatus, lettersLabel, parseComment, type CommentItem } from './comment';

describe('parseComment', () => {
    it('separa parágrafos, citações e alternativas', () => {
        const text = [
            'A questão trata de contratos.',
            '> “Art. 108. A escritura pública é essencial.”',
            '- A: incorreta. Não é anulável.',
            '> “Art. 166. É nulo o negócio.”',
            '- B, C e D: corretas, já que sim.',
        ].join('\n\n');
        expect(parseComment(text)).toEqual([
            { type: 'paragraph', text: 'A questão trata de contratos.' },
            { type: 'quote', text: '“Art. 108. A escritura pública é essencial.”' },
            { type: 'item', letters: ['a'], verdict: 'incorreta', text: 'Não é anulável.', children: [{ type: 'quote', text: '“Art. 166. É nulo o negócio.”' }] },
            { type: 'item', letters: ['b', 'c', 'd'], verdict: 'correta', text: 'já que sim.', children: [] },
        ]);
    });

    it('trata texto antigo, sem marcações, como um parágrafo', () => {
        expect(parseComment('Comentário 1')).toEqual([{ type: 'paragraph', text: 'Comentário 1' }]);
        expect(parseComment(undefined)).toEqual([]);
    });
});

describe('itemStatus', () => {
    const item = (letters: CommentItem['letters'], verdict: CommentItem['verdict']): CommentItem => ({ type: 'item', letters, verdict, text: '', children: [] });

    it('compara o veredito do curso com o gabarito da FGV', () => {
        expect(itemStatus(item(['c'], 'correta'), 'c')).toBe('correct');
        expect(itemStatus(item(['a'], 'incorreta'), 'c')).toBe('wrong');
        expect(itemStatus(item(['d'], 'correta'), 'c')).toBe('diverges');
        expect(itemStatus(item(['b', 'c'], 'incorreta'), 'c')).toBe('diverges');
        expect(itemStatus(item(['a'], 'correta'), '')).toBe('unofficial');
    });

    it('escreve a lista de letras', () => {
        expect(lettersLabel(['b', 'c', 'd'])).toBe('B, C e D');
        expect(lettersLabel(['a'])).toBe('A');
    });
});
