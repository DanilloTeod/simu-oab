import { useEffect, useState } from 'react';
import { getPublicDonation, setPublicDonationCache, type DonationPlace, type PublicDonation } from '@/api/donation';

type ActiveDonation = Extract<PublicDonation, { ativo: true }>;

const UPDATED_EVENT = 'simu-oab:apoio-atualizado';

/** Chamado pelo painel admin depois de salvar: todos os botões da página se atualizam. */
export function publishDonationUpdate(data: PublicDonation): void {
    setPublicDonationCache(data);
    window.dispatchEvent(new Event(UPDATED_EVENT));
}

/** Configuração do apoio via Pix se estiver ligada para este lugar; senão, null. */
export function useDonation(place: DonationPlace): ActiveDonation | null {
    const [data, setData] = useState<PublicDonation | null>(null);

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

    return data?.ativo && data.locais.includes(place) ? data : null;
}
