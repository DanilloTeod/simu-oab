import { describe, expect, it } from 'vitest';
import { alternativeText, letterStatus } from './comment';

describe('letterStatus', () => {
    it('marca a letra oficial como correta e as outras como incorretas', () => {
        expect(letterStatus('b', 'b')).toBe('correct');
        expect(letterStatus('a', 'b')).toBe('wrong');
    });

    it('sem gabarito oficial, a questão está anulada', () => {
        expect(letterStatus('a', '')).toBe('annulled');
    });
});

describe('alternativeText', () => {
    it('tira o "Correta:" do começo da frase', () => {
        expect(alternativeText('Correta: protesto interrompe a prescrição.')).toBe('Protesto interrompe a prescrição.');
        expect(alternativeText('Correta.')).toBe('');
        expect(alternativeText('Não há prazo.')).toBe('Não há prazo.');
    });
});
