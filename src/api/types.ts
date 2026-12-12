// Formatos das respostas da API (conferidos em simu-oab-backend/app/routes).
import type { Option } from '@/types/question';
import type { AuthorialMode, AuthorialSource } from './authorial';

export interface LoginResponse {
    token: string;
    estudante: { id: number; nome: string };
    is_admin: boolean;
    can_use_personal_theme: boolean;
    /** Temas extras liberados para a conta (ids de src/features/themes). */
    extra_themes?: string[];
}

export interface RegisterResponse {
    mensagem?: string;
    /** true quando a conta só é criada depois de confirmar o código enviado por email. */
    verificacao_pendente?: boolean;
    email?: string;
}

export interface Profile {
    id: number;
    nome: string;
    email: string;
    is_admin: boolean;
    can_use_personal_theme: boolean;
    /** Temas extras liberados para a conta (ids de src/features/themes). */
    extra_themes?: string[];
    /** Recebe os avisos que o suporte manda para todos os alunos. */
    aceita_avisos?: boolean;
}

export interface ProfileUpdate {
    nome?: string;
    senha_atual?: string;
    nova_senha?: string;
    aceita_avisos?: boolean;
}

export interface ProfileUpdateResponse {
    mensagem?: string;
    estudante?: { nome?: string; email?: string };
    token?: string;
}

export interface AnswerPayload {
    question_id: number;
    selected_option: Option;
    /** Só no simulado com várias edições: a edição de origem da questão. */
    edition?: string | number;
}

export interface ExamSubmission {
    edition: string;
    total_questions: number;
    score: number;
    answers: AnswerPayload[];
}

export interface SavedAnswer extends Omit<AnswerPayload, 'question_id'> {
    question_id: number | string;
    subject: string;
    is_correct: boolean;
}

interface AuthorialRun {
    authorial_session_id?: string;
    authorial_mode?: Exclude<AuthorialMode, 'review'>;
    authorial_source?: AuthorialSource;
}

export interface HistoryItem extends AuthorialRun {
    id: number;
    /** 0 quando o simulado mistura edições (cada resposta traz a sua). */
    edition: string | number;
    total_questions: number;
    score: number;
    answers: SavedAnswer[];
    submitted_at: string;
}

export interface HistoryPage {
    items: HistoryItem[];
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
}

export interface StatsResponse {
    completed_simulations: number;
    questions_answered: number;
    correct_answers: number;
    overall_accuracy: number;
    subjects: { subject: string; answered: number; correct: number; accuracy: number }[];
    evolution: (AuthorialRun & {
        id: number;
        edition: string | number;
        answered: number;
        total_questions: number;
        score: number;
        percentage: number;
        submitted_at: string;
    })[];
}

export interface PendingErrorsResponse {
    total_pending: number;
    subjects: { subject: string; pending: number; accuracy: number }[];
    questions: { edition: number | string; question_id: number; subject: string }[];
}

export interface ReviewAnswerPayload extends AnswerPayload {
    edition: string;
}

export interface ReviewSaveResponse {
    mensagem: string;
    answered: number;
    correct: number;
}

export interface AdminUser {
    id: number;
    name: string;
    email: string;
    is_admin: boolean;
}

/** Áreas do painel que um cargo pode liberar (app/permissoes.py no backend). */
export type AdminArea = 'visao_geral' | 'alunos' | 'excluir_contas' | 'nova_conta' | 'excluidas' | 'apoio' | 'apoiadores' | 'emails' | 'novidades';

export interface AdminAccess {
    /** Owner: tudo e a aba Cargos. */
    owner: boolean;
    areas: AdminArea[];
}

export interface AdminRoleInfo {
    tipo: 'owner' | 'admin' | 'cargo' | 'aluno';
    cargo_id: number | null;
    cargo_nome: string | null;
}

export interface AdminDashboard {
    /** Ausente no backend antigo (aí vale tudo). */
    access?: AdminAccess;
    /** Cada parte só vem com a área liberada (visao_geral, alunos/emails, excluidas). */
    summary?: {
        total_students: number;
        total_simulations: number;
        online_students: number;
        online_anonymous: number;
        online_total: number;
        online_window_seconds: number;
    };
    online_users?: (AdminUser & { last_activity: string })[];
    students?: (AdminUser & {
        role?: AdminRoleInfo;
        online: boolean;
        last_access: string | null;
        extra_themes?: string[];
        /** Recebe os avisos do suporte para todos os alunos. */
        accepts_notices?: boolean;
        simulations: HistoryItem[];
    })[];
    /** Contas excluídas (nome = userdeleted<id>) e os simulados mantidos. */
    deleted_students?: {
        id: number;
        name: string;
        simulations: HistoryItem[];
    }[];
}

export type AdminStudent = NonNullable<AdminDashboard['students']>[number];
export type AdminOnlineUser = NonNullable<AdminDashboard['online_users']>[number];

export interface AdminUserInput {
    nome: string;
    email: string;
    senha?: string;
    is_admin?: boolean;
}
