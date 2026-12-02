import { request } from './client';

export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';
export type DonationPlace = 'topo' | 'inicio' | 'rodape' | 'menu';

/** Uma opção de valor do Pix: `valor` null = a pessoa digita o valor no banco. */
export interface DonationOption {
    valor: number | null;
    /** Pix "copia e cola" (BR Code) já montado pelo servidor. */
    payload: string;
}

/** O que o servidor mostra a qualquer visitante (GET /api/apoio). */
export type PublicDonation =
    | { ativo: false }
    | {
        ativo: true;
        titulo: string;
        mensagem: string;
        texto_botao: string;
        locais: DonationPlace[];
        tipo_chave: PixKeyType;
        chave: string;
        nome_recebedor: string;
        cidade: string;
        opcoes: DonationOption[];
    };

/** Configuração completa, editada no painel admin. */
export interface DonationConfig {
    ativo: boolean;
    tipo_chave: PixKeyType;
    chave: string;
    nome_recebedor: string;
    cidade: string;
    descricao_pix: string;
    valores: number[];
    titulo: string;
    mensagem: string;
    texto_botao: string;
    locais: DonationPlace[];
}

export interface AdminDonation {
    config: DonationConfig;
    publico: PublicDonation;
    /** Como o botão fica, mesmo desligado; null enquanto faltar chave, nome ou cidade. */
    previa: PublicDonation | null;
    atualizado_em: string | null;
}

const OFF: PublicDonation = { ativo: false };
let cached: Promise<PublicDonation> | null = null;

/**
 * Lê a configuração pública uma vez por carregamento da página.
 * Qualquer falha esconde o botão (nunca quebra a página).
 */
export function getPublicDonation(): Promise<PublicDonation> {
    cached ??= request<PublicDonation>('/api/apoio')
        .then(data => (data && data.ativo === true && Array.isArray(data.opcoes) && data.opcoes.length > 0 ? data : OFF))
        .catch(() => OFF);
    return cached;
}

/** Usado depois que o admin salva, para o site refletir na hora. */
export function setPublicDonationCache(data: PublicDonation | null): void {
    cached = data ? Promise.resolve(data) : null;
}

export async function getAdminDonation(): Promise<AdminDonation> {
    return request('/api/admin/apoio', { auth: true });
}

export async function saveAdminDonation(config: DonationConfig): Promise<AdminDonation> {
    return request('/api/admin/apoio', { method: 'PUT', auth: true, json: config });
}
