import { useCallback } from 'react';
import { ApiError } from '@/api/client';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { useOutbox } from '@/features/outbox/OutboxContext';
import type { ExamSubmission } from '@/api/types';
import type { ExamState } from './examReducer';
import { summarize } from './examReducer';
import { isMultiEdition, MULTI_EDITION_API } from './exam';
import { currentExamOwner } from './examStorage';
import { clearPendingResult, savePendingResult } from './pendingResult';

const SESSION_EXPIRED = 'Sua sessão expirou. Entre de novo: este resultado ficou guardado e será salvo quando você entrar.';
const QUEUED = 'O servidor está atualizando agora. Seu resultado ficou guardado neste navegador e será salvo sozinho quando ele voltar.';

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
 * O envio passa pela fila do navegador (features/outbox): se o servidor
 * estiver fora, ele fica guardado e é reenviado sozinho quando voltar.
 */
export function useSubmitExam(): (state: ExamState) => Promise<void> {
    const { user, syncFromStorage } = useAuth();
    const notify = useToast();
    const { send } = useOutbox();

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
        if (!user.identity || currentExamOwner() !== `aluno-${user.identity}`) {
            notify('A conta mudou antes de salvar este resultado.', 'error');
            return;
        }
        clearPendingResult();
        const summary = summarize(state);
        try {
            if (review && summary.reviewAnswers.length === 0) return;
            const result = review
                ? await send({ kind: 'review', payload: summary.reviewAnswers })
                : await send({ kind: 'exam', payload: examSubmission(state) });
            if (result === 'saved') {
                notify(review
                    ? 'Revisão salva. Questões acertadas saíram da sua lista de erros.'
                    : 'Resultado salvo no seu histórico.', 'success');
            } else if (result === 'queued') {
                notify(QUEUED, 'info');
            } else {
                syncFromStorage();
                notify(SESSION_EXPIRED, 'error');
            }
        } catch (erro) {
            if (erro instanceof ApiError && erro.status === 401) {
                syncFromStorage();
                notify(SESSION_EXPIRED, 'error');
            } else {
                notify(erro instanceof Error ? erro.message : 'Não foi possível salvar. Tente novamente mais tarde.', 'error');
            }
        }
    }, [user, notify, syncFromStorage, send]);
}
