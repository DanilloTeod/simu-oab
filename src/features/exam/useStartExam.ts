import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { EDICOES } from 'virtual:edicoes';
import { loadEditionQuestions, loadEditions, loadReviewQuestions } from '@/api/questions';
import type { ReviewItem } from '@/features/review/review';
import type { SimulationMode } from '@/types/question';
import {
    getAllQuestionsAcrossEditions,
    getQuestionsForSimulation,
    getSubjectQuestionsAcrossEditions,
    isMultiEdition,
    MULTI_EDITION,
    pickRandomQuestions,
    QUICK_SIZE,
} from './exam';
import { useExam } from './ExamContext';
import { clearExam } from './examStorage';

export interface StartConfig {
    mode: SimulationMode;
    edition: string;
    subject: string | null;
    reviewQueue: ReviewItem[];
    timerDurationMinutes: number | null;
    /** Treino por matéria com várias edições: quantas questões sortear (null = todas). */
    size?: number | null;
}

async function loadQuestions(config: StartConfig) {
    if (config.mode === 'review') return loadReviewQuestions(config.reviewQueue);
    if (config.mode === 'quick') return pickRandomQuestions(getAllQuestionsAcrossEditions(await loadEditions(EDICOES)), QUICK_SIZE);
    if (config.mode === 'subject' && isMultiEdition(config.edition)) {
        const all = getSubjectQuestionsAcrossEditions(await loadEditions(EDICOES), config.subject ?? '');
        return pickRandomQuestions(all, config.size ?? null);
    }
    return getQuestionsForSimulation(await loadEditionQuestions(config.edition), config.mode, config.subject);
}

/** Carrega as questões, inicia a prova e abre /simulado. Lança erro se não houver questões. */
export function useStartExam(): (config: StartConfig) => Promise<void> {
    const { dispatch } = useExam();
    const navigate = useNavigate();

    return useCallback(async config => {
        const questions = await loadQuestions(config);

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
            edition: config.mode === 'review' ? 'revisao' : config.mode === 'quick' ? MULTI_EDITION : config.edition,
            subject: config.subject,
            reviewQueue: config.reviewQueue,
            timerDurationMinutes: config.mode === 'review' || config.mode === 'quick' ? null : config.timerDurationMinutes,
            now: Date.now(),
        });
        navigate('/simulado');
    }, [dispatch, navigate]);
}
