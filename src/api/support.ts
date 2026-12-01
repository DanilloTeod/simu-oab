import { getToken, request } from './client';

export interface SupportQuestion {
    edicao: number;
    numero: number;
    /** Posição da questão no simulado (1 = primeira). */
    posicao: number;
    total: number;
    modo: string;
    enunciado: string;
    alternativas: Record<string, string>;
    alternativa_marcada: string | null;
    resposta_revelada: boolean;
}

export interface SupportPayload {
    tipo: 'questao' | 'suporte';
    mensagem: string;
    /** Só para visitantes: para onde o suporte responde. */
    email_contato?: string;
    pagina: string;
    questao?: SupportQuestion;
}

/**
 * Envia a mensagem ao suporte (o servidor manda por email).
 * O token vai quando existe, para o email sair com os dados da conta; sem ele, segue como visitante.
 * Não usa `auth: true` porque visitantes também podem escrever.
 */
export async function sendSupportMessage(payload: SupportPayload): Promise<void> {
    const token = getToken();
    await request('/api/suporte', {
        method: 'POST',
        json: payload,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
}
