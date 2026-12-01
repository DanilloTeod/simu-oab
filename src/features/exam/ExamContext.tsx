import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import { examReducer, type ExamAction, type ExamState } from './examReducer';
import { clearExam, saveExam } from './examStorage';

interface ExamContextValue {
    /** Prova em andamento ou recém-finalizada (o resultado lê daqui). */
    state: ExamState | null;
    dispatch: Dispatch<ExamAction>;
    /** Descarta a prova em andamento (no contexto e no sessionStorage). */
    discard(): void;
}

const ExamContext = createContext<ExamContextValue | null>(null);

function reducer(state: ExamState | null, action: ExamAction | { type: 'clear' }): ExamState | null {
    if (action.type === 'clear') return null;
    return examReducer(state, action);
}

export function ExamProvider({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(reducer, null);

    // Cada mudança da prova em andamento é salva para sobreviver a um recarregamento.
    useEffect(() => {
        if (state?.status === 'in_progress') saveExam(state);
    }, [state]);

    const discard = useCallback(() => {
        clearExam();
        dispatch({ type: 'clear' });
    }, []);

    const value = useMemo(() => ({ state, dispatch: dispatch as Dispatch<ExamAction>, discard }), [state, discard]);
    return <ExamContext.Provider value={value}>{children}</ExamContext.Provider>;
}

export function useExam(): ExamContextValue {
    const context = useContext(ExamContext);
    if (!context) throw new Error('useExam precisa estar dentro de <ExamProvider>.');
    return context;
}
