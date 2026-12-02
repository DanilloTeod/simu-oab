// Desenha o cartão de resultado (1080×1920, formato dos Stories) num canvas.
// Visual de desafio: fundo em gradiente vibrante, nota gigante, nível (Ouro,
// Prata, Bronze, Iniciante) e uma provocação para quem vê tentar bater a nota.
// As cores mudam com a faixa da nota.
import { SITE_NAME } from '@/config/site';
import type { ShareBand, ShareContent } from './shareText';

export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1920;

interface Palette {
    from: string;
    to: string;
    blobA: string;
    blobB: string;
    ink: string;
}

export const PALETTES: Record<ShareBand, Palette> = {
    top: { from: '#d7ff3a', to: '#35e0b0', blobA: '#7c3aed', blobB: '#ff5fa2', ink: '#0d0b14' },
    pass: { from: '#ff5fa2', to: '#ffb13b', blobA: '#ffe94d', blobB: '#7c3aed', ink: '#170a1f' },
    almost: { from: '#3b4bff', to: '#1fc8e8', blobA: '#b6ff4a', blobB: '#ff5fa2', ink: '#ffffff' },
    start: { from: '#2a0b5c', to: '#c026d3', blobA: '#ff7a59', blobB: '#3b82f6', ink: '#ffffff' },
};

const DISPLAY = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const BODY = "'Inter', system-ui, sans-serif";
const W = SHARE_IMAGE_WIDTH;
const H = SHARE_IMAGE_HEIGHT;
const M = 88;

const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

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

