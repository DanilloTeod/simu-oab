// Envia simulados e revisões pela fila do navegador (ver outbox.ts) e mostra
// o aviso "Atualizando, tentando de novo…" enquanto o servidor está fora.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ApiError, isTransientError, requireSameSession, sessionKey } from '@/api/client';
import { submitExam } from '@/api/exams';
import { submitReview } from '@/api/review';
import { serverStatus } from '@/api/serverStatus';
import { useToast } from '@/components/Toast/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { currentExamOwner } from '@/features/exam/examStorage';
import { enqueue, markAttempt, OUTBOX_KEY_PREFIX, readOutbox, removeFromOutbox, type NewOutboxItem, type OutboxItem } from './outbox';
import styles from './Outbox.module.css';

/** saved: salvo agora. queued: servidor fora, ficou na fila. session: sessão expirou, fica na fila até entrar de novo. */
export type SendResult = 'saved' | 'queued' | 'session';

interface OutboxValue {
    /** Envios desta conta esperando o servidor. */
    pending: number;
    /** Aumenta a cada envio da fila salvo depois; telas de histórico recarregam com ele. */
    savedVersion: number;
    /**
     * Guarda o envio na fila e tenta mandar na hora (com novas tentativas por
     * ~30 s). Lança o erro só quando o servidor recusa de vez (ex.: dados inválidos).
     */
    send(entry: NewOutboxItem): Promise<SendResult>;
    /** Tenta mandar agora tudo o que está na fila. */
    flush(): Promise<void>;
}

const OutboxContext = createContext<OutboxValue | null>(null);
const NOT_STORED = 'O servidor não salvou o resultado e o navegador não conseguiu guardá-lo na fila.';

/** Espera entre as tentativas da fila: 15 s, 30 s, 1 min, 2 min, depois a cada 5 min. */
export function nextFlushDelay(failures: number): number {
    return Math.min(5 * 60_000, 15_000 * 2 ** Math.max(0, failures));
}

/** Falha que pode passar sozinha: o envio continua na fila. */
function shouldKeep(erro: unknown): boolean {
    if (isTransientError(erro)) return true;
    return erro instanceof ApiError && (erro.status === 408 || erro.status === 429 || erro.status >= 500);
}

function sendItem(item: OutboxItem, retry: boolean): Promise<unknown> {
    const options = { idempotencyKey: item.key, retry };
    return item.kind === 'exam' ? submitExam(item.payload, options) : submitReview(item.payload, options);
}

function savedMessage(count: number): string {
    return count === 1
        ? 'O envio que estava guardado neste navegador foi salvo na sua conta.'
        : `${count} envios que estavam guardados neste navegador foram salvos na sua conta.`;
}

