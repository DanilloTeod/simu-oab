// Textos do cartão de resultado compartilhável (WhatsApp, Stories, etc.).
import { SITE_URL } from '@/config/site';
import { getSubjectLabel, isMultiEdition } from '@/features/exam/exam';
import { PASSING_PERCENTAGE } from '@/features/stats/stats';
import type { SimulationMode } from '@/types/question';

export interface ShareInput {
    mode: SimulationMode;
    edition: string;
    subject: string | null;
    correct: number;
    total: number;
}

/** Faixa da nota: muda as cores e a frase de destaque do cartão. */
export type ShareBand = 'top' | 'pass' | 'almost' | 'start';

export interface ShareStat {
    label: string;
    value: string;
}

export interface ShareContent {
    band: ShareBand;
    /** "Nível Ouro", "Nível Prata"... */
    level: string;
    /** Frase grande do cartão: "Mandei muito bem.", "Quase lá."... */
    title: string;
    /** Números e contexto em blocos: acertos, exame, matéria. */
    stats: ShareStat[];
    /** Frase principal: "Fiz 46/80 no 47º Exame". */
    headline: string;
    /** Linha de contexto abaixo do placar: "Prova completa", "Simulado rápido"... */
    context: string;
    /** Selo de aprovação (só na prova completa com nota de aprovação). */
    badge: string | null;
    percentage: number;
    /** Texto pronto para o WhatsApp, com o link do site. */
    message: string;
    url: string;
}

export const SHARE_URL = SITE_URL;

export function shareBand(percentage: number): ShareBand {
    if (percentage >= 70) return 'top';
    if (percentage >= PASSING_PERCENTAGE) return 'pass';
    if (percentage >= 30) return 'almost';
    return 'start';
}

// Frases de desafio: o cartão provoca quem vê a tentar bater a nota.
const TITLES: Record<ShareBand, string> = {
    top: 'Consegue me bater?',
    pass: 'Duvido você bater.',
    almost: 'Quase lá. E você?',
    start: 'Bora treinar junto?',
};

/** Nível pela nota, como num jogo. */
export const LEVELS: Record<ShareBand, string> = {
    top: 'Nível Ouro',
    pass: 'Nível Prata',
    almost: 'Nível Bronze',
    start: 'Nível Iniciante',
};

const NEXT: Record<ShareBand, { level: string; percentage: number } | null> = {
    start: { level: 'Nível Bronze', percentage: 30 },
    almost: { level: 'Nível Prata', percentage: PASSING_PERCENTAGE },
    pass: { level: 'Nível Ouro', percentage: 70 },
    top: null,
};

/** Frase de motivação: quanto falta para o próximo nível. */
export function nextLevelHint(band: ShareBand): string {
    const next = NEXT[band];
    if (!next) return 'Você chegou ao nível máximo. Agora é manter a nota.';
    return `Faça ${next.percentage}% ou mais no próximo para chegar ao ${next.level}.`;
}

function stats(input: ShareInput): ShareStat[] {
    const score = { label: 'Acertos', value: `${input.correct}/${input.total}` };
    if (input.mode === 'full') return [score, { label: 'Prova', value: `${input.edition}º Exame` }];
    if (input.mode === 'subject') return [score, { label: 'Matéria', value: getSubjectLabel(input.subject) }];
    return [score, { label: 'Modo', value: 'Simulado rápido' }];
}

function context(input: ShareInput): string {
    if (input.mode === 'quick') return 'Simulado rápido · Várias matérias';
    if (input.mode === 'subject') {
        const where = isMultiEdition(input.edition) ? 'Várias edições' : `${input.edition}º Exame`;
        return `${getSubjectLabel(input.subject)} · ${where}`;
    }
    return `${input.edition}º Exame de Ordem · Prova completa`;
}

export function buildShareContent(input: ShareInput): ShareContent {
    const percentage = input.total ? Math.round((input.correct * 100) / input.total) : 0;
    const passed = input.mode === 'full' && percentage >= PASSING_PERCENTAGE;
    const headline = input.mode === 'full'
        ? `Fiz ${input.correct}/${input.total} no ${input.edition}º Exame`
        : input.mode === 'subject'
            ? `Acertei ${input.correct} de ${input.total} em ${getSubjectLabel(input.subject)}`
            : `Acertei ${input.correct} de ${input.total} no simulado rápido`;
    const badge = passed ? 'Nota de aprovação na 1ª fase!' : null;
    const message = [
        `${headline} no Simu OAB${badge ? `: ${badge.charAt(0).toLowerCase()}${badge.slice(1)}` : ` (${percentage}% de acertos).`}`,
        `${LEVELS[shareBand(percentage)]}. Consegue bater minha nota? Treine grátis com provas reais da OAB e gabarito comentado: ${SHARE_URL}`,
    ].join('\n');
    const band = shareBand(percentage);
    return {
        band, level: LEVELS[band], title: TITLES[band], stats: stats(input),
        headline, context: context(input), badge, percentage, message, url: SHARE_URL,
    };
}
