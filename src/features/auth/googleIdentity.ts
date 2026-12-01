// Carrega o Google Identity Services (botão "Continuar com o Google").
// O script só é baixado quando a tela de login aparece e o ID de cliente existe.

export const GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export interface GoogleCredentialResponse {
    credential?: string;
}

export interface GoogleButtonOptions {
    type?: 'standard' | 'icon';
    theme?: 'outline' | 'filled_blue' | 'filled_black';
    size?: 'large' | 'medium' | 'small';
    text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
    shape?: 'rectangular' | 'pill' | 'circle' | 'square';
    logo_alignment?: 'left' | 'center';
    width?: number;
    locale?: string;
}

export interface GoogleIdentity {
    initialize(config: {
        client_id: string;
        callback(response: GoogleCredentialResponse): void;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        context?: 'signin' | 'signup' | 'use';
        use_fedcm_for_button?: boolean;
    }): void;
    renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
    disableAutoSelect(): void;
}

declare global {
    interface Window {
        google?: { accounts: { id: GoogleIdentity } };
    }
}

let loading: Promise<GoogleIdentity> | null = null;

export function loadGoogleIdentity(): Promise<GoogleIdentity> {
    if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
    if (loading) return loading;
    loading = new Promise<GoogleIdentity>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        script.onload = () => {
            const api = window.google?.accounts?.id;
            if (api) resolve(api);
            else reject(new Error('Google Identity Services indisponível.'));
        };
        script.onerror = () => reject(new Error('Não foi possível carregar o login com Google.'));
        document.head.appendChild(script);
    }).catch(error => {
        // Permite tentar de novo numa próxima visita à tela.
        loading = null;
        throw error;
    });
    return loading;
}
