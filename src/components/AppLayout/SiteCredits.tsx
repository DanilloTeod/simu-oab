import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DonationTrigger } from '@/components/Donation/DonationButton';
import { useDonation } from '@/components/Donation/useDonation';
import { Icon, type IconName } from '@/components/Icon/Icon';
import { Logo } from '@/components/Logo/Logo';
import { SupportDialog } from '@/components/SupportDialog/SupportDialog';
import styles from './SiteCredits.module.css';

const SUPPORT_EMAIL = 'simuoabsupport@gmail.com';

/** Perfis que aparecem como ícones no rodapé. Deixe a URL vazia para esconder o ícone. */
const SOCIAL_LINKS: { label: string; icon: IconName; url: string }[] = [
    { label: 'Código do Simu OAB no GitHub', icon: 'github', url: 'https://github.com/DanilloTeod/simu-oab' },
    { label: 'LinkedIn de Danillo Teodoro', icon: 'linkedin', url: 'https://www.linkedin.com/in/danillo-teodoro/' },
];

/** Rodapé da página inicial: sobre o projeto, suporte, apoio via Pix (se ligado) e links legais. */
export function SiteCredits() {
    const [supportOpen, setSupportOpen] = useState(false);
    const donation = useDonation('rodape');

    return (
        <footer className={styles.footer}>
            <div className={`${styles.columns} ${donation ? styles.withDonation : ''}`}>
                <section className={styles.about} aria-label="Sobre o projeto">
                    <Logo size={28} />
                    <p>Simulados gratuitos da 1ª fase da OAB, com provas reais e gabarito comentado.</p>
                    <p>
                        Projeto em desenvolvimento por <strong>Danillo Teodoro</strong>. Feedbacks e sugestões de melhoria no código são sempre bem-vindos!
                    </p>
                    <ul className={styles.social} aria-label="Redes e código">
                        {SOCIAL_LINKS.filter(link => link.url).map(link => (
                            <li key={link.icon}>
                                <a href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.label} title={link.label}>
                                    <Icon name={link.icon} size={17} />
                                </a>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={styles.column} aria-labelledby="footer-support-title">
                    <h2 id="footer-support-title" className={styles.heading}>Suporte</h2>
                    <p>Dúvidas, algum problema ou uma sugestão?</p>
                    <button type="button" className={styles.action} onClick={() => setSupportOpen(true)}>
                        <Icon name="help" size={16} /> Falar com o suporte
                    </button>
                    <p className={styles.small}>
                        ou escreva para <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                    </p>
                </section>

                {donation && (
                    <section className={styles.column} aria-labelledby="footer-donation-title">
                        <h2 id="footer-donation-title" className={styles.heading}>{donation.titulo}</h2>
                        <p>Um Pix de qualquer valor, direto pelo app do banco, ajuda a manter o site no ar.</p>
                        <DonationTrigger donation={donation} variant="rodape" />
                    </section>
                )}
            </div>

            <div className={styles.bottom}>
                <span>© {new Date().getFullYear()} Simu OAB</span>
                <nav className={styles.links} aria-label="Links do site">
                    <Link to="/novidades">Novidades</Link>
                    <Link to="/privacidade">Política de privacidade</Link>
                    <Link to="/termos">Termos de uso</Link>
                </nav>
            </div>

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
