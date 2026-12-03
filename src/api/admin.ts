import { request } from './client';
import type { AdminArea, AdminDashboard, AdminRoleInfo, AdminUserInput } from './types';

export async function getAdminDashboard(): Promise<AdminDashboard> {
    return request('/api/admin/dashboard', { auth: true });
}

export async function createUser(user: AdminUserInput): Promise<{ mensagem?: string }> {
    return request('/api/admin/users', { method: 'POST', auth: true, json: user });
}

export async function setAdmin(id: number, isAdmin: boolean): Promise<{ mensagem?: string; is_admin: boolean }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        auth: true,
        json: { is_admin: isAdmin },
    });
}

/** Só owners: "aluno", "admin" ou o id de um cargo. */
export type RoleChoice = 'aluno' | 'admin' | number;

export async function setRole(id: number, cargo: RoleChoice): Promise<{ mensagem?: string; is_admin: boolean; role: AdminRoleInfo }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        auth: true,
        json: { cargo },
    });
}

// ---------- Cargos (só owners) ----------

export interface AdminAreaInfo {
    id: AdminArea;
    nome: string;
    descricao: string;
}

export interface AdminPerson {
    id: number;
    name: string;
    email: string;
}

export interface AdminRole {
    id: number;
    nome: string;
    permissoes: AdminArea[];
    membros: AdminPerson[];
}

export interface AdminRoles {
    areas: AdminAreaInfo[];
    cargos: AdminRole[];
    owners: AdminPerson[];
    administradores: AdminPerson[];
}

export async function getRoles(): Promise<AdminRoles> {
    return request('/api/admin/cargos', { auth: true });
}

export async function createRole(nome: string, permissoes: AdminArea[]): Promise<{ cargo: AdminRole }> {
    return request('/api/admin/cargos', { method: 'POST', auth: true, json: { nome, permissoes } });
}

export async function updateRole(id: number, changes: { nome?: string; permissoes?: AdminArea[] }): Promise<{ cargo: AdminRole }> {
    return request(`/api/admin/cargos/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, json: changes });
}

export async function deleteRole(id: number): Promise<{ mensagem?: string; membros_afetados: number }> {
    return request(`/api/admin/cargos/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
}

export async function editUser(id: number, user: Partial<AdminUserInput>): Promise<{ mensagem?: string }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', auth: true, json: user });
}

/** manter: os simulados ficam com o apelido userdeleted<id>; apagar: vão junto com a conta. */
export type DeleteSimulationsChoice = 'manter' | 'apagar';

export async function deleteUser(id: number, simulations: DeleteSimulationsChoice): Promise<{ mensagem?: string }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}?simulados=${simulations}`, { method: 'DELETE', auth: true });
}

/** Apaga de vez os simulados e as respostas do "revisar erros"; a conta continua. */
export async function clearUserHistory(id: number): Promise<{ mensagem?: string; simulados_apagados: number; revisoes_apagadas: number }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}/history`, { method: 'DELETE', auth: true });
}

export async function setExtraThemes(id: number, themes: string[]): Promise<{ mensagem?: string; extra_themes: string[] }> {
    return request(`/api/admin/users/${encodeURIComponent(id)}/themes`, {
        method: 'PUT',
        auth: true,
        json: { themes },
    });
}

export interface EmailTemplate {
    id: string;
    nome: string;
    /** Quem recebe este email no uso real. */
    destinatario: string;
    assunto: string;
}

export interface EmailTemplateList {
    modelos: EmailTemplate[];
    email_configurado: boolean;
    /** Email da conta do admin: destino padrão dos testes. */
    seu_email: string;
}

export interface EmailPreview {
    assunto: string;
    html: string;
    texto: string;
}

export async function getEmailTemplates(): Promise<EmailTemplateList> {
    return request('/api/admin/emails', { auth: true });
}

export async function getEmailTemplatePreview(id: string): Promise<EmailPreview> {
    return request(`/api/admin/emails/${encodeURIComponent(id)}/previa`, { auth: true });
}

/** Envia o exemplo para `to` (vazio = email da conta do admin). */
export async function sendTestEmail(id: string, to?: string): Promise<{ mensagem?: string }> {
    return request(`/api/admin/emails/${encodeURIComponent(id)}/teste`, { method: 'POST', auth: true, json: to ? { para: to } : {} });
}

// ---------- Escrever email (Admin → Emails) ----------

export interface CustomEmailContent {
    assunto: string;
    titulo: string;
    corpo: string;
    botao_texto: string;
    botao_url: string;
}

export interface CustomEmailAudience {
    publico: 'todos' | 'selecionados';
    estudante_ids?: number[];
    /** Só para alunos escolhidos: manda também para quem desligou os avisos. */
    incluir_sem_avisos?: boolean;
}

export interface EmailQuota {
    limite_24h: number;
    usados_24h: number;
    disponiveis: number;
    /** Quando abre vaga de novo (só quando o limite foi atingido). */
    libera_em: string | null;
}

export interface CustomEmailPreview {
    assunto: string;
    html: string;
    destinatarios?: number;
    ignorados?: number;
    cota: EmailQuota;
}

export interface CustomEmail {
    id: number;
    assunto: string;
    titulo: string;
    corpo: string;
    botao_texto: string;
    botao_url: string;
    publico: 'todos' | 'selecionados';
    status: 'pendente' | 'concluido' | 'cancelado';
    total: number;
    enviados: number;
    falhas: number;
    ignorados: number;
    pendentes: number;
    criado_em: string | null;
    concluido_em: string | null;
}

export interface CustomEmailBatch {
    comunicado: CustomEmail;
    cota: EmailQuota;
    situacao: 'continua' | 'fim' | 'limite';
}

type CustomEmailBody = CustomEmailContent & CustomEmailAudience;

export async function previewCustomEmail(body: CustomEmailBody): Promise<CustomEmailPreview> {
    return request('/api/admin/comunicados/previa', { method: 'POST', auth: true, json: body });
}

export async function sendCustomEmailTest(body: CustomEmailBody): Promise<{ mensagem?: string }> {
    return request('/api/admin/comunicados/teste', { method: 'POST', auth: true, json: body });
}

export async function getCustomEmails(): Promise<{ comunicados: CustomEmail[]; cota: EmailQuota; email_configurado: boolean }> {
    return request('/api/admin/comunicados', { auth: true });
}

/** Cria o envio; `total` é o número de destinatários que o admin confirmou. */
export async function createCustomEmail(body: CustomEmailBody, total: number): Promise<{ comunicado: CustomEmail; cota: EmailQuota }> {
    return request('/api/admin/comunicados', { method: 'POST', auth: true, json: { ...body, confirmar_total: total } });
}

/** Manda o próximo lote (até 10 emails) e devolve o progresso. */
export async function sendCustomEmailBatch(id: number): Promise<CustomEmailBatch> {
    return request(`/api/admin/comunicados/${encodeURIComponent(id)}/lote`, { method: 'POST', auth: true });
}

export async function cancelCustomEmail(id: number): Promise<{ comunicado: CustomEmail }> {
    return request(`/api/admin/comunicados/${encodeURIComponent(id)}/cancelar`, { method: 'POST', auth: true });
}
