import type { Question } from '@/types/question';

/** Questão mínima para testes. */
export function makeQuestion(id: number, correta: string | null = 'a', extra: Partial<Question> = {}): Question {
    return {
        id,
        materia: 'etica',
        enunciado: `Enunciado ${id}`,
        alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' },
        correta,
        comentario: `Comentário ${id}`,
        ...extra,
    };
}
