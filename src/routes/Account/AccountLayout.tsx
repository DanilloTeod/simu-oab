import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon, type IconName } from '@/components/Icon/Icon';
import { useAuth } from '@/features/auth/AuthContext';
import { initials } from '@/features/auth/session';
import styles from './Account.module.css';

const SECTIONS: { to: string; title: string; icon: IconName; settings?: boolean }[] = [
    { to: 'estatisticas', title: 'Estatísticas', icon: 'stats' },
    { to: 'historico', title: 'Histórico', icon: 'history' },
    { to: 'perfil', title: 'Perfil', icon: 'account', settings: true },
    { to: 'preferencias', title: 'Preferências', icon: 'sliders', settings: true },
    { to: 'senha', title: 'Segurança', icon: 'lock', settings: true },
];

export default function AccountLayout() {
    const { user } = useAuth();
    const { pathname } = useLocation();
    const current = SECTIONS.find(section => pathname.endsWith(`/${section.to}`));
    const name = user?.name ?? 'Estudante';

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <span className={styles.heroAvatar} aria-hidden="true">{initials(name)}</span>
                <div className={styles.heroText}>
                    <h1 className={styles.title}>Minha conta</h1>
                    <p className={styles.subtitle}>{name}</p>
                </div>
            </header>
            <nav className={styles.tabs} aria-label="Seções da conta">
                {SECTIONS.map(section => (
                    <NavLink key={section.to} to={section.to} className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
                        <Icon name={section.icon} size={17} />
                        {section.title}
                    </NavLink>
                ))}
            </nav>
            {current?.settings ? (
                <div className={styles.settings}><Outlet /></div>
            ) : (
                <section className={styles.panel}><Outlet /></section>
            )}
        </div>
    );
}
