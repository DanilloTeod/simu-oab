import { useState } from 'react';
import type { DonationPlace } from '@/api/donation';
import { Icon } from '@/components/Icon/Icon';
import { DonationDialog } from './DonationDialog';
import styles from './Donation.module.css';
import { useDonation } from './useDonation';

/**
 * Botão discreto "Apoie o projeto". Só aparece quando o admin ligou o apoio
 * via Pix e escolheu este lugar. Não registra cliques nem envia nada.
 */
export function DonationButton({ place }: { place: DonationPlace }) {
    const donation = useDonation(place);
    const [open, setOpen] = useState(false);
    if (!donation) return null;

    const button = (
        <button type="button" className={`${styles.trigger} ${styles[place]}`} onClick={() => setOpen(true)}>
            <Icon name="heart" size={16} />
            {donation.texto_botao}
        </button>
    );

    return (
        <>
            {place === 'inicio' ? (
                <aside className={styles.homeStrip} aria-label={donation.titulo}>
                    <p>{donation.mensagem || donation.titulo}</p>
                    {button}
                </aside>
            ) : button}
            {open && <DonationDialog donation={donation} onClose={() => setOpen(false)} />}
        </>
    );
}
