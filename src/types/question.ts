export type Option = 'a' | 'b' | 'c' | 'd';

export const OPTIONS: readonly Option[] = ['a', 'b', 'c', 'd'];

export interface Question {
    id: number;
    materia: string;
    enunciado: string;
    alternativas: Record<Option, string>;
    correta: string | null;
    anulada?: boolean;
    comentario?: string;
    /** Aviso destacado acima do comentário: divergência do curso com a FGV ou questão anulada. */
    aviso?: string;
    /** Edição de origem; preenchida nas questões da revisão de erros. */
    edicao?: string;
}

/** quick: simulado rápido com questões sorteadas de todas as matérias e edições. */
export type SimulationMode = 'full' | 'subject' | 'review' | 'quick';

export function isOption(value: unknown): value is Option {
    return typeof value === 'string' && (OPTIONS as readonly string[]).includes(value);
}