export function OutboxProvider({ children }: { children: ReactNode }) {
    const { user, syncFromStorage } = useAuth();
    const notify = useToast();
    const [pending, setPending] = useState(() => readOutbox(currentExamOwner()).length);
    const [savedVersion, setSavedVersion] = useState(0);
    const flushing = useRef(false);
    const failures = useRef(0);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const flushRef = useRef<() => Promise<void>>(async () => undefined);

    const refresh = useCallback(() => setPending(readOutbox(currentExamOwner()).length), []);

    const schedule = useCallback(() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flushRef.current(), nextFlushDelay(failures.current));
    }, []);

    const flush = useCallback(async () => {
        if (flushing.current) return;
        const owner = currentExamOwner();
        const session = sessionKey();
        if (!session || !owner.startsWith('aluno-') || owner === 'aluno-desconhecido') return refresh();
        const items = readOutbox(owner);
        if (!items.length) return refresh();

        flushing.current = true;
        let saved = 0;
        let keepTrying = false;
        try {
            for (const item of items) {
                try {
                    requireSameSession(session);
                    await sendItem(item, false);
                    removeFromOutbox(owner, item.key);
                    saved += 1;
                } catch (erro) {
                    if (erro instanceof ApiError && erro.status === 401) {
                        syncFromStorage(); // fica na fila até a pessoa entrar de novo
                        break;
                    }
                    if (shouldKeep(erro)) {
                        markAttempt(owner, item.key);
                        keepTrying = true;
                        break; // servidor ainda fora: não adianta tentar os outros agora
                    }
                    removeFromOutbox(owner, item.key);
                    notify(`Um envio guardado foi recusado pelo servidor: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`, 'error');
                }
            }
        } finally {
            flushing.current = false;
        }
        if (saved) {
            setSavedVersion(version => version + 1);
            if (session === sessionKey()) notify(savedMessage(saved), 'success');
        }
        failures.current = keepTrying ? failures.current + 1 : 0;
        if (keepTrying || (sessionKey() !== session && readOutbox(currentExamOwner()).length)) schedule();
        refresh();
    }, [notify, refresh, schedule, syncFromStorage]);
    flushRef.current = flush;

    const send = useCallback(async (entry: NewOutboxItem): Promise<SendResult> => {
        const owner = currentExamOwner();
        if (!sessionKey() || owner === 'aluno-desconhecido') {
            throw new Error('Entre novamente para salvar este resultado na sua conta.');
        }
        const { item, persisted } = enqueue(owner, entry);
        refresh();
        try {
            await sendItem(item, true);
            if (persisted) removeFromOutbox(owner, item.key);
            refresh();
            return 'saved';
        } catch (erro) {
            if (!persisted && (shouldKeep(erro) || (erro instanceof ApiError && erro.status === 401))) {
                throw new Error(NOT_STORED);
            }
            if (erro instanceof ApiError && erro.status === 401) {
                refresh();
                return 'session';
            }
            if (shouldKeep(erro)) {
                markAttempt(owner, item.key);
                failures.current = 0;
                schedule();
                refresh();
                return 'queued';
            }
            if (persisted) removeFromOutbox(owner, item.key);
            refresh();
            throw erro;
        }
    }, [refresh, schedule]);

    // Entrou (ou trocou de conta): manda o que essa conta deixou na fila.
    useEffect(() => {
        failures.current = 0;
        void flushRef.current();
    }, [user]);

    // Internet voltou, a aba voltou a aparecer ou outra aba mexeu na fila.
    useEffect(() => {
        const retryNow = () => {
            failures.current = 0;
            void flushRef.current();
        };
        const onVisible = () => document.visibilityState === 'visible' && retryNow();
        const onStorage = (event: StorageEvent) => event.key?.startsWith(OUTBOX_KEY_PREFIX) && refresh();
        window.addEventListener('online', retryNow);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('online', retryNow);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('storage', onStorage);
            if (timer.current) clearTimeout(timer.current);
        };
    }, [refresh]);

    const value = useMemo(() => ({ pending, savedVersion, send, flush }), [pending, savedVersion, send, flush]);
    return (
        <OutboxContext.Provider value={value}>
            {children}
            <ServerStatusBanner pending={user ? pending : 0} onRetry={() => { failures.current = 0; void flush(); }} />
        </OutboxContext.Provider>
    );
}

function ServerStatusBanner({ pending, onRetry }: { pending: number; onRetry(): void }) {
    const waiting = useSyncExternalStore(serverStatus.subscribe, serverStatus.isWaiting, () => false);
    if (!waiting && pending === 0) return null;

    return (
        <div className={styles.banner} role="status" aria-live="polite">
            {waiting ? (
                <>
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>Atualizando o site, tentando de novo…</span>
                </>
            ) : (
                <>
                    <span className={styles.dot} aria-hidden="true" />
                    <span>
                        {pending === 1
                            ? 'Seu envio está guardado neste navegador e será salvo sozinho quando o servidor voltar.'
                            : `${pending} envios estão guardados neste navegador e serão salvos sozinhos quando o servidor voltar.`}
                    </span>
                    <button type="button" className={styles.retry} onClick={onRetry}>Tentar agora</button>
                </>
            )}
        </div>
    );
}

export function useOutbox(): OutboxValue {
    const context = useContext(OutboxContext);
    if (!context) throw new Error('useOutbox precisa estar dentro de <OutboxProvider>.');
    return context;
}
