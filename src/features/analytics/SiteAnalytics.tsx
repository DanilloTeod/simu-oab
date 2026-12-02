import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';

/**
 * Vercel Web Analytics: conta visitas por página, sem cookies e sem identificar
 * ninguém. Tira a query string e o #hash do endereço antes de enviar, para que
 * tokens (ex.: /redefinir-senha?token=...) nunca saiam do navegador.
 * Só funciona no site publicado na Vercel com Analytics ativado no painel.
 */
export function stripQuery(event: BeforeSendEvent): BeforeSendEvent {
    const url = new URL(event.url);
    url.search = '';
    url.hash = '';
    return { ...event, url: url.toString() };
}

export function SiteAnalytics() {
    return <Analytics beforeSend={stripQuery} />;
}
