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
    /** Título grande do cartão: "47º EXAME DA OAB", "SIMULADO RÁPIDO" ou a matéria. */
    title: string;
    /** Linha de contexto: "Prova completa", "Simulado rápido"... */
    context: string;
    /** Selo da prova completa com a nota de aprovação (40 de 80). */
    badge: string | null;
    /** Etiqueta do cartão quando não há selo: "Faltaram 3 acertos", "Várias edições"... */
    tag: string;
    /** Só na prova completa: mostra a marca da linha de aprovação no anel. */
    showPassLine: boolean;
    percentage: number;
    /** Texto pronto para o WhatsApp, com o link do site. */
    message: string;
    url: string;
}

export const SHARE_URL = SITE_URL;

/**
 * Regra da 1ª fase da OAB: aprova quem acerta pelo menos 50% da prova
 * (40 das 80 questões; as anuladas contam como acerto para todos).
 * A conta é feita com números inteiros, sem arredondar o percentual.
 */
export function reachesPassingScore(correct: number, total: number): boolean {
    return total > 0 && correct * 100 >= PASSING_PERCENTAGE * total;
}

/** Acertos que faltaram para a nota de aprovação (0 se já passou). */
export function missingForPassing(correct: number, total: number): number {
    return Math.max(0, Math.ceil((PASSING_PERCENTAGE * total) / 100) - correct);
}

function where(input: ShareInput): string {
    return isMultiEdition(input.edition) ? 'Várias edições' : `${input.edition}º Exame`;
}

function context(input: ShareInput): string {
    if (input.mode === 'quick') return 'Simulado rápido · Várias matérias';
    if (input.mode === 'subject') return `${getSubjectLabel(input.subject)} · ${where(input)}`;
    return `${input.edition}º Exame de Ordem · Prova completa`;
}

export function buildShareContent(input: ShareInput): ShareContent {
    const percentage = input.total ? Math.round((input.correct * 100) / input.total) : 0;
    const full = input.mode === 'full';
    const passed = full && reachesPassingScore(input.correct, input.total);
    const missing = missingForPassing(input.correct, input.total);
    const headline = full
        ? `Fiz ${input.correct}/${input.total} no ${input.edition}º Exame`
        : input.mode === 'subject'
            ? `Acertei ${input.correct} de ${input.total} em ${getSubjectLabel(input.subject)}`
            : `Acertei ${input.correct} de ${input.total} no simulado rápido`;
    const badge = passed ? 'Nota de aprovação na 1ª fase!' : null;
    const title = full
        ? `${input.edition}º Exame da OAB`
        : input.mode === 'subject' ? getSubjectLabel(input.subject) : 'Simulado rápido';
    const tag = full
        ? (passed ? 'Nota de aprovação ✓' : missing === 1 ? 'Faltou 1 acerto' : `Faltaram ${missing} acertos`)
        : input.mode === 'subject' ? where(input) : 'Várias matérias';
    const message = [
        `${headline} no Simu OAB${badge ? `: ${badge.charAt(0).toLowerCase()}${badge.slice(1)}` : ` (${percentage}% de acertos).`}`,
        `Consegue bater minha nota? Treine grátis com provas reais da OAB e gabarito comentado: ${SHARE_URL}`,
    ].join('\n');
    return { headline, title, context: context(input), badge, tag, showPassLine: full, percentage, message, url: SHARE_URL };
}
