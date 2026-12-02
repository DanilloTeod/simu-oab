import { getToken, request } from './client';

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

/** "Já fiz meu Pix": quem apoiou avisa para receber o agradecimento por email. */
export interface DonationNotice {
    nome: string;
    email: string;
    /** Valor que a pessoa diz ter enviado, como digitado ("10,50"). */
    valor?: string;
    mensagem?: string;
}

/** O token vai quando existe, para o aviso ficar ligado à conta. */
export async function sendDonationNotice(notice: DonationNotice): Promise<{ mensagem?: string }> {
    const token = getToken();
    return request('/api/apoio/confirmacao', {
        method: 'POST',
        json: notice,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
}

export interface Supporter {
    id: number;
    nome: string;
    email: string;
    valor: number | null;
    mensagem: string | null;
    estudante_id: number | null;
    criado_em: string;
    /** Quando o agradecimento foi enviado; null = ainda não. */
    agradecido_em: string | null;
    envios: number;
}

export interface SupporterList {
    apoiadores: Supporter[];
    pendentes: number;
    email_configurado: boolean;
}

export async function getSupporters(): Promise<SupporterList> {
    return request('/api/admin/apoiadores', { auth: true });
}

export async function thankSupporter(id: number, resend = false): Promise<{ apoiador: Supporter }> {
    return request(`/api/admin/apoiadores/${id}/agradecer`, { method: 'POST', auth: true, json: { reenviar: resend } });
}

export async function removeSupporter(id: number): Promise<{ mensagem?: string }> {
    return request(`/api/admin/apoiadores/${id}`, { method: 'DELETE', auth: true });
}

export interface ThankYouPreview {
    assunto: string;
    html: string;
    texto: string;
}

export async function getThankYouPreview(name: string): Promise<ThankYouPreview> {
    return request(`/api/admin/apoiadores/previa-email?${new URLSearchParams({ nome: name })}`, { auth: true });
}
