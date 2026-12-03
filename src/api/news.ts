import { request } from './client';

export type NewsType = 'novo' | 'melhoria' | 'correcao';

/** Uma novidade como o aluno vê (GET /api/novidades). */
export interface NewsItem {
    id: number;
    /** AAAA-MM-DD */
    data: string;
    tipo: NewsType;
    titulo: string;
    texto: string;
    itens: string[];
    link: { to: string; label: string } | null;
}

/** Versão do admin: inclui rascunhos. */
export interface AdminNewsItem extends NewsItem {
    publicada: boolean;
    atualizado_em: string | null;
}

/** O que o formulário do admin envia. */
export interface NewsInput {
    data: string;
    tipo: NewsType;
    titulo: string;
    texto: string;
    itens: string[];
    link_to: string;
    link_label: string;
    publicada: boolean;
}

export async function getNews(): Promise<{ ultima: string | null; novidades: NewsItem[] }> {
    return request('/api/novidades');
}

let latestCache: Promise<string | null> | null = null;

/** Data da novidade mais recente, uma vez por carregamento (para o aviso "Novo" do menu). Falhas = sem aviso. */
export function getLatestNewsDate(): Promise<string | null> {
    latestCache ??= request<{ ultima: string | null }>('/api/novidades?resumo=1', { retry: false })
        .then(data => (typeof data?.ultima === 'string' ? data.ultima : null))
        .catch(() => null);
    return latestCache;
}

/** Depois de o admin publicar/editar, o aviso do menu reflete na hora. */
export function resetLatestNewsDate(): void {
    latestCache = null;
}

export async function getAdminNews(): Promise<{ novidades: AdminNewsItem[] }> {
    return request('/api/admin/novidades', { auth: true });
}

export async function createNews(input: NewsInput): Promise<AdminNewsItem> {
    return request('/api/admin/novidades', { method: 'POST', auth: true, json: input });
}

export async function updateNews(id: number, input: NewsInput): Promise<AdminNewsItem> {
    return request(`/api/admin/novidades/${id}`, { method: 'PUT', auth: true, json: input });
}

export async function deleteNews(id: number): Promise<void> {
    await request(`/api/admin/novidades/${id}`, { method: 'DELETE', auth: true });
}
