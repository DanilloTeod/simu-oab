import { useState } from 'react';
import type { SupportQuestion } from '@/api/support';
import { Icon } from '@/components/Icon/Icon';
import { SupportDialog } from '@/components/SupportDialog/SupportDialog';
import styles from '@/components/SupportDialog/SupportDialog.module.css';
import type { ExamState } from '@/features/exam/examReducer';
import { getSubjectLabel } from '@/features/exam/exam';

/** Dados da questão atual que vão no email do suporte. */
export function currentQuestionReport(state: ExamState): SupportQuestion {
    const index = state.currentIndex;
    const question = state.questions[index];
    return {
        edicao: Number(question.edicao ?? state.edition),
        numero: question.id,
        posicao: index + 1,
        total: state.questions.length,
        modo: state.mode,
        enunciado: question.enunciado,
        alternativas: { ...question.alternativas },
        alternativa_marcada: state.answers[index] ?? null,
        resposta_revelada: state.revealed.includes(index),
    };
}

/** "Reportar erro": abre a caixa de mensagem com a questão atual já anexada. */
export function ReportErrorButton({ state }: { state: ExamState }) {
    const [report, setReport] = useState<SupportQuestion | null>(null);
    const question = state.questions[state.currentIndex];
    const edition = question.edicao ?? state.edition;

    return (
        <>
            <button
                type="button"
                className={styles.reportButton}
                onClick={() => setReport(currentQuestionReport(state))}
                title="Reportar erro nesta questão"
                aria-label="Reportar erro nesta questão"
            >
                <Icon name="flag" />
                <span className={styles.reportLabel}>Reportar erro</span>
            </button>
            {report && (
                <SupportDialog
                    title="Reportar erro na questão"
                    description={
                        <>
                            Questão {report.posicao} · {edition}º Exame, nº {question.id} · {getSubjectLabel(question.materia)}.
                            {' '}A questão vai anexada; conte o que está errado.
                        </>
                    }
                    placeholder="Ex.: o gabarito está errado, a alternativa C está cortada, o comentário não bate com a resposta..."
                    question={report}
                    onClose={() => setReport(null)}
                />
            )}
        </>
    );
}
