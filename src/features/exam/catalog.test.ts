import { expect, it } from 'vitest';
import { countSubjects, pickSampleQuestion, type CatalogQuestion } from './catalog';

const q = (id: number, materia: string, extra: Partial<CatalogQuestion> = {}): CatalogQuestion => ({
    id,
    materia,
    enunciado: `Enunciado ${id}`,
    alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' },
    correta: 'a',
    gabarito: { resumo: 'Resumo', explicacao: 'x'.repeat(150), alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' } },
    ...extra,
});

it('conta as questões válidas de cada matéria em todas as edições, sem as anuladas', () => {
    const result = countSubjects([
        { questions: [q(1, 'penal'), q(2, 'civil'), q(3, 'penal', { anulada: true })] },
        { questions: [q(1, 'Penal'), q(4, 'penal', { correta: null })] },
    ]);
    expect(result).toEqual([
        { key: 'civil', label: 'Direito Civil', count: 1 },
        { key: 'penal', label: 'Direito Penal', count: 2 },
    ]);
});

it('a questão de exemplo tem gabarito, comentário e cabe na tela', () => {
    const questions = [
        q(1, 'penal', { gabarito: { resumo: 'R', explicacao: 'curto', alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' } } }),
        q(2, 'penal', { anulada: true }),
        q(3, 'civil', { enunciado: 'y'.repeat(2000) }),
        q(4, 'civil', { enunciado: 'Um enunciado um pouco maior', correta: 'c' }),
        q(5, 'penal'),
    ];
    expect(pickSampleQuestion('47', questions)).toMatchObject({ edicao: '47', id: 4, materia: 'civil', correta: 'c' });
    expect(pickSampleQuestion('47', [q(1, 'penal', { gabarito: undefined })])).toBeNull();
    const divergente = q(1, 'penal', { gabarito: { resumo: 'R', explicacao: 'x'.repeat(150), alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' }, divergencia: { curso: 'b', motivo: 'M' } } });
    expect(pickSampleQuestion('47', [divergente])).toBeNull();
});
