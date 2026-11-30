export function formatDate(value: string | null | undefined): string {
    if (!value) return 'Data indisponível';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Data indisponível';
    return date.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
}

export const formatNumber = (value: unknown) => Number(value || 0).toLocaleString('pt-BR');
