import { describe, expect, it } from 'vitest';
import { splitStatement } from './statement';

describe('splitStatement', () => {
    it('separa os parágrafos pelas quebras de linha e ignora linhas vazias', () => {
        expect(splitStatement('Primeiro.\n\n  Segundo.  \n')).toEqual([
            { text: 'Primeiro.', command: false },
            { text: 'Segundo.', command: false },
        ]);
    });

    it('marca como comando o último parágrafo que pede a resposta', () => {
        expect(splitStatement('Caso narrado.\nSobre a hipótese, assinale a afirmativa correta.')).toEqual([
            { text: 'Caso narrado.', command: false },
            { text: 'Sobre a hipótese, assinale a afirmativa correta.', command: true },
        ]);
    });

    it('destaca o comando final de um enunciado de um parágrafo só', () => {
        const text = 'O advogado João, inscrito na OAB, foi citado no art. 5º da Lei. Ele recorreu. Sobre a decisão de Paulo, assinale a afirmativa correta.';
        expect(splitStatement(text)).toEqual([
            { text: 'O advogado João, inscrito na OAB, foi citado no art. 5º da Lei. Ele recorreu.', command: false },
            { text: 'Sobre a decisão de Paulo, assinale a afirmativa correta.', command: true },
        ]);
    });

    it('trata como comando a frase final que continua nas alternativas', () => {
        expect(splitStatement('Juliano foi condenado.\nNeste caso, como advogado(a), você deverá')).toEqual([
            { text: 'Juliano foi condenado.', command: false },
            { text: 'Neste caso, como advogado(a), você deverá', command: true },
        ]);
        expect(splitStatement('Caio agiu. Diante do exposto, a conduta de Caio pode ser beneficiada pela exclusão da:')[1])
            .toEqual({ text: 'Diante do exposto, a conduta de Caio pode ser beneficiada pela exclusão da:', command: true });
    });

    it('não divide um parágrafo sem comando reconhecível', () => {
        expect(splitStatement('Texto. Outra frase qualquer.')).toEqual([{ text: 'Texto. Outra frase qualquer.', command: false }]);
    });

    it('aceita enunciado vazio', () => {
        expect(splitStatement('')).toEqual([]);
    });
});
