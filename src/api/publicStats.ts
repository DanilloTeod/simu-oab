import { request } from './client';

export interface PublicStats {
    questions_solved: number;
    completed_simulations: number;
}

/** Números públicos da página inicial (o servidor guarda em cache por 10 minutos). */
export async function getPublicStats(): Promise<PublicStats> {
    const data = await request<PublicStats>('/api/estatisticas/publicas');
    if (!Number.isInteger(data?.questions_solved) || data.questions_solved < 0) {
        throw new Error('O servidor retornou números inválidos.');
    }
    return data;
}
