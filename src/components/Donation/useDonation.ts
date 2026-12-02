import { useEffect, useState } from 'react';
import { getPublicDonation, setPublicDonationCache, type DonationPlace, type PublicDonation } from '@/api/donation';

type ActiveDonation = Extract<PublicDonation, { ativo: true }>;

const UPDATED_EVENT = 'simu-oab:apoio-atualizado';

/** Chamado pelo painel admin depois de salvar: todos os botões da página se atualizam. */
export function publishDonationUpdate(data: PublicDonation): void {
    setPublicDonationCache(data);
    window.dispatchEvent(new Event(UPDATED_EVENT));
}

/** Largura em que o menu lateral some e a página vira layout de celular. */
const MOBILE_QUERY = '(max-width: 899px)';

/** No celular só um pedido de apoio aparece: o primeiro desta lista que estiver marcado. */
const MOBILE_PRIORITY: DonationPlace[] = ['topo', 'rodape', 'inicio'];

function isMobile(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_QUERY).matches;
}

function useIsMobile(): boolean {
    const [mobile, setMobile] = useState(isMobile);
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;
        const query = window.matchMedia(MOBILE_QUERY);
        const update = () => setMobile(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);
    return mobile;
}

/** Lugar que mostra o pedido de apoio no celular, ou null se nenhum dos marcados aparece lá. */
export function mobileDonationPlace(locais: DonationPlace[]): DonationPlace | null {
    return MOBILE_PRIORITY.find(place => locais.includes(place)) ?? null;
}

/**
 * Configuração do apoio via Pix se estiver ligada para este lugar; senão, null.
 * No celular devolve null em todos os lugares menos um, para não repetir o pedido.
 */
export function useDonation(place: DonationPlace): ActiveDonation | null {
    const [data, setData] = useState<PublicDonation | null>(null);
    const mobile = useIsMobile();

    useEffect(() => {
        let alive = true;
        const load = () => {
            getPublicDonation().then(result => alive && setData(result));
        };
        load();
        window.addEventListener(UPDATED_EVENT, load);
        return () => {
            alive = false;
            window.removeEventListener(UPDATED_EVENT, load);
        };
    }, []);

    if (!data?.ativo || !data.locais.includes(place)) return null;
    if (mobile && mobileDonationPlace(data.locais) !== place) return null;
    return data;
}
