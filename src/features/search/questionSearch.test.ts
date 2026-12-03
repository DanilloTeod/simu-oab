import { describe, expect, it } from 'vitest';
import { buildSearchItems, fold, parseQuery, searchQuestions, type IndexEntry } from './questionSearch';

const ENTRIES: IndexEntry[] = [
    ['41', 37, 'civil', 'Joana exerce a posse mansa e pacífica de um imóvel há 16 anos e quer a usucapião extraordinária.'],
    ['41', 38, 'penal', 'Carlos foi denunciado por furto qualificado.'],
    ['47', 37, 'etica', 'O advogado Fabrício perdeu o prazo da contestação.'],
    ['47', 1, 'processualpenal', 'Na audiência de custódia, o juiz relaxou a prisão em flagrante.'],
    ['45', 12, 'civil', 'Contrato de compra e venda com cláusula de usucapião? Não existe.'],
];
const items = buildSearchItems(ENTRIES);
const keys = (query: string) => searchQuestions(items, query).results.map(({ item }) => `${item.edition}-${item.id}`);

describe('fold', () => {
    it('tira acentos sem mudar o tamanho do texto', () => {
        expect(fold('Usucapião ÉTICA')).toBe('usucapiao etica');
        expect(fold('Ação nº 41ª').length).toBe('Ação nº 41ª'.length);
    });
});

describe('parseQuery', () => {
    it('entende "41º q37", "41ª questão 37" e "n. 37"', () => {
        expect(parseQuery('41º q37').numbers).toEqual([41, 37]);
        expect(parseQuery('41ª questão 37').numbers).toEqual([41, 37]);
        expect(parseQuery('exame 41 n. 37')).toEqual({ numbers: [41, 37], words: [], phrase: '' });
    });

    it('ignora palavras que não filtram', () => {
        expect(parseQuery('questão de penal').words).toEqual(['de', 'penal']);
    });
});

describe('searchQuestions', () => {
    it('acha pela edição e número', () => {
        expect(keys('41 37')).toEqual(['41-37']);
        expect(keys('47º Exame, questão 1')).toEqual(['47-1']);
    });

    it('com um número só, traz a questão de todas as edições primeiro e depois a edição', () => {
        expect(keys('37')).toEqual(['47-37', '41-37']);
        expect(keys('41')).toEqual(['41-37', '41-38']);
    });

    it('acha por trecho do enunciado, sem acento e com maiúsculas', () => {
        expect(keys('USUCAPIAO extraordinaria')).toEqual(['41-37']);
        // Mesma pontuação: edição mais nova primeiro.
        expect(keys('usucapião')).toEqual(['45-12', '41-37']);
    });

    it('acha pela matéria e combina com a edição', () => {
        expect(keys('processual penal')).toEqual(['47-1']);
        expect(keys('41 penal')).toEqual(['41-38']);
        expect(keys('ética')).toEqual(['47-37']);
    });

    it('marca as palavras no trecho do enunciado', () => {
        const [result] = searchQuestions(items, 'usucapião extraordinária').results;
        expect(result.snippet.filter(part => part.match).map(part => part.text)).toEqual(['usucapião', 'extraordinária']);
    });

    it('sem nada para buscar, não devolve resultados', () => {
        expect(keys('  ')).toEqual([]);
        expect(keys('questão')).toEqual([]);
        expect(keys('xyzinexistente')).toEqual([]);
    });
});
