// Desenha o cartão de resultado (1080×1920, formato dos Stories) num canvas,
// com as cores do tema que o aluno está usando.
import { SITE_NAME } from '@/config/site';
import type { ShareContent } from './shareText';

export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1920;

interface Palette {
    accent: string;
    accentContrast: string;
    surface: string;
    text: string;
    muted: string;
    accentText: string;
    success: string;
}

function readPalette(): Palette {
    const css = getComputedStyle(document.documentElement);
    const value = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    return {
        accent: value('--theme-accent', '#1d4ed8'),
        accentContrast: value('--theme-accent-contrast', '#ffffff'),
        surface: value('--theme-surface', '#ffffff'),
        text: value('--theme-text', '#0e1726'),
        muted: value('--theme-muted', '#5b6476'),
        accentText: value('--theme-accent-text', '#1d4ed8'),
        success: value('--theme-success-text', '#15803d'),
    };
}

const DISPLAY = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const BODY = "'Inter', system-ui, sans-serif";

/** Mesmo desenho da LogoMark (viewBox 64×64). */
function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tile: string, glyph: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 64, size / 64);
    ctx.fillStyle = tile;
    ctx.beginPath();
    ctx.roundRect(0, 0, 64, 64, 16);
    ctx.fill();
    ctx.strokeStyle = glyph;
    ctx.fillStyle = glyph;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.5;
    ctx.stroke(new Path2D('M32 15v31M15 20.5h34M22 48h20'));
    ctx.lineWidth = 2.6;
    ctx.stroke(new Path2D('M19 21 12.5 33M19 21l6.5 12M45 21l-6.5 12M45 21l6.5 12'));
    ctx.fill(new Path2D('M10.5 33h17a8.5 8.5 0 0 1-17 0zM36.5 33h17a8.5 8.5 0 0 1-17 0z'));
    ctx.beginPath();
    ctx.arc(32, 12.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/** Quebra o texto em linhas que cabem na largura. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines;
}

async function loadFonts() {
    try {
        await Promise.all([
            document.fonts?.load(`700 100px ${DISPLAY}`),
            document.fonts?.load(`600 40px ${BODY}`),
            document.fonts?.load(`400 40px ${BODY}`),
        ]);
    } catch {
        // Sem as fontes do site, o canvas usa as do sistema.
    }
}

/** Gera o PNG do cartão. Null quando o navegador não desenha em canvas. */
export async function renderShareImage(content: ShareContent): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = SHARE_IMAGE_WIDTH;
    canvas.height = SHARE_IMAGE_HEIGHT;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
        ctx = canvas.getContext('2d');
    } catch {
        ctx = null;
    }
    if (!ctx || typeof ctx.roundRect !== 'function') return null;
    await loadFonts();

    const p = readPalette();
    const W = SHARE_IMAGE_WIDTH;
    const H = SHARE_IMAGE_HEIGHT;
    const center = W / 2;

    // Fundo na cor de destaque, com um brilho suave no alto.
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.85, 120, 40, W * 0.85, 120, 900);
    glow.addColorStop(0, 'rgba(255,255,255,0.22)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Marca no topo.
    ctx.textBaseline = 'middle';
    const logoSize = 120;
    ctx.font = `700 64px ${DISPLAY}`;
    const nameWidth = ctx.measureText(SITE_NAME).width;
    const brandX = center - (logoSize + 28 + nameWidth) / 2;
    drawLogo(ctx, brandX, 200, logoSize, p.accentContrast, p.accent);
    ctx.fillStyle = p.accentContrast;
    ctx.textAlign = 'left';
    ctx.fillText(SITE_NAME, brandX + logoSize + 28, 200 + logoSize / 2 + 4);

    // Cartão central com o placar.
    const cardX = 80;
    const cardY = 470;
    const cardW = W - cardX * 2;
    // A altura acompanha o conteúdo: sem selo, o cartão fica mais baixo.
    ctx.font = `700 64px ${DISPLAY}`;
    const headLines = wrap(ctx, content.headline, cardW - 120).slice(0, 2);
    const contentBottom = 700 + headLines.length * 78 + (content.badge ? 110 : 0);
    const cardH = contentBottom + 40;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 24;
    ctx.fillStyle = p.surface;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 56);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = p.muted;
    ctx.font = `600 38px ${BODY}`;
    const contextLines = wrap(ctx, content.context.toUpperCase(), cardW - 140);
    contextLines.forEach((line, index) => ctx.fillText(line, center, cardY + 110 + index * 50));

    ctx.fillStyle = p.accentText;
    ctx.font = `700 280px ${DISPLAY}`;
    ctx.fillText(`${content.percentage}%`, center, cardY + 380);
    ctx.fillStyle = p.muted;
    ctx.font = `400 44px ${BODY}`;
    ctx.fillText('de acertos', center, cardY + 560);

    ctx.fillStyle = p.text;
    ctx.font = `700 64px ${DISPLAY}`;
    headLines.forEach((line, index) => ctx.fillText(line, center, cardY + 700 + index * 78));

    if (content.badge) {
        ctx.font = `600 40px ${BODY}`;
        const badgeW = ctx.measureText(content.badge).width + 80;
        const badgeY = cardY + 700 + headLines.length * 78 + 30;
        ctx.save();
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = p.success;
        ctx.beginPath();
        ctx.roundRect(center - badgeW / 2, badgeY - 40, badgeW, 80, 40);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = p.success;
        ctx.fillText(content.badge, center, badgeY);
    }

    // Chamada no rodapé.
    ctx.fillStyle = p.accentContrast;
    ctx.font = `700 64px ${DISPLAY}`;
    const footerY = Math.max(cardY + cardH + 170, 1560);
    ctx.fillText('Duvido você fazer melhor!', center, footerY);
    ctx.font = `400 36px ${BODY}`;
    ctx.globalAlpha = 0.9;
    ctx.fillText('Provas reais da OAB com gabarito comentado. Grátis.', center, footerY + 80);
    ctx.font = `600 46px ${BODY}`;
    ctx.globalAlpha = 1;
    ctx.fillText(content.url.replace(/^https?:\/\//, ''), center, footerY + 170);

    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}
