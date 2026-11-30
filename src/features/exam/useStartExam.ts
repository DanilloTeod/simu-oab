import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadEditionQuestions, loadReviewQuestions } from '@/api/questions';
import type { ReviewItem } from '@/features/review/review';
import type { SimulationMode } from '@/types/question';
import { getQuestionsForSimulation } from './exam';
import { useExam } from './ExamContext';
import { clearExam } from './examStorage';

export interface StartConfig {
    mode: SimulationMode;
    edition: string;
    subject: string | null;
    reviewQueue: ReviewItem[];
    timerDurationMinutes: number | null;
}

/** Carrega as questões, inicia a prova e abre /simulado. Lança erro se não houver questões. */
export function useStartExam(): (config: StartConfig) => Promise<void> {
    const { dispatch } = useExam();
    const navigate = useNavigate();

    return useCallback(async config => {
        const questions = config.mode === 'review'
            ? await loadReviewQuestions(config.reviewQueue)
            : getQuestionsForSimulation(await loadEditionQuestions(config.edition), config.mode, config.subject);

        if (questions.length === 0) {
            throw new Error(config.mode === 'review'
                ? 'Não foi possível montar a revisão com essas questões.'
                : 'Nenhuma questão encontrada para essa escolha.');
        }
        clearExam();
        dispatch({
            type: 'start',
            questions,
            mode: config.mode,
            edition: config.mode === 'review' ? 'revisao' : config.edition,
            subject: config.subject,
            reviewQueue: config.reviewQueue,
            timerDurationMinutes: config.mode === 'review' ? null : config.timerDurationMinutes,
            now: Date.now(),
        });
        navigate('/simulado');
    }, [dispatch, navigate]);
}