/** Maior tamanho de fonte (até `max`) em que o texto cabe na largura. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, max: number, min: number, width: number, family: string) {
    let size = max;
    ctx.font = `${weight} ${size}px ${family}`;
    while (size > min && ctx.measureText(text).width > width) {
        size -= 4;
        ctx.font = `${weight} ${size}px ${family}`;
    }
    return size;
}

/** Mancha de cor suave (gradiente radial), funciona em qualquer navegador. */
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color}00`);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

/** Brilho de quatro pontas. */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.fill();
    ctx.restore();
}

function setSpacing(ctx: CanvasRenderingContext2D, value: string) {
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = value;
}

async function loadFonts() {
    try {
        await Promise.all([
            document.fonts?.load(`700 100px ${DISPLAY}`),
            document.fonts?.load(`600 40px ${BODY}`),
            document.fonts?.load(`700 40px ${BODY}`),
        ]);
    } catch {
        // Sem as fontes do site, o canvas usa as do sistema.
    }
}

function draw(ctx: CanvasRenderingContext2D, content: ShareContent, now: Date) {
    const p = PALETTES[content.band];

    // Fundo em gradiente diagonal + formas orgânicas.
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, p.from);
    bg.addColorStop(1, p.to);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    blob(ctx, W * 0.95, 520, 620, p.blobA, 0.85);
    blob(ctx, -60, 1420, 640, p.blobB, 0.75);
    blob(ctx, W * 0.7, 1880, 420, p.blobA, 0.5);

    // Anel grande atrás do número.
    ctx.save();
    ctx.strokeStyle = p.ink;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(W - 150, 700, 300, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    sparkle(ctx, W - 132, 300, 38, p.ink);
    sparkle(ctx, W - 210, 380, 18, p.ink);
    sparkle(ctx, 150, 1610, 22, p.ink);

    // Topo: marca e mês.
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    drawLogo(ctx, M, 112, 84, p.ink, p.from);
    ctx.fillStyle = p.ink;
    ctx.font = `700 46px ${DISPLAY}`;
    ctx.fillText(SITE_NAME, M + 84 + 22, 156);
    const month = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    ctx.font = `700 30px ${BODY}`;
    setSpacing(ctx, '3px');
    const monthW = ctx.measureText(month).width + 52;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W - M - monthW, 126, monthW, 62, 31);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(month, W - M - monthW / 2, 158);

    // Chamada pequena.
    ctx.textAlign = 'left';
    ctx.font = `700 32px ${BODY}`;
    ctx.fillText('DESAFIO 1ª FASE DA OAB', M, 420);
    setSpacing(ctx, '0px');

    // Nível ao lado da chamada.
    ctx.font = `700 34px ${BODY}`;
    const levelText = `★ ${content.level.toUpperCase()}`;
    setSpacing(ctx, '2px');
    const levelW = ctx.measureText(levelText).width + 56;
    ctx.fillStyle = p.ink;
    ctx.beginPath();
    ctx.roundRect(M, 470, levelW, 72, 36);
    ctx.fill();
    ctx.fillStyle = p.from;
    ctx.fillText(levelText, M + 28, 507);
    setSpacing(ctx, '0px');
    ctx.fillStyle = p.ink;

    // Número gigante.
    ctx.textBaseline = 'alphabetic';
    const number = String(content.percentage);
    setSpacing(ctx, '-16px');
    ctx.font = `700 400px ${DISPLAY}`;
    const numberW = ctx.measureText(number).width;
    ctx.fillText(number, M - 14, 900);
    setSpacing(ctx, '0px');
    ctx.font = `700 170px ${DISPLAY}`;
    ctx.fillText('%', M - 14 + numberW + 10, 900);

    // Frase de destaque (até 2 linhas).
    const titleW = W - M * 2;
    let titleSize = 124;
    let titleLines: string[];
    do {
        ctx.font = `700 ${titleSize}px ${DISPLAY}`;
        titleLines = wrap(ctx, content.title, titleW);
        titleSize -= 6;
    } while (titleLines.length > 2 && titleSize > 70);
    const lineH = titleSize * 1.02 + 6;
    titleLines.forEach((line, index) => ctx.fillText(line, M, 1060 + index * lineH));
    const statsTop = 1060 + (titleLines.length - 1) * lineH + 70;

    // Selo de nota de aprovação (só na prova completa).
    if (content.badge) {
        ctx.save();
        ctx.translate(W - 200, 370);
        ctx.rotate(-0.22);
        ctx.fillStyle = p.ink;
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.from;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 30px ${BODY}`;
        ctx.fillText('NOTA DE', 0, -34);
        ctx.fillText('APROVAÇÃO', 0, 4);
        ctx.font = `700 26px ${BODY}`;
        ctx.fillText('1ª FASE ✓', 0, 44);
        ctx.restore();
    }

    // Blocos com os números.
    const blockW = W - M * 2;
    content.stats.forEach((stat, index) => {
        const y = statsTop + index * 160;
        ctx.save();
        ctx.fillStyle = p.ink;
        ctx.globalAlpha = 0.1;
        ctx.beginPath();
        ctx.roundRect(M, y, blockW, 140, 32);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = p.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `700 28px ${BODY}`;
        setSpacing(ctx, '3px');
        ctx.globalAlpha = 0.72;
        ctx.fillText(stat.label.toUpperCase(), M + 40, y + 44);
        ctx.globalAlpha = 1;
        setSpacing(ctx, '0px');
        fit(ctx, stat.value, 700, 60, 34, blockW - 80, DISPLAY);
        ctx.fillText(stat.value, M + 40, y + 98);
    });

    // Rodapé: desafio + link num botão.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = p.ink;
    ctx.font = `700 54px ${DISPLAY}`;
    ctx.fillText('Aceita o desafio?', M, 1712);
    ctx.beginPath();
    ctx.roundRect(M, 1750, W - M * 2, 100, 50);
    ctx.fill();
    ctx.fillStyle = p.from;
    ctx.textBaseline = 'middle';
    ctx.font = `700 40px ${BODY}`;
    ctx.fillText(`Bata minha nota: ${content.url.replace(/^https?:\/\//, '')}`, M + 48, 1802);
    ctx.textAlign = 'right';
    ctx.font = `700 46px ${BODY}`;
    ctx.fillText('→', W - M - 48, 1800);
}

/** Gera o PNG do cartão. Null quando o navegador não desenha em canvas. */
export async function renderShareImage(content: ShareContent, now = new Date()): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    let ctx: CanvasRenderingContext2D | null;
    try {
        ctx = canvas.getContext('2d');
    } catch {
        ctx = null;
    }
    if (!ctx || typeof ctx.roundRect !== 'function') return null;
    await loadFonts();
    draw(ctx, content, now);
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}
