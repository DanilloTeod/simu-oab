import type { Gabarito } from '@/features/exam/comment';
import type { Question } from '@/types/question';

/** Gabarito comentado mínimo para testes: o resumo é o texto dado. */
export function makeGabarito(resumo: string): Gabarito {
    return { resumo, explicacao: '', alternativas: { a: 'A.', b: 'B.', c: 'C.', d: 'D.' } };
}

/** Questão mínima para testes. */
export function makeQuestion(id: number, correta: string | null = 'a', extra: Partial<Question> = {}): Question {
    return {
        id,
        materia: 'etica',
        enunciado: `Enunciado ${id}`,
        alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' },
        correta,
        gabarito: makeGabarito(`Comentário ${id}`),
        ...extra,
    };
}
