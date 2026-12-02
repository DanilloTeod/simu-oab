import { useEffect, useState } from 'react';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { isStandalone } from './viewport';
import styles from './InstallHint.module.css';

// Aviso discreto, só no celular, ensinando a pôr o Simu OAB na tela de início.
// No Android (Chrome, Edge, Samsung) o próprio navegador oferece o botão de instalar;
// no iPhone não existe esse botão, então o aviso explica o caminho pelo Compartilhar.
// Some para sempre ao fechar (localStorage) ou depois de instalado.

export const INSTALL_HINT_KEY = 'install_hint_dismissed';

interface InstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isIos(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints): boolean {
    // iPadOS se apresenta como Mac, mas com tela de toque.
    return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

function dismissed(): boolean {
    try {
        return localStorage.getItem(INSTALL_HINT_KEY) === '1';
    } catch {
        return false;
    }
}

function isPhoneSized(): boolean {
    return window.matchMedia?.('(max-width: 899px) and (pointer: coarse)').matches ?? false;
}

export function InstallHint() {
    const [hidden, setHidden] = useState(() => dismissed() || isStandalone() || !isPhoneSized());
    const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
    const ios = isIos();

    useEffect(() => {
        if (hidden) return undefined;
        const onPrompt = (event: Event) => {
            event.preventDefault();
            setPrompt(event as InstallPromptEvent);
        };
        const onInstalled = () => setHidden(true);
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, [hidden]);

    if (hidden || (!ios && !prompt)) return null;

    const close = () => {
        try {
            localStorage.setItem(INSTALL_HINT_KEY, '1');
        } catch {
            // Sem localStorage (aba anônima): fecha só agora.
        }
        setHidden(true);
    };

    const install = async () => {
        if (!prompt) return;
        await prompt.prompt();
        const { outcome } = await prompt.userChoice;
        setPrompt(null);
        if (outcome === 'accepted') setHidden(true);
    };

    return (
        <aside className={styles.hint} aria-label="Instalar o Simu OAB">
            <img className={styles.icon} src="/icon-192.png" alt="" width={40} height={40} />
            <div className={styles.text}>
                <p className={styles.title}>Use como app, em tela cheia</p>
                {ios ? (
                    <p className={styles.steps}>
                        Toque em <Icon name="share" size={15} className={styles.inlineIcon} /> <strong>Compartilhar</strong> e
                        depois em <strong>Adicionar à Tela de Início</strong>.
                    </p>
                ) : (
                    <p className={styles.steps}>Instale o Simu OAB e abra direto pela tela de início.</p>
                )}
            </div>
            {!ios && (
                <Button size="md" onClick={install}>
                    <Icon name="download" size={16} /> Instalar
                </Button>
            )}
            <button type="button" className={styles.close} aria-label="Fechar aviso de instalação" onClick={close}>
                <Icon name="x" size={16} />
            </button>
        </aside>
    );
}
