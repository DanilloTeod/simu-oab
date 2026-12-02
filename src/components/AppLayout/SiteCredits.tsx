import { useState } from 'react';
import { DonationButton } from '@/components/Donation/DonationButton';
import { Icon } from '@/components/Icon/Icon';
import { SupportDialog } from '@/components/SupportDialog/SupportDialog';
import styles from './AppLayout.module.css';

export function SiteCredits() {
    const [supportOpen, setSupportOpen] = useState(false);

    return (
        <footer className={styles.credits}>
            <p>Projeto em desenvolvimento por <strong>Danillo Teodoro</strong>. Feedbacks e sugestões de melhoria no código são sempre bem-vindos!</p>
            <div className={styles.support}>
                <span>Dúvidas ou precisa de suporte?</span>
                <button type="button" className={styles.supportButton} onClick={() => setSupportOpen(true)}>
                    <Icon name="help" size={16} /> Falar com o suporte
                </button>
                <span>
                    ou escreva para <a href="mailto:simuoabsupport@gmail.com">simuoabsupport@gmail.com</a>
                </span>
            </div>
            <DonationButton place="rodape" />
            {supportOpen && (
                <SupportDialog
                    title="Falar com o suporte"
                    description="Conte sua dúvida, um problema no site ou uma sugestão. A mensagem chega por email ao suporte."
                    placeholder="Ex.: não consigo ver meu histórico, o cronômetro parou..."
                    onClose={() => setSupportOpen(false)}
                />
            )}
        </footer>
    );
}
