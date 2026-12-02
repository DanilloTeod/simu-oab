import { useState } from 'react';
import type { DonationPlace, PublicDonation } from '@/api/donation';
import { Icon } from '@/components/Icon/Icon';
import { DonationDialog } from './DonationDialog';
import styles from './Donation.module.css';
import topStyles from './TopDonation.module.css';
import { useDonation } from './useDonation';

type ActiveDonation = Extract<PublicDonation, { ativo: true }>;

/** O botão em si, que abre a caixa do Pix. Não registra cliques nem envia nada. */
export function DonationTrigger({ donation, variant }: { donation: ActiveDonation; variant: DonationPlace }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type="button" className={`${styles.trigger} ${styles[variant]}`} onClick={() => setOpen(true)}>
                <span className={styles.heartBadge} aria-hidden="true"><Icon name="heart" size={14} /></span>
                {donation.texto_botao}
            </button>
            {open && <DonationDialog donation={donation} onClose={() => setOpen(false)} />}
        </>
    );
}

/**
 * Botão discreto "Apoie o projeto". Só aparece quando o admin ligou o apoio
 * via Pix e escolheu este lugar. O rodapé usa `useDonation` + `DonationTrigger`
 * direto, para montar a própria coluna.
 */
export function DonationButton({ place }: { place: Exclude<DonationPlace, 'rodape'> }) {
    const donation = useDonation(place);
    if (!donation) return null;
    if (place === 'menu') return <DonationTrigger donation={donation} variant="menu" />;
    if (place === 'topo') {
        return (
            <aside className={topStyles.card} aria-labelledby="top-donation-title">
                <h2 id="top-donation-title" className={topStyles.title}>{donation.titulo}</h2>
                <p className={topStyles.text}>Um Pix de qualquer valor, direto pelo app do banco, ajuda a manter o site no ar.</p>
                <p className={topStyles.mobileText}>Gostou do site?</p>
                <DonationTrigger donation={donation} variant="rodape" />
            </aside>
        );
    }
    return (
        <aside className={styles.homeStrip} aria-label={donation.titulo}>
            <p>{donation.mensagem || donation.titulo}</p>
            <DonationTrigger donation={donation} variant="inicio" />
        </aside>
    );
}
