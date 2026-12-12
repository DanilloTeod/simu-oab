import type { Gabarito } from '@/features/exam/comment';
import type { Option } from '@/types/question';
import { request } from './client';

export type AuthorialDifficulty = 'facil' | 'media' | 'dificil';
export type AuthorialMode = 'training' | 'simulation' | 'review';
export type AuthorialSource = 'authorial' | 'mixed';

export interface AuthorialCatalog {
    total: number;
    subjects: ({ subject: string } & Record<AuthorialDifficulty, number>)[];
    official_subjects: { subject: string; total: number }[];
}

export interface AuthorialReference {
    source_id?: string;
    titulo?: string;
    url?: string;
    localizador: string;
    trecho?: string;
}

interface SessionQuestionBase {
    id: string;
    subject: string;
}

export type AuthorialSessionQuestion = SessionQuestionBase & (
    | {
        source: 'authorial';
        difficulty: AuthorialDifficulty;
        enunciado: string;
        alternativas: Record<Option, string>;
        estado_revisao: string;
    }
    | {
        source: 'official';
        edition: number;
        question_id: number;
    }
);

export interface AuthorialSessionConfig {
    mode: AuthorialMode;
    source: AuthorialSource;
    quantity: number;
    subject?: string;
    subjects?: string[];
    difficulty?: AuthorialDifficulty;
}

export type AuthorialAnswers = Partial<Record<string, Option>>;

export interface AuthorialResult {
    score: number;
    total_questions: number;
    answers: AuthorialAnswers;
    solutions: Record<string, {
        correta: Option;
        gabarito?: Gabarito;
        referencias?: AuthorialReference[];
    }>;
}

export interface AuthorialSession {
    id: string;
    mode: AuthorialMode;
    questions: AuthorialSessionQuestion[];
    result?: AuthorialResult;
}

const BASE = '/api/ineditas';
const sessionPath = (id: string) => BASE + '/sessoes/' + encodeURIComponent(id);

export const getAuthorialCatalog = () => request<AuthorialCatalog>(BASE + '/catalogo', { retry: [1000] });
export const getAuthorialPendingErrors = () => request<{ total_pending: number }>(BASE + '/revisao', { auth: true });
export const startAuthorialSession = (config: AuthorialSessionConfig) =>
    request<AuthorialSession>(BASE + '/sessoes', { method: 'POST', auth: true, json: config });
export const getAuthorialSession = (id: string) =>
    request<AuthorialSession>(sessionPath(id), { auth: true });
export const correctAuthorialSession = (id: string, answers: AuthorialAnswers) =>
    request<AuthorialResult>(sessionPath(id) + '/corrigir', { method: 'POST', auth: true, json: { answers }, retry: true });
