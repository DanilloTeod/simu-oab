import { useEffect, useRef, useState } from 'react';
import * as authApi from '@/api/auth';
import { GOOGLE_CLIENT_ID, loadGoogleIdentity } from '@/features/auth/googleIdentity';
import styles from './Auth.module.css';

const MAX_WIDTH = 400; // limite do botão oficial do Google

interface GoogleButtonProps {
    /** Chamado depois que o servidor aceitou o login e a sessão foi gravada. */
    onSuccess(): void;
    onError(error: unknown): void;
}

/**
 * Botão oficial "Continuar com o Google". Sem VITE_GOOGLE_CLIENT_ID configurado,
 * não aparece nada (útil em desenvolvimento e nas prévias).
 */
export function GoogleButton({ onSuccess, onError }: GoogleButtonProps) {
    const container = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    // Guarda os callbacks mais recentes sem recriar o botão do Google.
    const handlers = useRef({ onSuccess, onError });
    handlers.current = { onSuccess, onError };

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID) return;
        let active = true;
        loadGoogleIdentity()
            .then(google => {
                if (!active || !container.current) return;
                google.initialize({
                    client_id: GOOGLE_CLIENT_ID,
                    use_fedcm_for_button: true,
                    callback: async ({ credential }) => {
                        if (!credential) return;
                        setBusy(true);
                        try {
                            await authApi.loginWithGoogle(credential);
                            if (active) handlers.current.onSuccess();
                        } catch (error) {
                            if (active) handlers.current.onError(error);
                        } finally {
                            if (active) setBusy(false);
                        }
                    },
                });
                const width = Math.min(MAX_WIDTH, Math.max(200, container.current.offsetWidth || MAX_WIDTH));
                google.renderButton(container.current, {
                    type: 'standard',
                    theme: 'outline',
                    size: 'large',
                    text: 'continue_with',
                    shape: 'pill',
                    logo_alignment: 'center',
                    locale: 'pt-BR',
                    width,
                });
            })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, []);

    if (!GOOGLE_CLIENT_ID || failed) return null;

    return (
        <div className={styles.google} aria-busy={busy}>
            <div className={styles.divider} aria-hidden="true"><span>ou</span></div>
            <div ref={container} className={styles.googleButton} data-testid="google-button" />
            {busy && <p className={styles.googleStatus} role="status">Entrando com o Google...</p>}
        </div>
    );
}
