import type { AuthorialDifficulty, AuthorialMode, AuthorialSource } from '@/api/authorial';

export const AUTHORIAL_NOTICE = 'As questões autorais não integram provas oficiais da FGV e ainda não passaram por revisão jurídica independente.';

export const DIFFICULTIES: Record<AuthorialDifficulty, string> = {
    facil: 'Fácil',
    media: 'Média',
    dificil: 'Difícil',
};

export const MODE_LABELS: Record<AuthorialMode, string> = {
    training: 'Treino por matéria',
    simulation: 'Simulado inédito',
    review: 'Revisão de questões autorais',
};

export function authorialRunTitle(mode?: Exclude<AuthorialMode, 'review'>, source?: AuthorialSource): string {
    if (source === 'mixed') return mode === 'training' ? 'Treino misto' : 'Simulado misto';
    return mode === 'training' ? 'Treino com questões inéditas' : mode === 'simulation' ? 'Simulado inédito' : 'Questões inéditas';
}

export function questionCount(total: number): string {
    return total.toLocaleString('pt-BR') + (total === 1 ? ' questão' : ' questões');
}

export function authorialSessionUrl(id: string): string {
    return '/ineditas/sessao/' + encodeURIComponent(id);
}
