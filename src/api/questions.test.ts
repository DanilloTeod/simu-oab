import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearQuestionCache, loadEditionQuestions } from './questions';

afterEach(() => {
    clearQuestionCache();
    vi.unstubAllGlobals();
});

describe('loadEditionQuestions', () => {
    it('revalida a versão com gabarito estruturado e compartilha o resultado na página', async () => {
        const question = {
            id: 25,
            materia: 'tributario',
            enunciado: 'Quando a lei entra em vigor?',
            alternativas: { a: '30 dias', b: '45 dias', c: '90 dias', d: 'No ano seguinte' },
            correta: 'b',
            gabarito: {
                resumo: '45 dias após a publicação',
                explicacao: 'Regra geral de vigência.',
                alternativas: { a: '30 dias', b: '45 dias', c: '90 dias', d: 'No ano seguinte' },
            },
        };
        const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ questoes: [question] })));
        vi.stubGlobal('fetch', fetchMock);

        const first = loadEditionQuestions('45');
        const second = loadEditionQuestions('45');

        expect(first).toBe(second);
        await expect(first).resolves.toEqual([question]);
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/data/questoes_oab_45_tipo1.json?v=2', { cache: 'no-cache' });
    });
});
