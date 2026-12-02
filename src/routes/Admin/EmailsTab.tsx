import { useSearchParams } from 'react-router-dom';
import type { AdminDashboard } from '@/api/types';
import { Icon, type IconName } from '@/components/Icon/Icon';
import styles from './Admin.module.css';
import { EmailComposer } from './EmailComposer';
import { EmailTemplates } from './EmailTemplates';

type View = 'modelos' | 'escrever';

const CARDS: { id: View; title: string; text: string; icon: IconName }[] = [
    {
        id: 'escrever',
        title: 'Escrever email',
        text: 'Mande uma mensagem do suporte para alunos escolhidos ou para todos, com o visual dos emails do site.',
        icon: 'pencil',
    },
    {
        id: 'modelos',
        title: 'Testar modelos',
        text: 'Veja os emails automáticos do site (código, senha, agradecimento...) e mande um teste.',
        icon: 'flask',
    },
];

/** Aba "Emails": dois atalhos (escrever / testar modelos) e a tela escolhida. */
export function EmailsTab({ students }: { students: AdminDashboard['students'] | null }) {
    const [params, setParams] = useSearchParams();
    const view = params.get('ver') as View | null;
    const open = (next: View | null) => {
        setParams(next ? { aba: 'emails', ver: next } : { aba: 'emails' }, { replace: true });
    };

    if (view === 'modelos' || view === 'escrever') {
        const card = CARDS.find(item => item.id === view)!;
        return (
            <div className={styles.emailsView}>
                <nav className={styles.emailsCrumb} aria-label="Emails">
                    <button type="button" className={styles.emailsBack} onClick={() => open(null)}>
                        <Icon name="chevron-left" size={16} /> Emails
                    </button>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">{card.title}</span>
                </nav>
                {view === 'modelos' ? <EmailTemplates /> : <EmailComposer students={students} />}
            </div>
        );
    }

    return (
        <section className={styles.listSection} aria-labelledby="admin-emails-hub-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-emails-hub-title" className={styles.sectionTitle}>Emails</h2>
                    <p className={styles.sectionHint}>Escolha o que quer fazer.</p>
                </div>
            </div>
            <div className={styles.emailsHub}>
                {CARDS.map(card => (
                    <button key={card.id} type="button" className={`${styles.emailsCard} ${card.id === 'escrever' ? styles.emailsCardMain : ''}`} onClick={() => open(card.id)}>
                        <span className={styles.emailsCardIcon} aria-hidden="true"><Icon name={card.icon} size={26} /></span>
                        <span className={styles.emailsCardText}>
                            <strong>{card.title}</strong>
                            <span>{card.text}</span>
                        </span>
                        <Icon name="chevron-right" size={18} className={styles.emailsCardArrow} />
                    </button>
                ))}
            </div>
        </section>
    );
}
