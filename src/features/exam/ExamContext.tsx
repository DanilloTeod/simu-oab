import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type ReactNode } from 'react';
import { examReducer, type ExamAction, type ExamState } from './examReducer';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/components/Toast/ToastProvider';
import { useOutbox } from '@/features/outbox/OutboxContext';
import { clearExam, currentExamOwner, GUEST_OWNER, saveExam } from './examStorage';
import { takePendingResult } from './pendingResult';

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
    const { user } = useAuth();
    const owner = useRef(currentExamOwner());
    const notify = useToast();
    const { send } = useOutbox();
    const stateRef = useRef(state);
    stateRef.current = state;

    // Trocou de conta (saiu, entrou ou outra pessoa entrou): a prova da memória era
    // de quem estava antes e continua salva só na chave dele.
    useEffect(() => {
        const next = currentExamOwner();
        if (next === owner.current) return;
        const wasGuest = owner.current === GUEST_OWNER;
        owner.current = next;
        // Visitante que acabou de criar a conta (ou entrar) pelo convite do resultado:
        // o resultado na tela é dele, então continua aberto.
        if (wasGuest && stateRef.current?.status === 'finished') return;
        dispatch({ type: 'clear' });
    }, [user]);

    // Simulado feito sem login logo antes de entrar: vai para o histórico da conta.
    useEffect(() => {
        if (!user) return;
        const pending = takePendingResult();
        if (!pending) return;
        // Vai pela fila: se o servidor estiver fora, é salvo sozinho quando voltar.
        send({ kind: 'exam', payload: pending })
            .then(result => {
                if (result === 'saved') notify('O simulado que você fez sem conta foi salvo no seu histórico.', 'success');
            })
            .catch(() => notify('Não foi possível salvar no histórico o simulado feito sem conta.', 'error'));
    }, [user, notify, send]);

    // Cada mudança da prova em andamento é salva para sobreviver a um recarregamento.
    useEffect(() => {
        if (state?.status === 'in_progress' && owner.current === currentExamOwner()) saveExam(state);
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
