import type { Gabarito } from '../features/exam/comment';

export type Option = 'a' | 'b' | 'c' | 'd';

export const OPTIONS: readonly Option[] = ['a', 'b', 'c', 'd'];

export interface Question {
    id: number;
    materia: string;
    enunciado: string;
    alternativas: Record<Option, string>;
    correta: string | null;
    anulada?: boolean;
    /** Gabarito comentado (resumo, explicação, lei, alternativas e divergência com o curso). */
    gabarito?: Gabarito;
    /** Edição de origem; preenchida nas questões da revisão de erros. */
    edicao?: string;
}

/** quick: simulado rápido com questões sorteadas de todas as matérias e edições. */
export type SimulationMode = 'full' | 'subject' | 'review' | 'quick';

export function isOption(value: unknown): value is Option {
    return typeof value === 'string' && (OPTIONS as readonly string[]).includes(value);
}
