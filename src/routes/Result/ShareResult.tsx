import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/Button/Button';
import { copyText } from '@/components/Donation/clipboard';
import { Icon } from '@/components/Icon/Icon';
import { useToast } from '@/components/Toast/ToastProvider';
import { renderShareImage } from '@/features/share/shareImage';
import { buildShareContent, nextLevelHint, type ShareInput } from '@/features/share/shareText';
import styles from './Result.module.css';

const FILE_NAME = 'resultado-simu-oab.png';

function download(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const cancelled = (erro: unknown) => erro instanceof DOMException && erro.name === 'AbortError';

/** Cartão de resultado para Stories (imagem) e WhatsApp (texto com o link do site). */
export function ShareResult(input: ShareInput) {
    const { mode, edition, subject, correct, total } = input;
    const content = useMemo(
        () => buildShareContent({ mode, edition, subject, correct, total }),
        [mode, edition, subject, correct, total],
    );
    const notify = useToast();
    const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
    const [sharing, setSharing] = useState(false);
    const [previewFailed, setPreviewFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let url = '';
        renderShareImage(content)
            .then(blob => {
                if (!active || !blob) return;
                url = URL.createObjectURL(blob);
                setImage({ blob, url });
            })
            .catch(() => undefined);
        return () => {
            active = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [content]);

    const copy = async () => {
        const ok = await copyText(content.message);
        notify(ok ? 'Texto copiado. É só colar no WhatsApp ou onde quiser.' : 'Não foi possível copiar o texto.', ok ? 'success' : 'error');
    };

    // Celular: abre a folha de compartilhamento com a imagem (Stories, WhatsApp...).
    // Computador sem essa função: baixa a imagem e copia o texto.
    const share = async () => {
        setSharing(true);
        try {
            const file = image ? new File([image.blob], FILE_NAME, { type: 'image/png' }) : null;
            if (file && navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], text: content.message, title: 'Meu resultado no Simu OAB' });
            } else if (!file && navigator.share) {
                await navigator.share({ text: content.message, url: content.url, title: 'Meu resultado no Simu OAB' });
            } else if (image) {
                download(image.blob);
                const ok = await copyText(content.message);
                notify(ok ? 'Imagem baixada e texto copiado. Poste nos Stories ou mande no WhatsApp.' : 'Imagem baixada.', 'success');
            } else {
                await copy();
            }
        } catch (erro) {
            if (!cancelled(erro)) notify('Não foi possível compartilhar. Tente copiar o texto.', 'error');
        } finally {
            setSharing(false);
        }
    };

    return (
        <section
            className={`${styles.share} ${image && !previewFailed ? '' : styles.shareNoPreview}`}
            aria-labelledby="share-title"
        >
            {image && !previewFailed && (
                <img
                    className={styles.sharePreview}
                    src={image.url}
                    alt={`Cartão do resultado: ${content.headline}, ${content.percentage}% de acertos`}
                    // Se a prévia não abrir (ex.: navegador bloqueia a imagem), some em vez de mostrar o texto alternativo.
                    onError={() => setPreviewFailed(true)}
                />
            )}
            <div className={styles.shareText}>
                <p className={`${styles.level} ${styles[`level_${content.band}`]}`}>★ {content.level}</p>
                <h2 id="share-title" className={styles.sideTitle}>Desafie seus amigos</h2>
                <p className={styles.muted}>
                    {nextLevelHint(content.band)} Mande o cartão para a turma e veja quem consegue bater a sua nota.
                </p>
                <p className={styles.shareMessage}>{content.message}</p>
                <div className={styles.shareActions}>
                    <Button onClick={share} loading={sharing} loadingLabel="Preparando...">
                        <Icon name="share" /> Compartilhar resultado
                    </Button>
                    <a
                        className={styles.secondaryLink}
                        href={`https://wa.me/?text=${encodeURIComponent(content.message)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <Icon name="send" /> WhatsApp
                    </a>
                    <Button variant="ghost" onClick={copy}>
                        <Icon name="copy" /> Copiar texto
                    </Button>
                    {image && (
                        <Button variant="ghost" onClick={() => download(image.blob)}>
                            <Icon name="download" /> Baixar imagem
                        </Button>
                    )}
                </div>
            </div>
        </section>
    );
}
