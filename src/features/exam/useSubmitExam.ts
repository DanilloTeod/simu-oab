import { useCallback } from 'react';
import { ApiError } from '@/api/client';
import { submitExam } from '@/api/exams';
import { submitReview } from '@/api/review';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import type { ExamSubmission } from '@/api/types';
import type { ExamState } from './examReducer';
import { summarize } from './examReducer';
import { isMultiEdition, MULTI_EDITION_API } from './exam';
import { clearPendingResult, savePendingResult } from './pendingResult';

const SESSION_EXPIRED = 'Sua sessão expirou. Entre novamente para salvar seus próximos simulados.';

/** O que vai para POST /api/simulados/salvar. */
export function examSubmission(state: ExamState): ExamSubmission {
    const summary = summarize(state);
    return {
        edition: isMultiEdition(state.edition) ? MULTI_EDITION_API : state.edition,
        total_questions: summary.total,
        score: summary.correct,
        answers: summary.payloadAnswers,
    };
}

/**
 * Salva a prova finalizada no backend (se houver login). Nunca lança erro:
 * o aluno sempre chega ao resultado, e o problema vira uma notificação.
 */
export function useSubmitExam(): (state: ExamState) => Promise<void> {
    const { user, syncFromStorage } = useAuth();
    const notify = useToast();

    return useCallback(async state => {
        const review = state.mode === 'review';
        if (!user) {
            if (review) {
                notify('Entre na sua conta para salvar sua revisão.', 'info');
                return;
            }
            // Sem aviso aqui: o resultado mostra o convite para criar a conta, e
            // este simulado vai para o histórico se a pessoa entrar logo depois.
            const submission = examSubmission(state);
            if (submission.answers.length > 0) savePendingResult(submission);
            return;
        }
        clearPendingResult();
        const summary = summarize(state);
        try {
            if (review) {
                if (summary.reviewAnswers.length === 0) return;
                await submitReview(summary.reviewAnswers);
                notify('Revisão salva. Questões acertadas saíram da sua lista de erros.', 'success');
            } else {
                await submitExam(examSubmission(state));
                notify('Resultado salvo no seu histórico.', 'success');
            }
        } catch (erro) {
            if (erro instanceof ApiError && erro.status === 401) {
                syncFromStorage();
                notify(SESSION_EXPIRED, 'error');
            } else {
                notify(erro instanceof Error ? erro.message : 'Não foi possível salvar. Tente novamente mais tarde.', 'error');
            }
        }
    }, [user, notify, syncFromStorage]);
}
