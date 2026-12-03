import type { NewsType } from '@/api/news';

// As novidades ficam no servidor e são escritas no painel admin (aba Novidades).

export const TIPO_LABEL: Record<NewsType, string> = {
    novo: 'Novo',
    melhoria: 'Melhoria',
    correcao: 'Correção',
};

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2026-12-03" → "3 de dezembro de 2026" (sem depender do fuso do navegador). */
export function formatNewsDate(iso: string) {
    const [ano, mes, dia] = iso.split('-').map(Number);
    return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}
