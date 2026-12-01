import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import notificationSoundUrl from '@/assets/notification.mp3';
import { loadNotificationsEnabled, saveNotificationsEnabled } from '@/features/notifications/notificationPrefs';
import styles from './Toast.module.css';

export type ToastType = 'info' | 'success' | 'error';
type Notify = (message: string, type?: ToastType) => void;

interface ToastItem {
    id: number;
    message: string;
    type: ToastType;
}

const AUTO_DISMISS_MS = 5000;
const ToastContext = createContext<Notify | null>(null);

interface NotificationSettings {
    enabled: boolean;
    setEnabled(enabled: boolean): void;
}
const SettingsContext = createContext<NotificationSettings | null>(null);

function useNotificationSound() {
    const audio = useRef<HTMLAudioElement | null>(null);
    return useCallback(() => {
        if (typeof Audio === 'undefined') return;
        try {
            audio.current ??= Object.assign(new Audio(notificationSoundUrl), { volume: 0.45, preload: 'auto' });
            audio.current.currentTime = 0;
            // O navegador pode bloquear o som até o primeiro clique; isso não é um erro.
            audio.current.play()?.catch(() => undefined);
        } catch {
            // jsdom e navegadores sem áudio
        }
    }, []);
}

export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([]);
    const nextId = useRef(1);
    const timers = useRef(new Map<number, number>());
    const playSound = useNotificationSound();
    const [enabled, setEnabledState] = useState(loadNotificationsEnabled);
    const enabledRef = useRef(enabled);

    const dismiss = useCallback((id: number) => {
        setItems(current => current.filter(item => item.id !== id));
        const timer = timers.current.get(id);
        if (timer !== undefined) window.clearTimeout(timer);
        timers.current.delete(id);
    }, []);

    const notify = useCallback<Notify>((message, type = 'info') => {
        // Com as notificações desativadas, só os erros aparecem (sem som),
        // porque explicam por que algo não deu certo.
        if (!enabledRef.current && type !== 'error') return;
        const id = nextId.current++;
        if (enabledRef.current) playSound();
        setItems(current => [...current, { id, message, type }]);
        if (type !== 'error') {
            timers.current.set(id, window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS));
        }
    }, [dismiss, playSound]);

    useEffect(() => {
        const pending = timers.current;
        return () => pending.forEach(timer => window.clearTimeout(timer));
    }, []);

    const setEnabled = useCallback((next: boolean) => {
        enabledRef.current = next;
        setEnabledState(next);
        saveNotificationsEnabled(next);
        if (!next) {
            setItems(current => {
                current.filter(item => item.type !== 'error').forEach(item => {
                    const timer = timers.current.get(item.id);
                    if (timer !== undefined) window.clearTimeout(timer);
                    timers.current.delete(item.id);
                });
                return current.filter(item => item.type === 'error');
            });
        }
    }, []);

    const value = useMemo(() => notify, [notify]);
    const settings = useMemo(() => ({ enabled, setEnabled }), [enabled, setEnabled]);

    return (
        <SettingsContext.Provider value={settings}>
            <ToastContext.Provider value={value}>
                {children}
                <section className={styles.region} aria-label="Notificações" aria-live="polite" aria-relevant="additions">
                    {items.map(item => (
                        <div key={item.id} className={`${styles.toast} ${styles[item.type]}`} role={item.type === 'error' ? 'alert' : 'status'}>
                            <p className={styles.message}>{item.message}</p>
                            <button type="button" className={styles.close} aria-label="Fechar notificação" onClick={() => dismiss(item.id)}>
                                ×
                            </button>
                        </div>
                    ))}
                </section>
            </ToastContext.Provider>
        </SettingsContext.Provider>
    );
}

export function useToast(): Notify {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast precisa estar dentro de <ToastProvider>.');
    return context;
}

export function useNotificationSettings(): NotificationSettings {
    const context = useContext(SettingsContext);
    if (!context) throw new Error('useNotificationSettings precisa estar dentro de <ToastProvider>.');
    return context;
}
