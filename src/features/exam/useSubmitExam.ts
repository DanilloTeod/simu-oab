import { useCallback } from 'react';
import { ApiError } from '@/api/client';
import { submitExam } from '@/api/exams';
import { submitReview } from '@/api/review';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import type { ExamState } from './examReducer';
import { summarize } from './examReducer';
import { isMultiEdition, MULTI_EDITION_API } from './exam';

const SESSION_EXPIRED = 'Sua sessão expirou. Entre novamente para salvar seus próximos simulados.';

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
            notify(review ? 'Entre na sua conta para salvar sua revisão.' : 'Entre na sua conta para salvar seu desempenho.', 'info');
            return;
        }
        const summary = summarize(state);
        try {
            if (review) {
                if (summary.reviewAnswers.length === 0) return;
                await submitReview(summary.reviewAnswers);
                notify('Revisão salva. Questões acertadas saíram da sua lista de erros.', 'success');
            } else {
                await submitExam({
                    edition: isMultiEdition(state.edition) ? MULTI_EDITION_API : state.edition,
                    total_questions: summary.total,
                    score: summary.correct,
                    answers: summary.payloadAnswers,
                });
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
