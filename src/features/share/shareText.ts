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

export interface ShareContent {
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
        `Duvido você fazer melhor! Treine grátis com provas reais da OAB e gabarito comentado: ${SHARE_URL}`,
    ].join('\n');
    return { headline, context: context(input), badge, percentage, message, url: SHARE_URL };
}
