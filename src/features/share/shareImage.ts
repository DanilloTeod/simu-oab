// Desenha o cartão de resultado (1080×1920, formato dos Stories) num canvas.
// Fundo escuro com brilho, piso em perspectiva e um anel de progresso em volta
// do percentual. A cor vem da escolha do aluno (ver cardColors.ts).
import { SITE_NAME } from '@/config/site';
import { cardColor, type CardColor } from './cardColors';
import type { ShareContent } from './shareText';

export const SHARE_IMAGE_WIDTH = 1080;
export const SHARE_IMAGE_HEIGHT = 1920;

const W = SHARE_IMAGE_WIDTH;
const H = SHARE_IMAGE_HEIGHT;
const M = 88;
const DISPLAY = "'Space Grotesk', 'Inter', system-ui, sans-serif";
const BODY = "'Inter', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";
const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

type Ctx = CanvasRenderingContext2D;

/** Mesmo desenho da LogoMark (viewBox 64×64). */
function drawLogo(ctx: Ctx, x: number, y: number, size: number, tile: string, glyph: string) {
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

function text(ctx: Ctx, value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center', baseline: CanvasTextBaseline = 'alphabetic') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(value, x, y);
}

/** Maior fonte (até `max`) em que o texto cabe na largura. */
function fitFont(ctx: Ctx, value: string, weight: number, max: number, min: number, width: number, family: string): string {
    let size = max;
    ctx.font = `${weight} ${size}px ${family}`;
    while (size > min && ctx.measureText(value).width > width) {
        size -= 4;
        ctx.font = `${weight} ${size}px ${family}`;
    }
    return ctx.font;
}

function spacing(ctx: Ctx, value: string) {
    if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = value;
}

function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color}00`);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
}

function background(ctx: Ctx, c: CardColor) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, c.top);
    bg.addColorStop(1, c.bottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    glow(ctx, W / 2, 820, 560, c.accent, 0.35);
    // Piso em perspectiva.
    ctx.save();
    ctx.strokeStyle = `${c.accent}26`;
    ctx.lineWidth = 2;
    for (let y = 1480; y < H; y += 60) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
    }
    for (let x = -W; x < 2 * W; x += 120) {
        ctx.beginPath();
        ctx.moveTo(W / 2, 1480);
        ctx.lineTo(x, H);
        ctx.stroke();
    }
    ctx.restore();
}

function draw(ctx: Ctx, content: ShareContent, c: CardColor, now: Date) {
    background(ctx, c);

    // Topo: marca e data.
    drawLogo(ctx, M, 100, 72, c.text, c.top);
    text(ctx, SITE_NAME, M + 90, 138, `700 40px ${DISPLAY}`, c.text, 'left', 'middle');
    text(ctx, `1ª FASE · ${MONTHS[now.getMonth()]} ${now.getFullYear()}`, W - M, 138, `700 28px ${MONO}`, c.soft, 'right', 'middle');

    // Título.
    text(ctx, 'MEU RESULTADO', W / 2, 340, `700 36px ${MONO}`, c.soft);
    const title = content.title.toUpperCase();
    ctx.font = fitFont(ctx, title, 700, 76, 44, W - M * 2, DISPLAY);
    text(ctx, title, W / 2, 420, ctx.font, c.text);

    // Anel de progresso.
    const cx = W / 2;
    const cy = 820;
    const r = 290;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 34;
    ctx.strokeStyle = `${c.text}1f`;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    if (content.percentage > 0) {
        ctx.strokeStyle = c.accent;
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(content.percentage, 100)) / 100);
        ctx.stroke();
    }
    if (content.showPassLine) {
        // Linha de aprovação (50%): metade do anel.
        ctx.fillStyle = c.text;
        ctx.beginPath();
        ctx.arc(cx, cy + r, 12, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    drawLogo(ctx, cx - 50, cy - 230, 100, c.accent, c.top);
    spacing(ctx, '-6px');
    text(ctx, `${content.percentage}%`, cx, cy + 90, `700 210px ${DISPLAY}`, c.text);
    spacing(ctx, '0px');
    text(ctx, 'APROVEITAMENTO', cx, cy + 160, `700 28px ${MONO}`, c.soft);

    // Etiqueta: nota de aprovação, quanto faltou ou o tipo do simulado.
    const tag = content.tag.toUpperCase();
    ctx.font = `700 40px ${DISPLAY}`;
    const tagW = ctx.measureText(tag).width + 96;
    ctx.fillStyle = content.badge || !content.showPassLine ? c.accent : `${c.text}22`;
    ctx.beginPath();
    ctx.roundRect(W / 2 - tagW / 2, 1210, tagW, 96, 48);
    ctx.fill();
    text(ctx, tag, W / 2, 1259, `700 40px ${DISPLAY}`, content.badge || !content.showPassLine ? c.onAccent : c.text, 'center', 'middle');

    text(ctx, content.headline, W / 2, 1400, fitFont(ctx, content.headline, 600, 38, 28, W - M * 2, BODY), c.soft);

    // Rodapé: desafio e link.
    text(ctx, 'CONSEGUE BATER?', W / 2, 1660, `700 50px ${MONO}`, c.text);
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.roundRect(M, 1700, W - M * 2, 110, 55);
    ctx.fill();
    text(ctx, `Bata minha nota: ${content.url.replace(/^https?:\/\//, '')} →`, W / 2, 1756, `700 38px ${MONO}`, c.onAccent, 'center', 'middle');
}

async function loadFonts() {
    try {
        await Promise.all([
            document.fonts?.load(`700 100px ${DISPLAY}`),
            document.fonts?.load(`700 40px ${MONO}`),
            document.fonts?.load(`600 40px ${BODY}`),
        ]);
    } catch {
        // Sem as fontes do site, o canvas usa as do sistema.
    }
}

/** Gera o PNG do cartão. Null quando o navegador não desenha em canvas. */
export async function renderShareImage(content: ShareContent, colorId?: string, now = new Date()): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    let ctx: Ctx | null;
    try {
        ctx = canvas.getContext('2d');
    } catch {
        ctx = null;
    }
    if (!ctx || typeof ctx.roundRect !== 'function') return null;
    await loadFonts();
    draw(ctx, content, cardColor(colorId), now);
    return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
}
