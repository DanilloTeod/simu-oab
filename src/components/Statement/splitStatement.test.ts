import { describe, expect, it } from 'vitest';
import { splitStatement } from './splitStatement';

describe('splitStatement', () => {
    it('separa os parágrafos pelas quebras de linha e ignora linhas vazias', () => {
        expect(splitStatement('Primeiro.\n\n  Segundo.  \n')).toEqual(['Primeiro.', 'Segundo.']);
    });

    it('mantém o comando final no mesmo parágrafo do caso', () => {
        const text = 'Caso narrado. Sobre a hipótese, assinale a afirmativa correta.';
        expect(splitStatement(text)).toEqual([text]);
    });

    it('aceita enunciado vazio', () => {
        expect(splitStatement('')).toEqual([]);
    });
});
